// utils/ui.js — utilidades de interfaz: escape, avisos, modales, paneles e iconos.

export function escapeHTML(valor = '') {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function iniciales(nombre = '', apellidos = '') {
  const a = String(nombre).trim().charAt(0);
  const b = String(apellidos).trim().charAt(0);
  return `${a}${b}`.toUpperCase() || '··';
}

/** Color estable derivado del nombre (para los avatares). */
export function colorAvatar(texto = '') {
  const paleta = ['#0B2F5B', '#14457F', '#0F7B5A', '#A96A12', '#5B3A8E', '#8A3B2E', '#1F5FA8'];
  let suma = 0;
  for (const c of String(texto)) suma += c.charCodeAt(0);
  return paleta[suma % paleta.length];
}

// --------------------------------------------------------------- avisos ---
const ICONOS_AVISO = {
  exito: '<svg class="aviso__icono" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.7-9.3a1 1 0 00-1.4-1.4L9 10.6 7.7 9.3a1 1 0 00-1.4 1.4l2 2a1 1 0 001.4 0l4-4z" clip-rule="evenodd"/></svg>',
  error: '<svg class="aviso__icono" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.7 7.3a1 1 0 00-1.4 1.4L8.6 10l-1.3 1.3a1 1 0 101.4 1.4L10 11.4l1.3 1.3a1 1 0 001.4-1.4L11.4 10l1.3-1.3a1 1 0 00-1.4-1.4L10 8.6 8.7 7.3z" clip-rule="evenodd"/></svg>',
  info: '<svg class="aviso__icono" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clip-rule="evenodd"/></svg>',
};

export function aviso(mensaje, tipo = 'info', duracion = 4000) {
  const raiz = document.getElementById('toast-root');
  if (!raiz) return;
  const el = document.createElement('div');
  el.className = `aviso aviso--${tipo}`;
  el.innerHTML = `${ICONOS_AVISO[tipo] ?? ICONOS_AVISO.info}<span>${escapeHTML(mensaje)}</span>`;
  raiz.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity 160ms, transform 160ms';
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    setTimeout(() => el.remove(), 180);
  }, duracion);
}

// --------------------------------------------------------------- modales ---
/**
 * Abre un modal. Devuelve { close, panel }.
 */
export function abrirModal({ titulo, subtitulo, cuerpo, pie, tamano = 'md', alCerrar }) {
  const raiz = document.getElementById('modal-root');
  if (!raiz) return { close() {}, panel: null };

  raiz.innerHTML = '';
  const previo = document.activeElement;
  const fondo = document.createElement('div');
  fondo.className = 'modal-fondo';
  fondo.setAttribute('role', 'dialog');
  fondo.setAttribute('aria-modal', 'true');
  fondo.setAttribute('aria-label', titulo || 'Diálogo');

  const claseTamano = {
    angosto: 'modal--angosto',
    ancho: 'modal--ancho',
    'ancho-2': 'modal--ancho-2',
  }[tamano] ?? '';

  fondo.innerHTML = `
    <div class="modal ${claseTamano}">
      <div class="modal__cabecera">
        <div>
          <h2 class="modal__titulo">${escapeHTML(titulo || '')}</h2>
          ${subtitulo ? `<p class="modal__sub">${escapeHTML(subtitulo)}</p>` : ''}
        </div>
        <button class="modal__cerrar" type="button" data-cerrar aria-label="Cerrar">
          <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M4.3 4.3a1 1 0 011.4 0L10 8.6l4.3-4.3a1 1 0 011.4 1.4L11.4 10l4.3 4.3a1 1 0 01-1.4 1.4L10 11.4l-4.3 4.3a1 1 0 01-1.4-1.4L8.6 10 4.3 5.7a1 1 0 010-1.4z" clip-rule="evenodd"/></svg>
        </button>
      </div>
      <div class="modal__cuerpo">${cuerpo}</div>
      ${pie ? `<div class="modal__pie">${pie}</div>` : ''}
    </div>`;

  raiz.appendChild(fondo);

  const cerrar = () => {
    raiz.innerHTML = '';
    document.removeEventListener('keydown', alTeclear);
    if (previo && typeof previo.focus === 'function') previo.focus();
    if (alCerrar) alCerrar();
  };

  function alTeclear(e) {
    if (e.key === 'Escape') { e.preventDefault(); cerrar(); return; }
    if (e.key === 'Tab') {
      const focusables = fondo.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusables.length) return;
      const primero = focusables[0];
      const ultimo = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
    }
  }

  document.addEventListener('keydown', alTeclear);
  fondo.addEventListener('click', (e) => { if (e.target === fondo) cerrar(); });
  fondo.querySelector('[data-cerrar]')?.addEventListener('click', cerrar);

  setTimeout(() => {
    fondo.querySelector('input:not([type=hidden]), select, textarea, button')?.focus();
  }, 60);

  return { close: cerrar, panel: fondo.querySelector('.modal') };
}

