/* ============================================================
   BACKUP.JS - Guardar / Restaurar copia de seguridad
   ============================================================ */

const Backup = (() => {
  const $ = (s) => document.querySelector(s);

  function init() {
    // Botón "Guardar copia"
    $('#btn-backup')?.addEventListener('click', guardarCopia);

    // Botón "Restaurar copia" → abre el selector de archivos
    $('#btn-restore')?.addEventListener('click', () => {
      $('#file-restore')?.click();
    });

    // Cuando se selecciona un archivo
    $('#file-restore')?.addEventListener('change', onArchivoSeleccionado);
  }

  // -------- Guardar copia de seguridad --------
  function guardarCopia() {
    try {
      const json = DB.exportar();
      const ahora = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const nombre = `puntoVenta_backup_${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())}_${pad(ahora.getHours())}-${pad(ahora.getMinutes())}.json`;

      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = nombre;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      App.toast('💾 Copia guardada en el dispositivo', 'success');
    } catch (err) {
      console.error(err);
      App.toast('Error al guardar la copia', 'error');
    }
  }

  // -------- Restaurar copia --------
  function onArchivoSeleccionado(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.json')) {
      App.toast('El archivo debe ser .json', 'error');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const texto = ev.target.result;
        const parsed = JSON.parse(texto);

        // Validación mínima antes de confirmar
        const requeridas = ['puntos', 'productos', 'ventas', 'conteos', 'dependientes'];
        const faltantes = requeridas.filter(k => !Array.isArray(parsed[k]));
        if (faltantes.length) {
          throw new Error(`Archivo inválido. Falta: ${faltantes.join(', ')}`);
        }

        // Resumen para mostrar al usuario
        const resumen = [
          `📁 Archivo: ${file.name}`,
          '',
          `🏬 Puntos: ${parsed.puntos.length}`,
          `📦 Productos: ${parsed.productos.length}`,
          `🛒 Ventas: ${parsed.ventas.length}`,
          `💵 Conteos: ${parsed.conteos.length}`,
          `👤 Dependientes: ${parsed.dependientes.length}`,
          `📝 Anotaciones: ${(parsed.anotaciones || []).length}`,
          '',
          '⚠️ ATENCIÓN: Se reemplazarán TODOS los datos actuales.',
          '¿Deseas continuar?'
        ].join('\n');

        if (!App.confirmar(resumen)) {
          e.target.value = '';
          return;
        }

        // Importar
        DB.importar(parsed);

        // Refrescar interfaz
        App.actualizarPuntoActivoLabel();
        App.toast('✅ Copia restaurada correctamente', 'success');

        // Refrescar vistas
        window.Dashboard?.render();
        window.Puntos?.render();
        window.Productos?.render();
        window.Ventas?.render();
        window.Registro?.render();
        window.Efectivo?.render();
        window.Dependientes?.render();
        window.Salarios?.render();
        window.Anotaciones?.render();
      } catch (err) {
        console.error(err);
        App.toast(`Error: ${err.message || 'Archivo inválido'}`, 'error');
      } finally {
        e.target.value = '';
      }
    };

    reader.onerror = () => {
      App.toast('No se pudo leer el archivo', 'error');
      e.target.value = '';
    };

    reader.readAsText(file);
  }

  return { init };
})();

window.Backup = Backup;