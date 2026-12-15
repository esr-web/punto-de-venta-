/* ============================================================
   PUNTOS.JS - Puntos de venta + Dashboard
   ============================================================ */

const Puntos = (() => {
  const $ = (s) => document.querySelector(s);

  function init() {
    $('#form-punto')?.addEventListener('submit', onCrearPunto);
  }

  function onCrearPunto(e) {
    e.preventDefault();
    const nombre = $('#punto-nombre').value.trim();
    const direccion = $('#punto-direccion').value.trim();
    const telefono = $('#punto-telefono').value.trim();

    if (!nombre) return App.toast('El nombre es obligatorio', 'error');

    try {
      DB.addPunto({ nombre, direccion, telefono });
      App.toast(`Punto "${nombre}" creado`, 'success');
      $('#form-punto').reset();
      App.actualizarSelectorPunto();
      App.refrescarTodo();
    } catch (err) {
      App.toast(err.message || 'Error al crear punto', 'error');
    }
  }

  function activarPunto(id) {
    DB.setPuntoActivo(id);
    App.toast('Punto activo cambiado', 'success');
    App.actualizarSelectorPunto();
    App.refrescarTodo();
  }

  function eliminarPunto(id) {
    const punto = DB.getPuntos().find(p => p.id === id);
    if (!punto) return;

    const ok = App.confirmar(
      `¿Eliminar "${punto.nombre}"?\nSe borrarán sus productos, ventas, dependientes y conteos asociados.`
    );
    if (!ok) return;

    DB.deletePunto(id);
    App.toast('Punto eliminado', 'info');
    App.actualizarSelectorPunto();
    App.refrescarTodo();
  }

  function render() {
    const lista = $('#lista-puntos');
    if (!lista) return;

    const puntos = DB.getPuntos();
    const activoId = DB.data.puntoActivo;

    if (!puntos.length) {
      lista.innerHTML = `<p class="empty">Aún no hay puntos de venta. Crea uno arriba ☝️</p>`;
      return;
    }

    lista.innerHTML = puntos.map(p => {
      const esActivo = p.id === activoId;
      const numProd = DB.data.productos.filter(x => x.puntoId === p.id).length;
      const numVentas = DB.data.ventas.filter(x => x.puntoId === p.id).length;
      const numDeps = DB.data.dependientes.filter(x => x.puntoId === p.id).length;

      return `
        <div class="punto-card ${esActivo ? 'activo' : ''}">
          <h4>${App.escapeHtml(p.nombre)} ${esActivo ? '✅' : ''}</h4>
          ${p.direccion ? `<p>📍 ${App.escapeHtml(p.direccion)}</p>` : ''}
          ${p.telefono ? `<p>📞 ${App.escapeHtml(p.telefono)}</p>` : ''}
          <p>📦 ${numProd} productos · 🛒 ${numVentas} ventas · 👤 ${numDeps} depend.</p>
          <div class="punto-actions">
            ${!esActivo
              ? `<button class="btn btn-primary btn-mini" data-activar="${p.id}">Activar</button>`
              : `<span class="badge-success">Activo</span>`}
            <button class="btn btn-danger btn-mini" data-eliminar="${p.id}">Eliminar</button>
          </div>
        </div>
      `;
    }).join('');

    lista.querySelectorAll('[data-activar]').forEach(btn => {
      btn.addEventListener('click', () => activarPunto(btn.dataset.activar));
    });
    lista.querySelectorAll('[data-eliminar]').forEach(btn => {
      btn.addEventListener('click', () => eliminarPunto(btn.dataset.eliminar));
    });
  }

  return { init, render };
})();

window.Puntos = Puntos;

/* ============================================================
   DASHBOARD
   ============================================================ */

const Dashboard = (() => {
  const $ = (s) => document.querySelector(s);

  function init() {}

  function render() {
    const hoyStr = DB.hoy();
    const puntoActivo = DB.data.puntoActivo;

    const fechaEl = $('#dash-fecha-hoy');
    if (fechaEl) {
      fechaEl.textContent = new Date().toLocaleDateString('es-ES', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
      });
    }

    // Ventas del día (punto activo)
    const ventasHoy = DB.data.ventas.filter(v =>
      v.puntoId === puntoActivo && v.fecha === hoyStr
    );
    const totalHoy = ventasHoy.reduce((s, v) => s + v.total, 0);
    const gananciaHoy = ventasHoy.reduce((s, v) => s + v.ganancia, 0);

    $('#stat-ventas-hoy').textContent = DB.money(totalHoy);
    $('#stat-ganancia-hoy').textContent = DB.money(gananciaHoy);

    const productos = DB.data.productos.filter(p => p.puntoId === puntoActivo);
    $('#stat-inventario').textContent = productos.length;

    $('#stat-puntos').textContent = DB.data.puntos.length;

    const tbody = $('#tabla-ultimas-ventas tbody');
    if (!tbody) return;

    const recientes = [...DB.data.ventas]
      .filter(v => v.puntoId === puntoActivo)
      .sort((a, b) => (b.numero || 0) - (a.numero || 0))
      .slice(0, 5);

    if (!recientes.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty">Sin ventas registradas</td></tr>`;
      return;
    }

    tbody.innerHTML = recientes.map(v => {
      const dep = DB.data.dependientes.find(d => d.id === v.dependienteId);
      return `
        <tr>
          <td><strong style="color:var(--primary)">#${v.numero}</strong></td>
          <td>${DB.formatFecha(v.fecha)}</td>
          <td>${App.escapeHtml(DB.data.puntos.find(p => p.id === v.puntoId)?.nombre || '—')}</td>
          <td>${App.escapeHtml(dep?.nombre || '—')}</td>
          <td class="money">${DB.money(v.total)}</td>
        </tr>
      `;
    }).join('');
  }

  return { init, render };
})();

window.Dashboard = Dashboard;