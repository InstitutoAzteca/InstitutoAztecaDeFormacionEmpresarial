// views/ficha.js — expediente del alumno: datos, documentos, pagos, calificaciones.

import { ROL, TABLAS, TIPOS_DOCUMENTO, TIPOS_ARCHIVO, METODOS_PAGO, CONCEPTOS } from '../config.js';
import { estado } from '../state.js';
import { obtenerAlumno, registrarBaja, reingresarAlumno } from '../services/alumnos.js';
import { documentosDeAlumno, subirDocumento, enlaceDocumento, borrarDocumento, reemplazarDocumento, tamanoLegible, etiquetaTipoArchivo } from '../services/documentos.js';
import { pagosDeAlumno, registrarPago, etiquetaMetodo, etiquetaConcepto } from '../services/pagos.js';
import { calificacionesDeAlumno, resumenAcademico } from '../services/calificaciones.js';
import { constanciasDeAlumno } from '../services/constancias.js';
import { listar as listarTabla, urlFirmada } from '../services/db.js';
import {
  escapeHTML, aviso, confirmar, abrirModal, ICONO, iniciales, colorAvatar,
  botonCargando, enfocarError,
} from '../utils/ui.js';
import {
  dinero, fechaLarga, formatoFecha, hoyISO, nombreMes, nombreMesCorto, mesActual,
  anioActual, periodoVencido, textoVencimiento,
} from '../utils/dates.js';
import { abrirFormularioAlumno } from './alumnos.js';

const ESTADO_PAGO = {
  pagada: '<span class="pastilla pastilla--exito">Pagada</span>',
  pendiente: '<span class="pastilla pastilla--aviso">Pendiente</span>',
  becado: '<span class="pastilla pastilla--info">Becado</span>',
  condonado: '<span class="pastilla pastilla--neutro">Condonado</span>',
};

