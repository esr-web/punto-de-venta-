/* ============================================================
   VENTAS.JS - Nueva venta (lista con imagen, selector de precio,
   cantidad con −/+) + Registro en tarjetas cuadradas
   ============================================================ */

/* ============================================================
   MÓDULO: Ventas (carrito)
   ============================================================ */
const Ventas = (() => {
  const $ = (s) => document.querySelector(s);

  // Carrito: [{ productoId, cantidad, precioIdx }]
  // precioIdx = índice dentro de prod.precios
  let carrito = [];

  function init() {
    $('#btn-confirmar-venta')?.addEventListener('click', confirmarVenta);

    const lista = $('#ventas-productos-lista');
    if (lista) {
      lista.addEventListener('click', onListaClick);
      lista.addEventListener('input', onListaInput);
      lista.addEventListener('change', onListaChange);
    }

    const fechaInput = $('#venta-fecha');
    if (fechaInput) fechaInput.value = DB.hoy();
  }

  // -------- Click delegado --------
  function onListaClick(e) {
    const btnMas = e.target.closest('[data-mas]');
    const btnMenos = e.target.closest('[data-menos]');

    if (btnMas) cambiarCantidad(btnMas.dataset.mas, +1);
    else if (btnMenos) cambiarCantidad(btnMenos.dataset.menos, -1);
  }

  // -------- Input directo de cantidad --------
  function onListaInput(e) {
    const input = e.target.closest('[data-cant-input]');
    if (!input) return;
    let val = parseInt(input.value, 10);
    if (isNaN(val) || val < 0) val = 0;
    setCantidad(input.dataset.cantInput, val);
  }

  // -------- Change del selector de precio --------
  function onListaChange(e) {
    const sel = e.target.closest('[data-precio-select]');
    if (!sel) return;
    const id = sel.dataset.precioSelect;
    const idx = parseInt(sel.value, 10);
    setPrecioIdx(id, idx);
  }

  // -------- Helpers --------
  function getItem(id) {
    return carrito.find(it => it.productoId === id);
  }

  function setPrecioIdx(id, idx) {
    const prod = DB.data.productos.find(p => p.id === id);
    if (!prod) return;

    const item = getItem(id);
    if (item) {
      item.precioIdx = idx;
    } else {
      // Si no está en carrito, solo actualizamos el selector visual (no se agrega)
      // Guardamos el índice "temporal" para cuando se agregue
      tempPrecioIdx[id] = idx;
    }
    renderCarrito();
  }

  // Guarda elección de precio aunque el producto no esté en el carrito
  const tempPrecioIdx = {};

  function setCantidad(id, cant) {
    const prod = DB.data.productos.find(p => p.id === id);
    if (!prod) return;

    if (cant > prod.stock) {
      cant = prod.stock;
      App.toast(`Stock máximo: ${prod.stock}`, 'error');
    }

    if (cant <= 0) {
      carrito = carrito.filter(it => it.productoId !== id);
    } else {
      const item = getItem(id);
      if (item) {
        item.cantidad = cant;
      } else {
        // Nuevo item → usar el precio seleccionado en el selector (o el primero)
        const precioIdx = tempPrecioIdx[id] !== undefined
          ? tempPrecioIdx[id]
          : 0;
        carrito.push({ productoId: id, cantidad: cant, precioIdx });
      }
    }

    refrescarUILista(id);
    renderCarrito();
  }

  function cambiarCantidad(id, delta) {
    const item = getItem(id);
    const actual = item ? item.cantidad : 0;
    setCantidad(id, actual + delta);
  }

  function refrescarUILista(id) {
    const card = document.querySelector(`.venta-producto-card[data-card-id="${id}"]`);
    if (!card) return;

    const item = getItem(id);
    const cant = item ? item.cantidad : 0;

    const input = card.querySelector('[data-cant-input]');
    if (input && document.activeElement !== input) {
      input.value = cant;
    }

    card.classList.toggle('en-carrito', cant > 0);
  }

  // -------- Confirmar venta --------
  function confirmarVenta() {
    if (!carrito.length) return App.toast('El carrito está vacío', 'error');

    const depId = $('#venta-dependiente')?.value || null;
    const fecha = $('#venta-fecha')?.value || DB.hoy();

    const items = carrito.map(it => {
      const prod = DB.data.productos.find(p => p.id === it.productoId);
      if (!prod) return null;
      const precioSel = prod.precios[it.precioIdx] || prod.precios[0] || { valor: 0, moneda: 'CUP' };
      return {
        productoId: it.productoId,
        cantidad: it.cantidad,
        precioVenta: precioSel.valor,
        moneda: precioSel.moneda
      };
    }).filter(Boolean);

    // Calcular total
    const total = items.reduce((s, it) => s + it.precioVenta * it.cantidad, 0);

    const ok = App.confirmar(
      `¿Confirmar venta por ${DB.money(total)}?\nSe descontará del inventario.`
    );
    if (!ok) return;

    try {
      const venta = DB.addVenta({ fecha, dependienteId: depId, items });
      App.toast(`Venta #${venta.numero} registrada: ${DB.money(venta.total)}`, 'success');

      carrito = [];
      Object.keys(tempPrecioIdx).forEach(k => delete tempPrecioIdx[k]);
      render();
      window.Dashboard?.render();
      window.Productos?.render();
      window.Registro?.render();
    } catch (err) {
      App.toast(err.message || 'Error al registrar venta', 'error');
    }
  }

  // -------- Render selectores --------
  function renderSelectores() {
    const selDep = $('#venta-dependiente');
    if (selDep) {
      const deps = DB.getDependientes();
      const valActual = selDep.value;
      selDep.innerHTML = `<option value="">— Sin dependiente —</option>` +
        deps.map(d => `<option value="${d.id}">${App.escapeHtml(d.nombre)}</option>`).join('');
      if (valActual && deps.some(d => d.id === valActual)) selDep.value = valActual;
    }
  }

  // -------- Render lista de productos --------
  function renderListaProductos() {
    const cont = $('#ventas-productos-lista');
    if (!cont) return;

    if (!DB.data.puntoActivo) {
      cont.innerHTML = `<p class="empty">Activa un punto de venta</p>`;
      return;
    }

    const prods = DB.getProductos().filter(p => p.stock > 0);

    if (!prods.length) {
      cont.innerHTML = `<p class="empty">Sin productos con stock</p>`;
      return;
    }

    const ordenados = [...prods].sort((a, b) =>
      a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' })
    );

    cont.innerHTML = ordenados.map(p => {
      const item = getItem(p.id);
      const cant = item ? item.cantidad : 0;
      const enCarrito = cant > 0;

      // Precio seleccionado
      let precioIdx = 0;
      if (item) precioIdx = item.precioIdx;
      else if (tempPrecioIdx[p.id] !== undefined) precioIdx = tempPrecioIdx[p.id];

      const precios = p.precios || [];
      const precioSel = precios[precioIdx] || precios[0] || { valor: 0, moneda: 'CUP' };

      // Imagen
      const imgHtml = p.imagen
        ? `<img src="${p.imagen}" alt="${App.escapeHtml(p.nombre)}">`
        : `<div class="vp-imagen-placeholder">📦</div>`;

      // Opciones del selector de precio
      const opcionesPrecio = precios.map((pr, i) => `
        <option value="${i}" ${i === precioIdx ? 'selected' : ''}>
          ${DB.moneyMoneda(pr.valor, pr.moneda)} (${pr.moneda})
        </option>
      `).join('');

      return `
        <div class="venta-producto-card ${enCarrito ? 'en-carrito' : ''}" data-card-id="${p.id}">
          <div class="vp-imagen">${imgHtml}</div>
          <div class="vp-info">
            <div class="vp-nombre">${App.escapeHtml(p.nombre)}</div>
            ${precios.length > 1
              ? `<select class="vp-precio-select" data-precio-select="${p.id}">${opcionesPrecio}</select>`
              : `<div class="vp-precio-select" style="display:flex;align-items:center;padding:6px 8px;cursor:default">${DB.moneyMoneda(precioSel.valor, precioSel.moneda)}</div>`
            }
            <div class="vp-stock">Stock: ${p.stock}</div>
            <div class="vp-controls">
              <button type="button" data-menos="${p.id}" aria-label="Restar">−</button>
              <input type="number" min="0" max="${p.stock}" value="${cant}" data-cant-input="${p.id}" inputmode="numeric">
              <button type="button" data-mas="${p.id}" aria-label="Sumar">+</button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  // -------- Render carrito --------
  function renderCarrito() {
    const tbody = $('#tabla-carrito tbody');
    if (!tbody) return;

    if (!carrito.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty">Carrito vacío</td></tr>`;
    } else {
      tbody.innerHTML = carrito.map(it => {
        const prod = DB.data.productos.find(p => p.id === it.productoId);
        if (!prod) return '';
        const precioSel = prod.precios[it.precioIdx] || prod.precios[0] || { valor: 0, moneda: 'CUP' };
        const subtotal = precioSel.valor * it.cantidad;
        return `
          <tr>
            <td>${App.escapeHtml(prod.nombre)}</td>
            <td>${DB.moneyMoneda(precioSel.valor, precioSel.moneda)}</td>
            <td>${it.cantidad}</td>
            <td class="money">${DB.money(subtotal)}</td>
            <td>
              <button class="btn btn-danger btn-mini" data-quitar="${it.productoId}">🗑️</button>
            </td>
          </tr>
        `;
      }).join('');
    }

    // Totales
    const total = carrito.reduce((s, it) => {
      const prod = DB.data.productos.find(p => p.id === it.productoId);
      if (!prod) return s;
      const precioSel = prod.precios[it.precioIdx] || prod.precios[0] || { valor: 0, moneda: 'CUP' };
      return s + precioSel.valor * it.cantidad;
    }, 0);

    const ganancia = carrito.reduce((s, it) => {
      const prod = DB.data.productos.find(p => p.id === it.productoId);
      if (!prod) return s;
      const precioSel = prod.precios[it.precioIdx] || prod.precios[0] || { valor: 0, moneda: 'CUP' };
      return s + (precioSel.valor - prod.costo) * it.cantidad;
    }, 0);

    const totalEl = $('#venta-total');
    const ganEl = $('#venta-ganancia');
    if (totalEl) totalEl.textContent = DB.money(total);
    if (ganEl) ganEl.textContent = DB.money(ganancia);

    tbody.querySelectorAll('[data-quitar]').forEach(b =>
      b.addEventListener('click', () => setCantidad(b.dataset.quitar, 0))
    );
  }

  // -------- Render principal --------
  function render() {
    renderSelectores();
    renderListaProductos();
    renderCarrito();

    const f = $('#venta-fecha');
    if (f && !f.value) f.value = DB.hoy();
  }

  return { init, render };
})();

window.Ventas = Ventas;


/* ============================================================
   MÓDULO: Registro de ventas (tarjetas + resumen)
   ============================================================ */
const Registro = (() => {
  const $ = (s) => document.querySelector(s);

  let filtros = {
    desde: '',
    hasta: '',
    dependiente: '',
    producto: '',
    totalMin: null,
    totalMax: null
  };

  function init() {
    $('#btn-filtrar-registro')?.addEventListener('click', aplicarFiltros);
    $('#btn-limpiar-registro')?.addEventListener('click', limpiarFiltros);

    ['#reg-fecha-desde', '#reg-fecha-hasta', '#reg-dependiente', '#reg-producto', '#reg-total-min', '#reg-total-max']
      .forEach(sel => {
        $(sel)?.addEventListener('keypress', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); aplicarFiltros(); }
        });
      });
  }

  function aplicarFiltros() {
    filtros.desde = $('#reg-fecha-desde')?.value || '';
    filtros.hasta = $('#reg-fecha-hasta')?.value || '';
    filtros.dependiente = $('#reg-dependiente')?.value || '';
    filtros.producto = ($('#reg-producto')?.value || '').trim().toLowerCase();
    filtros.totalMin = $('#reg-total-min')?.value !== '' ? Number($('#reg-total-min').value) : null;
    filtros.totalMax = $('#reg-total-max')?.value !== '' ? Number($('#reg-total-max').value) : null;
    render();
  }

  function limpiarFiltros() {
    filtros = { desde: '', hasta: '', dependiente: '', producto: '', totalMin: null, totalMax: null };
    ['#reg-fecha-desde', '#reg-fecha-hasta', '#reg-dependiente', '#reg-producto', '#reg-total-min', '#reg-total-max']
      .forEach(sel => { const el = $(sel); if (el) el.value = ''; });
    render();
  }

  function filtrarVentas(ventas) {
    return ventas.filter(v => {
      if (filtros.desde && v.fecha < filtros.desde) return false;
      if (filtros.hasta && v.fecha > filtros.hasta) return false;
      if (filtros.dependiente && v.dependienteId !== filtros.dependiente) return false;
      if (filtros.totalMin !== null && v.total < filtros.totalMin) return false;
      if (filtros.totalMax !== null && v.total > filtros.totalMax) return false;
      if (filtros.producto) {
        const tiene = v.items.some(it => it.nombre.toLowerCase().includes(filtros.producto));
        if (!tiene) return false;
      }
      return true;
    });
  }

  function eliminarVenta(ventaId) {
    const ok = App.confirmar('¿Eliminar esta venta?\nEl stock se devolverá al inventario.');
    if (!ok) return;

    DB.deleteVenta(ventaId);
    App.toast('Venta eliminada, stock devuelto', 'info');
    render();
    window.Dashboard?.render();
    window.Productos?.render();
    window.Ventas?.render();
  }

  // -------- Render tarjeta de venta --------
  function renderCard(v) {
    const dep = DB.data.dependientes.find(d => d.id === v.dependienteId);
    const punto = DB.data.puntos.find(p => p.id === v.puntoId);
    const totalItems = v.items.reduce((s, it) => s + it.cantidad, 0);

    const itemsHtml = v.items.map(it => `
      <div class="rc-item">
        <span class="rc-item-nombre">${App.escapeHtml(it.nombre)}</span>
        <span class="rc-item-cant">× ${it.cantidad}</span>
        <span class="rc-item-precio">${DB.moneyMoneda(it.precioVenta, it.moneda || 'CUP')}</span>
      </div>
    `).join('');

    return `
      <div class="registro-card" data-venta-id="${v.id}">
        <div class="rc-header">
          <span class="rc-venta-num">Venta #${v.numero}</span>
          <span class="rc-hora">${DB.formatHora(v.creado)}</span>
        </div>
        <div class="rc-info">
          <span>📅 <strong>${DB.formatFecha(v.fecha)}</strong></span>
          <span>🏬 <strong>${App.escapeHtml(punto?.nombre || '—')}</strong></span>
          <span>👤 <strong>${App.escapeHtml(dep?.nombre || 'Sin dependiente')}</strong></span>
        </div>
        <div class="rc-items">
          ${itemsHtml || '<span class="empty">Sin items</span>'}
        </div>
        <div class="rc-totales">
          <span class="rc-total">${DB.money(v.total)}</span>
          <span class="rc-ganancia">Ganancia: <strong>${DB.money(v.ganancia)}</strong></span>
        </div>
        <div class="rc-actions">
          <span style="font-size:0.75rem;color:var(--text-muted);align-self:center">${totalItems} items</span>
          <button class="btn btn-danger btn-mini" data-eliminar="${v.id}" title="Eliminar">🗑️</button>
        </div>
      </div>
    `;
  }

  function render() {
    const selDep = $('#reg-dependiente');
    if (selDep) {
      const deps = DB.getDependientes();
      const valActual = selDep.value;
      selDep.innerHTML = `<option value="">Todos los dependientes</option>` +
        deps.map(d => `<option value="${d.id}">${App.escapeHtml(d.nombre)}</option>`).join('');
      if (valActual && deps.some(d => d.id === valActual)) selDep.value = valActual;
    }

    const cont = $('#registro-cards');
    if (!cont) return;

    if (!DB.data.puntoActivo) {
      cont.innerHTML = `<p class="empty">Activa un punto de venta</p>`;
      actualizarResumen([], 0, 0);
      return;
    }

    const ventas = filtrarVentas(DB.getVentas())
      .sort((a, b) => (b.numero || 0) - (a.numero || 0));  // orden descendente por número

    if (!ventas.length) {
      cont.innerHTML = `<p class="empty">Sin ventas${Object.values(filtros).some(v => v) ? ' con esos filtros' : ''}</p>`;
      actualizarResumen([], 0, 0);
      return;
    }

    cont.innerHTML = ventas.map(renderCard).join('');

    const total = ventas.reduce((s, v) => s + v.total, 0);
    const ganancia = ventas.reduce((s, v) => s + v.ganancia, 0);
    actualizarResumen(ventas, total, ganancia);

    cont.querySelectorAll('[data-eliminar]').forEach(b =>
      b.addEventListener('click', () => eliminarVenta(b.dataset.eliminar))
    );
  }

  function actualizarResumen(ventas, total, ganancia) {
    const countEl = $('#registro-resumen-count');
    const totEl = $('#registro-total');
    const ganEl = $('#registro-ganancia');

    if (countEl) countEl.textContent = ventas.length;
    if (totEl) totEl.textContent = DB.money(total);
    if (ganEl) ganEl.textContent = DB.money(ganancia);
  }

  return { init, render };
})();

window.Registro = Registro;