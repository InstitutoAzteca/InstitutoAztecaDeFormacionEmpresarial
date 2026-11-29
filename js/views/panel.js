// views/panel.js — tablero principal. Cambia según el rol de la sesión.

import { ROL } from '../config.js';
import { estado } from '../state.js';
import { listarAlumnos } from '../services/alumnos.js';
import { ingresosPorMes, totalesPeriodo, adeudosPorAlumno } from '../services/pagos.js';
import { listar } from '../services/db.js';
import { TABLAS } from '../config.js';
import {
  dinero, mesActual, anioActual, nombreMes, nombreMesCorto, enlaceWhatsApp,
  diasEnMes, diasAtraso,
} from '../utils/dates.js';
import { escapeHTML, ICONO } from '../utils/ui.js';
import { barrasComparadas, barrasHorizontales } from './graficas.js';

export async function renderPanel(contenido, { rol }) {
  const esAdmin = rol === ROL.ADMIN;

  const [alumnos, totales, meses, niveles] = await Promise.all([
    listarAlumnos({ estado: 'activo' }),
    totalesPeriodo(),
    ingresosPorMes(),
    listar(TABLAS.niveles, { orden: { columna: 'orden', asc: true } }),
  ]);

  if (esAdmin) {
    contenido.innerHTML = await panelAdmin({ alumnos, totales, meses, niveles });
  } else {
    contenido.innerHTML = await panelMaestra({ alumnos, niveles });
  }

  if (esAdmin) {
    const detalle = await detalleMorosos(alumnos, meses);
    const contenedor = contenido.querySelector('#panel-morosos');
    if (contenedor) contenedor.innerHTML = detalle;
  }
}

