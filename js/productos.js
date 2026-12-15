/* ============================================================
   PRODUCTOS.JS - Productos con imagen, múltiples precios (CUP/USD),
   ganancia y filtros
   ============================================================ */

const Productos = (() => {
  const $ = (s) => document.querySelector(s);

  // Estado de la imagen actual (base64)
  let imagenActual = null;

  let filtros = {
    nombre: '',
    pmin: null,
    pmax: null,
    cmin: null
  };

  function init() {
    $('#form-producto')?.addEventListener('submit', onAgregarProducto);

    $('#prod-costo')?.addEventListener('input', actualizarPreviewGanancia);
    $('#prod-venta')?.addEventListener('input', actualizarPreviewGanancia);

    // Input de imagen
    $('#prod-imagen')?.addEventListener('change', onImagenSeleccionada);

    // Botones de filtro
    $('#btn-filtrar-productos')?.addEventListener('click', aplicarFiltros);
    $('#btn-limpiar-filtros-productos')?.addEventListener('click', limpiarFiltros);

    ['#filtro-producto-nombre', '#filtro-producto-pmin', '#filtro-producto-pmax', '#filtro-producto-cmin']
      .forEach(sel => {
        $(sel)?.addEventListener('keypress', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); aplicarFiltros(); }
        });
      });
  }

  // -------- Imagen: seleccionar y previsualizar --------
  function onImagenSeleccionada(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      App.toast('El archivo debe ser una imagen', 'error');
      e.target.value = '';
      return;
    }

    // Límite de tamaño para no llenar localStorage (200 KB)
    if (file.size > 200 * 1024) {
      App.toast('La imagen es muy grande (máx 200 KB). Se comprimirá.', 'info');
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      // Comprimir la imagen antes de guardar (redimensionar a 300px max)
      comprimirImagen(ev.target.result, 300, 0.75).then(base64 => {
        imagenActual = base64;
        renderImagenPreview();
      }).catch(err => {
        console.error(err);
        App.toast('Error procesando la imagen', 'error');
      });
    };
    reader.readAsDataURL(file);
  }

  // -------- Comprimir imagen con canvas --------
  function comprimirImagen(dataUrl, maxSize, quality) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > h && w > maxSize) {
          h = Math.round((h * maxSize) / w);
          w = maxSize;
        } else if (h > w && h > maxSize) {
          w = Math.round((w * maxSize) / h);
          h = maxSize;
        } else if (w === h && w > maxSize) {
          w = maxSize;
          h = maxSize;
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('No se pudo cargar la imagen'));
      img.src = dataUrl;
    });
  }

  // -------- Render preview de imagen --------
  function renderImagenPreview() {
    const cont = $('#prod-imagen-preview');
    if (!cont) return;

    if (!imagenActual) {
      cont.innerHTML = '';
      return;
    }

    cont.innerHTML = `
      <img src="${imagenActual}" alt="Preview">
      <button type="button" class="img-remove" id="btn-quitar-imagen">✕ Quitar</button>
    `;

    $('#btn-quitar-imagen')?.addEventListener('click', () => {
      imagenActual = null;
      const inp = $('#prod-imagen');
      if (inp) inp.value = '';
      renderImagenPreview();
    });
  }

  // -------- Preview de ganancia --------
  function actualizarPreviewGanancia() {
    const costo = Number($('#prod-costo').value) || 0;
    const venta = Number($('#prod-venta').value) || 0;
    const ganancia = venta - costo;
    const margen = costo > 0 ? (ganancia / costo) * 100 : (venta > 0 ? 100 : 0);

    const valorEl = $('#prod-ganancia-valor');
    const pctEl = $('#prod-ganancia-pct');
    if (valorEl) valorEl.textContent = DB.money(ganancia);
    if (pctEl) pctEl.textContent = `${margen.toFixed(1)}%`;

    if (valorEl) valorEl.style.color = ganancia < 0 ? 'var(--danger)' : 'var(--success)';
    if (pctEl) pctEl.style.color = margen < 0 ? 'var(--danger)' : 'var(--success)';
  }

  // -------- Agregar producto --------
  function onAgregarProducto(e) {
    e.preventDefault();

    if (!DB.data.puntoActivo) {
      App.toast('Primero crea o activa un punto de venta', 'error');
      return;
    }

    const nombre = $('#prod-nombre').value.trim();
    const costo = Number($('#prod-costo').value);
    const venta = Number($('#prod-venta').value);
    const stock = Number($('#prod-stock').value);

    if (!nombre) return App.toast('Nombre requerido', 'error');
    if (isNaN(costo) || costo < 0) return App.toast('Costo inválido', 'error');
    if (isNaN(venta) || venta <= 0) return App.toast('Precio de venta inválido', 'error');
    if (isNaN(stock) || stock < 0) return App.toast('Stock inválido', 'error');
    if (venta < costo) {
      const ok = App.confirmar('⚠️ El precio de venta es menor que el costo.\n¿Deseas continuar?');
      if (!ok) return;
    }

    try {
      const precios = [{ valor: venta, moneda: 'CUP' }];
      DB.addProducto({ nombre, imagen: imagenActual, costo, precios, stock });
      App.toast(`Producto "${nombre}" agregado`, 'success');

      // Reset form + imagen
      $('#form-producto').reset();
      imagenActual = null;
      renderImagenPreview();
      actualizarPreviewGanancia();
      render();
      window.Dashboard?.render();
    } catch (err) {
      App.toast(err.message || 'Error al agregar producto', 'error');
    }
  }

  // -------- Filtros --------
  function aplicarFiltros() {
    filtros.nombre = ($('#filtro-producto-nombre').value || '').trim().toLowerCase();
    filtros.pmin = $('#filtro-producto-pmin').value !== '' ? Number($('#filtro-producto-pmin').value) : null;
    filtros.pmax = $('#filtro-producto-pmax').value !== '' ? Number($('#filtro-producto-pmax').value) : null;
    filtros.cmin = $('#filtro-producto-cmin').value !== '' ? Number($('#filtro-producto-cmin').value) : null;
    render();
  }

  function limpiarFiltros() {
    filtros = { nombre: '', pmin: null, pmax: null, cmin: null };
    $('#filtro-producto-nombre').value = '';
    $('#filtro-producto-pmin').value = '';
    $('#filtro-producto-pmax').value = '';
    $('#filtro-producto-cmin').value = '';
    render();
  }

  function aplicarFiltroLista(productos) {
    return productos.filter(p => {
      if (filtros.nombre && !p.nombre.toLowerCase().includes(filtros.nombre)) return false;

      // Filtro por precio: usa el precio principal en CUP
      const precio = DB.getPrecioPrincipalCUP(p);
      if (filtros.pmin !== null && precio < filtros.pmin) return false;
      if (filtros.pmax !== null && precio > filtros.pmax) return false;
      if (filtros.cmin !== null && p.stock < filtros.cmin) return false;
      return true;
    });
  }

  // -------- Editar stock --------
  function editarStock(id) {
    const prod = DB.data.productos.find(p => p.id === id);
    if (!prod) return;

    const nuevo = prompt(`Nuevo stock para "${prod.nombre}":`, prod.stock);
    if (nuevo === null) return;
    const num = Number(nuevo);
    if (isNaN(num) || num < 0) return App.toast('Stock inválido', 'error');

    DB.updateProducto(id, { stock: num });
    App.toast('Stock actualizado', 'success');
    render();
    window.Dashboard?.render();
  }

  // -------- Editar precios (todos los precios) --------
  function editarPrecio(id) {
    const prod = DB.data.productos.find(p => p.id === id);
    if (!prod) return;

    // Pedir costo
    const nuevoCosto = prompt(`Nuevo precio de COSTO para "${prod.nombre}":`, prod.costo);
    if (nuevoCosto === null) return;
    const costo = Number(nuevoCosto);
    if (isNaN(costo) || costo < 0) return App.toast('Costo inválido', 'error');

    // Pedir precios uno por uno
    const precios = [];
    const actuales = prod.precios || [];

    // Cantidad de precios a editar
    const cantInput = prompt(
      `¿Cuántos precios de venta quieres configurar? (actualmente ${actuales.length})`,
      actuales.length
    );
    if (cantInput === null) return;
    const cant = Number(cantInput);
    if (isNaN(cant) || cant < 1) return App.toast('Debe haber al menos 1 precio', 'error');

    for (let i = 0; i < cant; i++) {
      const actual = actuales[i] || { valor: 0, moneda: 'CUP' };
      const valorInput = prompt(
        `Precio #${i + 1} — valor (${actual.moneda}):`,
        actual.valor
      );
      if (valorInput === null) return;
      const valor = Number(valorInput);
      if (isNaN(valor) || valor <= 0) return App.toast('Valor inválido', 'error');

      const monedaInput = prompt(
        `Moneda para el precio #${i + 1} ("CUP" o "USD"):`,
        actual.moneda
      );
      if (monedaInput === null) return;
      const moneda = monedaInput.toUpperCase() === 'USD' ? 'USD' : 'CUP';

      precios.push({ valor, moneda });
    }

    DB.updateProducto(id, { costo, precios });
    App.toast('Precios actualizados', 'success');
    render();
    window.Dashboard?.render();
  }

  // -------- Eliminar producto --------
  function eliminarProducto(id) {
    const prod = DB.data.productos.find(p => p.id === id);
    if (!prod) return;

    const ok = App.confirmar(`¿Eliminar el producto "${prod.nombre}"?`);
    if (!ok) return;

    DB.deleteProducto(id);
    App.toast('Producto eliminado', 'info');
    render();
    window.Dashboard?.render();
  }

  // -------- Render --------
  function render() {
    const tbody = $('#tabla-productos tbody');
    if (!tbody) return;

    if (!DB.data.puntoActivo) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty">Crea o activa un punto de venta primero</td></tr>`;
      return;
    }

    const productos = aplicarFiltroLista(DB.getProductos());

    if (!productos.length) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty">Sin productos${Object.values(filtros).some(v => v !== '' && v !== null) ? ' con esos filtros' : ''}</td></tr>`;
      return;
    }

    const ordenados = [...productos].sort((a, b) =>
      a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' })
    );

    tbody.innerHTML = ordenados.map(p => {
      // Imagen
      const imgHtml = p.imagen
        ? `<img src="${p.imagen}" alt="${App.escapeHtml(p.nombre)}" class="prod-thumb">`
        : `<div class="prod-thumb-placeholder">📦</div>`;

      // Precios
      const preciosHtml = (p.precios || []).map(pr => `
        <span class="precio-item">
          ${DB.moneyMoneda(pr.valor, pr.moneda)}
          <span class="moneda ${pr.moneda === 'USD' ? 'usd' : 'cup'}">${pr.moneda}</span>
        </span>
      `).join('');

      // Ganancia y margen (basado en el precio principal en CUP)
      const precioCUP = DB.getPrecioPrincipalCUP(p);
      const ganancia = precioCUP - p.costo;
      const margen = p.costo > 0 ? (ganancia / p.costo) * 100 : (precioCUP > 0 ? 100 : 0);

      const sinStock = p.stock === 0;
      const stockBajo = p.stock > 0 && p.stock <= 3;

      return `
        <tr>
          <td>${imgHtml}</td>
          <td>${App.escapeHtml(p.nombre)}</td>
          <td>${DB.money(p.costo)}</td>
          <td><div class="precios-lista">${preciosHtml}</div></td>
          <td class="${ganancia < 0 ? 'money-red' : 'money'}">${DB.money(ganancia)}</td>
          <td class="${margen < 0 ? 'money-red' : ''}">${margen.toFixed(1)}%</td>
          <td>
            <span style="${sinStock ? 'color:var(--danger);font-weight:700' : stockBajo ? 'color:var(--warning);font-weight:700' : ''}">
              ${p.stock}
            </span>
          </td>
          <td>
            <div style="display:flex;gap:4px;flex-wrap:wrap">
              <button class="btn btn-secondary btn-mini" data-stock="${p.id}" title="Editar stock">📦</button>
              <button class="btn btn-secondary btn-mini" data-precio="${p.id}" title="Editar precios">💲</button>
              <button class="btn btn-danger btn-mini" data-eliminar="${p.id}" title="Eliminar">🗑️</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-stock]').forEach(btn => {
      btn.addEventListener('click', () => editarStock(btn.dataset.stock));
    });
    tbody.querySelectorAll('[data-precio]').forEach(btn => {
      btn.addEventListener('click', () => editarPrecio(btn.dataset.precio));
    });
    tbody.querySelectorAll('[data-eliminar]').forEach(btn => {
      btn.addEventListener('click', () => eliminarProducto(btn.dataset.eliminar));
    });
  }

  return { init, render };
})();

window.Productos = Productos;