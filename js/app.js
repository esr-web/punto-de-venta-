/* ============================================================
   APP.JS - Núcleo: navegación, header, sidebar, bottom-nav, toast
   ============================================================ */

const App = (() => {

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // -------- Toast --------
  let toastTimer = null;
  function toast(msg, type = 'info', duration = 2800) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.className = `toast show ${type}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove('show');
    }, duration);
  }

  // -------- Sidebar --------
  function openSidebar() {
    $('#sidebar').classList.add('open');
    $('#sidebar-overlay').classList.add('active');
  }
  function closeSidebar() {
    $('#sidebar').classList.remove('open');
    $('#sidebar-overlay').classList.remove('active');
  }
  function toggleSidebar() {
    const isOpen = $('#sidebar').classList.contains('open');
    isOpen ? closeSidebar() : openSidebar();
  }

  // -------- Navegación de vistas --------
  function showView(name) {
    // Ocultar todas las vistas
    $$('.view').forEach(v => v.classList.remove('active'));
    const target = $(`#view-${name}`);
    if (target) target.classList.add('active');

    // Resaltar botones del sidebar
    $$('.nav-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.view === name);
    });

    // Resaltar botones del bottom nav
    $$('.bottom-nav-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.view === name);
    });

    // Actualizar hash para que el shortcut funcione
    if (location.hash !== `#${name}`) {
      history.replaceState(null, '', `#${name}`);
    }

    // Cerrar sidebar en móvil
    if (window.innerWidth < 1024) closeSidebar();

    // Scroll al inicio
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Hooks: cada módulo refresca su vista
    switch (name) {
      case 'dashboard':    window.Dashboard?.render(); break;
      case 'puntos':       window.Puntos?.render(); break;
      case 'productos':    window.Productos?.render(); break;
      case 'ventas':       window.Ventas?.render(); break;
      case 'registro':     window.Registro?.render(); break;
      case 'efectivo':     window.Efectivo?.render(); break;
      case 'dependientes': window.Dependientes?.render(); break;
      case 'salarios':     window.Salarios?.render(); break;
      case 'anotaciones':  window.Anotaciones?.render(); break;
      case 'reportes':     window.Reportes?.render(); break;
    }
  }

  // -------- Actualizar selector de punto activo --------
  function actualizarSelectorPunto() {
    const sel = $('#selector-punto-activo');
    if (!sel) return;

    const puntos = DB.getPuntos();
    const activoId = DB.data.puntoActivo;

    if (!puntos.length) {
      sel.innerHTML = `<option value="">Sin punto activo</option>`;
      sel.disabled = true;
      return;
    }

    sel.disabled = false;
    sel.innerHTML = puntos.map(p =>
      `<option value="${p.id}" ${p.id === activoId ? 'selected' : ''}>📍 ${escapeHtml(p.nombre)}</option>`
    ).join('');
  }

  // -------- Manejar cambio de punto desde header --------
  function onCambiarPunto(e) {
    const nuevoId = e.target.value;
    if (!nuevoId) return;
    DB.setPuntoActivo(nuevoId);
    toast('Punto activo cambiado', 'success');

    // Refrescar todo
    actualizarSelectorPunto();
    refrescarTodo();
  }

  // -------- Refrescar todas las vistas --------
  function refrescarTodo() {
    window.Dashboard?.render();
    window.Puntos?.render();
    window.Productos?.render();
    window.Ventas?.render();
    window.Registro?.render();
    window.Efectivo?.render();
    window.Dependientes?.render();
    window.Salarios?.render();
    window.Anotaciones?.render();
    window.Reportes?.render();
  }

  // -------- Confirmación simple --------
  function confirmar(msg) {
    return window.confirm(msg);
  }

  // -------- Escapar HTML --------
  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // -------- Debounce --------
  function debounce(fn, ms = 250) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
  }

  // -------- Eventos de inicialización --------
  function init() {
    // Menú lateral
    $('#menu-toggle')?.addEventListener('click', toggleSidebar);
    $('#sidebar-overlay')?.addEventListener('click', closeSidebar);

    // Botones del sidebar
    $$('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => showView(btn.dataset.view));
    });

    // Botones del bottom nav
    $$('.bottom-nav-btn').forEach(btn => {
      btn.addEventListener('click', () => showView(btn.dataset.view));
    });

    // Selector de punto activo en header
    $('#selector-punto-activo')?.addEventListener('change', onCambiarPunto);

    // Selector inicial
    actualizarSelectorPunto();

    // Ruta inicial por hash o dashboard
    const hash = (location.hash || '#dashboard').replace('#', '');
    showView(hash);

    // Escuchar cambios de hash
    window.addEventListener('hashchange', () => {
      const h = (location.hash || '#dashboard').replace('#', '');
      showView(h);
    });

    // Inicializar todos los módulos
    window.Dashboard?.init();
    window.Puntos?.init();
    window.Productos?.init();
    window.Ventas?.init();
    window.Registro?.init();
    window.Efectivo?.init();
    window.Dependientes?.init();
    window.Salarios?.init();
    window.Anotaciones?.init();
    window.Reportes?.init();
    window.Backup?.init();

    // Render inicial del dashboard
    window.Dashboard?.render();

    console.log('✅ App inicializada');
  }

  // -------- API pública --------
  return {
    $, $$,
    toast,
    showView,
    actualizarSelectorPunto,
    refrescarTodo,
    confirmar,
    escapeHtml,
    debounce,
    init
  };
})();

// Arrancar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});