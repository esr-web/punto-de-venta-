/* ============================================================
   PUNTOS.JS - Puntos de venta + Dashboard
   ============================================================ */

const Puntos = (() => {
  const $ = (s) => document.querySelector(s);

  function init() {
    $('#form-punto')?.addEventListener('submit', onCrearPunto);
  }

  // -------- Crear punto --------
  function onCrearPunto(e) {
    e.preventDefault();
    const nombre = $('#punto-nombre').value.trim();
    const direccion = $('#punto-direccion').value.trim();
    const telefono = $('#punto-telefono').value.trim();

    if (!nombre) {
      App.toast('El nombre es obligatorio', 'error');
      return;
    }

    try {
      DB.addPunto({ nombre, direccion, telefono });
      App.toast(`Punto "${nombre}" creado`, 'success');
      $('#form-punto').reset();
      App.actualizarPuntoActivoLabel();
      render();
      window.Dashboard?.render();
    } catch (err) {
      App.toast(err.message || 'Error al crear punto', 'error');
    }
  }

  // -------- Activar punto --------
  function activarPunto(id) {
    DB.setPuntoActivo(id);
    App.actualizarPuntoActivoLabel();
    App.toast('Punto activo cambiado', 'success');
    render();
    window.Dashboard?.render();
  }

  // -------- Eliminar punto --------
  function eliminarPunto(id) {
    const punto = DB.getPuntos().find(p => p.id === id);
    if (!punto) return;

    const ok = App.confirmar(
      `¿Eliminar "${punto.nombre}"?\nSe borrarán sus productos, ventas y conteos asociados.`
    );
    if (!ok) return;

    DB.deletePunto(id);
    App.actualizarPuntoActivoLabel();
    App.toast('Punto eliminado', 'info');
    render();
    window.Dashboard?.render();
  }

  // -------- Render --------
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

      return `
        <div class="punto-card ${esActivo ? 'activo' : ''}">
          <h4>${App.escapeHtml(p.nombre)} ${esActivo ? '✅' : ''}</h4>
          ${p.direccion ? `<p>📍 ${App.escapeHtml(p.direccion)}</p>` : ''}
          ${p.telefono ? `<p>📞 ${App.escapeHtml(p.telefono)}</p>` : ''}
          <p>📦 ${numProd} productos · 🛒 ${numVentas} ventas</p>
          <div class="punto-actions">
            ${!esActivo
              ? `<button class="btn btn-primary btn-mini" data-activar="${p.id}">Activar</button>`
              : `<span class="badge-success">Activo</span>`}
            <button class="btn btn-danger btn-mini" data-eliminar="${p.id}">Eliminar</button>
          </div>
        </div>
      `;
    }).join('');

    // Listeners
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
   DASHBOARD (dentro de puntos.js)
   ============================================================ */

const Dashboard = (() => {
  const $ = (s) => document.querySelector(s);

  function init() {
    // Nada de momento
  }

  function render() {
    const hoyStr = DB.hoy();
    const puntoActivo = DB.data.puntoActivo;

    // Etiqueta de fecha
    const fechaEl = $('#dash-fecha-hoy');
    if (fechaEl) {
      fechaEl.textContent = new Date().toLocaleDateString('es-ES', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
      });
    }

    // Ventas y ganancias de hoy (solo punto activo)
    const ventasHoy = DB.data.ventas.filter(v =>
      v.puntoId === puntoActivo && v.fecha === hoyStr
    );
    const totalHoy = ventasHoy.reduce((s, v) => s + v.total, 0);
    const gananciaHoy = ventasHoy.reduce((s, v) => s + v.ganancia, 0);

    $('#stat-ventas-hoy').textContent = DB.money(totalHoy);
    $('#stat-ganancia-hoy').textContent = DB.money(gananciaHoy);

    // Productos
    const productos = DB.data.productos.filter(p => p.puntoId === puntoActivo);
    $('#stat-inventario').textContent = productos.length;

    // Puntos
    $('#stat-puntos').textContent = DB.data.puntos.length;

    // Últimas 5 ventas
    const tbody = $('#tabla-ultimas-ventas tbody');
    if (!tbody) return;

    const recientes = [...DB.data.ventas]
      .filter(v => v.puntoId === puntoActivo)
      .sort((a, b) => (b.creado || '').localeCompare(a.creado || ''))
      .slice(0, 5);

    if (!recientes.length) {
      tbody.innerHTML = `<tr><td colspan="4" class="empty">Sin ventas registradas</td></tr>`;
      return;
    }

    tbody.innerHTML = recientes.map(v => {
      const punto = DB.data.puntos.find(p => p.id === v.puntoId);
      const dep = DB.data.dependientes.find(d => d.id === v.dependienteId);
      return `
        <tr>
          <td>${DB.formatFecha(v.fecha)}</td>
          <td>${App.escapeHtml(punto?.nombre || '—')}</td>
          <td>${App.escapeHtml(dep?.nombre || '—')}</td>
          <td class="money">${DB.money(v.total)}</td>
        </tr>
      `;
    }).join('');
  }

  return { init, render };
})();

window.Dashboard = Dashboard;