export async function renderFicha(contenido, { alumnoId, rol }) {
  const esAdmin = rol === ROL.ADMIN;

  const alumno = await obtenerAlumno(alumnoId);
  if (!alumno) {
    contenido.innerHTML = `
      <div class="vacio">
        <h2 class="vacio__titulo">Alumno no encontrado</h2>
        <p class="vacio__texto">El expediente que buscas ya no existe.</p>
        <div class="vacio__accion"><a class="btn btn--borde" href="#/alumnos">Volver al listado</a></div>
      </div>`;
    return;
  }

  const [niveles, grupos] = await Promise.all([
    listarTabla(TABLAS.niveles, { orden: { columna: 'orden', asc: true } }),
    listarTabla(TABLAS.grupos, { orden: { columna: 'nombre', asc: true } }),
  ]);

  const nombre = [alumno.nombre, alumno.apellidos].filter(Boolean).join(' ');

  contenido.innerHTML = `
    <div class="pagina">
      <div class="pagina__cabecera">
        <div class="ficha-cabecera">
          <span class="avatar avatar--grande" id="ficha-avatar">··</span>
          <div>
            <p class="antetitulo"><a href="#/alumnos">Alumnos</a> / Expediente</p>
            <h1 class="pagina__titulo">${escapeHTML(nombre)}</h1>
            <div class="ficha-chips" id="ficha-chips"></div>
          </div>
        </div>
        <div class="pagina__acciones">
          <a class="btn btn--borde" href="#/alumnos">Volver al listado</a>
          ${esAdmin ? `<button class="btn btn--borde" type="button" id="btn-editar">${ICONO.editar} Editar</button>` : ''}
          ${esAdmin ? `<button class="btn btn--primario" type="button" id="btn-pago">${ICONO.pagos} Registrar pago</button>` : ''}
        </div>
      </div>

      <section class="kpis" id="ficha-kpis"></section>

      <section class="tarjeta">
        <div class="tarjeta__cuerpo tarjeta__cuerpo--liso">
          <nav class="pestanas pestanas--sola" role="tablist" aria-label="Contenido del expediente">
            <button class="pestana is-activa" type="button" role="tab" id="tab-datos" aria-controls="panel-contenido" aria-selected="true" data-panel="datos">Datos</button>
            <button class="pestana" type="button" role="tab" id="tab-documentos" aria-controls="panel-contenido" aria-selected="false" data-panel="documentos">Documentos</button>
            <button class="pestana" type="button" role="tab" id="tab-pagos" aria-controls="panel-contenido" aria-selected="false" data-panel="pagos">Pagos</button>
            <button class="pestana" type="button" role="tab" id="tab-calificaciones" aria-controls="panel-contenido" aria-selected="false" data-panel="calificaciones">Calificaciones</button>
            <button class="pestana" type="button" role="tab" id="tab-expediente" aria-controls="panel-contenido" aria-selected="false" data-panel="expediente">Oficiales</button>
          </nav>
          <div id="panel-contenido" role="tabpanel" aria-labelledby="tab-datos"></div>
        </div>
      </section>
    </div>`;

  const panel = contenido.querySelector('#panel-contenido');
  const kpis = contenido.querySelector('#ficha-kpis');
  const chips = contenido.querySelector('#ficha-chips');

  const avatar = contenido.querySelector('#ficha-avatar');
  avatar.textContent = iniciales(alumno.nombre, alumno.apellidos);
  avatar.style.background = colorAvatar(nombre);

  const pintarChips = () => {
    const lista = [
      `<span class="chip chip--mono">${escapeHTML(alumno.codigo)}</span>`,
      alumno.nivel ? `<span class="chip chip--navy">${escapeHTML(alumno.nivel.nombre)}</span>` : '',
      alumno.grupo ? `<span class="chip">${escapeHTML(alumno.grupo.nombre)}</span>` : '',
      `<span class="chip">Ciclo ${escapeHTML(alumno.ciclo || '—')}</span>`,
      alumno.becado ? '<span class="chip chip--info">Becado</span>' : '',
      alumno.estado === 'baja' ? '<span class="chip chip--error">Baja</span>' : '',
    ].filter(Boolean);
    chips.innerHTML = lista.join('');
  };
  pintarChips();

  const pintarKpis = async () => {
    const [pagos, calificaciones, documentos] = await Promise.all([
      pagosDeAlumno(alumno.id),
      calificacionesDeAlumno(alumno.id),
      documentosDeAlumno(alumno.id),
    ]);

    const pagado = pagos
      .filter((p) => p.estado === 'pagada')
      .reduce((s, p) => s + Number(p.monto ?? 0), 0);
    const pendiente = pagos
      .filter((p) => p.estado === 'pendiente')
      .reduce((s, p) => s + Number(p.monto ?? 0), 0);
    const resumen = resumenAcademico(calificaciones, estado.config?.escala_minima ?? 6);

    kpis.innerHTML = `
      <article class="kpi kpi--exito">
        <span class="kpi__etiqueta">Pagado</span>
        <strong class="kpi__valor">${dinero(pagado)}</strong>
        <span class="kpi__nota">${pagos.filter((p) => p.estado === 'pagada').length} mensualidad(es)</span>
      </article>
      <article class="kpi kpi--${pendiente > 0 ? 'aviso' : 'neutro'}">
        <span class="kpi__etiqueta">Adeudo</span>
        <strong class="kpi__valor">${dinero(pendiente)}</strong>
        <span class="kpi__nota">${pagos.filter((p) => p.estado === 'pendiente').length} pendiente(s)</span>
      </article>
      <article class="kpi kpi--oro">
        <span class="kpi__etiqueta">Promedio general</span>
        <strong class="kpi__valor">${resumen.promedioGeneral ?? '—'}</strong>
        <span class="kpi__nota">${resumen.totalMaterias} materia(s) · ${resumen.aprobado === null ? 'sin evaluaciones' : resumen.aprobado ? 'aprobado' : 'en riesgo'}</span>
      </article>
      <article class="kpi kpi--neutro">
        <span class="kpi__etiqueta">Documentación</span>
        <strong class="kpi__valor">${documentos.length}</strong>
        <span class="kpi__nota">archivo(s) PDF</span>
      </article>`;
  };

  const paneles = {
    datos: () => panelDatos(alumno, esAdmin),
    documentos: () => panelDocumentos(alumno, esAdmin),
    pagos: () => panelPagos(alumno, esAdmin),
    calificaciones: () => panelCalificaciones(alumno),
    expediente: () => panelExpediente(alumno, esAdmin),
  };

  let panelActivo = 'datos';

  const recargar = async () => {
    const actualizado = await obtenerAlumno(alumnoId);
    if (actualizado) Object.assign(alumno, actualizado);
    pintarChips();
    await pintarKpis();
    await mostrar(panelActivo);
  };

  const mostrar = async (nombre) => {
    panelActivo = nombre;
    panel.innerHTML = '<div class="cargando cargando--bloque"><span class="cargando__giro"></span></div>';
    panel.innerHTML = await paneles[nombre]();
    panel.setAttribute('aria-labelledby', `tab-${nombre}`);
    if (nombre === 'datos') conectarDatos(alumno, esAdmin, panel, recargar);
    if (nombre === 'documentos') conectarDocumentos(alumno, esAdmin, panel, recargar);
    if (nombre === 'pagos') conectarPagos(alumno, esAdmin, panel, recargar);
    if (nombre === 'expediente') conectarExpediente(alumno, esAdmin, panel);
  };

  contenido.querySelectorAll('[data-panel]').forEach((boton) => {
    boton.addEventListener('click', () => {
      contenido.querySelectorAll('[data-panel]').forEach((b) => {
        b.classList.remove('is-activa');
        b.setAttribute('aria-selected', 'false');
      });
      boton.classList.add('is-activa');
      boton.setAttribute('aria-selected', 'true');
      mostrar(boton.dataset.panel);
    });
  });

  contenido.querySelector('#btn-editar')?.addEventListener('click', () => {
    abrirFormularioAlumno({
      niveles,
      grupos,
      alumno,
      alGuardar: async () => {
        aviso('Datos actualizados', 'exito');
        await recargar();
      },
    });
  });

  contenido.querySelector('#btn-pago')?.addEventListener('click', () => {
    abrirFormularioPago(alumno, async () => {
      await recargar();
    });
  });

  await pintarKpis();
  await mostrar('datos');
}

