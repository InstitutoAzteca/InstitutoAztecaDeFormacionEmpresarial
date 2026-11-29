// config.js — parámetros del proyecto Supabase y constantes de la plataforma.

export const SUPABASE_URL = 'https://bnonygghcgbqznikbvqt.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_fVL5ogmknjYQs7tGlczZPw_yN-diQ66';

export const EDGE_FUNCTIONS = `${SUPABASE_URL}/functions/v1/iafe-personal`;
export const EDGE_FUNCTIONS_LOGIN = `${SUPABASE_URL}/functions/v1/iafe-login`;
export const BUCKET = 'iafe-documentos';

export const TABLAS = Object.freeze({
  personal: 'iafe_personal',
  niveles: 'iafe_niveles',
  grupos: 'iafe_grupos',
  alumnos: 'iafe_alumnos',
  inscripciones: 'iafe_inscripciones',
  mensualidades: 'iafe_mensualidades',
  calificaciones: 'iafe_calificaciones',
  documentos: 'iafe_documentos_alumno',
  constancias: 'iafe_constancias',
  bajas: 'iafe_bajas',
  configuracion: 'iafe_configuracion',
  folios: 'iafe_folios',
});

export const ROL = Object.freeze({
  ADMIN: 'administrador',
  MAESTRA: 'maestra',
});

export const ETIQUETA_ROL = Object.freeze({
  administrador: 'Administrador',
  maestra: 'Maestra',
});

export const TIPOS_DOCUMENTO = Object.freeze({
  estudios: 'Constancia de estudios',
  inscripcion: 'Constancia de inscripción',
  boleta: 'Boleta de calificaciones',
  comprobante: 'Comprobante de pago',
  certificado: 'Certificado de conclusión',
});

export const TIPOS_ARCHIVO = Object.freeze({
  acta_nacimiento: 'Acta de nacimiento',
  ine_tutor: 'INE del tutor',
  ine_estudiante: 'INE del estudiante (mayor de edad)',
  certificado_estudios: 'Certificado de estudios',
  curp: 'Constancia de CURP',
  boleta_calificaciones: 'Boleta de calificaciones',
  domicilio: 'Comprobante de domicilio',
  otro: 'Otro documento',
});

/** Expediente que se puede adjuntar al dar de alta a un alumno (todo opcional). */
export const EXPEDIENTE_ALTA = Object.freeze([
  { tipo: 'acta_nacimiento', etiqueta: 'Acta de nacimiento' },
  { tipo: 'ine_tutor', etiqueta: 'INE del tutor' },
  { tipo: 'ine_estudiante', etiqueta: 'INE del estudiante (mayor de edad)' },
  { tipo: 'certificado_estudios', etiqueta: 'Certificado de estudios' },
  { tipo: 'curp', etiqueta: 'Constancia de CURP' },
  { tipo: 'boleta_calificaciones', etiqueta: 'Boleta de calificaciones' },
]);

export const PERIODOS = Object.freeze([
  { valor: 'parcial_1', etiqueta: 'Parcial 1' },
  { valor: 'parcial_2', etiqueta: 'Parcial 2' },
  { valor: 'parcial_3', etiqueta: 'Parcial 3' },
  { valor: 'final', etiqueta: 'Final' },
]);

export const METODOS_PAGO = Object.freeze([
  { valor: 'efectivo', etiqueta: 'Efectivo' },
  { valor: 'transferencia', etiqueta: 'Transferencia' },
  { valor: 'tarjeta', etiqueta: 'Tarjeta' },
  { valor: 'otro', etiqueta: 'Otro' },
]);

export const CONCEPTOS = Object.freeze([
  { valor: 'mensualidad', etiqueta: 'Mensualidad' },
  { valor: 'inscripcion', etiqueta: 'Inscripción' },
  { valor: 'materiales', etiqueta: 'Materiales' },
  { valor: 'otros', etiqueta: 'Otros' },
]);
