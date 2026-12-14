/* ============================================================
   VENTAS.JS - Nueva venta (carrito) + Registro con filtros
   ============================================================ */

/* ============================================================
   MÓDULO: Ventas (carrito)
   ============================================================ */
const Ventas = (() => {
  const $ = (s) => document.querySelector(s);

  // Carrito en memoria
  let carrito = [];

  function init() {
    // Formulario
    $('#btn-agregar-a-venta')?.addEventListener('click', agregarAlCarrito);
    $('#btn-confirmar-venta')?.addEventListener('click', confirmarVenta);

    // Enter en cantidad agrega
    $('#venta-cantidad')?.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); agregarAlCarrito(); }
    });

    // Fecha por defecto
    const fechaInput = $('#venta-fecha');
    if (fechaInput) fechaInput.value = DB.hoy();
  }

  // -------- Agregar al carrito --------
  function agregarAlCarrito() {
    if (!DB.data.puntoActivo) {
      return App.toast('Primero activa un punto de venta', 'error');
    }

    const select = $('#venta-producto-select');
    const cantInput = $('#venta-cantidad');
    if (!select || !cantInput) return;

    const prodId = select.value;
    const cant = Number(cantInput.value) || 0;

    if (!prodId) return App.toast('Selecciona un producto', 'error');
    if (cant <= 0) return App.toast('Cantidad inválida', 'error');

    const prod = DB.data.productos.find(p => p.id === prodId);
    if (!prod) return App.toast('Producto no encontrado', 'error');

    // Sumar si ya está en el carrito
    const existente = carrito.find(it => it.productoId === prodId);
    const cantTotal = (existente ? existente.cantidad : 0) + cant;

    if (prod.stock < cantTotal) {
      return App.toast(`Stock insuficiente. Disponible: ${prod.stock}`, 'error');
    }

    if (existente) {
      existente.cantidad = cantTotal;
    } else {
      carrito.push({
        productoId: prod.id,
        nombre: prod.nombre,
        cantidad: cant,
        precioVenta: prod.venta,
        precioCosto: prod.costo
      });
    }

    cantInput.value = 1;
    renderCarrito();
    App.toast(`${prod.nombre} agregado`, 'success');
  }

  // -------- Quitar del carrito --------
  function quitarDelCarrito(prodId) {
    carrito = carrito.filter(it => it.productoId !== prodId);
    renderCarrito();
  }

  // -------- Modificar cantidad en carrito --------
  function cambiarCantidad(prodId, delta) {
    const item = carrito.find(it => it.productoId === prodId);
    if (!item) return;

    const prod = DB.data.productos.find(p => p.id === prodId);
    const nueva = item.cantidad + delta;

    if (nueva <= 0) {
      quitarDelCarrito(prodId);
      return;
    }
    if (prod && prod.stock < nueva) {
      return App.toast(`Stock insuficiente. Disponible: ${prod.stock}`, 'error');
    }

    item.cantidad = nueva;
    renderCarrito();
  }

  // -------- Confirmar venta --------
  function confirmarVenta() {
    if (!carrito.length) return App.toast('El carrito está vacío', 'error');

    const depId = $('#venta-dependiente')?.value || null;
    const fecha = $('#venta-fecha')?.value || DB.hoy();

    const total = carrito.reduce((s, it) => s + it.precioVenta * it.cantidad, 0);
    const ok = App.confirmar(
      `¿Confirmar venta por ${DB.money(total)}?\nSe descontará del inventario.`
    );
    if (!ok) return;

    try {
      const venta = DB.addVenta({ fecha, dependienteId: depId, items: carrito });
      App.toast(`Venta registrada: ${DB.money(venta.total)}`, 'success');

      // Limpiar carrito
      carrito = [];
      renderCarrito();
      render();

      // Refrescar otras vistas
      window.Dashboard?.render();
      window.Productos?.render();
      window.Registro?.render();
    } catch (err) {
      App.toast(err.message || 'Error al registrar venta', 'error');
    }
  }

  // -------- Render carrito --------
  function renderCarrito() {
    const tbody = $('#tabla-carrito tbody');
    if (!tbody) return;

    if (!carrito.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty">Carrito vacío</td></tr>`;
    } else {
      tbody.innerHTML = carrito.map(it => {
        const subtotal = it.precioVenta * it.cantidad;
        return `
          <tr>
            <td>${App.escapeHtml(it.nombre)}</td>
            <td>
              <div style="display:flex;align-items:center;gap:4px">
                <button class="btn btn-secondary btn-mini" data-menos="${it.productoId}">−</button>
                <span style="min-width:24px;text-align:center;font-weight:600">${it.cantidad}</span>
                <button class="btn btn-secondary btn-mini" data-mas="${it.productoId}">+</button>
              </div>
            </td>
            <td>${DB.money(it.precioVenta)}</td>
            <td class="money">${DB.money(subtotal)}</td>
            <td>
              <button class="btn btn-danger btn-mini" data-quitar="${it.productoId}">🗑️</button>
            </td>
          </tr>
        `;
      }).join('');
    }

    // Totales
    const total = carrito.reduce((s, it) => s + it.precioVenta * it.cantidad, 0);
    const ganancia = carrito.reduce(
      (s, it) => s + (it.precioVenta - it.precioCosto) * it.cantidad, 0
    );
    const totalEl = $('#venta-total');
    const ganEl = $('#venta-ganancia');
    if (totalEl) totalEl.textContent = DB.money(total);
    if (ganEl) ganEl.textContent = DB.money(ganancia);

    // Listeners del carrito
    tbody.querySelectorAll('[data-menos]').forEach(b =>
      b.addEventListener('click', () => cambiarCantidad(b.dataset.menos, -1))
    );
    tbody.querySelectorAll('[data-mas]').forEach(b =>
      b.addEventListener('click', () => cambiarCantidad(b.dataset.mas, 1))
    );
    tbody.querySelectorAll('[data-quitar]').forEach(b =>
      b.addEventListener('click', () => quitarDelCarrito(b.dataset.quitar))
    );
  }

  // -------- Render selectores --------
  function renderSelectores() {
    // Dependientes
    const selDep = $('#venta-dependiente');
    if (selDep) {
      const deps = DB.getDependientes();
      selDep.innerHTML = `<option value="">— Sin dependiente —</option>` +
        deps.map(d => `<option value="${d.id}">${App.escapeHtml(d.nombre)}</option>`).join('');
    }

    // Productos con stock
    const selProd = $('#venta-producto-select');
    if (selProd) {
      const prods = DB.getProductos().filter(p => p.stock > 0);
      if (!prods.length) {
        selProd.innerHTML = `<option value="">— No hay productos con stock —</option>`;
      } else {
        selProd.innerHTML = prods
          .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
          .map(p => `<option value="${p.id}">${App.escapeHtml(p.nombre)} — ${DB.money(p.venta)} (stock: ${p.stock})</option>`)
          .join('');
      }
    }
  }

  // -------- Render principal --------
  function render() {
    renderSelectores();
    renderCarrito();

    // Fecha por defecto si está vacía
    const f = $('#venta-fecha');
    if (f && !f.value) f.value = DB.hoy();
  }

  return { init, render };
})();

