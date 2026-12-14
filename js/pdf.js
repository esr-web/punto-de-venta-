/* ============================================================
   PDF.JS - Exportación a PDF con jsPDF (cargado desde CDN)
   ============================================================ */

const Reportes = (() => {
  const $ = (s) => document.querySelector(s);

  // Estado de jsPDF
  let jsPDFListo = false;
  let cargando = false;

  // -------- Cargar jsPDF dinámicamente --------
  function cargarJsPDF() {
    return new Promise((resolve, reject) => {
      if (jsPDFListo && window.jspdf) return resolve(window.jspdf.jsPDF);
      if (cargando) {
        // Esperar a que termine
        const check = setInterval(() => {
          if (jsPDFListo && window.jspdf) {
            clearInterval(check);
            resolve(window.jspdf.jsPDF);
          }
        }, 100);
        return;
      }

      cargando = true;
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      script.onload = () => {
        jsPDFListo = true;
        cargando = false;
        resolve(window.jspdf.jsPDF);
      };
      script.onerror = () => {
        cargando = false;
        reject(new Error('No se pudo cargar la librería PDF. Verifica tu conexión.'));
      };
      document.head.appendChild(script);
    });
  }

  function init() {
    document.querySelectorAll('.btn-reporte').forEach(btn => {
      btn.addEventListener('click', () => generarReporte(btn.dataset.reporte));
    });
  }

  // -------- Utilidades de PDF --------
  function crearDoc(titulo) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });

    const punto = DB.getPuntoActivo();
    const fechaGen = new Date().toLocaleString('es-ES');

    // Header
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 26, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('Punto de Venta', 14, 12);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(titulo, 14, 19);
    doc.setFontSize(8);
    doc.text(`Generado: ${fechaGen}`, 196, 12, { align: 'right' });
    doc.text(`Punto: ${punto ? punto.nombre : 'Sin punto activo'}`, 196, 19, { align: 'right' });

    doc.setTextColor(0, 0, 0);
    return doc;
  }

  // Dibuja una tabla manualmente
  function dibujarTabla(doc, columnas, filas, yInicial, opciones = {}) {
    const margen = 14;
    const anchoTotal = 210 - margen * 2;
    const yInicio = yInicial || 36;
    let y = yInicio;

    // Anchos por columna (pesos)
    const totalPeso = columnas.reduce((s, c) => s + (c.w || 1), 0);
    const anchos = columnas.map(c => (anchoTotal * (c.w || 1)) / totalPeso);

    // Encabezado
    doc.setFillColor(59, 130, 246);
    doc.rect(margen, y, anchoTotal, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');

    let x = margen + 2;
    columnas.forEach((col, i) => {
      doc.text(String(col.label), x, y + 5.5);
      x += anchos[i];
    });

    y += 8;
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);

    // Filas
    filas.forEach((fila, idx) => {
      // Salto de página
      if (y > 280) {
        doc.addPage();
        y = 20;
        // Repetir encabezado
        doc.setFillColor(59, 130, 246);
        doc.rect(margen, y, anchoTotal, 8, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        let xx = margen + 2;
        columnas.forEach((col, i) => {
          doc.text(String(col.label), xx, y + 5.5);
          xx += anchos[i];
        });
        y += 8;
        doc.setTextColor(0, 0, 0);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
      }

      // Fondo alterno
      if (idx % 2 === 0) {
        doc.setFillColor(245, 247, 250);
        doc.rect(margen, y, anchoTotal, 7, 'F');
      }

      let xx = margen + 2;
      fila.forEach((valor, i) => {
        const align = columnas[i].align || 'left';
        let tx = xx;
        if (align === 'right') tx = xx + anchos[i] - 4;
        if (align === 'center') tx = xx + anchos[i] / 2;
        doc.text(String(valor), tx, y + 5, { align });
        xx += anchos[i];
      });

      // Línea inferior
      doc.setDrawColor(220, 225, 230);
      doc.line(margen, y + 7, margen + anchoTotal, y + 7);

      y += 7;
    });

    return y + 6;
  }

  // -------- Generadores por tipo --------
  function reporteProductos() {
    const prods = DB.getProductos();
    if (!prods.length) return App.toast('Sin productos para exportar', 'error');

    const doc = crearDoc('Inventario de Productos');
    let y = 34;

    // Resumen
    const totalCosto = prods.reduce((s, p) => s + p.costo * p.stock, 0);
    const totalVenta = prods.reduce((s, p) => s + p.venta * p.stock, 0);
    const totalGanancia = totalVenta - totalCosto;

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Resumen', 14, y); y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Total productos: ${prods.length}`, 14, y); y += 5;
    doc.text(`Valor invertido (costo): $${totalCosto.toFixed(2)}`, 14, y); y += 5;
    doc.text(`Valor potencial de venta: $${totalVenta.toFixed(2)}`, 14, y); y += 5;
    doc.text(`Ganancia potencial: $${totalGanancia.toFixed(2)}`, 14, y); y += 8;

    // Tabla
    const filas = prods
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      .map(p => {
        const gan = p.venta - p.costo;
        const marg = p.costo > 0 ? (gan / p.costo) * 100 : 0;
        return [
          p.nombre,
          `$${p.costo.toFixed(2)}`,
          `$${p.venta.toFixed(2)}`,
          `$${gan.toFixed(2)}`,
          `${marg.toFixed(1)}%`,
          String(p.stock)
        ];
      });

    dibujarTabla(doc, [
      { label: 'Producto', w: 3 },
      { label: 'Costo', w: 1.4, align: 'right' },
      { label: 'Venta', w: 1.4, align: 'right' },
      { label: 'Ganancia', w: 1.4, align: 'right' },
      { label: '%', w: 1, align: 'right' },
      { label: 'Stock', w: 1, align: 'right' }
    ], filas, y);

    return doc;
  }

  function reporteVentas() {
    const desde = $('#pdf-fecha-desde')?.value || '';
    const hasta = $('#pdf-fecha-hasta')?.value || '';

    let ventas = DB.getVentas();
    if (desde) ventas = ventas.filter(v => v.fecha >= desde);
    if (hasta) ventas = ventas.filter(v => v.fecha <= hasta);
    ventas = ventas.sort((a, b) => a.fecha.localeCompare(b.fecha));

    if (!ventas.length) return App.toast('Sin ventas en ese rango', 'error');

    const doc = crearDoc('Registro de Ventas');
    let y = 34;

    // Resumen
    const total = ventas.reduce((s, v) => s + v.total, 0);
    const ganancia = ventas.reduce((s, v) => s + v.ganancia, 0);
    const items = ventas.reduce((s, v) => s + v.items.reduce((a, i) => a + i.cantidad, 0), 0);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Resumen', 14, y); y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Rango: ${desde || 'inicio'} → ${hasta || 'hoy'}`, 14, y); y += 5;
    doc.text(`Ventas: ${ventas.length} · Items vendidos: ${items}`, 14, y); y += 5;
    doc.text(`Total vendido: $${total.toFixed(2)}`, 14, y); y += 5;
    doc.text(`Ganancia: $${ganancia.toFixed(2)}`, 14, y); y += 8;

    // Tabla
    const filas = ventas.map(v => {
      const dep = DB.data.dependientes.find(d => d.id === v.dependienteId);
      const cantItems = v.items.reduce((a, i) => a + i.cantidad, 0);
      return [
        v.fecha,
        dep ? dep.nombre : '—',
        String(cantItems),
        `$${v.total.toFixed(2)}`,
        `$${v.ganancia.toFixed(2)}`
      ];
    });

    dibujarTabla(doc, [
      { label: 'Fecha', w: 1.4 },
      { label: 'Dependiente', w: 2.5 },
      { label: 'Items', w: 1, align: 'right' },
      { label: 'Total', w: 1.4, align: 'right' },
      { label: 'Ganancia', w: 1.4, align: 'right' }
    ], filas, y);

    return doc;
  }

  function reporteEfectivo() {
    const conteos = DB.getConteos()
      .sort((a, b) => a.fecha.localeCompare(b.fecha));

    if (!conteos.length) return App.toast('Sin conteos para exportar', 'error');

    const doc = crearDoc('Conteos de Efectivo');
    let y = 34;

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Resumen', 14, y); y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const totalGeneral = conteos.reduce((s, c) => s + c.total, 0);
    doc.text(`Conteos: ${conteos.length}`, 14, y); y += 5;
    doc.text(`Total acumulado: $${totalGeneral.toFixed(2)}`, 14, y); y += 8;

    const filas = conteos.map(c => [
      c.fecha,
      `$${c.total.toFixed(2)}`,
      String(Object.values(c.billetes || {}).reduce((s, n) => s + n, 0)),
      String(Object.values(c.monedas || {}).reduce((s, n) => s + n, 0))
    ]);

    dibujarTabla(doc, [
      { label: 'Fecha', w: 2 },
      { label: 'Total', w: 2, align: 'right' },
      { label: 'Billetes', w: 1.5, align: 'right' },
      { label: 'Monedas', w: 1.5, align: 'right' }
    ], filas, y);

    return doc;
  }

  function reporteDependientes() {
    const deps = DB.getDependientes();
    if (!deps.length) return App.toast('Sin dependientes para exportar', 'error');

    const doc = crearDoc('Dependientes');
    let y = 34;

    const filas = deps
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      .map(d => {
        const sal = d.salarioTipo === 'porcentaje'
          ? `${d.salarioValor}% / ${d.salarioPeriodo}`
          : `$${d.salarioValor.toFixed(2)} / ${d.salarioPeriodo}`;
        return [d.nombre, d.ci || '—', d.telefono || '—', sal];
      });

    dibujarTabla(doc, [
      { label: 'Nombre', w: 3 },
      { label: 'CI', w: 1.4 },
      { label: 'Teléfono', w: 1.6 },
      { label: 'Salario', w: 2 }
    ], filas, y);

    return doc;
  }

  function reporteSalarios() {
    const desde = $('#pdf-fecha-desde')?.value || '';
    const hasta = $('#pdf-fecha-hasta')?.value || '';

    let ventas = DB.getVentas();
    if (desde) ventas = ventas.filter(v => v.fecha >= desde);
    if (hasta) ventas = ventas.filter(v => v.fecha <= hasta);

    const deps = DB.getDependientes();
    if (!deps.length) return App.toast('Sin dependientes', 'error');

    const doc = crearDoc('Cálculo de Salarios');
    let y = 34;

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Rango: ${desde || 'inicio'} → ${hasta || 'hoy'}`, 14, y); y += 8;

    // Calcular (misma lógica que Salarios)
    const diasEntre = (d1, d2) => {
      if (!d1 || !d2) return 1;
      const a = new Date(d1 + 'T00:00:00');
      const b = new Date(d2 + 'T00:00:00');
      const ms = b - a;
      return ms < 0 ? 1 : Math.floor(ms / 86400000) + 1;
    };

    let totalPagar = 0;
    const filas = deps
      .slice()
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      .map(dep => {
        const ventasDep = ventas.filter(v => v.dependienteId === dep.id);
        const totalVentas = ventasDep.reduce((s, v) => s + v.total, 0);
        let salario = 0;

        if (dep.salarioTipo === 'porcentaje') {
          salario = totalVentas * (dep.salarioValor / 100);
        } else {
          if (dep.salarioPeriodo === 'dia') {
            const dias = new Set(ventasDep.map(v => v.fecha)).size;
            salario = dep.salarioValor * dias;
          } else {
            const meses = Math.max(diasEntre(desde, hasta) / 30, 0);
            salario = dep.salarioValor * meses;
          }
        }

        totalPagar += salario;

        const tipo = dep.salarioTipo === 'porcentaje'
          ? `${dep.salarioValor}%`
          : `$${dep.salarioValor.toFixed(2)}/${dep.salarioPeriodo}`;

        return [
          dep.nombre,
          tipo,
          `$${totalVentas.toFixed(2)}`,
          `$${salario.toFixed(2)}`
        ];
      });

    y = dibujarTabla(doc, [
      { label: 'Dependiente', w: 3 },
      { label: 'Tipo', w: 1.8 },
      { label: 'Ventas', w: 1.8, align: 'right' },
      { label: 'Salario', w: 1.8, align: 'right' }
    ], filas, y);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`TOTAL A PAGAR: $${totalPagar.toFixed(2)}`, 196, y + 4, { align: 'right' });

    return doc;
  }

  function reporteCompleto() {
    const punto = DB.getPuntoActivo();
    if (!punto) return App.toast('Activa un punto de venta', 'error');

    const doc = crearDoc('Reporte Completo');

    // Página 1: Portada
    let y = 50;
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('Reporte Completo del Punto de Venta', 105, y, { align: 'center' });
    y += 12;
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(`Punto: ${punto.nombre}`, 105, y, { align: 'center' });
    y += 8;
    if (punto.direccion) {
      doc.text(`Dirección: ${punto.direccion}`, 105, y, { align: 'center' });
      y += 8;
    }
    doc.text(`Generado: ${new Date().toLocaleString('es-ES')}`, 105, y, { align: 'center' });
    y += 20;

    // Resumen general
    const prod = DB.getProductos();
    const ventas = DB.getVentas();
    const conteos = DB.getConteos();
    const deps = DB.getDependientes();
    const notas = DB.getAnotaciones();

    const totalVentas = ventas.reduce((s, v) => s + v.total, 0);
    const totalGanancia = ventas.reduce((s, v) => s + v.ganancia, 0);

    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Resumen General', 14, y); y += 8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Productos: ${prod.length}`, 14, y); y += 6;
    doc.text(`Ventas totales: ${ventas.length}`, 14, y); y += 6;
    doc.text(`Total vendido: $${totalVentas.toFixed(2)}`, 14, y); y += 6;
    doc.text(`Ganancia acumulada: $${totalGanancia.toFixed(2)}`, 14, y); y += 6;
    doc.text(`Conteos de efectivo: ${conteos.length}`, 14, y); y += 6;
    doc.text(`Dependientes: ${deps.length}`, 14, y); y += 6;
    doc.text(`Anotaciones: ${notas.length}`, 14, y);

    // Añadir los otros reportes como páginas adicionales
    const reportes = [
      () => { doc.addPage(); const d = reporteProductos(); return d; },
      () => { doc.addPage(); return reporteVentas(); },
      () => { doc.addPage(); return reporteEfectivo(); },
      () => { doc.addPage(); return reporteSalarios(); }
    ];

    // Para el completo, en vez de rehacer los sub-reportes (que crean docs nuevos),
    // añadimos secciones resumidas. Simplificamos: solo agregamos tabla de productos y ventas.
    doc.addPage();
    let y2 = 20;
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Inventario de Productos', 14, y2); y2 += 8;

    if (prod.length) {
      const filas = prod
        .slice()
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
        .map(p => [p.nombre, `$${p.costo.toFixed(2)}`, `$${p.venta.toFixed(2)}`, String(p.stock)]);
      y2 = dibujarTabla(doc, [
        { label: 'Producto', w: 3 },
        { label: 'Costo', w: 1.5, align: 'right' },
        { label: 'Venta', w: 1.5, align: 'right' },
        { label: 'Stock', w: 1.2, align: 'right' }
      ], filas, y2);
    }

    if (ventas.length) {
      doc.addPage();
      let y3 = 20;
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('Últimas Ventas', 14, y3); y3 += 8;
      const filasV = ventas
        .slice()
        .sort((a, b) => b.fecha.localeCompare(a.fecha))
        .slice(0, 100)
        .map(v => [v.fecha, DB.money(v.total), DB.money(v.ganancia)]);
      dibujarTabla(doc, [
        { label: 'Fecha', w: 2 },
        { label: 'Total', w: 1.5, align: 'right' },
        { label: 'Ganancia', w: 1.5, align: 'right' }
      ], filasV, y3);
    }

    return doc;
  }

  // -------- Generar y guardar --------
  async function generarReporte(tipo) {
    try {
      App.toast('Generando PDF...', 'info');
      await cargarJsPDF();

      let doc;
      let nombre = 'reporte';

      switch (tipo) {
        case 'productos': doc = reporteProductos(); nombre = 'inventario'; break;
        case 'ventas': doc = reporteVentas(); nombre = 'ventas'; break;
        case 'efectivo': doc = reporteEfectivo(); nombre = 'conteos_efectivo'; break;
        case 'dependientes': doc = reporteDependientes(); nombre = 'dependientes'; break;
        case 'salarios': doc = reporteSalarios(); nombre = 'salarios'; break;
        case 'completo': doc = reporteCompleto(); nombre = 'reporte_completo'; break;
        default: throw new Error('Tipo de reporte desconocido');
      }

      if (!doc) return; // validación falló

      const fecha = new Date().toISOString().slice(0, 10);
      doc.save(`${nombre}_${fecha}.pdf`);

      App.toast('📄 PDF generado correctamente', 'success');
    } catch (err) {
      console.error(err);
      App.toast(err.message || 'Error al generar PDF', 'error');
    }
  }

  // -------- Render (sin contenido dinámico) --------
  function render() {
    // No necesita render dinámico, solo los botones ya existen
  }

  return { init, render };
})();

window.Reportes = Reportes;