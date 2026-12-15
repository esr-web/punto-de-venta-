/* ============================================================
   PRODUCTOS.JS - Productos con costo, venta CUP, venta USD,
   ganancia y filtros
   ============================================================ */

const Productos = (() => {
  const $ = (s) => document.querySelector(s);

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

    $('#btn-filtrar-productos')?.addEventListener('click', aplicarFiltros);
    $('#btn-limpiar-filtros-productos')?.addEventListener('click', limpiarFiltros);

    ['#filtro-producto-nombre', '#filtro-producto-pmin', '#filtro-producto-pmax', '#filtro-producto-cmin']
      .forEach(sel => {
        $(sel)?.addEventListener('keypress', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); aplicarFiltros(); }
        });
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
    const precioUSD = Number($('#prod-usd').value) || 0;
    const stock = Number($('#prod-stock').value);

    if (!nombre) return App.toast('Nombre requerido', 'error');
    if (isNaN(costo) || costo < 0) return App.toast('Costo inválido', 'error');
    if (isNaN(venta) || venta < 0) return App.toast('Precio de venta inválido', 'error');
    if (isNaN(stock) || stock < 0) return App.toast('Stock inválido', 'error');
    if (venta < costo) {
      const ok = App.confirmar('⚠️ El precio de venta es menor que el costo.\n¿Deseas continuar?');
      if (!ok) return;
    }

    try {
      DB.addProducto({ nombre, costo, venta, precioUSD, stock });
      App.toast(`Producto "${nombre}" agregado`, 'success');
      $('#form-producto').reset();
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
      if (filtros.pmin !== null && p.venta < filtros.pmin) return false;
      if (filtros.pmax !== null && p.venta > filtros.pmax) return false;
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

  // -------- Editar precios --------
  function editarPrecio(id) {
    const prod = DB.data.productos.find(p => p.id === id);
    if (!prod) return;

    const nuevoCosto = prompt(`Nuevo precio de COSTO para "${prod.nombre}":`, prod.costo);
    if (nuevoCosto === null) return;
    const costo = Number(nuevoCosto);
    if (isNaN(costo) || costo < 0) return App.toast('Costo inválido', 'error');

    const nuevoVenta = prompt(`Nuevo precio de VENTA (CUP) para "${prod.nombre}":`, prod.venta);
    if (nuevoVenta === null) return;
    const venta = Number(nuevoVenta);
    if (isNaN(venta) || venta < 0) return App.toast('Precio de venta inválido', 'error');

    const nuevoUSD = prompt(`Nuevo precio de VENTA (USD) para "${prod.nombre}":`, prod.precioUSD || 0);
    if (nuevoUSD === null) return;
    const precioUSD = Number(nuevoUSD);
    if (isNaN(precioUSD) || precioUSD < 0) return App.toast('Precio USD inválido', 'error');

    DB.updateProducto(id, { costo, venta, precioUSD });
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
      const ganancia = p.venta - p.costo;
      const margen = p.costo > 0 ? (ganancia / p.costo) * 100 : (p.venta > 0 ? 100 : 0);
      const sinStock = p.stock === 0;
      const stockBajo = p.stock > 0 && p.stock <= 3;
      const usdText = p.precioUSD > 0 ? DB.usd(p.precioUSD) : '—';

      return `
        <tr>
          <td>${App.escapeHtml(p.nombre)}</td>
          <td>${DB.money(p.costo)}</td>
          <td>${DB.money(p.venta)}</td>
          <td>${usdText}</td>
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