// ------------------------------------------------------------------ datos --
function panelDatos(alumno, esAdmin) {
  return `
    <div class="pestanas__panel">
      <div class="rejilla rejilla--3">
        <div>
          <h3 class="seccion__titulo mb-3">Identificación</h3>
          <div class="datos">
            <span class="datos__clave">Nombre</span><span class="datos__valor">${escapeHTML([alumno.nombre, alumno.apellidos].filter(Boolean).join(' '))}</span>
            <span class="datos__clave">Matrícula</span><span class="datos__valor mono">${escapeHTML(alumno.codigo)}</span>
            <span class="datos__clave">CURP</span><span class="datos__valor mono">${escapeHTML(alumno.curp || '—')}</span>
            <span class="datos__clave">Fecha de nacimiento</span><span class="datos__valor">${escapeHTML(alumno.fecha_nacimiento ? fechaLarga(alumno.fecha_nacimiento) : '—')}</span>
          </div>
        </div>
        <div>
          <h3 class="seccion__titulo mb-3">Académico</h3>
          <div class="datos">
            <span class="datos__clave">Nivel</span><span class="datos__valor">${escapeHTML(alumno.nivel?.nombre ?? '—')}</span>
            <span class="datos__clave">Grupo</span><span class="datos__valor">${escapeHTML(alumno.grupo?.nombre ?? '—')}</span>
            <span class="datos__clave">Ciclo</span><span class="datos__valor mono">${escapeHTML(alumno.ciclo || '—')}</span>
            <span class="datos__clave">Inscripción</span><span class="datos__valor">${escapeHTML(fechaLarga(alumno.fecha_inscripcion))}</span>
            <span class="datos__clave">Mensualidad</span><span class="datos__valor">${dinero(alumno.nivel?.mensualidad ?? 0)}</span>
          </div>
        </div>
        <div>
          <h3 class="seccion__titulo mb-3">Contacto</h3>
          <div class="datos">
            <span class="datos__clave">Correo</span><span class="datos__valor">${escapeHTML(alumno.email || '—')}</span>
            <span class="datos__clave">Teléfono</span><span class="datos__valor">${escapeHTML(alumno.telefono || '—')}</span>
            <span class="datos__clave">Domicilio</span><span class="datos__valor">${escapeHTML(alumno.direccion || '—')}</span>
            <span class="datos__clave">Tutor</span><span class="datos__valor">${escapeHTML(alumno.tutor_nombre || '—')}</span>
            <span class="datos__clave">Tel. tutor</span><span class="datos__valor">${escapeHTML(alumno.tutor_telefono || '—')}</span>
          </div>
        </div>
      </div>

      ${alumno.observaciones ? `<div class="mt-5"><h3 class="seccion__titulo mb-3">Observaciones</h3><p class="pequeno">${escapeHTML(alumno.observaciones)}</p></div>` : ''}

      ${
        esAdmin
          ? `<hr class="separador" />
             <div class="fila">
               ${
                 alumno.estado === 'baja'
                   ? '<button class="btn btn--borde" type="button" id="btn-reingresar">Reingresar alumno</button>'
                   : '<button class="btn btn--peligro" type="button" id="btn-baja">Registrar baja</button>'
               }
             </div>`
          : ''
      }
    </div>`;
}

// ------------------------------------------------------------- documentos --
function panelDocumentos(alumno, esAdmin) {
  return `
    <div class="pestanas__panel">
      <div class="fila--separada mb-4">
        <div>
          <h3 class="seccion__titulo">Documentación del alumno</h3>
          <p class="pequeno tenue">Archivos PDF almacenados de forma segura.</p>
        </div>
      </div>
      <div class="carga mb-4">
        <select class="select" id="doc-tipo" aria-label="Tipo de documento">
          ${Object.entries(TIPOS_ARCHIVO)
            .map(([valor, etiqueta]) => `<option value="${valor}">${escapeHTML(etiqueta)}</option>`)
            .join('')}
        </select>
        <label class="btn btn--primario" for="input-doc-alumno">
          ${ICONO.subir} Subir PDF
        </label>
        <input type="file" id="input-doc-alumno" accept="application/pdf,.pdf" hidden />
      </div>
      <div id="lista-documentos">
        <div class="cargando cargando--fila"><span></span><span></span></div>
      </div>
    </div>`;
}