/** Confirmación con promesa. */
export function confirmar({
  titulo = '¿Confirmar?',
  mensaje = '',
  textoOk = 'Confirmar',
  textoCancelar = 'Cancelar',
  peligro = false,
}) {
  return new Promise((resolver) => {
    const m = abrirModal({
      titulo,
      tamano: 'angosto',
      cuerpo: `<p class="pequeno">${escapeHTML(mensaje)}</p>`,
      pie: `
        <button class="btn btn--borde" type="button" data-cancelar>${escapeHTML(textoCancelar)}</button>
        <button class="btn ${peligro ? 'btn--peligro' : 'btn--primario'}" type="button" data-ok>${escapeHTML(textoOk)}</button>`,
    });
    m.panel.querySelector('[data-cancelar]').addEventListener('click', () => { m.close(); resolver(false); });
    m.panel.querySelector('[data-ok]').addEventListener('click', () => { m.close(); resolver(true); });
  });
}

/* -------------------------------------------------------- menú contextual -- */
let menuAbierto = null;

/** Cierra el menú contextual abierto (si hay). */
export function cerrarMenu() {
  if (menuAbierto) menuAbierto.cerrar();
}

/**
 * Abre un menú contextual junto a un elemento (botón ⋯).
 * elementos: [{ etiqueta, icono, accion, peligro } | { separador: true } | { titulo }]
 */
export function abrirMenu(ancla, elementos = []) {
  cerrarMenu();
  if (!ancla || !elementos.length) return null;

  const menu = document.createElement('div');
  menu.className = 'menu-contexto';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = elementos
    .map((item) => {
      if (item.separador) return '<div class="menu-contexto__separador" role="separator"></div>';
      if (item.titulo) return `<p class="menu-contexto__titulo">${escapeHTML(item.titulo)}</p>`;
      return `<button class="menu-contexto__item ${item.peligro ? 'menu-contexto__item--peligro' : ''}" type="button" role="menuitem">
        ${item.icono ?? ''}<span>${escapeHTML(item.etiqueta)}</span>
      </button>`;
    })
    .join('');

  document.body.appendChild(menu);

  const cerrar = () => {
    menu.remove();
    document.removeEventListener('keydown', alTeclear, true);
    document.removeEventListener('pointerdown', alFuera, true);
    window.removeEventListener('resize', cerrar);
    window.removeEventListener('scroll', cerrar, true);
    ancla.setAttribute('aria-expanded', 'false');
    menuAbierto = null;
  };

  function alTeclear(e) {
    if (e.key === 'Escape') { e.preventDefault(); cerrar(); ancla.focus(); }
  }

  function alFuera(e) {
    if (!menu.contains(e.target) && e.target !== ancla) cerrar();
  }

  // Posiciona junto al botón, sin salirse de la ventana
  const caja = ancla.getBoundingClientRect();
  const alto = menu.offsetHeight;
  const ancho = menu.offsetWidth;
  let top = caja.bottom + 6;
  let left = caja.right - ancho;
  if (top + alto > window.innerHeight - 8) top = Math.max(8, caja.top - alto - 6);
  if (left + ancho > window.innerWidth - 8) left = window.innerWidth - ancho - 8;
  if (left < 8) left = 8;
  menu.style.top = `${top}px`;
  menu.style.left = `${left}px`;

  document.addEventListener('keydown', alTeclear, true);
  document.addEventListener('pointerdown', alFuera, true);
  window.addEventListener('resize', cerrar);
  window.addEventListener('scroll', cerrar, true);

  ancla.setAttribute('aria-expanded', 'true');
  menuAbierto = { cerrar };

  menu.querySelectorAll('.menu-contexto__item').forEach((boton) => {
    boton.addEventListener('click', () => {
      const indice = [...menu.querySelectorAll('.menu-contexto__item')].indexOf(boton);
      const item = elementos.filter((e) => !e.separador && !e.titulo)[indice];
      cerrar();
      item?.accion?.();
    });
  });

  menu.querySelector('.menu-contexto__item')?.focus();
  return { cerrar, panel: menu };
}

