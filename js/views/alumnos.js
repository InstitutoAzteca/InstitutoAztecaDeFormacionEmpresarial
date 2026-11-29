// views/alumnos.js — listado, alta y edición de alumnos.

import { EXPEDIENTE_ALTA, ROL, TABLAS } from '../config.js';
import { listarAlumnos, crearAlumno, actualizarAlumno, generarCodigo } from '../services/alumnos.js';
import { listar } from '../services/db.js';
import { subirDocumento, tamanoLegible } from '../services/documentos.js';
import { estado } from '../state.js';
import {
  escapeHTML, aviso, abrirModal, confirmar, normalizar, retrasar, ICONO,
  abrirMenu, botonCargando, enfocarError, copiar,
} from '../utils/ui.js';
import { dinero, formatoFecha, enlaceWhatsApp } from '../utils/dates.js';
import { renderFicha } from './ficha.js';

export async function renderAlumnos(contenido, { parametro, rol }) {
  if (parametro) {
    await renderFicha(contenido, { alumnoId: parametro, rol });
    return;
  }

  const esAdmin = rol === ROL.ADMIN;
  const niveles = await listar(TABLAS.niveles, { orden: { columna: 'orden', asc: true } });
  const grupos = await listar(TABLAS.grupos, { orden: { columna: 'nombre', asc: true } });

  contenido.innerHTML = `
    <div class="pagina">
      <div class="pagina__cabecera">
        <div>
          <p class="antetitulo">Matrícula</p>
          <h1 class="pagina__titulo">Alumnos</h1>
          <p class="pagina__sub">Expedientes, documentación y pagos de cada estudiante del instituto.</p>
        </div>
        ${
          esAdmin
            ? `<div class="pagina__acciones">
                 <button class="btn btn--primario" type="button" id="btn-nuevo-alumno">${ICONO.agregar} Nuevo alumno</button>
               </div>`
            : ''
        }
      </div>

      <div class="barra-filtros">
        <div class="buscador">
          <span class="buscador__lupa">${ICONO.buscar}</span>
          <input class="input" type="search" id="filtro-busqueda" placeholder="Buscar por nombre, matrícula o CURP" aria-label="Buscar alumnos" />
        </div>
        <select class="select" id="filtro-nivel" aria-label="Filtrar por nivel">
          <option value="">Todos los niveles</option>
          ${niveles.map((n) => `<option value="${n.id}">${escapeHTML(n.nombre)}</option>`).join('')}
        </select>
        <select class="select" id="filtro-estado" aria-label="Filtrar por estado">
          <option value="activo">Activos</option>
          <option value="baja">Bajas</option>
          <option value="">Todos</option>
        </select>
        <span class="pequeno tenue nowrap conteo" id="conteo-alumnos" aria-live="polite"></span>
      </div>

      <section class="tarjeta">
        <div class="tarjeta__cuerpo tarjeta__cuerpo--liso" id="tabla-alumnos">
          <div class="cargando cargando--fila"><span></span><span></span><span></span><span></span></div>
        </div>
      </section>
    </div>`;

  const buscador = contenido.querySelector('#filtro-busqueda');
  const selNivel = contenido.querySelector('#filtro-nivel');
  const selEstado = contenido.querySelector('#filtro-estado');
  const tabla = contenido.querySelector('#tabla-alumnos');
  const conteo = contenido.querySelector('#conteo-alumnos');

  const pintar = async () => {
    const alumnos = await listarAlumnos({
      estado: selEstado.value || null,
      nivelId: selNivel.value || null,
      busqueda: buscador.value.trim(),
    });

    conteo.textContent = `${alumnos.length} alumno(s)`;

    if (!alumnos.length) {
      const hayFiltros = buscador.value.trim() || selNivel.value || selEstado.value !== 'activo';
      tabla.innerHTML = hayFiltros
        ? `<div class="vacio vacio--plano">
             <h3 class="vacio__titulo">Sin resultados</h3>
             <p class="vacio__texto">Ajusta los filtros para ver otros alumnos.</p>
             <div class="vacio__accion"><button class="btn btn--borde" type="button" id="btn-limpiar-filtros">Quitar filtros</button></div>
           </div>`
        : `<div class="vacio vacio--plano">
             <h3 class="vacio__titulo">Aún no hay alumnos</h3>
             <p class="vacio__texto">Registra al primer alumno para empezar a llevar su expediente, sus pagos y sus calificaciones.</p>
             ${
               esAdmin
                 ? '<div class="vacio__accion"><button class="btn btn--primario" type="button" id="btn-primero-alumno">Registrar el primer alumno</button></div>'
                 : ''
             }
           </div>`;
      tabla.querySelector('#btn-primero-alumno')?.addEventListener('click', () => {
        abrirFormularioAlumno({ niveles, grupos, alGuardar: pintar });
      });
      tabla.querySelector('#btn-limpiar-filtros')?.addEventListener('click', () => {
        buscador.value = '';
        selNivel.value = '';
        selEstado.value = 'activo';
        pintar();
      });
      return;
    }

    tabla.innerHTML = `
      <div class="tabla-envoltura">
        <table class="tabla tabla--apilable">
          <thead>
            <tr>
              <th scope="col">Alumno</th>
              <th scope="col">Nivel</th>
              <th scope="col">Grupo</th>
              <th scope="col">Contacto</th>
              <th scope="col">Estado</th>
              <th scope="col" class="tabla__acciones"><span class="visualmente-oculto">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            ${alumnos
              .map(
                (alumno) => `
              <tr>
                <td data-label="Alumno">
                  <div class="celda-principal">
                    <span class="celda-principal__titulo">${escapeHTML([alumno.nombre, alumno.apellidos].filter(Boolean).join(' '))}</span>
                    <span class="celda-principal__meta">${escapeHTML(alumno.codigo)}${alumno.curp ? ` · ${escapeHTML(alumno.curp)}` : ''}</span>
                  </div>
                </td>
                <td data-label="Nivel">${escapeHTML(alumno.nivel?.nombre ?? '—')}</td>
                <td data-label="Grupo">${escapeHTML(alumno.grupo?.nombre ?? '—')}</td>
                <td data-label="Contacto" class="pequeno">
                  ${alumno.telefono ? escapeHTML(alumno.telefono) : '—'}
                  ${alumno.email ? `<br><span class="tenue">${escapeHTML(alumno.email)}</span>` : ''}
                </td>
                <td data-label="Estado">
                  ${
                    alumno.estado === 'baja'
                      ? '<span class="pastilla pastilla--error">Baja</span>'
                      : alumno.becado
                        ? '<span class="pastilla pastilla--info">Becado</span>'
                        : '<span class="pastilla pastilla--exito">Activo</span>'
                  }
                </td>
                <td data-label="" class="tabla__acciones">
                  <div class="fila fila--separada">
                    <a class="btn btn--sm btn--borde" href="#/alumnos/${alumno.id}">Ver expediente</a>
                    <button class="btn btn--sm btn--fantasma btn--icono" type="button" data-menu-alumno="${alumno.id}" aria-haspopup="menu" aria-expanded="false" aria-label="Más acciones para ${escapeHTML(alumno.nombre)}" title="Más acciones">${ICONO.mas}</button>
                  </div>
                </td>
              </tr>`,
              )
              .join('')}
          </tbody>
        </table>
      </div>`;

    tabla.querySelectorAll('[data-menu-alumno]').forEach((boton) => {
      boton.addEventListener('click', () => {
        const alumno = alumnos.find((a) => a.id === boton.dataset.menuAlumno);
        if (!alumno) return;
        const nombre = [alumno.nombre, alumno.apellidos].filter(Boolean).join(' ');
        abrirMenu(boton, [
          { etiqueta: 'Ver expediente', icono: ICONO.documento, accion: () => { window.location.hash = `#/alumnos/${alumno.id}`; } },
          esAdmin ? { etiqueta: 'Editar datos', icono: ICONO.editar, accion: () => abrirFormularioAlumno({ niveles, grupos, alumno, alGuardar: pintar }) } : null,
          alumno.telefono
            ? { etiqueta: 'Recordar por WhatsApp', icono: ICONO.whatsapp, accion: () => window.open(enlaceWhatsApp(alumno.telefono), '_blank', 'noopener') }
            : null,
          alumno.telefono
            ? { etiqueta: 'Copiar teléfono', icono: ICONO.copiar, accion: () => copiar(alumno.telefono, 'Teléfono copiado') }
            : null,
        ].filter(Boolean));
      });
    });
  };

  buscador.addEventListener('input', retrasar(pintar));
  selNivel.addEventListener('change', pintar);
  selEstado.addEventListener('change', pintar);

  contenido.querySelector('#btn-nuevo-alumno')?.addEventListener('click', () => {
    abrirFormularioAlumno({ niveles, grupos, alGuardar: pintar });
  });

  await pintar();
}