async function conectarDocumentos(alumno, esAdmin, raiz, recargar) {
  const lista = raiz.querySelector('#lista-documentos');
  if (!lista) return;

  const pintar = async () => {
    const documentos = await documentosDeAlumno(alumno.id);
    if (!documentos.length) {
      lista.innerHTML = `
        <div class="vacio vacio--plano">
          <h3 class="vacio__titulo">Sin documentos</h3>
          <p class="vacio__texto">Sube la identificación, el acta de nacimiento o cualquier documento que respalde el expediente.</p>
        </div>`;
      return;
    }

    lista.innerHTML = `
      <div class="docs-lista">
        ${documentos
          .map(
            (doc) => `
          <article class="doc">
            <span class="doc__icono">${ICONO.documento}</span>
            <div class="doc__datos">
              <span class="doc__nombre">${escapeHTML(doc.nombre_archivo)}</span>
              <span class="doc__meta">${escapeHTML(etiquetaTipoArchivo(doc.tipo))} · ${escapeHTML(tamanoLegible(doc.tamano))} · ${escapeHTML(formatoFecha(doc.creado_en))}</span>
            </div>
            <div class="doc__acciones">
              <button class="btn btn--sm btn--borde" type="button" data-descargar="${doc.id}">Ver</button>
              ${esAdmin ? `<button class="btn btn--sm btn--fantasma btn--icono" type="button" data-reemplazar="${doc.id}" aria-label="Reemplazar ${escapeHTML(doc.nombre_archivo)}" title="Reemplazar">${ICONO.reemplazar}</button>` : ''}
              ${esAdmin ? `<button class="btn btn--sm btn--fantasma btn--icono btn--fantasma--peligro" type="button" data-borrar="${doc.id}" aria-label="Eliminar ${escapeHTML(doc.nombre_archivo)}" title="Eliminar">${ICONO.borrar}</button>` : ''}
            </div>
          </article>`,
          )
          .join('')}
      </div>`;

    lista.querySelectorAll('[data-descargar]').forEach((boton) => {
      boton.addEventListener('click', async () => {
        const documento = documentos.find((d) => d.id === boton.dataset.descargar);
        try {
          const url = await enlaceDocumento(documento.path);
          window.open(url, '_blank', 'noopener');
        } catch (error) {
          aviso(error.message, 'error');
        }
      });
    });

    lista.querySelectorAll('[data-reemplazar]').forEach((boton) => {
      boton.addEventListener('click', () => {
        const documento = documentos.find((d) => d.id === boton.dataset.reemplazar);
        if (!documento) return;
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'application/pdf,.pdf';
        input.hidden = true;
        document.body.appendChild(input);
        input.addEventListener('change', async () => {
          const archivo = input.files?.[0];
          input.remove();
          if (!archivo) return;
          try {
            await reemplazarDocumento(documento, archivo, estado.perfil?.id ?? null);
            aviso('Documento actualizado', 'exito');
            await pintar();
            await recargar();
          } catch (error) {
            aviso(error.message || 'No se pudo reemplazar el documento.', 'error');
          }
        });
        input.click();
      });
    });

    lista.querySelectorAll('[data-borrar]').forEach((boton) => {
      boton.addEventListener('click', async () => {
        const documento = documentos.find((d) => d.id === boton.dataset.borrar);
        const ok = await confirmar({
          titulo: 'Eliminar documento',
          mensaje: `Se eliminará “${documento.nombre_archivo}” de forma permanente.`,
          textoOk: 'Eliminar',
          peligro: true,
        });
        if (!ok) return;
        await borrarDocumento(documento);
        aviso('Documento eliminado', 'exito');
        await pintar();
        await recargar();
      });
    });
  };

  await pintar();

  const input = raiz.querySelector('#input-doc-alumno');
  const selectTipo = raiz.querySelector('#doc-tipo');
  input?.addEventListener('change', async () => {
    const archivo = input.files?.[0];
    if (!archivo) return;
    try {
      await subirDocumento(alumno.id, archivo, selectTipo?.value || 'otro', estado.perfil?.id ?? null);
      aviso('Documento subido', 'exito');
      input.value = '';
      await pintar();
      await recargar();
    } catch (error) {
      aviso(error.message, 'error');
      input.value = '';
    }
  });
}

// ------------------------------------------------------------ baja / alta --
async function conectarDatos(alumno, esAdmin, raiz, recargar) {
  if (!esAdmin) return;

  raiz.querySelector('#btn-baja')?.addEventListener('click', async () => {
    const ok = await confirmar({
      titulo: 'Registrar baja',
      mensaje:
        'El alumno dejará de contar como activo y su mensualidad pendiente se conservará en la cartera.',
      textoOk: 'Continuar',
    });
    if (!ok) return;

    const modal = abrirModal({
      titulo: 'Baja del alumno',
      subtitulo: [alumno.nombre, alumno.apellidos].filter(Boolean).join(' '),
      cuerpo: `
        <form class="form" id="form-baja" novalidate>
          <div class="rejilla">
            <div class="campo">
              <label class="etiqueta" for="bj-fecha">Fecha de baja</label>
              <input class="input" type="date" id="bj-fecha" name="fecha_baja" value="${hoyISO()}" required />
            </div>
            <div class="campo">
              <label class="etiqueta" for="bj-tipo">Tipo de baja</label>
              <select class="select" id="bj-tipo" name="tipo">
                <option value="voluntaria">Voluntaria</option>
                <option value="academica">Académica</option>
                <option value="economica">Económica</option>
                <option value="administrativa">Administrativa</option>
                <option value="otra">Otra</option>
              </select>
            </div>
          </div>
          <div class="campo">
            <label class="etiqueta" for="bj-adeudo">Adeudo final</label>
            <input class="input" type="number" step="0.01" min="0" id="bj-adeudo" name="adeudo_final" value="0" />
          </div>
          <div class="campo">
            <label class="etiqueta" for="bj-motivo">Motivo</label>
            <textarea class="textarea" id="bj-motivo" name="motivo" required></textarea>
          </div>
          <p class="alerta alerta--error" id="bj-error" role="alert" hidden></p>
        </form>`,
      pie: `
        <button class="btn btn--borde" type="button" data-cerrar>Cancelar</button>
        <button class="btn btn--peligro" type="submit" form="form-baja">Registrar baja</button>`,
    });

    modal.panel.querySelector('[data-cerrar]').addEventListener('click', () => modal.close());

    const form = modal.panel.querySelector('#form-baja');
    const error = modal.panel.querySelector('#bj-error');
    const boton = modal.panel.querySelector('[type="submit"]');

    form.addEventListener('submit', async (evento) => {
      evento.preventDefault();
      error.setAttribute('hidden', '');
      const datos = Object.fromEntries(new FormData(form).entries());

      if (!datos.motivo?.trim()) {
        error.textContent = 'Escribe el motivo de la baja.';
        error.removeAttribute('hidden');
        enfocarError(form);
        return;
      }

      botonCargando(boton, true);
      try {
        await registrarBaja(alumno.id, datos, estado.perfil?.id ?? null);
        aviso('Baja registrada', 'exito');
        modal.close();
        await recargar();
      } catch (errorBaja) {
        error.textContent = errorBaja.message || 'No se pudo registrar la baja.';
        error.removeAttribute('hidden');
        botonCargando(boton, false);
      }
    });
  });

  raiz.querySelector('#btn-reingresar')?.addEventListener('click', async () => {
    const ok = await confirmar({
      titulo: 'Reingresar alumno',
      mensaje: 'El alumno volverá a estar activo en la plataforma.',
      textoOk: 'Reingresar',
    });
    if (!ok) return;
    await reingresarAlumno(alumno.id);
    aviso('Alumno reactivado', 'exito');
    await recargar();
  });
}

