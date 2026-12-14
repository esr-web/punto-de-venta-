/* ============================================================
   APP.JS - Núcleo: navegación, header, sidebar, bottom-nav, toast
   ============================================================ */

const App = (() => {

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // -------- Toast con swipe-to-dismiss y auto-cierre --------
  let toastTimer = null;
  let toastEl = null;
  let touchStartY = 0;
  let touchCurrentY = 0;
  let dragging = false;

  function initToastSwipe() {
    toastEl = $('#toast');
    if (!toastEl) return;

    toastEl.addEventListener('touchstart', (e) => {
      if (!toastEl.classList.contains('show')) return;
      touchStartY = e.touches[0].clientY;
      touchCurrentY = touchStartY;
      dragging = true;
      toastEl.style.transition = 'none';
    }, { passive: true });

    toastEl.addEventListener('touchmove', (e) => {
      if (!dragging) return;
      touchCurrentY = e.touches[0].clientY;
      const deltaY = touchCurrentY - touchStartY;
      // Solo permitir deslizar hacia abajo (deltaY > 0)
      if (deltaY > 0) {
        toastEl.style.transform =
          `translateX(-50%) translateY(${deltaY}px)`;
        toastEl.style.opacity = String(Math.max(0, 1 - deltaY / 100));
      }
    }, { passive: true });

    toastEl.addEventListener('touchend', () => {
      if (!dragging) return;
      dragging = false;
      const deltaY = touchCurrentY - touchStartY;
      toastEl.style.transition = '';
      if (deltaY > 60) {
        // Cerrar
        toastEl.classList.remove('show');
        toastEl.style.transform = '';
        toastEl.style.opacity = '';
      } else {
        // Volver a su sitio
        toastEl.style.transform = '';
        toastEl.style.opacity = '';
      }
    });
  }

  function toast(msg, type = 'info', duration = 4000) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.className = `toast show ${type}`;
    el.style.transform = '';
    el.style.opacity = '';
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

    // Actualizar hash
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
      case 'productos':    window.Productos?.render(); break;
      case 'ventas':       window.Ventas?.render(); break;
      case 'registro':     window.Registro?.render(); break;
      case 'efectivo':     window.Efectivo?.render(); break;
      case 'salarios':     window.Salarios?.render(); break;
      case 'anotaciones':  window.Anotaciones?.render(); break;
      case 'reportes':     window.Reportes?.render(); break;
      case 'configuracion':
        window.Puntos?.render();
        window.Dependientes?.render();
        break;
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

  function onCambiarPunto(e) {
    const nuevoId = e.target.value;
    if (!nuevoId) return;
    DB.setPuntoActivo(nuevoId);
    toast('Punto activo cambiado', 'success');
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

  // -------- Confirmación --------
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

  // -------- Filtros colapsables --------
  function initFilterToggles() {
    document.querySelectorAll('.filter-toggle').forEach(btn => {
      btn.addEventListener('click', () => {
        const card = btn.closest('.filter-card');
        if (card) card.classList.toggle('open');
      });
    });
  }

  // -------- Tabs de Configuración --------
  function initConfigTabs() {
    document.querySelectorAll('.config-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const targetTab = tab.dataset.configTab;

        // Desactivar todos
        document.querySelectorAll('.config-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.config-panel').forEach(p => p.classList.remove('active'));

        // Activar el seleccionado
        tab.classList.add('active');
        const panel = document.getElementById(`config-tab-${targetTab}`);
        if (panel) panel.classList.add('active');

        // Render específico
        if (targetTab === 'puntos') window.Puntos?.render();
        if (targetTab === 'dependientes') window.Dependientes?.render();
      });
    });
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

    // Selector de punto activo
    $('#selector-punto-activo')?.addEventListener('change', onCambiarPunto);

    // Inicializar toggles de filtros
    initFilterToggles();

    // Inicializar tabs de configuración
    initConfigTabs();

    // Inicializar swipe del toast
    initToastSwipe();

    // Selector inicial
    actualizarSelectorPunto();

    // Ruta inicial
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

    // Render inicial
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

document.addEventListener('DOMContentLoaded', () => {
  App.init();
});