window.Ventas = Ventas;


/* ============================================================
   MÓDULO: Registro de ventas con filtros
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
    $('#cerrar-modal-detalle')?.addEventListener('click', cerrarModal);

    // Cerrar modal al tocar fondo
    $('#modal-detalle')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-detalle') cerrarModal();
    });

    // Enter en campos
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

  function verDetalle(ventaId) {
    const venta = DB.data.ventas.find(v => v.id === ventaId);
    if (!venta) return;

    const dep = DB.data.dependientes.find(d => d.id === venta.dependienteId);
    const punto = DB.data.puntos.find(p => p.id === venta.puntoId);

    const html = `
      <p><strong>Fecha:</strong> ${DB.formatFecha(venta.fecha)}</p>
      <p><strong>Punto:</strong> ${App.escapeHtml(punto?.nombre || '—')}</p>
      <p><strong>Dependiente:</strong> ${App.escapeHtml(dep?.nombre || '—')}</p>
      <hr style="border-color:var(--border);margin:14px 0">
      <table class="tabla" style="min-width:0">
        <thead>
          <tr><th>Producto</th><th>Cant.</th><th>P. Venta</th><th>Subtotal</th></tr>
        </thead>
        <tbody>
          ${venta.items.map(it => `
            <tr>
              <td>${App.escapeHtml(it.nombre)}</td>
              <td>${it.cantidad}</td>
              <td>${DB.money(it.precioVenta)}</td>
              <td class="money">${DB.money(it.subtotal)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      <div class="totales-venta">
        <div>Total: <strong>${DB.money(venta.total)}</strong></div>
        <div>Ganancia: <strong>${DB.money(venta.ganancia)}</strong></div>
      </div>
    `;

    $('#detalle-venta-contenido').innerHTML = html;
    $('#modal-detalle').classList.add('active');
  }

  function cerrarModal() {
    $('#modal-detalle')?.classList.remove('active');
  }

  function eliminarVenta(ventaId) {
    const ok = App.confirmar('¿Eliminar esta venta?\nEl stock se devolverá al inventario.');
    if (!ok) return;

    DB.deleteVenta(ventaId);
    App.toast('Venta eliminada, stock devuelto', 'info');
    render();
    window.Dashboard?.render();
    window.Productos?.render();
  }

  function render() {
    // Actualizar select de dependientes
    const selDep = $('#reg-dependiente');
    if (selDep) {
      const deps = DB.getDependientes();
      const valActual = selDep.value;
      selDep.innerHTML = `<option value="">Todos los dependientes</option>` +
        deps.map(d => `<option value="${d.id}">${App.escapeHtml(d.nombre)}</option>`).join('');
      if (valActual && deps.some(d => d.id === valActual)) selDep.value = valActual;
    }

    const tbody = $('#tabla-registro tbody');
    if (!tbody) return;

    if (!DB.data.puntoActivo) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty">Activa un punto de venta</td></tr>`;
      return;
    }

    const ventas = filtrarVentas(DB.getVentas())
      .sort((a, b) => {
        // Ordenar por fecha descendente, luego por creado descendente
        if (b.fecha !== a.fecha) return b.fecha.localeCompare(a.fecha);
        return (b.creado || '').localeCompare(a.creado || '');
      });

    if (!ventas.length) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty">Sin ventas${Object.values(filtros).some(v => v) ? ' con esos filtros' : ''}</td></tr>`;
    } else {
      tbody.innerHTML = ventas.map(v => {
        const dep = DB.data.dependientes.find(d => d.id === v.dependienteId);
        const totalItems = v.items.reduce((s, it) => s + it.cantidad, 0);
        return `
          <tr>
            <td><small>${v.id.slice(-6)}</small></td>
            <td>${DB.formatFecha(v.fecha)}</td>
            <td>${App.escapeHtml(DB.data.puntos.find(p => p.id === v.puntoId)?.nombre || '—')}</td>
            <td>${App.escapeHtml(dep?.nombre || '—')}</td>
            <td>${totalItems}</td>
            <td class="money">${DB.money(v.total)}</td>
            <td class="money">${DB.money(v.ganancia)}</td>
            <td>
              <div style="display:flex;gap:4px">
                <button class="btn btn-secondary btn-mini" data-ver="${v.id}" title="Ver detalle">👁️</button>
                <button class="btn btn-danger btn-mini" data-eliminar="${v.id}" title="Eliminar">🗑️</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');
    }

    // Totales
    const total = ventas.reduce((s, v) => s + v.total, 0);
    const ganancia = ventas.reduce((s, v) => s + v.ganancia, 0);
    const totEl = $('#registro-total');
    const ganEl = $('#registro-ganancia');
    if (totEl) totEl.textContent = DB.money(total);
    if (ganEl) ganEl.textContent = DB.money(ganancia);

    // Listeners
    tbody.querySelectorAll('[data-ver]').forEach(b =>
      b.addEventListener('click', () => verDetalle(b.dataset.ver))
    );
    tbody.querySelectorAll('[data-eliminar]').forEach(b =>
      b.addEventListener('click', () => eliminarVenta(b.dataset.eliminar))
    );
  }

  return { init, render };
})();

window.Registro = Registro;