// ------------------------------------------------------------------ pagos --
function panelPagos(alumno, esAdmin) {
  const nivel = alumno.nivel ?? {};
  const diaLimite = Number(nivel.dia_limite_pago ?? 15);
  const condiciones = [
    `Mensualidad de ${dinero(nivel.mensualidad ?? 0)}`,
    `vence el ${diaLimite} de cada mes`,
    alumno.becado ? 'alumno becado: no se cobra' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return `
    <div class="pestanas__panel">
      <div class="fila--separada mb-4">
        <div>
          <h3 class="seccion__titulo">Historial de pagos</h3>
          <p class="pequeno tenue">Mensualidades registradas del ciclo actual.</p>
          <p class="pequeno tenue">${escapeHTML(condiciones)}</p>
        </div>
        ${esAdmin ? `<button class="btn btn--primario" type="button" id="btn-agregar-pago">${ICONO.agregar} Registrar pago</button>` : ''}
      </div>
      <div id="lista-pagos"><div class="cargando cargando--fila"><span></span><span></span></div></div>
    </div>`;
}

async function conectarPagos(alumno, esAdmin, raiz, recargar) {
  const lista = raiz.querySelector('#lista-pagos');
  if (!lista) return;

  const pintar = async () => {
    const pagos = await pagosDeAlumno(alumno.id);

    // Línea de meses: el estado de cobro del ciclo, de un vistazo.
    const anio = anioActual();
    const porMes = new Map(pagos.filter((p) => p.anio === anio).map((p) => [p.mes, p]));
    const meses = Array.from({ length: 12 }, (_, i) => {
      const mes = i + 1;
      const pago = porMes.get(mes) ?? null;
      const dentro = mes <= mesActual();
      const estado = pago?.estado ?? (dentro ? (alumno.becado ? 'becado' : 'pendiente') : null);
      return { mes, pago, estado };
    });

    const celda = (item) => {
      if (!item.estado) {
        return `<span class="linea-meses__celda linea-meses__celda--vacia" aria-hidden="true"></span>`;
      }
      const texto = `${nombreMes(item.mes)}: ${ESTADO_PAGO[item.estado]?.replace(/<[^>]+>/g, '').trim() ?? item.estado}${item.pago ? ` · ${dinero(item.pago.monto)}` : ''}`;
      const clase = {
        pagada: 'pastilla--exito',
        pendiente: 'pastilla--aviso',
        becado: 'pastilla--info',
        condonado: 'pastilla--neutro',
      }[item.estado] ?? 'pastilla--neutro';
      const letra = { pagada: 'P', pendiente: '•', becado: 'B', condonado: 'C' }[item.estado] ?? '·';
      return `<span class="linea-meses__celda pastilla ${clase}${letra === '•' ? ' pastilla--solo' : ' pastilla--letra'}" title="${escapeHTML(texto)}" aria-label="${escapeHTML(texto)}">${letra}</span>`;
    };

    const tablaPagos = pagos.length
      ? `
      <div class="tabla-envoltura">
        <table class="tabla tabla--apilable">
          <thead><tr><th scope="col">Periodo</th><th scope="col">Concepto</th><th scope="col" class="tabla__num">Monto</th><th scope="col">Estado</th><th scope="col">Fecha</th><th scope="col">Método</th><th scope="col" class="tabla__acciones"></th></tr></thead>
          <tbody>
            ${pagos
              .map(
                (p) => `
              <tr>
                <td data-label="Periodo" class="mono pequeno">${escapeHTML(nombreMes(p.mes))} ${p.anio}</td>
                <td data-label="Concepto" class="pequeno">${escapeHTML(etiquetaConcepto(p.concepto))}</td>
                <td data-label="Monto" class="tabla__num mono">${dinero(p.monto)}</td>
                <td data-label="Estado">${ESTADO_PAGO[p.estado] ?? escapeHTML(p.estado)}</td>
                <td data-label="Fecha" class="pequeno">${escapeHTML(p.fecha_pago ? formatoFecha(p.fecha_pago) : '—')}</td>
                <td data-label="Método" class="pequeno">${escapeHTML(etiquetaMetodo(p.metodo))}</td>
                <td data-label="" class="tabla__acciones">
                  ${p.folio ? `<span class="folio">${escapeHTML(p.folio)}</span>` : ''}
                  ${esAdmin ? `<button class="btn btn--sm btn--fantasma btn--icono" type="button" data-editar-pago="${p.id}" aria-label="Editar pago de ${escapeHTML(nombreMes(p.mes))}" title="Editar">${ICONO.editar}</button>` : ''}
                </td>
              </tr>`,
              )
              .join('')}
          </tbody>
        </table>
      </div>`
      : `
      <div class="vacio vacio--plano">
        <h3 class="vacio__titulo">Sin pagos registrados</h3>
        <p class="vacio__texto">Registra la primera mensualidad para iniciar el historial del alumno.</p>
        ${
          esAdmin
            ? '<div class="vacio__accion"><button class="btn btn--primario" type="button" id="btn-primero-pago">Registrar pago</button></div>'
            : ''
        }
      </div>`;

    lista.innerHTML = `
      <div class="linea-meses mb-4" role="list" aria-label="Estado del cobro por mes de ${anio}">
        ${meses
          .map(
            (item) => `
          <span class="linea-meses__mes" role="listitem">
            <span class="linea-meses__etiqueta">${nombreMesCorto(item.mes)}</span>
            ${celda(item)}
          </span>`,
          )
          .join('')}
      </div>
      ${tablaPagos}`;

    lista.querySelector('#btn-primero-pago')?.addEventListener('click', () => {
      abrirFormularioPago(alumno, async () => {
        await pintar();
        await recargar();
      });
    });

    lista.querySelectorAll('[data-editar-pago]').forEach((boton) => {
      boton.addEventListener('click', () => {
        const pago = pagos.find((p) => p.id === boton.dataset.editarPago);
        abrirFormularioPago(alumno, async () => {
          await pintar();
          await recargar();
        }, pago);
      });
    });
  };

  await pintar();

  raiz.querySelector('#btn-agregar-pago')?.addEventListener('click', () => {
    abrirFormularioPago(alumno, async () => {
      await pintar();
      await recargar();
    });
  });
}

/**
 * Formulario de registro de pago (alta o edición).
 */
export function abrirFormularioPago(alumno, alGuardar, pago = null) {
  const nivel = alumno.nivel ?? {};
  const diaLimite = Number(nivel.dia_limite_pago ?? 15);
  const esBecado = Boolean(alumno.becado);
  const mensualidad = Number(nivel.mensualidad ?? 0);

  // Periodo que toca cobrar según el día límite (con vencimiento el 15, hasta
  // el día 14 se cobra el mes anterior).
  const sugerido = pago ? { mes: pago.mes, anio: pago.anio } : periodoVencido(diaLimite);
  const mesSugerido = sugerido.mes;

  const estadoInicial = pago?.estado ?? (esBecado ? 'becado' : 'pagada');
  const montoInicial = pago?.monto ?? (esBecado ? 0 : mensualidad);

  const modal = abrirModal({
    titulo: pago ? 'Editar pago' : 'Registrar pago',
    subtitulo: [alumno.nombre, alumno.apellidos].filter(Boolean).join(' '),
    cuerpo: `
      <form class="form" id="form-pago" novalidate>
        ${
          esBecado
            ? '<p class="alerta alerta--info">Alumno becado: no se cobra mensualidad. El cobro se registra con estado “Becado”.</p>'
            : ''
        }
        <div class="rejilla">
          <div class="campo">
            <label class="etiqueta" for="pg-mes">Mes</label>
            <select class="select" id="pg-mes" name="mes">
              ${Array.from({ length: 12 }, (_, i) => i + 1)
                .map((m) => `<option value="${m}" ${mesSugerido === m ? 'selected' : ''}>${nombreMes(m)}</option>`)
                .join('')}
            </select>
            <span class="ayuda" id="pg-vencimiento"></span>
          </div>
          <div class="campo">
            <label class="etiqueta" for="pg-anio">Año</label>
            <input class="input" type="number" id="pg-anio" name="anio" value="${sugerido.anio}" min="2000" max="2100" />
          </div>
        </div>

        <div class="rejilla">
          <div class="campo">
            <label class="etiqueta" for="pg-concepto">Concepto</label>
            <select class="select" id="pg-concepto" name="concepto">
              ${CONCEPTOS.map(
                (c) => `<option value="${c.valor}" ${pago?.concepto === c.valor ? 'selected' : ''}>${c.etiqueta}</option>`,
              ).join('')}
            </select>
          </div>
          <div class="campo">
            <label class="etiqueta" for="pg-monto">Monto</label>
            <input class="input" type="number" step="0.01" min="0" id="pg-monto" name="monto" value="${montoInicial}" required />
            <span class="ayuda">Mensualidad del nivel: ${dinero(mensualidad)}</span>
          </div>
        </div>

        <div class="rejilla">
          <div class="campo">
            <label class="etiqueta" for="pg-estado">Estado</label>
            <select class="select" id="pg-estado" name="estado">
              <option value="pagada" ${estadoInicial === 'pagada' ? 'selected' : ''}>Pagada</option>
              <option value="pendiente" ${estadoInicial === 'pendiente' ? 'selected' : ''}>Pendiente</option>
              <option value="becado" ${estadoInicial === 'becado' ? 'selected' : ''}>Becado (no se cobra)</option>
              <option value="condonado" ${estadoInicial === 'condonado' ? 'selected' : ''}>Condonado</option>
            </select>
          </div>
          <div class="campo">
            <label class="etiqueta" for="pg-fecha">Fecha de pago</label>
            <input class="input" type="date" id="pg-fecha" name="fecha_pago" value="${pago?.fecha_pago ?? hoyISO()}" />
          </div>
        </div>

        <div class="rejilla">
          <div class="campo">
            <label class="etiqueta" for="pg-metodo">Método</label>
            <select class="select" id="pg-metodo" name="metodo">
              ${METODOS_PAGO.map(
                (m) => `<option value="${m.valor}" ${pago?.metodo === m.valor ? 'selected' : ''}>${m.etiqueta}</option>`,
              ).join('')}
            </select>
          </div>
          <div class="campo">
            <label class="etiqueta" for="pg-referencia">Referencia</label>
            <input class="input input--mono" id="pg-referencia" name="referencia" value="${escapeHTML(pago?.referencia ?? '')}" placeholder="Folio o nota de la transferencia" />
          </div>
        </div>

        <div class="campo">
          <label class="etiqueta" for="pg-nota">Nota</label>
          <input class="input" id="pg-nota" name="nota" value="${escapeHTML(pago?.nota ?? '')}" />
        </div>

        <p class="alerta alerta--error" id="pg-error" role="alert" hidden></p>
      </form>`,
    pie: `
      <button class="btn btn--borde" type="button" data-cerrar>Cancelar</button>
      <button class="btn btn--primario" type="submit" form="form-pago">${pago ? 'Guardar cambios' : 'Registrar pago'}</button>`,
  });

  modal.panel.querySelector('[data-cerrar]').addEventListener('click', () => modal.close());

  const form = modal.panel.querySelector('#form-pago');
  const error = modal.panel.querySelector('#pg-error');
  const boton = modal.panel.querySelector('[type="submit"]');

  // Vencimiento del periodo elegido (día límite del nivel).
  const selMes = form.querySelector('#pg-mes');
  const selAnio = form.querySelector('#pg-anio');
  const selEstado = form.querySelector('#pg-estado');
  const campoMonto = form.querySelector('#pg-monto');
  const textoVence = form.querySelector('#pg-vencimiento');

  const pintarVencimiento = () => {
    if (!textoVence) return;
    textoVence.textContent = textoVencimiento(Number(selMes.value), Number(selAnio.value), diaLimite);
  };
  selMes?.addEventListener('change', pintarVencimiento);
  selAnio?.addEventListener('change', pintarVencimiento);
  pintarVencimiento();

  // Si se cambia a "Pagada" con el monto en cero, se propone la mensualidad.
  selEstado?.addEventListener('change', () => {
    if (selEstado.value === 'pagada' && Number(campoMonto.value) === 0 && mensualidad > 0) {
      campoMonto.value = mensualidad;
    }
  });

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    error.setAttribute('hidden', '');

    const datos = Object.fromEntries(new FormData(form).entries());
    const monto = Number(datos.monto);

    if (!Number.isFinite(monto) || monto < 0) {
      error.textContent = 'El monto debe ser un número válido.';
      error.removeAttribute('hidden');
      enfocarError(form);
      return;
    }
    if (datos.estado === 'pagada' && !datos.fecha_pago) {
      error.textContent = 'Indica la fecha del pago.';
      error.removeAttribute('hidden');
      enfocarError(form);
      return;
    }

    botonCargando(boton, true);
    try {
      await registrarPago({
        alumno_id: alumno.id,
        anio: Number(datos.anio),
        mes: Number(datos.mes),
        ciclo: alumno.ciclo || estado.config?.ciclo_activo || '',
        concepto: datos.concepto,
        monto,
        estado: datos.estado,
        fecha_pago: datos.estado === 'pagada' ? datos.fecha_pago : null,
        metodo: datos.estado === 'pagada' ? datos.metodo : null,
        referencia: datos.referencia,
        nota: datos.nota,
        registrado_por: estado.perfil?.id ?? null,
      });
      aviso(pago ? 'Pago actualizado' : 'Pago registrado', 'exito');
      modal.close();
      if (alGuardar) alGuardar();
    } catch (errorPago) {
      error.textContent = errorPago.message || 'No se pudo registrar el pago.';
      error.removeAttribute('hidden');
      botonCargando(boton, false);
    }
  });
}

