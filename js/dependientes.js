/* ============================================================
   DEPENDIENTES.JS - Dependientes (por punto de venta)
   + Cálculo de salarios por rango de fechas
   ============================================================ */

/* ============================================================
   MÓDULO: Dependientes (CRUD)
   ============================================================ */
const Dependientes = (() => {
  const $ = (s) => document.querySelector(s);

  function init() {
    $('#form-dependiente')?.addEventListener('submit', onAgregarDependiente);
  }

  // -------- Actualizar hint con el punto activo --------
  function actualizarHint() {
    const hint = $('#dep-punto-hint');
    if (!hint) return;

    if (!DB.data.puntoActivo) {
      hint.textContent = '⚠️ Primero crea o activa un punto de venta';
      return;
    }
    const punto = DB.getPuntoActivo();
    hint.textContent = `Los dependientes se crearán en: ${punto.nombre}`;
  }

  // -------- Agregar --------
  function onAgregarDependiente(e) {
    e.preventDefault();

    if (!DB.data.puntoActivo) {
      return App.toast('Primero activa un punto de venta', 'error');
    }

    const nombre = $('#dep-nombre').value.trim();
    const ci = $('#dep-ci').value.trim();
    const telefono = $('#dep-telefono').value.trim();
    const salarioTipo = $('#dep-salario-tipo').value;
    const salarioValor = Number($('#dep-salario-valor').value);
    const salarioPeriodo = $('#dep-salario-periodo').value;

    if (!nombre) return App.toast('El nombre es obligatorio', 'error');
    if (isNaN(salarioValor) || salarioValor < 0) return App.toast('Salario inválido', 'error');
    if (salarioTipo === 'porcentaje' && salarioValor > 100) {
      return App.toast('El porcentaje no puede ser mayor a 100%', 'error');
    }

    try {
      DB.addDependiente({ nombre, ci, telefono, salarioTipo, salarioValor, salarioPeriodo });
      App.toast(`Dependiente "${nombre}" agregado`, 'success');
      $('#form-dependiente').reset();
      render();
      window.Ventas?.render();
      window.Registro?.render();
      window.Salarios?.render();
      window.Puntos?.render();
    } catch (err) {
      App.toast(err.message || 'Error al agregar dependiente', 'error');
    }
  }

  // -------- Eliminar --------
  function eliminarDependiente(id) {
    const dep = DB.data.dependientes.find(d => d.id === id);
    if (!dep) return;

    const ventasAsociadas = DB.data.ventas.filter(v => v.dependienteId === id).length;
    let msg = `¿Eliminar al dependiente "${dep.nombre}"?`;
    if (ventasAsociadas > 0) {
      msg += `\n⚠️ Tiene ${ventasAsociadas} ventas asociadas (se conservarán sin dependiente).`;
    }

    if (!App.confirmar(msg)) return;

    DB.deleteDependiente(id);
    App.toast('Dependiente eliminado', 'info');
    render();
    window.Ventas?.render();
    window.Registro?.render();
    window.Salarios?.render();
    window.Puntos?.render();
  }

  // -------- Editar --------
  function editarDependiente(id) {
    const dep = DB.data.dependientes.find(d => d.id === id);
    if (!dep) return;

    const nombre = prompt('Nombre:', dep.nombre);
    if (nombre === null) return;
    if (!nombre.trim()) return App.toast('Nombre vacío', 'error');

    const ci = prompt('CI:', dep.ci || '');
    if (ci === null) return;

    const telefono = prompt('Teléfono:', dep.telefono || '');
    if (telefono === null) return;

    const tipoInput = prompt(
      'Tipo de salario ("porcentaje" o "cantidad"):',
      dep.salarioTipo
    );
    if (tipoInput === null) return;
    if (!['porcentaje', 'cantidad'].includes(tipoInput)) {
      return App.toast('Tipo inválido (usa "porcentaje" o "cantidad")', 'error');
    }

    const valorInput = prompt(
      tipoInput === 'porcentaje' ? 'Valor del % (ej: 10):' : 'Cantidad fija ($):',
      dep.salarioValor
    );
    if (valorInput === null) return;
    const salarioValor = Number(valorInput);
    if (isNaN(salarioValor) || salarioValor < 0) return App.toast('Valor inválido', 'error');

    const periodoInput = prompt(
      'Período ("dia" o "mes"):',
      dep.salarioPeriodo
    );
    if (periodoInput === null) return;
    if (!['dia', 'mes'].includes(periodoInput)) {
      return App.toast('Período inválido (usa "dia" o "mes")', 'error');
    }

    Object.assign(dep, {
      nombre: nombre.trim(),
      ci: ci.trim(),
      telefono: telefono.trim(),
      salarioTipo: tipoInput,
      salarioValor,
      salarioPeriodo: periodoInput
    });
    DB.save();

    App.toast('Dependiente actualizado', 'success');
    render();
    window.Ventas?.render();
    window.Registro?.render();
    window.Salarios?.render();
  }

  // -------- Render --------
  function render() {
    actualizarHint();

    const tbody = $('#tabla-dependientes tbody');
    if (!tbody) return;

    if (!DB.data.puntoActivo) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty">Activa un punto de venta primero</td></tr>`;
      return;
    }

    const deps = DB.getDependientes();

    if (!deps.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty">Sin dependientes en este punto. Agrega uno arriba ☝️</td></tr>`;
      return;
    }

    tbody.innerHTML = deps
      .slice()
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      .map(d => {
        const salarioTexto = d.salarioTipo === 'porcentaje'
          ? `${d.salarioValor}% por ${d.salarioPeriodo}`
          : `${DB.money(d.salarioValor)} por ${d.salarioPeriodo}`;
        return `
          <tr>
            <td>${App.escapeHtml(d.nombre)}</td>
            <td>${App.escapeHtml(d.ci || '—')}</td>
            <td>${App.escapeHtml(d.telefono || '—')}</td>
            <td>${salarioTexto}</td>
            <td>
              <div style="display:flex;gap:4px">
                <button class="btn btn-secondary btn-mini" data-editar="${d.id}" title="Editar">✏️</button>
                <button class="btn btn-danger btn-mini" data-eliminar="${d.id}" title="Eliminar">🗑️</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');

    tbody.querySelectorAll('[data-editar]').forEach(b =>
      b.addEventListener('click', () => editarDependiente(b.dataset.editar))
    );
    tbody.querySelectorAll('[data-eliminar]').forEach(b =>
      b.addEventListener('click', () => eliminarDependiente(b.dataset.eliminar))
    );
  }

  return { init, render };
})();

window.Dependientes = Dependientes;


/* ============================================================
   MÓDULO: Salarios (cálculo por rango de fechas, punto activo)
   ============================================================ */
const Salarios = (() => {
  const $ = (s) => document.querySelector(s);

  function init() {
    $('#btn-calcular-salarios')?.addEventListener('click', render);

    const hoy = new Date();
    const primerDia = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const fechaDesde = $('#sal-fecha-desde');
    const fechaHasta = $('#sal-fecha-hasta');
    if (fechaDesde && !fechaDesde.value) {
      fechaDesde.value = primerDia.toISOString().slice(0, 10);
    }
    if (fechaHasta && !fechaHasta.value) {
      fechaHasta.value = DB.hoy();
    }
  }

  function diasEntre(desde, hasta) {
    if (!desde || !hasta) return 1;
    const d1 = new Date(desde + 'T00:00:00');
    const d2 = new Date(hasta + 'T00:00:00');
    const ms = d2 - d1;
    if (ms < 0) return 1;
    return Math.floor(ms / (1000 * 60 * 60 * 24)) + 1;
  }

  function mesesEntre(desde, hasta) {
    const dias = diasEntre(desde, hasta);
    return Math.max(dias / 30, 0);
  }

  function calcularSalario(dep, ventas, desde, hasta) {
    const ventasDep = ventas.filter(v => v.dependienteId === dep.id);
    const totalVentas = ventasDep.reduce((s, v) => s + v.total, 0);

    let salario = 0;

    if (dep.salarioTipo === 'porcentaje') {
      salario = totalVentas * (dep.salarioValor / 100);
    } else {
      if (dep.salarioPeriodo === 'dia') {
        const diasUnicos = new Set(ventasDep.map(v => v.fecha)).size;
        salario = dep.salarioValor * diasUnicos;
      } else {
        const meses = mesesEntre(desde, hasta);
        salario = dep.salarioValor * meses;
      }
    }

    return {
      dep,
      totalVentas,
      numVentas: ventasDep.length,
      salario
    };
  }

  function render() {
    const selDep = $('#sal-dependiente');
    if (selDep) {
      const deps = DB.getDependientes();
      const valActual = selDep.value;
      selDep.innerHTML = `<option value="">Todos</option>` +
        deps.map(d => `<option value="${d.id}">${App.escapeHtml(d.nombre)}</option>`).join('');
      if (valActual && deps.some(d => d.id === valActual)) selDep.value = valActual;
    }

    const tbody = $('#tabla-salarios tbody');
    if (!tbody) return;

    if (!DB.data.puntoActivo) {
      tbody.innerHTML = `<tr><td colspan="4" class="empty">Activa un punto de venta</td></tr>`;
      return;
    }

    const desde = $('#sal-fecha-desde')?.value || '';
    const hasta = $('#sal-fecha-hasta')?.value || '';
    const depFiltro = $('#sal-dependiente')?.value || '';

    let ventas = DB.getVentas();
    if (desde) ventas = ventas.filter(v => v.fecha >= desde);
    if (hasta) ventas = ventas.filter(v => v.fecha <= hasta);

    let deps = DB.getDependientes();
    if (depFiltro) deps = deps.filter(d => d.id === depFiltro);

    if (!deps.length) {
      tbody.innerHTML = `<tr><td colspan="4" class="empty">Sin dependientes para calcular</td></tr>`;
      return;
    }

    const resultados = deps.map(dep => calcularSalario(dep, ventas, desde, hasta));
    resultados.sort((a, b) => a.dep.nombre.localeCompare(b.dep.nombre, 'es'));

    tbody.innerHTML = resultados.map(r => {
      const tipoTexto = r.dep.salarioTipo === 'porcentaje'
        ? `${r.dep.salarioValor}% (${r.dep.salarioPeriodo})`
        : `${DB.money(r.dep.salarioValor)}/${r.dep.salarioPeriodo}`;

      return `
        <tr>
          <td>${App.escapeHtml(r.dep.nombre)}</td>
          <td>${tipoTexto}</td>
          <td>${DB.money(r.totalVentas)} <small>(${r.numVentas} ventas)</small></td>
          <td class="money">${DB.money(r.salario)}</td>
        </tr>
      `;
    }).join('');

    const totalSalarios = resultados.reduce((s, r) => s + r.salario, 0);
    tbody.innerHTML += `
      <tr style="background:var(--bg-3);font-weight:700">
        <td colspan="3" style="text-align:right">TOTAL A PAGAR:</td>
        <td class="money">${DB.money(totalSalarios)}</td>
      </tr>
    `;
  }

  return { init, render };
})();

window.Salarios = Salarios;