/**
 * Formulario de alta / edición de alumno.
 */
export async function abrirFormularioAlumno({ niveles, grupos, alumno = null, alGuardar }) {
  const esEdicion = Boolean(alumno);
  const cicloActivo = estado.config?.ciclo_activo || '';

  const gruposDeNivel = grupos.filter(
    (g) => !alumno?.nivel_id || g.nivel_id === alumno.nivel_id,
  );

  const modal = abrirModal({
    titulo: esEdicion ? 'Editar alumno' : 'Nuevo alumno',
    subtitulo: esEdicion
      ? `Matrícula ${alumno.codigo}`
      : 'Se generará la matrícula automáticamente si la dejas vacía.',
    tamano: 'ancho',
    cuerpo: `
      <form class="form" id="form-alumno" novalidate>
        <div class="seccion__titulo">Identificación</div>
        <div class="rejilla">
          <div class="campo">
            <label class="etiqueta" for="al-nombre">Nombre(s) <span class="etiqueta__req">*</span></label>
            <input class="input" id="al-nombre" name="nombre" value="${escapeHTML(alumno?.nombre ?? '')}" required />
          </div>
          <div class="campo">
            <label class="etiqueta" for="al-apellidos">Apellidos</label>
            <input class="input" id="al-apellidos" name="apellidos" value="${escapeHTML(alumno?.apellidos ?? '')}" />
          </div>
        </div>

        <div class="rejilla">
          <div class="campo">
            <label class="etiqueta" for="al-codigo">Matrícula</label>
            <input class="input input--mono" id="al-codigo" name="codigo" value="${escapeHTML(alumno?.codigo ?? '')}" placeholder="Se genera al guardar" />
          </div>
          <div class="campo">
            <label class="etiqueta" for="al-curp">CURP</label>
            <input class="input input--mono" id="al-curp" name="curp" maxlength="18" value="${escapeHTML(alumno?.curp ?? '')}" />
          </div>
        </div>

        <div class="seccion__titulo">Contacto</div>
        <div class="rejilla">
          <div class="campo">
            <label class="etiqueta" for="al-email">Correo electrónico</label>
            <input class="input" type="email" id="al-email" name="email" value="${escapeHTML(alumno?.email ?? '')}" />
          </div>
          <div class="campo">
            <label class="etiqueta" for="al-telefono">Teléfono</label>
            <input class="input" type="tel" id="al-telefono" name="telefono" value="${escapeHTML(alumno?.telefono ?? '')}" />
          </div>
        </div>

        <div class="rejilla">
          <div class="campo">
            <label class="etiqueta" for="al-direccion">Domicilio</label>
            <input class="input" id="al-direccion" name="direccion" value="${escapeHTML(alumno?.direccion ?? '')}" />
          </div>
          <div class="campo">
            <label class="etiqueta" for="al-nacimiento">Fecha de nacimiento</label>
            <input class="input" type="date" id="al-nacimiento" name="fecha_nacimiento" value="${escapeHTML(alumno?.fecha_nacimiento ?? '')}" />
          </div>
        </div>

        <div class="rejilla">
          <div class="campo">
            <label class="etiqueta" for="al-tutor">Tutor o responsable</label>
            <input class="input" id="al-tutor" name="tutor_nombre" value="${escapeHTML(alumno?.tutor_nombre ?? '')}" />
          </div>
          <div class="campo">
            <label class="etiqueta" for="al-tutor-tel">Teléfono del tutor</label>
            <input class="input" type="tel" id="al-tutor-tel" name="tutor_telefono" value="${escapeHTML(alumno?.tutor_telefono ?? '')}" />
          </div>
        </div>

        <div class="seccion__titulo">Académico</div>
        <div class="rejilla">
          <div class="campo">
            <label class="etiqueta" for="al-nivel">Nivel <span class="etiqueta__req">*</span></label>
            <select class="select" id="al-nivel" name="nivel_id" required>
              <option value="">Selecciona…</option>
              ${niveles
                .map(
                  (n) =>
                    `<option value="${n.id}" ${alumno?.nivel_id === n.id ? 'selected' : ''}>${escapeHTML(n.nombre)} — ${dinero(n.mensualidad)}/mes</option>`,
                )
                .join('')}
            </select>
          </div>
          <div class="campo">
            <label class="etiqueta" for="al-grupo">Grupo</label>
            <select class="select" id="al-grupo" name="grupo_id">
              <option value="">Sin asignar</option>
              ${gruposDeNivel
                .map(
                  (g) =>
                    `<option value="${g.id}" ${alumno?.grupo_id === g.id ? 'selected' : ''}>${escapeHTML(g.nombre)}${g.ciclo ? ` · ${escapeHTML(g.ciclo)}` : ''}</option>`,
                )
                .join('')}
            </select>
          </div>
        </div>

        <div class="rejilla">
          <div class="campo">
            <label class="etiqueta" for="al-ciclo">Ciclo</label>
            <input class="input" id="al-ciclo" name="ciclo" value="${escapeHTML(alumno?.ciclo ?? cicloActivo)}" placeholder="2026-A" />
          </div>
          <div class="campo">
            <label class="etiqueta" for="al-fecha">Fecha de inscripción</label>
            <input class="input" type="date" id="al-fecha" name="fecha_inscripcion" value="${escapeHTML(alumno?.fecha_inscripcion ?? new Date().toISOString().slice(0, 10))}" />
          </div>
        </div>

        <div class="campo">
          <label class="etiqueta" for="al-obs">Observaciones</label>
          <textarea class="textarea" id="al-obs" name="observaciones">${escapeHTML(alumno?.observaciones ?? '')}</textarea>
        </div>

        <label class="check">
          <input type="checkbox" name="becado" ${alumno?.becado ? 'checked' : ''} />
          <span class="check__texto">Alumno becado (sus mensualidades se registran como becado y no generan adeudo).</span>
        </label>

        ${
          esEdicion
            ? ''
            : `
        <div class="seccion">
          <div>
            <p class="seccion__titulo">Documentos del expediente</p>
            <p class="pequeno tenue">Opcional. Adjunta los PDF que tengas a la mano; los que falten los puedes subir después desde la ficha del alumno.</p>
          </div>
          <div class="expediente" id="expediente">
            ${EXPEDIENTE_ALTA.map(
              (doc) => `
              <div class="expediente__fila" data-fila="${doc.tipo}">
                <div class="expediente__datos">
                  <span class="expediente__nombre">${escapeHTML(doc.etiqueta)}</span>
                  <span class="expediente__estado" data-estado="${doc.tipo}">Sin archivo</span>
                </div>
                <div class="expediente__acciones">
                  <label class="btn btn--sm btn--borde" for="doc-${doc.tipo}">${ICONO.adjuntar} Adjuntar</label>
                  <input type="file" id="doc-${doc.tipo}" data-doc="${doc.tipo}" accept="application/pdf,.pdf" hidden />
                  <button class="btn btn--sm btn--fantasma btn--icono" type="button" data-quitar="${doc.tipo}" aria-label="Quitar ${escapeHTML(doc.etiqueta)}" title="Quitar" hidden>${ICONO.borrar}</button>
                </div>
              </div>`,
            ).join('')}
          </div>
        </div>`
        }

        <p class="alerta alerta--error" id="al-error" role="alert" hidden></p>
      </form>`,
    pie: `
      <button class="btn btn--borde" type="button" data-cerrar>Cancelar</button>
      <button class="btn btn--primario" type="submit" form="form-alumno">${esEdicion ? 'Guardar cambios' : 'Guardar alumno'}</button>`,
  });

  modal.panel.querySelector('[data-cerrar]').addEventListener('click', () => modal.close());

  const form = modal.panel.querySelector('#form-alumno');
  const error = modal.panel.querySelector('#al-error');

  // Archivos del expediente: opcionales, uno por tipo.
  const archivos = new Map();

  modal.panel.querySelectorAll('[data-doc]').forEach((input) => {
    const tipo = input.dataset.doc;
    const fila = modal.panel.querySelector(`[data-fila="${tipo}"]`);
    const texto = modal.panel.querySelector(`[data-estado="${tipo}"]`);
    const quitar = modal.panel.querySelector(`[data-quitar="${tipo}"]`);

    const limpiar = () => {
      archivos.delete(tipo);
      fila.classList.remove('is-lleno', 'is-error');
      texto.textContent = 'Sin archivo';
      quitar.hidden = true;
    };

    input.addEventListener('change', () => {
      const archivo = input.files?.[0];
      if (!archivo) {
        limpiar();
        return;
      }
      const esPdf = archivo.type === 'application/pdf' || archivo.name.toLowerCase().endsWith('.pdf');
      if (!esPdf) {
        limpiar();
        fila.classList.add('is-error');
        texto.textContent = 'Sólo se aceptan archivos en PDF.';
        input.value = '';
        return;
      }
      if (archivo.size > 10 * 1024 * 1024) {
        limpiar();
        fila.classList.add('is-error');
        texto.textContent = 'El archivo supera el límite de 10 MB.';
        input.value = '';
        return;
      }
      archivos.set(tipo, archivo);
      fila.classList.remove('is-error');
      fila.classList.add('is-lleno');
      texto.textContent = `${archivo.name} · ${tamanoLegible(archivo.size)}`;
      quitar.hidden = false;
    });

    quitar?.addEventListener('click', () => {
      input.value = '';
      limpiar();
    });
  });

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    error.setAttribute('hidden', '');

    const datos = Object.fromEntries(new FormData(form).entries());
    datos.becado = form.becado.checked;

    const marcarError = (mensaje, campo) => {
      error.textContent = mensaje;
      error.removeAttribute('hidden');
      if (campo) {
        campo.setAttribute('aria-invalid', 'true');
        campo.focus();
      }
    };

    if (!datos.nombre?.trim()) {
      marcarError('El nombre es obligatorio.', form.nombre);
      return;
    }
    if (!datos.nivel_id) {
      marcarError('Selecciona el nivel del alumno.', form.nivel_id);
      return;
    }
    if (datos.curp && datos.curp.length !== 18) {
      marcarError('El CURP debe tener 18 caracteres.', form.curp);
      return;
    }

    const boton = modal.panel.querySelector('[type="submit"]');
    botonCargando(boton, true);

    try {
      if (esEdicion) {
        await actualizarAlumno(alumno.id, datos);
        aviso('Alumno actualizado', 'exito');
      } else {
        if (!datos.codigo?.trim()) {
          const nivel = niveles.find((n) => n.id === datos.nivel_id);
          datos.codigo = await generarCodigo((nivel?.clave ?? 'EST').slice(0, 3).toUpperCase());
        }
        const nuevo = await crearAlumno(datos, estado.perfil?.id ?? null);

        if (archivos.size) {
          const fallidos = [];
          for (const [tipo, archivo] of archivos) {
            try {
              await subirDocumento(nuevo.id, archivo, tipo, estado.perfil?.id ?? null);
            } catch (errorDocumento) {
              fallidos.push(errorDocumento.message || 'Archivo rechazado');
            }
          }
          if (fallidos.length) {
            aviso(`Alumno registrado; ${fallidos.length} documento(s) no se pudieron guardar`, 'error', 8000);
          }
        }
        aviso('Alumno registrado', 'exito');
      }
      modal.close();
      if (alGuardar) alGuardar();
    } catch (errorGuardado) {
      error.textContent = errorGuardado.message || 'No se pudo guardar el alumno.';
      error.removeAttribute('hidden');
      botonCargando(boton, false);
      enfocarError(form);
    }
  });
}