// --------------------------------------------------------- calificaciones --
async function panelCalificaciones(alumno) {
  const calificaciones = await calificacionesDeAlumno(alumno.id);
  const resumen = resumenAcademico(calificaciones, estado.config?.escala_minima ?? 6);

  if (!calificaciones.length) {
    return `
      <div class="pestanas__panel">
        <div class="vacio vacio--plano">
          <h3 class="vacio__titulo">Sin calificaciones</h3>
          <p class="vacio__texto">La maestra puede capturar los parciales en la sección Calificaciones.</p>
          <div class="vacio__accion"><a class="btn btn--borde" href="#/calificaciones">Ir a calificaciones</a></div>
        </div>
      </div>`;
  }

  return `
    <div class="pestanas__panel">
      <div class="fila--separada mb-4">
        <div>
          <h3 class="seccion__titulo">Rendimiento académico</h3>
          <p class="pequeno tenue">Escala de 0 a 10 · mínima aprobatoria ${estado.config?.escala_minima ?? 6}</p>
        </div>
        <span class="pastilla pastilla--navy">Promedio ${resumen.promedioGeneral ?? '—'}</span>
      </div>
      <div class="tabla-envoltura">
        <table class="tabla tabla--apilable">
          <thead>
            <tr><th scope="col">Materia</th><th scope="col">Parcial 1</th><th scope="col">Parcial 2</th><th scope="col">Parcial 3</th><th scope="col">Final</th><th scope="col">Estado</th></tr>
          </thead>
          <tbody>
            ${resumen.filas
              .map(
                (fila) => `
              <tr>
                <td data-label="Materia" class="celda-principal__titulo">${escapeHTML(fila.materia)}</td>
                <td data-label="Parcial 1" class="mono pequeno">${fila.notas.parcial_1 ?? '—'}</td>
                <td data-label="Parcial 2" class="mono pequeno">${fila.notas.parcial_2 ?? '—'}</td>
                <td data-label="Parcial 3" class="mono pequeno">${fila.notas.parcial_3 ?? '—'}</td>
                <td data-label="Final" class="mono pequeno">${fila.final ?? '—'}</td>
                <td data-label="Estado">
                  ${
                    fila.aprobado === null
                      ? '<span class="pastilla pastilla--neutro">Sin nota</span>'
                      : fila.aprobado
                        ? '<span class="pastilla pastilla--exito">Aprobado</span>'
                        : '<span class="pastilla pastilla--error">Reprobado</span>'
                  }
                </td>
              </tr>`,
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>`;
}