/* ------------------------------------------------------------- botones --- */
/** Activa o desactiva el estado de trabajo de un botón (spinner, sin salto). */
export function botonCargando(boton, cargando = true) {
  if (!boton) return;
  boton.classList.toggle('btn--cargando', cargando);
  boton.disabled = Boolean(cargando);
  if (cargando) boton.setAttribute('aria-busy', 'true');
  else boton.removeAttribute('aria-busy');
}

/** Lleva el foco al primer campo con error de un formulario. */
export function enfocarError(form) {
  const campo = form?.querySelector('[aria-invalid="true"], .error-campo, .input--error');
  if (!campo) return false;
  if (typeof campo.focus === 'function') campo.focus();
  campo.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  return true;
}

/**
 * Panel lateral derecho. Devuelve { close, panel }.
 */
export function abrirPanel({ titulo, subtitulo, cuerpo, pie, ancho = false, alCerrar }) {
  const raiz = document.getElementById('modal-root');
  if (!raiz) return { close() {}, panel: null };

  raiz.innerHTML = '';
  const previo = document.activeElement;
  const fondo = document.createElement('div');
  fondo.className = 'drawer-fondo';
  fondo.setAttribute('role', 'dialog');
  fondo.setAttribute('aria-modal', 'true');
  fondo.setAttribute('aria-label', titulo || 'Panel');

  fondo.innerHTML = `
    <div class="drawer ${ancho ? 'drawer--ancho' : ''}">
      <div class="drawer__cabecera">
        <div>
          <h2 class="modal__titulo">${escapeHTML(titulo || '')}</h2>
          ${subtitulo ? `<p class="modal__sub">${escapeHTML(subtitulo)}</p>` : ''}
        </div>
        <button class="modal__cerrar" type="button" data-cerrar aria-label="Cerrar">
          <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M4.3 4.3a1 1 0 011.4 0L10 8.6l4.3-4.3a1 1 0 011.4 1.4L11.4 10l4.3 4.3a1 1 0 01-1.4 1.4L10 11.4l-4.3 4.3a1 1 0 01-1.4-1.4L8.6 10 4.3 5.7a1 1 0 010-1.4z" clip-rule="evenodd"/></svg>
        </button>
      </div>
      <div class="drawer__cuerpo">${cuerpo}</div>
      ${pie ? `<div class="drawer__pie">${pie}</div>` : ''}
    </div>`;

  raiz.appendChild(fondo);

  const cerrar = () => {
    raiz.innerHTML = '';
    document.removeEventListener('keydown', alTeclear);
    if (previo && typeof previo.focus === 'function') previo.focus();
    if (alCerrar) alCerrar();
  };

  function alTeclear(e) {
    if (e.key === 'Escape') { e.preventDefault(); cerrar(); }
  }

  document.addEventListener('keydown', alTeclear);
  fondo.addEventListener('click', (e) => { if (e.target === fondo) cerrar(); });
  fondo.querySelector('[data-cerrar]')?.addEventListener('click', cerrar);

  return { close: cerrar, panel: fondo.querySelector('.drawer') };
}

