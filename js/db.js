/* ============================================================
   DB.JS - Base de datos local con localStorage
   Soporta:
     - Multi-punto
     - Productos con imagen (base64) y múltiples precios (CUP/USD)
     - Ventas con numeración ascendente por punto
     - Dependientes por punto
     - Conteos de efectivo (solo billetes)
   ============================================================ */

const DB = (() => {
  const STORAGE_KEY = 'puntoVentaDB_v3';

  const defaultData = () => ({
    puntos: [],          // { id, nombre, direccion, telefono, creado }
    puntoActivo: null,   // id del punto activo
    productos: [],       // { id, puntoId, nombre, imagen, costo, precios:[{valor,moneda}], stock, creado }
    ventas: [],          // { id, numero, fecha, puntoId, dependienteId, items:[{productoId,nombre,imagen,cantidad,precioVenta,moneda,precioCosto,subtotal,ganancia}], total, ganancia, creado }
    conteos: [],         // { id, fecha, puntoId, billetes:{}, total, creado }
    dependientes: [],    // { id, puntoId, nombre, ci, telefono, salarioTipo, salarioValor, salarioPeriodo, creado }
    anotaciones: [],     // { id, titulo, descripcion, completada, creado, completado }
    contadores: {},      // { [puntoId]: { ventas: N } } → para numeración ascendente
    version: 3
  });

  let data = null;

  // -------- Cargar --------
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        data = defaultData();
        save();
      } else {
        data = JSON.parse(raw);
        const def = defaultData();
        Object.keys(def).forEach(k => {
          if (data[k] === undefined) data[k] = def[k];
        });
        migrar();
      }
    } catch (e) {
      console.error('Error cargando DB:', e);
      data = defaultData();
    }
    return data;
  }

  // -------- Migración desde versiones anteriores --------
  function migrar() {
    // Productos: si vienen con venta/precioUSD viejos, convertirlos a "precios"
    data.productos.forEach(p => {
      if (!Array.isArray(p.precios)) {
        const precios = [];
        if (p.venta > 0) precios.push({ valor: Number(p.venta), moneda: 'CUP' });
        if (p.precioUSD > 0) precios.push({ valor: Number(p.precioUSD), moneda: 'USD' });
        if (!precios.length) precios.push({ valor: 0, moneda: 'CUP' });
        p.precios = precios;
      }
      if (p.imagen === undefined) p.imagen = null;
      // Quitar campos viejos
      delete p.venta;
      delete p.precioUSD;
    });

    // Ventas: agregar numero si no existe
    data.ventas.forEach(v => {
      if (v.numero === undefined) {
        v.numero = asignarNumeroVenta(v.puntoId);
      }
      // Items: agregar moneda si falta
      v.items.forEach(it => {
        if (it.moneda === undefined) it.moneda = 'CUP';
        if (it.imagen === undefined) it.imagen = null;
      });
    });

    // Dependientes: asociar al primer punto si no tienen
    data.dependientes.forEach(d => {
      if (!d.puntoId) d.puntoId = data.puntos[0]?.id || null;
    });

    // Contadores: reconstruir si no existen
    if (!data.contadores) data.contadores = {};
    data.ventas.forEach(v => {
      if (!data.contadores[v.puntoId]) data.contadores[v.puntoId] = { ventas: 0 };
      data.contadores[v.puntoId].ventas = Math.max(data.contadores[v.puntoId].ventas, v.numero || 0);
    });

    // Conteos: quitar monedas viejas
    data.conteos.forEach(c => {
      if (c.monedas) delete c.monedas;
    });

    data.version = 3;
  }

  // -------- Guardar --------
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.error('Error guardando DB:', e);
      // Si falla por cuota (imágenes muy grandes), avisar
      if (e.name === 'QuotaExceededError') {
        if (typeof App !== 'undefined' && App.toast) {
          App.toast('⚠️ Almacenamiento lleno. Considera eliminar imágenes antiguas.', 'error', 6000);
        }
      }
    }
  }

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function hoy() {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  }

  function money(n) {
    const num = Number(n) || 0;
    return `$${num.toFixed(2)}`;
  }

  function usd(n) {
    const num = Number(n) || 0;
    return `$${num.toFixed(2)}`;
  }

  function moneyMoneda(valor, moneda) {
    const num = Number(valor) || 0;
    const prefix = moneda === 'USD' ? 'US$' : '$';
    return `${prefix}${num.toFixed(2)}`;
  }

  function formatFecha(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return iso;
      return d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
    } catch {
      return iso;
    }
  }

  function formatHora(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  // -------- Numeración ascendente por punto --------
  function asignarNumeroVenta(puntoId) {
    if (!data.contadores) data.contadores = {};
    if (!data.contadores[puntoId]) data.contadores[puntoId] = { ventas: 0 };
    data.contadores[puntoId].ventas += 1;
    return data.contadores[puntoId].ventas;
  }

  // -------- Precio de costo del producto --------
  // El costo se guarda como número plano (siempre en CUP).
  // El producto puede tener varios precios de venta (CUP/USD).
  // Para calcular ganancia cuando la venta es en USD, usamos el precio principal en CUP.

  function getPrecioPrincipalCUP(prod) {
    if (!prod.precios || !prod.precios.length) return 0;
    const cup = prod.precios.find(pr => pr.moneda === 'CUP');
    return cup ? cup.valor : prod.precios[0].valor;
  }

  // =========================================================
  //  API PÚBLICA
  // =========================================================
  return {
    get data() { return data; },
    load, save, uid, hoy,
    money, usd, moneyMoneda,
    formatFecha, formatHora,
    getPrecioPrincipalCUP,

    // ============ PUNTOS ============
    getPuntos() { return data.puntos; },

    addPunto({ nombre, direccion = '', telefono = '' }) {
      const punto = {
        id: uid('punto'),
        nombre: nombre.trim(),
        direccion: direccion.trim(),
        telefono: telefono.trim(),
        creado: new Date().toISOString()
      };
      data.puntos.push(punto);
      if (!data.puntoActivo) data.puntoActivo = punto.id;
      if (!data.contadores) data.contadores = {};
      data.contadores[punto.id] = { ventas: 0 };
      save();
      return punto;
    },

    deletePunto(id) {
      data.puntos = data.puntos.filter(p => p.id !== id);
      data.productos = data.productos.filter(p => p.puntoId !== id);
      data.ventas = data.ventas.filter(v => v.puntoId !== id);
      data.conteos = data.conteos.filter(c => c.puntoId !== id);
      data.dependientes = data.dependientes.filter(d => d.puntoId !== id);
      if (data.contadores) delete data.contadores[id];
      if (data.puntoActivo === id) {
        data.puntoActivo = data.puntos.length ? data.puntos[0].id : null;
      }
      save();
    },

    setPuntoActivo(id) { data.puntoActivo = id; save(); },
    getPuntoActivo() {
      return data.puntos.find(p => p.id === data.puntoActivo) || null;
    },

    // ============ PRODUCTOS ============
    getProductos() {
      return data.productos.filter(p => p.puntoId === data.puntoActivo);
    },
    getAllProductos() { return data.productos; },

    addProducto({ nombre, imagen = null, costo, precios, stock }) {
      if (!data.puntoActivo) throw new Error('No hay punto activo');

      if (!Array.isArray(precios) || !precios.length) {
        throw new Error('Debe especificar al menos un precio');
      }
      const preciosNorm = precios
        .map(pr => ({
          valor: Number(pr.valor) || 0,
          moneda: pr.moneda === 'USD' ? 'USD' : 'CUP'
        }))
        .filter(pr => pr.valor > 0);
      if (!preciosNorm.length) throw new Error('Los precios deben ser mayores que 0');

      const producto = {
        id: uid('prod'),
        puntoId: data.puntoActivo,
        nombre: nombre.trim(),
        imagen: imagen || null,   // base64 o null
        costo: Number(costo) || 0,
        precios: preciosNorm,
        stock: Number(stock) || 0,
        creado: new Date().toISOString()
      };
      data.productos.push(producto);
      save();
      return producto;
    },

    updateProducto(id, cambios) {
      const p = data.productos.find(x => x.id === id);
      if (!p) return null;
      Object.assign(p, cambios);
      save();
      return p;
    },

    deleteProducto(id) {
      data.productos = data.productos.filter(p => p.id !== id);
      save();
    },

    // ============ VENTAS ============
    getVentas() {
      return data.ventas.filter(v => v.puntoId === data.puntoActivo);
    },
    getAllVentas() { return data.ventas; },

    /**
     * items: [{ productoId, cantidad, precioVenta, moneda }]
     *  - precioVenta: precio elegido (si no viene, se usa el principal en CUP)
     *  - moneda: 'CUP' o 'USD'
     */
    addVenta({ fecha, dependienteId, items }) {
      if (!data.puntoActivo) throw new Error('No hay punto activo');
      if (!items || !items.length) throw new Error('Venta sin items');

      let total = 0;
      let ganancia = 0;

      const itemsNorm = items.map(it => {
        const prod = data.productos.find(p => p.id === it.productoId);
        if (!prod) throw new Error('Producto no encontrado');
        const cant = Number(it.cantidad) || 0;
        if (cant <= 0) throw new Error('Cantidad inválida');
        if (prod.stock < cant) throw new Error(`Stock insuficiente de "${prod.nombre}"`);

        // Precio elegido
        const moneda = it.moneda === 'USD' ? 'USD' : 'CUP';
        let precioVenta = it.precioVenta !== undefined ? Number(it.precioVenta) : null;

        if (precioVenta === null) {
          // Buscar el precio de la moneda elegida
          const precioEnc = (prod.precios || []).find(pr => pr.moneda === moneda);
          precioVenta = precioEnc ? precioEnc.valor : getPrecioPrincipalCUP(prod);
        }

        // Costo siempre en CUP
        const precioCosto = prod.costo;

        const subtotal = precioVenta * cant;
        // Ganancia aproximada: (precioVenta - costo) * cant (si es USD, se compara directamente contra costo en CUP)
        const gananciaItem = (precioVenta - precioCosto) * cant;

        total += subtotal;
        ganancia += gananciaItem;

        return {
          productoId: prod.id,
          nombre: prod.nombre,
          imagen: prod.imagen || null,
          cantidad: cant,
          precioVenta,
          moneda,
          precioCosto,
          subtotal,
          ganancia: gananciaItem
        };
      });

      // Descontar stock
      itemsNorm.forEach(it => {
        const prod = data.productos.find(p => p.id === it.productoId);
        prod.stock -= it.cantidad;
      });

      // Número ascendente
      const numero = asignarNumeroVenta(data.puntoActivo);

      const venta = {
        id: uid('venta'),
        numero,
        fecha: fecha || hoy(),
        puntoId: data.puntoActivo,
        dependienteId: dependienteId || null,
        items: itemsNorm,
        total,
        ganancia,
        creado: new Date().toISOString()
      };

      data.ventas.push(venta);
      save();
      return venta;
    },

    deleteVenta(id) {
      const venta = data.ventas.find(v => v.id === id);
      if (!venta) return;
      venta.items.forEach(it => {
        const prod = data.productos.find(p => p.id === it.productoId);
        if (prod) prod.stock += it.cantidad;
      });
      data.ventas = data.ventas.filter(v => v.id !== id);
      save();
    },

    // ============ CONTEOS ============
    getConteos() {
      return data.conteos.filter(c => c.puntoId === data.puntoActivo);
    },
    getAllConteos() { return data.conteos; },

    addConteo({ fecha, billetes, total }) {
      if (!data.puntoActivo) throw new Error('No hay punto activo');
      const conteo = {
        id: uid('conteo'),
        fecha: fecha || hoy(),
        puntoId: data.puntoActivo,
        billetes: { ...billetes },
        total: Number(total) || 0,
        creado: new Date().toISOString()
      };
      data.conteos.push(conteo);
      save();
      return conteo;
    },

    deleteConteo(id) {
      data.conteos = data.conteos.filter(c => c.id !== id);
      save();
    },

    // ============ DEPENDIENTES ============
    getDependientes() {
      return data.dependientes.filter(d => d.puntoId === data.puntoActivo);
    },
    getAllDependientes() { return data.dependientes; },
    getDependiente(id) {
      return data.dependientes.find(d => d.id === id) || null;
    },

    addDependiente({ nombre, ci = '', telefono = '', salarioTipo, salarioValor, salarioPeriodo }) {
      if (!data.puntoActivo) throw new Error('No hay punto activo');
      const dep = {
        id: uid('dep'),
        puntoId: data.puntoActivo,
        nombre: nombre.trim(),
        ci: ci.trim(),
        telefono: telefono.trim(),
        salarioTipo: salarioTipo || 'porcentaje',
        salarioValor: Number(salarioValor) || 0,
        salarioPeriodo: salarioPeriodo || 'mes',
        creado: new Date().toISOString()
      };
      data.dependientes.push(dep);
      save();
      return dep;
    },

    deleteDependiente(id) {
      data.dependientes = data.dependientes.filter(d => d.id !== id);
      save();
    },

    // ============ ANOTACIONES ============
    getAnotaciones() { return data.anotaciones; },

    addAnotacion({ titulo, descripcion = '' }) {
      const nota = {
        id: uid('nota'),
        titulo: titulo.trim(),
        descripcion: descripcion.trim(),
        completada: false,
        creado: new Date().toISOString(),
        completado: null
      };
      data.anotaciones.unshift(nota);
      save();
      return nota;
    },

    toggleAnotacion(id) {
      const n = data.anotaciones.find(a => a.id === id);
      if (!n) return null;
      n.completada = !n.completada;
      n.completado = n.completada ? new Date().toISOString() : null;
      save();
      return n;
    },

    deleteAnotacion(id) {
      data.anotaciones = data.anotaciones.filter(a => a.id !== id);
      save();
    },

    // ============ BACKUP ============
    exportar() { return JSON.stringify(data, null, 2); },

    importar(json) {
      const parsed = typeof json === 'string' ? JSON.parse(json) : json;
      if (!parsed || typeof parsed !== 'object') throw new Error('Formato inválido');
      const requeridas = ['puntos', 'productos', 'ventas', 'conteos', 'dependientes'];
      for (const k of requeridas) {
        if (!Array.isArray(parsed[k])) throw new Error(`Datos inválidos: falta "${k}"`);
      }
      const def = defaultData();
      Object.keys(def).forEach(k => {
        if (parsed[k] === undefined) parsed[k] = def[k];
      });
      data = parsed;
      migrar();
      save();
      return true;
    },

    resetear() {
      data = defaultData();
      save();
    }
  };
})();

// Cargar datos al iniciar
DB.load();