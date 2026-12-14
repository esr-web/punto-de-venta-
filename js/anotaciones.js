/* ============================================================
   ANOTACIONES.JS - Agenda de notas con marcar/completar
   ============================================================ */

const Anotaciones = (() => {
  const $ = (s) => document.querySelector(s);

  function init() {
    $('#form-anotacion')?.addEventListener('submit', onAgregarAnotacion);
  }

  // -------- Agregar anotación --------
  function onAgregarAnotacion(e) {
    e.preventDefault();

    const titulo = $('#nota-titulo').value.trim();
    const descripcion = $('#nota-descripcion').value.trim();

    if (!titulo) return App.toast('El título es obligatorio', 'error');

    try {
      DB.addAnotacion({ titulo, descripcion });
      App.toast('Anotación agregada', 'success');
      $('#form-anotacion').reset();
      render();
    } catch (err) {
      App.toast(err.message || 'Error al agregar anotación', 'error');
    }
  }

  // -------- Marcar/desmarcar --------
  function toggleCompletada(id) {
    const nota = DB.toggleAnotacion(id);
    if (!nota) return;
    render();
  }

  // -------- Eliminar --------
  function eliminarAnotacion(id) {
    const ok = App.confirmar('¿Eliminar esta anotación?');
    if (!ok) return;
    DB.deleteAnotacion(id);
    App.toast('Anotación eliminada', 'info');
    render();
  }

  // -------- Formatear fecha de creación --------
  function fechaCorta(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      return d.toLocaleString('es-ES', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });
    } catch {
      return iso;
    }
  }

  // -------- Crear HTML de una nota --------
  function renderNota(nota) {
    return `
      <li class="anotacion-item ${nota.completada ? 'completada' : ''}" data-id="${nota.id}">
        <button class="anotacion-check" data-toggle="${nota.id}" title="${nota.completada ? 'Marcar como pendiente' : 'Marcar como completada'}">
          ${nota.completada ? '✓' : ''}
        </button>
        <div class="anotacion-body">
          <div class="anotacion-titulo">${App.escapeHtml(nota.titulo)}</div>
          ${nota.descripcion ? `<div class="anotacion-desc">${App.escapeHtml(nota.descripcion)}</div>` : ''}
          <div class="anotacion-fecha">
            📅 ${fechaCorta(nota.creado)}
            ${nota.completada && nota.completado ? ` · ✅ ${fechaCorta(nota.completado)}` : ''}
          </div>
        </div>
        <button class="anotacion-delete" data-eliminar="${nota.id}" title="Eliminar">🗑️</button>
      </li>
    `;
  }

  // -------- Render --------
  function render() {
    const listaPend = $('#lista-anotaciones-pendientes');
    const listaComp = $('#lista-anotaciones-completadas');
    if (!listaPend || !listaComp) return;

    const todas = DB.getAnotaciones();

    const pendientes = todas.filter(n => !n.completada)
      .sort((a, b) => (b.creado || '').localeCompare(a.creado || ''));

    const completadas = todas.filter(n => n.completada)
      .sort((a, b) => (b.completado || '').localeCompare(a.completado || ''));

    // Pendientes
    if (!pendientes.length) {
      listaPend.innerHTML = `<li class="empty">Sin anotaciones pendientes 🎉</li>`;
    } else {
      listaPend.innerHTML = pendientes.map(renderNota).join('');
    }

    // Completadas
    if (!completadas.length) {
      listaComp.innerHTML = `<li class="empty">Sin anotaciones completadas</li>`;
    } else {
      listaComp.innerHTML = completadas.map(renderNota).join('');
    }

    // Listeners (se reasignan en cada render)
    document.querySelectorAll('[data-toggle]').forEach(b => {
      b.addEventListener('click', () => toggleCompletada(b.dataset.toggle));
    });
    document.querySelectorAll('[data-eliminar]').forEach(b => {
      b.addEventListener('click', () => eliminarAnotacion(b.dataset.eliminar));
    });
  }

  return { init, render };
})();

window.Anotaciones = Anotaciones;