// --------------------------------------------------------------- iconos ---
/* Set de trazo: lienzo 24×24, grosor 1.6, remates redondeados. */
export const ICONO = {
  panel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7.5" height="8" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="5" rx="1.5"/><rect x="13.5" y="11" width="7.5" height="10" rx="1.5"/><rect x="3" y="14" width="7.5" height="7" rx="1.5"/></svg>',
  alumnos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg>',
  pagos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5.5" width="19" height="13" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/></svg>',
  calificaciones: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4v16h16"/><path d="m7.5 15 3.5-4.6 3 2.6L19 7"/></svg>',
  documentos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M13.5 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5z"/><polyline points="13.5 3 13.5 8.5 19 8.5"/><path d="M8.5 13h7M8.5 16.5h4.5"/></svg>',
  estadisticas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V4"/><path d="M4 20h16"/><rect x="7.5" y="12" width="3" height="5" rx=".6"/><rect x="13.5" y="8" width="3" height="9" rx=".6"/></svg>',
  usuarios: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="9.5" cy="8" r="3.3"/><path d="M3.5 19.5a6 6 0 0 1 12 0"/><path d="M16 5.2a3.3 3.3 0 0 1 0 6.1"/><path d="M18 14.4a6 6 0 0 1 2.8 5.1"/></svg>',
  ajustes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h8M17.5 7H20M4 17h3.5M13 17h7"/><circle cx="14.5" cy="7" r="2.2"/><circle cx="9.5" cy="17" r="2.2"/></svg>',
  descargar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v3.5A2.5 2.5 0 0 1 18.5 21h-13A2.5 2.5 0 0 1 3 18.5V15"/><polyline points="7.5 10.5 12 15 16.5 10.5"/><line x1="12" y1="4" x2="12" y2="14.5"/></svg>',
  agregar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5.5v13M5.5 12h13"/></svg>',
  buscar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="10.8" cy="10.8" r="6.8"/><line x1="15.9" y1="15.9" x2="20.5" y2="20.5"/></svg>',
  editar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 20.5H20"/><path d="M16.4 3.9a2.1 2.1 0 0 1 3 3L7.6 18.7 3.5 20l1.3-4.1z"/></svg>',
  borrar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.5h16"/><path d="M9 6.5V4.5h6v2"/><path d="M18.5 6.5 17.4 20H6.6l-1.1-13.5"/><path d="M10 10.5v5.5M14 10.5v5.5"/></svg>',
  documento: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M13.5 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5z"/><polyline points="13.5 3 13.5 8.5 19 8.5"/></svg>',
  carpeta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5h5.2l2 2.8H20v12.2H4z"/></svg>',
  sello: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="4.8"/><path d="M9.2 13.2 7.2 21l4.8-2 4.8 2-2-7.8"/></svg>',
  vacio: '<svg class="vacio__icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v16H4z"/><path d="M4 10h16"/><path d="M10 4v16"/></svg>',
  salir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 21H6a2.5 2.5 0 0 1-2.5-2.5v-13A2.5 2.5 0 0 1 6 3h3.5"/><polyline points="15.5 16.5 20 12 15.5 7.5"/><line x1="20" y1="12" x2="9.5" y2="12"/></svg>',
  whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 14.4c-.3-.2-1.8-.9-2-1-.3-.1-.5-.2-.7.1s-.8 1-1 1.2c-.2.2-.3.2-.6.1-1.3-.6-2.1-1.2-3-2.7-.2-.4.2-.4.6-1.2.1-.2 0-.4 0-.6s-.7-1.6-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.4-1.2 1.2-1.2 2.9s1.2 3.3 1.4 3.6c.2.2 2.4 3.7 5.9 5.2.8.4 1.5.6 2 .7.8.3 1.6.2 2.2.1.7-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4-.1-.2-.3-.2-.6-.4z"/><path d="M12 2a10 10 0 00-8.6 15L2 22l5.2-1.4A10 10 0 1012 2zm0 18.2a8.2 8.2 0 01-4.2-1.2l-.3-.2-3.1.8.8-3-.2-.3A8.2 8.2 0 1112 20.2z"/></svg>',
  reloj: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  subir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4.5"/><polyline points="7.5 9 12 4.5 16.5 9"/><path d="M4 15.5v3A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5v-3"/></svg>',
  adjuntar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11.5 12.2 19.3a4.6 4.6 0 0 1-6.5-6.5l8.4-8.4a3.1 3.1 0 0 1 4.4 4.4l-8.4 8.4a1.6 1.6 0 0 1-2.2-2.2l7.6-7.6"/></svg>',
  reemplazar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 0 0-13.7-5.6L4 8.5"/><polyline points="4 4 4 8.5 8.5 8.5"/><path d="M4 12a8 8 0 0 0 13.7 5.6L20 15.5"/><polyline points="20 20 20 15.5 15.5 15.5"/></svg>',
  etiqueta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5h7.5L20 13l-7.5 7.5L4 12z"/><circle cx="8.3" cy="8.3" r="1.4"/></svg>',
  ver: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
  ocultar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 6.2A9.7 9.7 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.2 3.9M6.3 7.6C3.6 9.3 2 12 2 12s3.6 6 10 6a9.6 9.6 0 0 0 4-.8"/><path d="M9.9 10.1a3 3 0 0 0 4.2 4.2"/></svg>',
  mas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/></svg>',
  copiar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/></svg>',
  clave: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4.5"/><path d="M11.5 12 20 3.5"/><path d="m17 6.5 3 3"/></svg>',
  bloquear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
  encender: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v9"/><path d="M6.6 6.6a8 8 0 1 0 10.8 0"/></svg>',
};

/** Copia texto al portapapeles con aviso. */
export async function copiar(texto, mensaje = 'Copiado al portapapeles') {
  try {
    await navigator.clipboard.writeText(texto);
    aviso(mensaje, 'exito', 2200);
  } catch {
    const area = document.createElement('textarea');
    area.value = texto;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
    aviso(mensaje, 'exito', 2200);
  }
}

/** Descarga un Blob como archivo. */
export function descargar(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Normaliza texto para búsquedas: sin acentos, minúsculas. */
export function normalizar(texto = '') {
  return String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();
}

/** Retrasa la ejecución de una función (para búsquedas en vivo). */
export function retrasar(fn, ms = 220) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}