// ------------------------------------------------------------------ admin --
async function panelAdmin({ alumnos, totales, meses, niveles }) {
  const mes = mesActual();
  const anio = anioActual();
  const diaHoy = new Date().getDate();
  const diasMes = diasEnMes(mes, anio);
  const diaLimite = Number(niveles[0]?.dia_limite_pago ?? 15);

  const porNivel = new Map();
  for (const alumno of alumnos) {
    const clave = alumno.nivel?.nombre ?? 'Sin nivel';
    porNivel.set(clave, (porNivel.get(clave) ?? 0) + 1);
  }

  const bajas = await listar(TABLAS.alumnos, { filtros: { estado: 'baja' } });

  const kpis = [
    {
      etiqueta: `Recaudado · ${nombreMesCorto(mes)}`,
      valor: dinero(totales.recaudado),
      nota: `<b>${totales.porcentaje}%</b> de lo esperado`,
      tono: 'exito',
      enlace: '#/pagos',
      destino: 'Ver el registro de pagos',
    },
    {
      etiqueta: 'Pendiente del mes',
      valor: dinero(totales.pendiente),
      nota: `<b>${totales.morosos}</b> alumno(s) con mensualidad pendiente`,
      tono: totales.pendiente > 0 ? 'aviso' : 'exito',
      enlace: '#/pagos',
      destino: 'Ir a mensualidades',
    },
    {
      etiqueta: 'Alumnos activos',
      valor: String(alumnos.length),
      nota: `<b>${bajas.length}</b> baja(s) registradas`,
      tono: 'neutro',
      enlace: '#/alumnos',
      destino: 'Ver el listado de alumnos',
    },
    {
      etiqueta: 'Ingresos del año',
      valor: dinero(meses.reduce((suma, m) => suma + m.recaudado, 0)),
      nota: estado.config?.ciclo_activo
        ? `Ciclo ${escapeHTML(estado.config.ciclo_activo)}`
        : 'Configura el ciclo escolar en Configuración',
      tono: 'oro',
      enlace: '#/estadisticas',
      destino: 'Ver estadísticas',
    },
  ];

  const datosGrafica = meses.map((m) => ({
    etiqueta: nombreMesCorto(m.mes),
    recaudado: m.recaudado,
    esperado: m.esperado,
  }));

  const niveles_ = [...porNivel.entries()];

  return `
    <div class="pagina">
      <div class="pagina__cabecera">
        <div>
          <p class="antetitulo">Instituto Azteca de Formación Empresarial</p>
          <h1 class="pagina__titulo">Panel de administración</h1>
          <p class="pagina__sub">Resumen de ingresos, matrícula y cartera de ${nombreMes(mes).toLowerCase()} de ${anio}.</p>
        </div>
        <div class="pagina__acciones">
          <a class="btn btn--borde" href="#/alumnos">Ver alumnos</a>
          <a class="btn btn--borde" href="#/estadisticas">Ver estadísticas</a>
          <a class="btn btn--primario" href="#/pagos">Registrar pagos</a>
        </div>
      </div>

      <section class="kpis">
        ${kpis
          .map(
            (kpi) => `
          <a class="kpi kpi--${kpi.tono}" href="${kpi.enlace}" aria-label="${escapeHTML(kpi.destino)}">
            <span class="kpi__etiqueta">${escapeHTML(kpi.etiqueta)}</span>
            <strong class="kpi__valor">${kpi.valor}</strong>
            <span class="kpi__nota">${kpi.nota}</span>
          </a>`,
          )
          .join('')}
      </section>

      ${lineaCobranza({ mes, anio, diaHoy, diasMes, diaLimite, totales })}

      <div class="rejilla rejilla--3">
        <section class="tarjeta rejilla__ancho">
          <div class="tarjeta__cabecera">
            <h2 class="tarjeta__titulo">Ingresos mensuales</h2>
            <span class="pequeno tenue">${anio}</span>
          </div>
          <div class="tarjeta__cuerpo">
            ${barrasComparadas(datosGrafica)}
          </div>
        </section>

        <section class="tarjeta">
          <div class="tarjeta__cabecera">
            <h2 class="tarjeta__titulo">Matrícula por nivel</h2>
            <a class="btn btn--sm btn--borde" href="#/alumnos">Ver todos</a>
          </div>
          <div class="tarjeta__cuerpo">
            ${
              niveles_.length
                ? barrasHorizontales(
                    niveles_.map(([nivel, total]) => ({
                      etiqueta: nivel,
                      valor: total,
                      total: alumnos.length,
                    })),
                  )
                : '<div class="vacio vacio--plano"><h3 class="vacio__titulo">Sin matrícula</h3><p class="vacio__texto">Registra al primer alumno para ver la distribución por nivel.</p><div class="vacio__accion"><a class="btn btn--primario" href="#/alumnos">Registrar alumno</a></div></div>'
            }
            <p class="pequeno tenue mt-4">${niveles.length} nivel(es) configurados.</p>
          </div>
        </section>
      </div>

      <section class="tarjeta">
        <div class="tarjeta__cabecera">
          <h2 class="tarjeta__titulo">Cartera con mensualidad pendiente</h2>
          <a class="btn btn--sm btn--borde" href="#/pagos">Abrir mensualidades</a>
        </div>
        <div class="tarjeta__cuerpo tarjeta__cuerpo--liso" id="panel-morosos" aria-live="polite">
          <div class="cargando cargando--fila"><span></span><span></span><span></span><span></span></div>
        </div>
      </section>
    </div>`;
}

/**
 * Línea de tiempo de cobranza: los días del mes, el día de vencimiento y
 * el avance de lo recaudado. Es el calendario real de la cobranza.
 */
