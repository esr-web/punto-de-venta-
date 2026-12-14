/* ============================================================
   APP.JS - Núcleo: navegación, header, sidebar, toast
   ============================================================ */

const App = (() => {

  // -------- Referencias DOM --------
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
    // Ocultar todas
    $$('.view').forEach(v => v.classList.remove('active'));
    const target = $(`#view-${name}`);
    if (target) target.classList.add('active');

    // Resaltar botón
    $$('.nav-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.view === name);
    });

    // Actualizar hash para que el shortcut funcione
    if (location.hash !== `#${name}`) {
      history.replaceState(null, '', `#${name}`);
    }

    // Cerrar sidebar en móvil
    if (window.innerWidth < 1024) closeSidebar();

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

  // -------- Actualizar label del punto activo --------
  function actualizarPuntoActivoLabel() {
    const label = $('#punto-activo-label');
    if (!label) return;
    const punto = DB.getPuntoActivo();
    label.textContent = punto ? `📍 ${punto.nombre}` : 'Sin punto activo';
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
    // Menú
    $('#menu-toggle')?.addEventListener('click', toggleSidebar);
    $('#sidebar-overlay')?.addEventListener('click', closeSidebar);

    // Botones de navegación
    $$('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => showView(btn.dataset.view));
    });

    // Punto activo label
    actualizarPuntoActivoLabel();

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
    actualizarPuntoActivoLabel,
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