// -------------------------------------------------------------- expediente --
async function panelExpediente(alumno, esAdmin) {
  const constancias = await constanciasDeAlumno(alumno.id);

  return `
    <div class="pestanas__panel">
      <div class="fila--separada mb-4">
        <div>
          <h3 class="seccion__titulo">Documentos oficiales emitidos</h3>
          <p class="pequeno tenue">Constancias, boletas y comprobantes con folio institucional.</p>
        </div>
        ${esAdmin ? `<button class="btn btn--primario" type="button" id="btn-emitir">${ICONO.sello} Emitir documento</button>` : ''}
      </div>
      <div id="lista-expediente">
        ${
          constancias.length
            ? `<div class="tabla-envoltura"><table class="tabla tabla--apilable">
                <thead><tr><th scope="col">Folio</th><th scope="col">Tipo</th><th scope="col">Emitido</th><th scope="col" class="tabla__acciones"></th></tr></thead>
                <tbody>
                  ${constancias
                    .map(
                      (c) => `
                    <tr>
                      <td data-label="Folio"><span class="folio">${escapeHTML(c.folio)}</span></td>
                      <td data-label="Tipo" class="pequeno">${escapeHTML(TIPOS_DOCUMENTO[c.tipo] ?? c.tipo)}</td>
                      <td data-label="Emitido" class="pequeno tenue">${escapeHTML(formatoFecha(c.fecha_emision))}</td>
                      <td data-label="" class="tabla__acciones">
                        ${c.path ? `<button class="btn btn--sm btn--borde" type="button" data-folio="${c.id}">Ver PDF</button>` : ''}
                      </td>
                    </tr>`,
                    )
                    .join('')}
                </tbody>
              </table></div>`
            : `<div class="vacio vacio--plano">
                <h3 class="vacio__titulo">Sin documentos emitidos</h3>
                <p class="vacio__texto">Genera la constancia de estudios o el comprobante de pago con un folio oficial.</p>
              </div>`
        }
      </div>
    </div>`;
}

function conectarExpediente(alumno, esAdmin, raiz) {
  const lista = raiz.querySelector('#lista-expediente');
  if (!lista) return;

  lista.querySelectorAll('[data-folio]').forEach((boton) => {
    boton.addEventListener('click', async () => {
      try {
        const [documento] = await listarTabla(TABLAS.constancias, { filtros: { id: boton.dataset.folio } });
        if (!documento?.path) return;
        const url = await urlFirmada(documento.path);
        window.open(url, '_blank', 'noopener');
      } catch (error) {
        aviso(error.message, 'error');
      }
    });
  });

  raiz.querySelector('#btn-emitir')?.addEventListener('click', () => {
    import('./documentos.js').then(({ abrirEmision }) => abrirEmision(alumno));
  });
}