function lineaCobranza({ mes, anio, diaHoy, diasMes, diaLimite, totales }) {
  const marcas = Array.from({ length: diasMes }, (_, i) => i + 1);
  const pct = (dia) => ((dia - 0.5) / diasMes) * 100;
  const acotado = (dia) => `clamp(4.5rem, ${pct(dia)}%, calc(100% - 4.5rem))`;

  const ticks = marcas
    .map((dia) => {
      const clases = ['linea-tiempo__dia'];
      if (dia < diaHoy) clases.push('linea-tiempo__dia--lleno');
      if (dia === diaHoy) clases.push('linea-tiempo__dia--hoy');
      return `<span class="${clases.join(' ')}"></span>`;
    })
    .join('');

  const cobrado = totales.esperado > 0
    ? Math.min(100, Math.round((totales.recaudado / totales.esperado) * 100))
    : 0;
  const diferencia = diaLimite - diaHoy;
  const plazo = diferencia > 0
    ? `Faltan ${diferencia} ${diferencia === 1 ? 'día' : 'días'} para el vencimiento.`
    : diferencia === 0
      ? 'El vencimiento es hoy.'
      : `El vencimiento pasó hace ${Math.abs(diferencia)} ${Math.abs(diferencia) === 1 ? 'día' : 'días'}.`;

  return `
    <section class="tarjeta">
      <div class="tarjeta__cabecera">
        <div>
          <h2 class="tarjeta__titulo">Cobranza de ${nombreMes(mes).toLowerCase()}</h2>
          <p class="pequeno tenue">La mensualidad vence el ${diaLimite} de cada mes.</p>
        </div>
        <a class="btn btn--sm btn--borde" href="#/pagos">Registrar pagos</a>
      </div>
      <div class="tarjeta__cuerpo">
        <div class="cobranza">
          <div class="cobranza__cifras">
            <div class="cobranza__cifra">
              <span class="cobranza__etiqueta">Recaudado</span>
              <strong class="cobranza__valor">${dinero(totales.recaudado)}</strong>
            </div>
            <div class="cobranza__cifra">
              <span class="cobranza__etiqueta">Esperado</span>
              <strong class="cobranza__valor">${dinero(totales.esperado)}</strong>
            </div>
            <div class="cobranza__cifra cobranza__cifra--pendiente">
              <span class="cobranza__etiqueta">Pendiente</span>
              <strong class="cobranza__valor">${dinero(totales.pendiente)}</strong>
            </div>
          </div>

          <div class="cobranza__avance">
            <div class="barra-avance">
              <div class="barra-avance__valor${cobrado >= 100 ? ' barra-avance__valor--exito' : ''}" style="width:${cobrado}%"></div>
            </div>
            <p class="pequeno tenue">${cobrado}% del mes cobrado · ${plazo}</p>
          </div>

          <div class="linea-tiempo">
            <div class="linea-tiempo__encima">
              <span class="linea-tiempo__nota linea-tiempo__nota--vencimiento" style="left:${acotado(diaLimite)}">Vencimiento · ${diaLimite}</span>
            </div>
            <div class="linea-tiempo__pista">
              ${ticks}
              <span class="linea-tiempo__marca linea-tiempo__marca--vencimiento" style="left:${pct(diaLimite)}%"></span>
              <span class="linea-tiempo__marca linea-tiempo__marca--hoy" style="left:${pct(diaHoy)}%"></span>
            </div>
            <div class="linea-tiempo__eje">
              <span>1</span>
              <span class="linea-tiempo__nota linea-tiempo__nota--hoy" style="left:${acotado(diaHoy)}">Hoy · ${diaHoy}/${diasMes}</span>
            </div>
          </div>
        </div>
      </div>
    </section>`;
}

