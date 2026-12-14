/* ============================================================
   DB.JS - Base de datos local con localStorage
   ============================================================ */

const DB = (() => {
  const STORAGE_KEY = 'puntoVentaDB_v1';

  // Estructura inicial de la base de datos
  const defaultData = () => ({
    puntos: [],          // { id, nombre, direccion, telefono, creado }
    puntoActivo: null,   // id del punto activo
    productos: [],       // { id, nombre, costo, venta, stock, creado }
    ventas: [],          // { id, fecha, puntoId, dependienteId, items: [{productoId, nombre, cantidad, precioVenta, precioCosto}], total, ganancia, creado }
    conteos: [],         // { id, fecha, puntoId, billetes: {}, monedas: {}, total, creado }
    dependientes: [],    // { id, nombre, ci, telefono, salarioTipo, salarioValor, salarioPeriodo, creado }
    anotaciones: [],     // { id, titulo, descripcion, completada, creado, completado }
    version: 1
  });

  let data = null;

  // -------- Cargar desde localStorage --------
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        data = defaultData();
        save();
      } else {
        data = JSON.parse(raw);
        // Asegurar que existan todas las claves (migración básica)
        const def = defaultData();
        Object.keys(def).forEach(k => {
          if (data[k] === undefined) data[k] = def[k];
        });
      }
    } catch (e) {
      console.error('Error cargando DB:', e);
      data = defaultData();
    }
    return data;
  }

  // -------- Guardar en localStorage --------
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.error('Error guardando DB:', e);
    }
  }

  // -------- ID único --------
  function uid(prefix = 'id') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  // -------- Fecha hoy YYYY-MM-DD --------
  function hoy() {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  }

  // -------- Formato moneda --------
  function money(n) {
    const num = Number(n) || 0;
    return `$${num.toFixed(2)}`;
  }

  // -------- Formato fecha legible --------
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

  // =========================================================
  //  API PÚBLICA
  // =========================================================
  return {
    // --- Acceso directo ---
    get data() { return data; },
    load,
    save,
    uid,
    hoy,
    money,
    formatFecha,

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
      save();
      return punto;
    },

    deletePunto(id) {
      data.puntos = data.puntos.filter(p => p.id !== id);
      // Quitar productos y ventas asociadas al punto
      data.productos = data.productos.filter(p => p.puntoId !== id);
      data.ventas = data.ventas.filter(v => v.puntoId !== id);
      data.conteos = data.conteos.filter(c => c.puntoId !== id);
      if (data.puntoActivo === id) {
        data.puntoActivo = data.puntos.length ? data.puntos[0].id : null;
      }
      save();
    },

    setPuntoActivo(id) {
      data.puntoActivo = id;
      save();
    },

    getPuntoActivo() {
      return data.puntos.find(p => p.id === data.puntoActivo) || null;
    },

    // ============ PRODUCTOS ============
    getProductos() {
      // Solo productos del punto activo
      return data.productos.filter(p => p.puntoId === data.puntoActivo);
    },

    getAllProductos() { return data.productos; },

    addProducto({ nombre, costo, venta, stock }) {
      if (!data.puntoActivo) throw new Error('No hay punto activo');
      const producto = {
        id: uid('prod'),
        puntoId: data.puntoActivo,
        nombre: nombre.trim(),
        costo: Number(costo) || 0,
        venta: Number(venta) || 0,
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

    addVenta({ fecha, dependienteId, items }) {
      if (!data.puntoActivo) throw new Error('No hay punto activo');
      if (!items || !items.length) throw new Error('Venta sin items');

      let total = 0;
      let ganancia = 0;
      const itemsNormalizados = items.map(it => {
        const prod = data.productos.find(p => p.id === it.productoId);
        if (!prod) throw new Error('Producto no encontrado');
        const cant = Number(it.cantidad) || 0;
        if (cant <= 0) throw new Error('Cantidad inválida');
        if (prod.stock < cant) throw new Error(`Stock insuficiente de "${prod.nombre}"`);

        const precioVenta = prod.venta;
        const precioCosto = prod.costo;
        const subtotal = precioVenta * cant;
        const gananciaItem = (precioVenta - precioCosto) * cant;

        total += subtotal;
        ganancia += gananciaItem;

        return {
          productoId: prod.id,
          nombre: prod.nombre,
          cantidad: cant,
          precioVenta,
          precioCosto,
          subtotal,
          ganancia: gananciaItem
        };
      });

      // Descontar del inventario
      itemsNormalizados.forEach(it => {
        const prod = data.productos.find(p => p.id === it.productoId);
        prod.stock -= it.cantidad;
      });

      const venta = {
        id: uid('venta'),
        fecha: fecha || hoy(),
        puntoId: data.puntoActivo,
        dependienteId: dependienteId || null,
        items: itemsNormalizados,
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
      // Devolver stock
      venta.items.forEach(it => {
        const prod = data.productos.find(p => p.id === it.productoId);
        if (prod) prod.stock += it.cantidad;
      });
      data.ventas = data.ventas.filter(v => v.id !== id);
      save();
    },

    // ============ CONTEOS DE EFECTIVO ============
    getConteos() {
      return data.conteos.filter(c => c.puntoId === data.puntoActivo);
    },

    getAllConteos() { return data.conteos; },

    addConteo({ fecha, billetes, monedas, total }) {
      if (!data.puntoActivo) throw new Error('No hay punto activo');
      const conteo = {
        id: uid('conteo'),
        fecha: fecha || hoy(),
        puntoId: data.puntoActivo,
        billetes: { ...billetes },
        monedas: { ...monedas },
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
    getDependientes() { return data.dependientes; },

    getDependiente(id) {
      return data.dependientes.find(d => d.id === id) || null;
    },

    addDependiente({ nombre, ci = '', telefono = '', salarioTipo, salarioValor, salarioPeriodo }) {
      const dep = {
        id: uid('dep'),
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

    // ============ BACKUP / RESTORE ============
    exportar() {
      return JSON.stringify(data, null, 2);
    },

    importar(json) {
      const parsed = typeof json === 'string' ? JSON.parse(json) : json;
      if (!parsed || typeof parsed !== 'object') throw new Error('Formato inválido');
      // Validación mínima
      const requeridas = ['puntos', 'productos', 'ventas', 'conteos', 'dependientes'];
      for (const k of requeridas) {
        if (!Array.isArray(parsed[k])) throw new Error(`Datos inválidos: falta "${k}"`);
      }
      // Completar claves faltantes
      const def = defaultData();
      Object.keys(def).forEach(k => {
        if (parsed[k] === undefined) parsed[k] = def[k];
      });
      data = parsed;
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