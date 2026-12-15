/* ============================================================
   EFECTIVO.JS - Conteo de efectivo (solo billetes cubanos)
   ============================================================ */

const Efectivo = (() => {
  const $ = (s) => document.querySelector(s);

  // Denominaciones actuales en Cuba (billetes)
  const BILLETES = [
    { valor: 20000, label: '20,000' },
    { valor: 10000, label: '10,000' },
    { valor: 5000,  label: '5,000'  },
    { valor: 2000,  label: '2,000'  },
    { valor: 1000,  label: '1,000'  },
    { valor: 500,   label: '500'    },
    { valor: 200,   label: '200'    },
    { valor: 100,   label: '100'    },
    { valor: 50,    label: '50'     },
    { valor: 20,    label: '20'     },
    { valor: 10,    label: '10'     },
    { valor: 5,     label: '5'      }
  ];

  function init() {
    const f = $('#efectivo-fecha');
    if (f) f.value = DB.hoy();

    construirBilletes();

    $('#billetes-container')?.addEventListener('input', actualizarTotal);
    $('#btn-guardar-conteo')?.addEventListener('click', guardarConteo);
    $('#btn-reset-conteo')?.addEventListener('click', resetConteo);

    $('#cerrar-modal-efectivo')?.addEventListener('click', () => {
      $('#modal-detalle-efectivo')?.classList.remove('active');
    });

    $('#modal-detalle-efectivo')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-detalle-efectivo') {
        e.target.classList.remove('active');
      }
    });
  }

  // -------- Construir inputs de billetes --------
  function construirBilletes() {
    const contB = $('#billetes-container');
    if (!contB) return;

    contB.innerHTML = BILLETES.map(b => `
      <div class="denominacion-item">
        <label>$${b.label}</label>
        <input type="number" min="0" step="1" value="" placeholder="0"
               data-valor="${b.valor}">
        <span class="subtotal" data-subtotal="${b.valor}">$0.00</span>
      </div>
    `).join('');
  }

  // -------- Leer conteo actual --------
  function leerConteo() {
    const billetes = {};
    let total = 0;

    document.querySelectorAll('#billetes-container input').forEach(inp => {
      const valor = Number(inp.dataset.valor);
      const cant = Number(inp.value) || 0;
      if (cant > 0) {
        billetes[valor] = (billetes[valor] || 0) + cant;
        total += valor * cant;
      }
    });

    return { billetes, total };
  }

  // -------- Actualizar subtotales y total --------
  function actualizarTotal() {
    let total = 0;

    document.querySelectorAll('#billetes-container input').forEach(inp => {
      const valor = Number(inp.dataset.valor);
      const cant = Number(inp.value) || 0;
      const sub = valor * cant;
      total += sub;
      const subEl = document.querySelector(`#billetes-container [data-subtotal="${valor}"]`);
      if (subEl) subEl.textContent = DB.money(sub);
    });

    const totalEl = $('#efectivo-total');
    if (totalEl) totalEl.textContent = DB.money(total);
  }

  // -------- Guardar conteo --------
  function guardarConteo() {
    if (!DB.data.puntoActivo) {
      return App.toast('Primero activa un punto de venta', 'error');
    }

    const { billetes, total } = leerConteo();
    if (total <= 0) {
      return App.toast('El conteo está vacío', 'error');
    }

    const fecha = $('#efectivo-fecha')?.value || DB.hoy();

    try {
      DB.addConteo({ fecha, billetes, total });
      App.toast(`Conteo guardado: ${DB.money(total)}`, 'success');
      resetConteo();
      render();
    } catch (err) {
      App.toast(err.message || 'Error al guardar conteo', 'error');
    }
  }

  // -------- Reset --------
  function resetConteo() {
    document.querySelectorAll('#billetes-container input')
      .forEach(inp => { inp.value = ''; });
    actualizarTotal();
    const f = $('#efectivo-fecha');
    if (f) f.value = DB.hoy();
  }

  // -------- Ver detalle --------
  function verDetalle(conteoId) {
    const c = DB.data.conteos.find(x => x.id === conteoId);
    if (!c) return;

    const filasBilletes = Object.entries(c.billetes || {})
      .sort((a, b) => Number(b[0]) - Number(a[0]))
      .map(([v, cant]) => {
        const valor = Number(v);
        return `<tr><td>$${valor.toLocaleString('es-ES')}</td><td>${cant}</td><td class="money">${DB.money(valor * cant)}</td></tr>`;
      }).join('');

    const html = `
      <p><strong>Fecha:</strong> ${DB.formatFecha(c.fecha)}</p>
      <p><strong>Punto:</strong> ${App.escapeHtml(DB.data.puntos.find(p => p.id === c.puntoId)?.nombre || '—')}</p>
      <hr style="border-color:var(--border);margin:14px 0">
      <h4 style="margin-bottom:8px">💵 Billetes</h4>
      ${filasBilletes ? `
        <table class="tabla" style="min-width:0">
          <thead><tr><th>Denominación</th><th>Cant.</th><th>Subtotal</th></tr></thead>
          <tbody>${filasBilletes}</tbody>
        </table>` : '<p class="empty">Sin billetes</p>'}
      <div class="gran-total" style="margin-top:16px">Total: <strong>${DB.money(c.total)}</strong></div>
    `;

    const modal = $('#modal-detalle-efectivo');
    const contenido = $('#detalle-conteo-contenido');
    if (modal && contenido) {
      contenido.innerHTML = html;
      modal.classList.add('active');
    }
  }

  // -------- Eliminar conteo --------
  function eliminarConteo(id) {
    const ok = App.confirmar('¿Eliminar este conteo de efectivo?');
    if (!ok) return;
    DB.deleteConteo(id);
    App.toast('Conteo eliminado', 'info');
    render();
  }

  // -------- Render --------
  function render() {
    actualizarTotal();

    const tbody = $('#tabla-conteos tbody');
    if (!tbody) return;

    if (!DB.data.puntoActivo) {
      tbody.innerHTML = `<tr><td colspan="4" class="empty">Activa un punto de venta</td></tr>`;
      return;
    }

    const conteos = DB.getConteos()
      .sort((a, b) => {
        if (b.fecha !== a.fecha) return b.fecha.localeCompare(a.fecha);
        return (b.creado || '').localeCompare(a.creado || '');
      });

    if (!conteos.length) {
      tbody.innerHTML = `<tr><td colspan="4" class="empty">Sin conteos guardados</td></tr>`;
      return;
    }

    tbody.innerHTML = conteos.map(c => `
      <tr>
        <td>${DB.formatFecha(c.fecha)}</td>
        <td>${App.escapeHtml(DB.data.puntos.find(p => p.id === c.puntoId)?.nombre || '—')}</td>
        <td class="money">${DB.money(c.total)}</td>
        <td>
          <div style="display:flex;gap:4px">
            <button class="btn btn-secondary btn-mini" data-ver="${c.id}" title="Ver detalle">👁️</button>
            <button class="btn btn-danger btn-mini" data-eliminar="${c.id}" title="Eliminar">🗑️</button>
          </div>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-ver]').forEach(b =>
      b.addEventListener('click', () => verDetalle(b.dataset.ver))
    );
    tbody.querySelectorAll('[data-eliminar]').forEach(b =>
      b.addEventListener('click', () => eliminarConteo(b.dataset.eliminar))
    );
  }

  return { init, render };
})();

window.Efectivo = Efectivo;