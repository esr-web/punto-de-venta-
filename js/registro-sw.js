/* ============================================================
   REGISTRO-SW.JS - Registro del Service Worker
   ============================================================ */

(function () {
  if (!('serviceWorker' in navigator)) {
    console.warn('⚠️ Service Worker no soportado en este navegador');
    return;
  }

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        console.log('✅ Service Worker registrado:', reg.scope);

        // Detectar actualizaciones
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          newWorker?.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              // Hay una nueva versión disponible
              console.log('🔄 Nueva versión disponible');
              if (window.App?.toast) {
                App.toast('Nueva versión disponible. Recarga para actualizar.', 'info', 5000);
              }
            }
          });
        });
      })
      .catch((err) => {
        console.error('❌ Error registrando SW:', err);
      });
  });

  // Escuchar mensajes del SW (opcional)
  navigator.serviceWorker?.addEventListener('message', (event) => {
    if (event.data?.type === 'CACHE_UPDATED') {
      console.log('📦 Caché actualizado');
    }
  });
})();