// views/graficas.js — gráficas SVG ligeras (sin librerías externas).

import { dinero, numero } from '../utils/dates.js';

const ANCHO = 720;
const ALTO = 220;
const MARGEN = { arriba: 18, derecha: 12, abajo: 28, izquierda: 52 };

/** Redondea el eje a un valor "limpio" (1, 2, 2.5, 5 × 10ⁿ). */
function maximoBonito(valor) {
  if (!Number.isFinite(valor) || valor <= 0) return 1;
  const exponente = 10 ** Math.floor(Math.log10(valor));
  const normalizado = valor / exponente;
  const paso = normalizado <= 1 ? 1 : normalizado <= 2 ? 2 : normalizado <= 2.5 ? 2.5 : normalizado <= 5 ? 5 : 10;
  return paso * exponente;
}

/** Aviso corto cuando no hay nada que graficar. */
function sinDatos(texto) {
  return `<div class="vacio vacio--plano"><p class="vacio__texto">${texto}</p></div>`;
}

/**
 * Gráfica de barras comparadas (recaudado vs esperado).
 * @param {Array<{etiqueta:string, recaudado:number, esperado:number}>} datos
 */
export function barrasComparadas(datos = []) {
  if (!datos.length) return sinDatos('Sin datos para graficar.');
  const conMovimiento = datos.some((d) => Number(d.recaudado) > 0 || Number(d.esperado) > 0);
  if (!conMovimiento) return sinDatos('Todavía no hay cobros registrados en este año.');

  const maximo = maximoBonito(Math.max(...datos.flatMap((d) => [d.recaudado, d.esperado])));
  const anchoUtil = ANCHO - MARGEN.izquierda - MARGEN.derecha;
  const altoUtil = ALTO - MARGEN.arriba - MARGEN.abajo;
  const paso = anchoUtil / datos.length;
  const anchoBarra = Math.min(22, paso * 0.3);

  const ejeY = (valor) => MARGEN.arriba + altoUtil - (valor / maximo) * altoUtil;

  const lineas = [];
  for (let i = 0; i <= 4; i += 1) {
    const valor = (maximo / 4) * i;
    const y = ejeY(valor);
    lineas.push(`<line class="grafica__eje" x1="${MARGEN.izquierda}" y1="${y}" x2="${ANCHO - MARGEN.derecha}" y2="${y}" />`);
    lineas.push(
      `<text class="grafica__eje-etiqueta" x="${MARGEN.izquierda - 8}" y="${y + 3}" text-anchor="end">${
        valor >= 1000 ? `${Math.round(valor / 1000)}k` : Math.round(valor)
      }</text>`,
    );
  }

  const barras = datos.map((d, i) => {
    const centro = MARGEN.izquierda + paso * i + paso / 2;
    const yEsperado = ejeY(d.esperado);
    const yRecaudado = ejeY(d.recaudado);
    const alturaEsperado = Math.max(MARGEN.arriba + altoUtil - yEsperado, 0);
    const alturaRecaudado = Math.max(MARGEN.arriba + altoUtil - yRecaudado, 0);

    return `
      <g>
        <rect class="grafica__barra grafica__barra--esperado" x="${centro - anchoBarra - 2}" y="${yEsperado}" width="${anchoBarra}" height="${alturaEsperado}" rx="2">
          <title>Esperado ${d.etiqueta}: ${dinero(d.esperado)}</title>
        </rect>
        <rect class="grafica__barra grafica__barra--recaudado" x="${centro + 2}" y="${yRecaudado}" width="${anchoBarra}" height="${alturaRecaudado}" rx="2">
          <title>Recaudado ${d.etiqueta}: ${dinero(d.recaudado)}</title>
        </rect>
        <text class="grafica__etiqueta" x="${centro}" y="${ALTO - 10}" text-anchor="middle">${d.etiqueta}</text>
      </g>`;
  });

  return `
    <div class="grafica">
      <svg viewBox="0 0 ${ANCHO} ${ALTO}" role="img" aria-label="Ingresos por mes">
        ${lineas.join('')}
        ${barras.join('')}
      </svg>
    </div>
    <div class="leyenda mt-3">
      <span><i class="leyenda__punto leyenda__punto--navy"></i>Recaudado</span>
      <span><i class="leyenda__punto leyenda__punto--gris"></i>Esperado</span>
    </div>`;
}

/**
 * Barras horizontales para distribuciones (alumnos por nivel, etc.).
 * @param {Array<{etiqueta:string, valor:number, total?:number}>} datos
 */
export function barrasHorizontales(datos = []) {
  if (!datos.length) return sinDatos('Sin datos para graficar.');

  const suma = datos.reduce((acumulado, d) => acumulado + Number(d.valor ?? 0), 0);
  const total = Number(datos[0]?.total ?? suma) || 1;

  const filas = datos.map((d) => {
    const valor = Number(d.valor ?? 0);
    const porcentaje = Math.min(100, Math.round((valor / total) * 100));
    return `
      <div class="distribucion">
        <div class="distribucion__fila">
          <span class="distribucion__etiqueta">${d.etiqueta}</span>
          <span class="distribucion__valor mono">${numero(valor)} · ${porcentaje}%</span>
        </div>
        <div class="barra-avance">
          <div class="barra-avance__valor" style="width:${porcentaje}%"></div>
        </div>
      </div>`;
  });

  return `<div class="distribucion-lista">${filas.join('')}</div>`;
}

/** Línea de tendencia mensual (recaudado acumulado vs meta). */
export function lineaTendencia(datos = []) {
  if (datos.length < 2) return sinDatos('Se necesitan al menos dos meses para graficar.');

  const maximo = Math.max(...datos.map((d) => d.valor), 1);
  const anchoUtil = ANCHO - MARGEN.izquierda - MARGEN.derecha;
  const altoUtil = ALTO - MARGEN.arriba - MARGEN.abajo;
  const paso = anchoUtil / (datos.length - 1);
  const y = (valor) => MARGEN.arriba + altoUtil - (valor / maximo) * altoUtil;

  const puntos = datos.map((d, i) => `${MARGEN.izquierda + paso * i},${y(d.valor)}`).join(' ');
  const area = `${MARGEN.izquierda},${MARGEN.arriba + altoUtil} ${puntos} ${MARGEN.izquierda + paso * (datos.length - 1)},${MARGEN.arriba + altoUtil}`;

  const etiquetas = datos
    .map(
      (d, i) =>
        `<text class="grafica__etiqueta" x="${MARGEN.izquierda + paso * i}" y="${ALTO - 10}" text-anchor="middle">${d.etiqueta}</text>`,
    )
    .join('');

  const puntosCirculo = datos
    .map(
      (d, i) =>
        `<circle class="grafica__punto" cx="${MARGEN.izquierda + paso * i}" cy="${y(d.valor)}" r="3.5"><title>${d.etiqueta}: ${dinero(d.valor)}</title></circle>`,
    )
    .join('');

  return `
    <div class="grafica">
      <svg viewBox="0 0 ${ANCHO} ${ALTO}" role="img" aria-label="Tendencia de cobranza">
        <polygon class="grafica__area" points="${area}" />
        <polyline class="grafica__linea" points="${puntos}" />
        ${puntosCirculo}
        ${etiquetas}
      </svg>
    </div>`;
}