async function detalleMorosos(alumnos, meses) {
  const adeudos = await adeudosPorAlumno();
  if (!adeudos.size) {
    return `
      <div class="vacio vacio--plano">
        <h3 class="vacio__titulo">Sin pendientes</h3>
        <p class="vacio__texto">Todos los alumnos con mensualidad registrada están al corriente.</p>
        <div class="vacio__accion"><a class="btn btn--borde" href="#/pagos">Abrir mensualidades</a></div>
      </div>`;
  }

  const porId = new Map(alumnos.map((a) => [a.id, a]));
  const anio = anioActual();
  const filas = [...adeudos.entries()]
    .map(([alumnoId, info]) => ({ alumno: porId.get(alumnoId), info }))
    .filter((f) => f.alumno)
    .sort((a, b) => b.info.monto - a.info.monto);

  const total = filas.reduce((suma, f) => suma + f.info.monto, 0);

  return `
    <div class="tabla-envoltura">
      <table class="tabla tabla--apilable">
        <thead>
          <tr>
            <th scope="col">Alumno</th>
            <th scope="col">Mes pendientes</th>
            <th scope="col" class="tabla__num">Días de atraso</th>
            <th scope="col" class="tabla__num">Adeudo</th>
            <th scope="col" class="tabla__acciones">Recordar</th>
          </tr>
        </thead>
        <tbody>
          ${filas
            .map(
              ({ alumno, info }) => {
                const diaLimite = Number(alumno.nivel?.dia_limite_pago ?? 15);
                const atraso = Math.max(...info.meses.map((m) => diasAtraso(m, anio, diaLimite)), 0);
                return `
            <tr>
              <td data-label="Alumno">
                <div class="celda-principal">
                  <span class="celda-principal__titulo">${escapeHTML([alumno.nombre, alumno.apellidos].filter(Boolean).join(' '))}</span>
                  <span class="celda-principal__meta">${escapeHTML(alumno.codigo)} · ${escapeHTML(alumno.nivel?.nombre ?? '')}</span>
                </div>
              </td>
              <td data-label="Meses" class="pequeno">${info.meses.map((m) => nombreMesCorto(m)).join(', ')}</td>
              <td data-label="Atraso" class="tabla__num">
                ${atraso > 0 ? `<span class="pastilla pastilla--aviso">${atraso} d</span>` : '<span class="tenue">—</span>'}
              </td>
              <td data-label="Adeudo" class="tabla__num mono">${dinero(info.monto)}</td>
              <td data-label="" class="tabla__acciones">
                <a class="btn btn--sm btn--borde" href="${enlaceWhatsApp(alumno.telefono)}" target="_blank" rel="noopener" aria-label="Recordar a ${escapeHTML(alumno.nombre)} por WhatsApp">${ICONO.whatsapp}<span>WhatsApp</span></a>
              </td>
            </tr>`;
              },
            )
            .join('')}
        </tbody>
        <tfoot>
          <tr>
            <td data-label="Total" class="titulo-mini" colspan="3">Total por cobrar</td>
            <td data-label="Adeudo" class="tabla__num mono titulo-mini">${dinero(total)}</td>
            <td data-label=""></td>
          </tr>
        </tfoot>
      </table>
    </div>`;
}

