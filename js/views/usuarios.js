// views/usuarios.js — gestión de cuentas del equipo (administradores y maestras).

import { ROL, ETIQUETA_ROL } from '../config.js';
import { estado } from '../state.js';
import { listarPersonal, crearCuenta, restablecerContrasena, cambiarActivo, cambiarRol } from '../services/auth.js';
import {
  escapeHTML, aviso, abrirModal, confirmar, iniciales, colorAvatar, ICONO,
  abrirMenu, botonCargando, enfocarError, normalizar, retrasar,
} from '../utils/ui.js';
import { formatoFecha } from '../utils/dates.js';

export async function renderUsuarios(contenido) {
  const personal = await listarPersonal();

  let busqueda = '';
  let filtroRol = '';
  let filtroEstado = '';

  contenido.innerHTML = `
    <div class="pagina">
      <div class="pagina__cabecera">
        <div>
          <p class="antetitulo">Administración</p>
          <h1 class="pagina__titulo">Usuarios</h1>
          <p class="pagina__sub">Cuentas con acceso a la plataforma. La maestra captura calificaciones; el administrador gestiona todo.</p>
        </div>
        <div class="pagina__acciones">
          <button class="btn btn--primario" type="button" id="btn-nueva-cuenta">${ICONO.agregar} Nueva cuenta</button>
        </div>
      </div>

      <div class="barra-filtros">
        <div class="buscador">
          <span class="buscador__lupa">${ICONO.buscar}</span>
          <input class="input" type="search" id="filtro-busqueda" placeholder="Buscar por nombre o correo" aria-label="Buscar cuentas" />
        </div>
        <select class="select" id="filtro-rol" aria-label="Filtrar por rol">
          <option value="">Todos los roles</option>
          <option value="administrador">Administradores</option>
          <option value="maestra">Maestras</option>
        </select>
        <select class="select" id="filtro-estado" aria-label="Filtrar por estado">
          <option value="">Todos los estados</option>
          <option value="activo">Activos</option>
          <option value="inactivo">Desactivados</option>
        </select>
        <span class="pequeno tenue nowrap conteo" id="conteo-usuarios" aria-live="polite"></span>
      </div>

      <section class="tarjeta">
        <div class="tarjeta__cuerpo tarjeta__cuerpo--liso" id="lista-usuarios">
          <div class="cargando cargando--fila"><span></span><span></span></div>
        </div>
      </section>
    </div>`;

  const lista = contenido.querySelector('#lista-usuarios');
  const buscador = contenido.querySelector('#filtro-busqueda');
  const selRol = contenido.querySelector('#filtro-rol');
  const selEstado = contenido.querySelector('#filtro-estado');
  const conteo = contenido.querySelector('#conteo-usuarios');

  const pintar = () => {
    const termino = normalizar(busqueda);
    const filtrados = personal.filter((persona) => {
      if (filtroRol && persona.rol !== filtroRol) return false;
      if (filtroEstado === 'activo' && !persona.activo) return false;
      if (filtroEstado === 'inactivo' && persona.activo) return false;
      if (!termino) return true;
      const nombre = [persona.nombre, persona.apellidos].filter(Boolean).join(' ');
      return normalizar(`${nombre} ${persona.email}`).includes(termino);
    });

    conteo.textContent = `${filtrados.length} cuenta(s)`;

    if (!filtrados.length) {
      const hayFiltros = busqueda.trim() || filtroRol || filtroEstado;
      lista.innerHTML = `
        <div class="vacio vacio--plano">
          <h3 class="vacio__titulo">${hayFiltros ? 'Sin resultados' : 'Sin cuentas registradas'}</h3>
          <p class="vacio__texto">${
            hayFiltros
              ? 'Ajusta los filtros para ver otras cuentas.'
              : 'Crea la primera cuenta de maestra para que pueda capturar calificaciones.'
          }</p>
          ${
            !hayFiltros
              ? '<div class="vacio__accion"><button class="btn btn--primario" type="button" id="btn-primera-cuenta">Crear la primera cuenta</button></div>'
              : ''
          }
        </div>`;
      lista.querySelector('#btn-primera-cuenta')?.addEventListener('click', crearCuenta);
      return;
    }

    lista.innerHTML = `
      <div class="tabla-envoltura">
        <table class="tabla tabla--apilable">
          <thead>
            <tr><th scope="col">Cuenta</th><th scope="col">Rol</th><th scope="col">Alta</th><th scope="col">Estado</th><th scope="col" class="tabla__acciones"></th></tr>
          </thead>
          <tbody>
            ${filtrados
              .map((persona) => {
                const nombre = [persona.nombre, persona.apellidos].filter(Boolean).join(' ');
                const esPropia = persona.id === estado.perfil?.id;
                return `
                <tr>
                  <td data-label="Cuenta">
                    <div class="fila">
                      <span class="avatar" style="background:${colorAvatar(nombre)}">${escapeHTML(iniciales(persona.nombre, persona.apellidos))}</span>
                      <div class="celda-principal">
                        <span class="celda-principal__titulo">${escapeHTML(nombre)}${esPropia ? ' · tú' : ''}</span>
                        <span class="celda-principal__meta">${escapeHTML(persona.email)}</span>
                      </div>
                    </div>
                  </td>
                  <td data-label="Rol">
                    <select class="select select--corta" data-rol="${persona.id}" ${esPropia ? 'disabled' : ''} aria-label="Rol de ${escapeHTML(nombre)}">
                      <option value="maestra" ${persona.rol === ROL.MAESTRA ? 'selected' : ''}>${ETIQUETA_ROL.maestra}</option>
                      <option value="administrador" ${persona.rol === ROL.ADMIN ? 'selected' : ''}>${ETIQUETA_ROL.administrador}</option>
                    </select>
                  </td>
                  <td data-label="Alta" class="pequeno tenue">${escapeHTML(formatoFecha(persona.creado_en))}</td>
                  <td data-label="Estado">
                    ${
                      persona.activo
                        ? '<span class="pastilla pastilla--exito">Activo</span>'
                        : '<span class="pastilla pastilla--neutro">Desactivado</span>'
                    }
                  </td>
                  <td data-label="" class="tabla__acciones">
                    ${
                      esPropia
                        ? ''
                        : `<button class="btn btn--sm btn--fantasma btn--icono" type="button" data-menu-usuario="${persona.id}" aria-haspopup="menu" aria-expanded="false" aria-label="Más acciones para ${escapeHTML(nombre)}" title="Más acciones">${ICONO.mas}</button>`
                    }
                  </td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      </div>`;

    lista.querySelectorAll('[data-rol]').forEach((select) => {
      select.addEventListener('change', async () => {
        select.disabled = true;
        try {
          await cambiarRol(select.dataset.rol, select.value, estado.sesion?.access_token);
          aviso('Rol actualizado', 'exito');
        } catch (error) {
          aviso(error.message, 'error');
        } finally {
          select.disabled = false;
        }
      });
    });

    lista.querySelectorAll('[data-menu-usuario]').forEach((boton) => {
      boton.addEventListener('click', () => {
        const persona = personal.find((p) => p.id === boton.dataset.menuUsuario);
        if (!persona) return;
        const nombre = [persona.nombre, persona.apellidos].filter(Boolean).join(' ');
        abrirMenu(boton, [
          { titulo: nombre },
          {
            etiqueta: 'Restablecer contraseña',
            icono: ICONO.clave,
            accion: () => abrirFormularioPassword(persona),
          },
          {
            etiqueta: persona.activo ? 'Desactivar cuenta' : 'Activar cuenta',
            icono: persona.activo ? ICONO.bloquear : ICONO.encender,
            peligro: persona.activo,
            accion: () => alternarActivo(persona),
          },
        ]);
      });
    });
  };

  const alternarActivo = async (persona) => {
    const nuevoEstado = !persona.activo;
    const ok = await confirmar({
      titulo: nuevoEstado ? 'Activar cuenta' : 'Desactivar cuenta',
      mensaje: nuevoEstado
        ? `${persona.nombre} podrá volver a entrar a la plataforma.`
        : `${persona.nombre} perderá el acceso de inmediato.`,
      textoOk: nuevoEstado ? 'Activar' : 'Desactivar',
      peligro: !nuevoEstado,
    });
    if (!ok) return;
    try {
      await cambiarActivo(persona.id, nuevoEstado, estado.sesion?.access_token);
      persona.activo = nuevoEstado;
      aviso(`Cuenta ${nuevoEstado ? 'activada' : 'desactivada'}`, 'exito');
      pintar();
    } catch (error) {
      aviso(error.message, 'error');
    }
  };

  const crearCuenta = () => {
    abrirFormularioCuenta(async () => {
      const actualizado = await listarPersonal();
      personal.length = 0;
      personal.push(...actualizado);
      pintar();
    });
  };

  buscador.addEventListener('input', retrasar(() => {
    busqueda = buscador.value;
    pintar();
  }, 200));
  selRol.addEventListener('change', () => {
    filtroRol = selRol.value;
    pintar();
  });
  selEstado.addEventListener('change', () => {
    filtroEstado = selEstado.value;
    pintar();
  });

  contenido.querySelector('#btn-nueva-cuenta').addEventListener('click', crearCuenta);

  pintar();
}

function abrirFormularioCuenta(alGuardar) {
  const modal = abrirModal({
    titulo: 'Nueva cuenta',
    subtitulo: 'La cuenta se crea activada y con una contraseña temporal.',
    cuerpo: `
      <form class="form" id="form-cuenta" novalidate>
        <div class="rejilla">
          <div class="campo">
            <label class="etiqueta" for="cu-nombre">Nombre(s) <span class="etiqueta__req">*</span></label>
            <input class="input" id="cu-nombre" name="nombre" required />
          </div>
          <div class="campo">
            <label class="etiqueta" for="cu-apellidos">Apellidos</label>
            <input class="input" id="cu-apellidos" name="apellidos" />
          </div>
        </div>
        <div class="rejilla">
          <div class="campo">
            <label class="etiqueta" for="cu-email">Correo electrónico <span class="etiqueta__req">*</span></label>
            <input class="input" type="email" id="cu-email" name="email" required />
          </div>
          <div class="campo">
            <label class="etiqueta" for="cu-telefono">Teléfono</label>
            <input class="input" type="tel" id="cu-telefono" name="telefono" />
          </div>
        </div>
        <div class="rejilla">
          <div class="campo">
            <label class="etiqueta" for="cu-rol">Rol</label>
            <select class="select" id="cu-rol" name="rol">
              <option value="maestra">${ETIQUETA_ROL.maestra}</option>
              <option value="administrador">${ETIQUETA_ROL.administrador}</option>
            </select>
          </div>
          <div class="campo">
            <label class="etiqueta" for="cu-password">Contraseña temporal <span class="etiqueta__req">*</span></label>
            <input class="input" type="password" id="cu-password" name="password" minlength="8" required />
            <span class="ayuda">Mínimo 8 caracteres. Compártela con la persona y pídele que la cambie al entrar.</span>
          </div>
        </div>
        <p class="alerta alerta--error" id="cu-error" role="alert" hidden></p>
      </form>`,
    pie: `
      <button class="btn btn--borde" type="button" data-cerrar>Cancelar</button>
      <button class="btn btn--primario" type="submit" form="form-cuenta">Crear cuenta</button>`,
  });

  modal.panel.querySelector('[data-cerrar]').addEventListener('click', () => modal.close());

  const form = modal.panel.querySelector('#form-cuenta');
  const error = modal.panel.querySelector('#cu-error');
  const boton = modal.panel.querySelector('[type="submit"]');

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    error.setAttribute('hidden', '');

    const datos = Object.fromEntries(new FormData(form).entries());
    if (!datos.nombre?.trim() || !datos.email?.trim() || datos.password.length < 8) {
      error.textContent = 'Completa nombre, correo y una contraseña de al menos 8 caracteres.';
      error.removeAttribute('hidden');
      enfocarError(form);
      return;
    }

    botonCargando(boton, true);
    try {
      await crearCuenta(datos, estado.sesion?.access_token);
      aviso('Cuenta creada', 'exito');
      modal.close();
      if (alGuardar) alGuardar();
    } catch (errorCuenta) {
      error.textContent = errorCuenta.message || 'No se pudo crear la cuenta.';
      error.removeAttribute('hidden');
      botonCargando(boton, false);
    }
  });
}

function abrirFormularioPassword(persona) {
  const modal = abrirModal({
    titulo: 'Restablecer contraseña',
    subtitulo: persona.email,
    tamano: 'angosto',
    cuerpo: `
      <form class="form" id="form-password" novalidate>
        <div class="campo">
          <label class="etiqueta" for="pw-nueva">Contraseña nueva <span class="etiqueta__req">*</span></label>
          <input class="input" type="password" id="pw-nueva" name="password" minlength="8" required />
          <span class="ayuda">Mínimo 8 caracteres.</span>
        </div>
        <p class="alerta alerta--error" id="pw-error" role="alert" hidden></p>
      </form>`,
    pie: `
      <button class="btn btn--borde" type="button" data-cerrar>Cancelar</button>
      <button class="btn btn--primario" type="submit" form="form-password">Restablecer contraseña</button>`,
  });

  modal.panel.querySelector('[data-cerrar]').addEventListener('click', () => modal.close());

  const form = modal.panel.querySelector('#form-password');
  const error = modal.panel.querySelector('#pw-error');
  const boton = modal.panel.querySelector('[type="submit"]');

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    error.setAttribute('hidden', '');
    const password = form.password.value;
    if (password.length < 8) {
      error.textContent = 'La contraseña debe tener al menos 8 caracteres.';
      error.removeAttribute('hidden');
      enfocarError(form);
      return;
    }
    botonCargando(boton, true);
    try {
      await restablecerContrasena({ email: persona.email, password }, estado.sesion?.access_token);
      aviso('Contraseña restablecida', 'exito');
      modal.close();
    } catch (errorPassword) {
      error.textContent = errorPassword.message || 'No se pudo restablecer la contraseña.';
      error.removeAttribute('hidden');
      botonCargando(boton, false);
    }
  });
}