// ---------------------------------------------------------------- maestra --
async function panelMaestra({ alumnos, niveles }) {
  const grupos = await listar(TABLAS.grupos, { orden: { columna: 'nombre', asc: true } });
  const calificaciones = await listar(TABLAS.calificaciones);
  const todos = await listarAlumnos({ estado: null });
  const estaAnio = new Set(calificaciones.map((c) => c.alumno_id)).size;

  const gruposPropios = grupos.filter((g) => !g.docente_id || g.docente_id === estado.perfil?.id);
  const evaluados = new Set(calificaciones.map((c) => c.alumno_id));

  // Avance de calificaciones por grupo
  const avance = grupos.map((grupo) => {
    const delGrupo = todos.filter((a) => a.grupo_id === grupo.id);
    const conNota = delGrupo.filter((a) => evaluados.has(a.id)).length;
    return {
      grupo,
      total: delGrupo.length,
      conNota,
      porcentaje: delGrupo.length ? Math.round((conNota / delGrupo.length) * 100) : 0,
    };
  });

  const kpis = [
    { etiqueta: 'Alumnos activos', valor: String(alumnos.length), nota: 'Matrícula total', tono: 'neutro', enlace: '#/alumnos', destino: 'Ver alumnos' },
    { etiqueta: 'Grupos', valor: String(grupos.length), nota: `${gruposPropios.length} a tu cargo`, tono: 'neutro', enlace: '#/calificaciones', destino: 'Ver grupos' },
    { etiqueta: 'Con calificaciones', valor: String(estaAnio), nota: 'Alumnos evaluados', tono: 'exito', enlace: '#/calificaciones', destino: 'Ver calificaciones' },
    { etiqueta: 'Niveles', valor: String(niveles.length), nota: 'Programas disponibles', tono: 'oro', enlace: '#/alumnos', destino: 'Ver alumnos' },
  ];

  return `
    <div class="pagina">
      <div class="pagina__cabecera">
        <div>
          <p class="antetitulo">Instituto Azteca de Formación Empresarial</p>
          <h1 class="pagina__titulo">Panel docente</h1>
          <p class="pagina__sub">Alumnos, grupos y avance de calificaciones${estado.config?.ciclo_activo ? ` del ciclo ${escapeHTML(estado.config.ciclo_activo)}` : ''}.</p>
        </div>
        <div class="pagina__acciones">
          <a class="btn btn--borde" href="#/alumnos">Ver alumnos</a>
          <a class="btn btn--primario" href="#/calificaciones">Capturar calificaciones</a>
        </div>
      </div>

      <section class="kpis">
        ${kpis
          .map(
            (kpi) => `
          <a class="kpi kpi--${kpi.tono}" href="${kpi.enlace}" aria-label="${escapeHTML(kpi.destino)}">
            <span class="kpi__etiqueta">${escapeHTML(kpi.etiqueta)}</span>
            <strong class="kpi__valor">${kpi.valor}</strong>
            <span class="kpi__nota">${escapeHTML(kpi.nota)}</span>
          </a>`,
          )
          .join('')}
      </section>

      <section class="tarjeta">
        <div class="tarjeta__cabecera">
          <div>
            <h2 class="tarjeta__titulo">Avance de calificaciones</h2>
            <p class="pequeno tenue">Alumnos con al menos una nota capturada por grupo.</p>
          </div>
          <a class="btn btn--sm btn--borde" href="#/calificaciones">Capturar</a>
        </div>
        <div class="tarjeta__cuerpo">
          ${
            avance.length
              ? `<div class="distribucion-lista">
                  ${avance
                    .map(
                      (fila) => `
                    <div class="distribucion">
                      <div class="distribucion__fila">
                        <span class="distribucion__etiqueta">${escapeHTML(fila.grupo.nombre)}</span>
                        <span class="distribucion__valor mono">${fila.conNota} de ${fila.total} · ${fila.porcentaje}%</span>
                      </div>
                      <div class="barra-avance">
                        <div class="barra-avance__valor${fila.porcentaje === 100 ? ' barra-avance__valor--exito' : ''}" style="width:${fila.porcentaje}%"></div>
                      </div>
                    </div>`,
                    )
                    .join('')}
                </div>`
              : '<p class="pequeno tenue">Aún no hay grupos registrados.</p>'
          }
        </div>
      </section>

      <section class="tarjeta">
        <div class="tarjeta__cabecera">
          <div>
            <h2 class="tarjeta__titulo">Grupos del ciclo</h2>
            <p class="pequeno tenue">${grupos.length} grupo(s) · ${gruposPropios.length} a tu cargo</p>
          </div>
          <a class="btn btn--sm btn--borde" href="#/calificaciones">Ir a calificaciones</a>
        </div>
        <div class="tarjeta__cuerpo tarjeta__cuerpo--liso">
          ${
            grupos.length
              ? `<div class="tabla-envoltura"><table class="tabla tabla--apilable">
                  <thead><tr><th scope="col">Grupo</th><th scope="col">Nivel</th><th scope="col">Ciclo</th><th scope="col">Horario</th></tr></thead>
                  <tbody>
                    ${grupos
                      .map(
                        (grupo) => `
                      <tr>
                        <td data-label="Grupo" class="celda-principal__titulo">${escapeHTML(grupo.nombre)}</td>
                        <td data-label="Nivel">${escapeHTML(niveles.find((n) => n.id === grupo.nivel_id)?.nombre ?? '—')}</td>
                        <td data-label="Ciclo" class="mono pequeno">${escapeHTML(grupo.ciclo || '—')}</td>
                        <td data-label="Horario" class="pequeno">${escapeHTML(grupo.horario || '—')}</td>
                      </tr>`,
                      )
                      .join('')}
                  </tbody>
                </table></div>`
              : `<div class="vacio vacio--plano">
                  <h3 class="vacio__titulo">Aún no hay grupos</h3>
                  <p class="vacio__texto">El administrador debe registrar los grupos antes de capturar calificaciones.</p>
                </div>`
          }
        </div>
      </section>
    </div>`;
}
