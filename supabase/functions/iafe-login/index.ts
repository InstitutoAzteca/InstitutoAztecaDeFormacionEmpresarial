// =============================================================================
// IAFE — Edge Function `iafe-login`
//
// Inicio de sesión con "alias" (por ejemplo `Areli`) o con el correo de la
// cuenta. La función resuelve el alias contra el personal activo y devuelve la
// SESIÓN ya autenticada: el correo nunca viaja al navegador y un alias
// equivocado no revela información.
//
// `verify_jwt: false` — esta función es precisamente el mecanismo de acceso;
// las acciones privilegiadas siguen exigiendo JWT dentro de `iafe-personal`.
// =============================================================================

import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const ERROR_GENERICO = 'Usuario o contraseña incorrectos.';
const MAX_INTENTOS = 8;
const VENTANA_MS = 60_000;

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function fail(message: string, status = 400) {
  return json({ ok: false, error: message }, status);
}

/** Sin acentos, en minúsculas: "Areli" y "arelí" son el mismo alias. */
function normalizar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

// --- límite simple de intentos por IP + alias (en memoria de la instancia) ---
const intentos = new Map<string, { total: number; reinicio: number }>();

function permitirIntento(clave: string): boolean {
  const ahora = Date.now();
  const registro = intentos.get(clave);
  if (!registro || registro.reinicio < ahora) {
    intentos.set(clave, { total: 1, reinicio: ahora + VENTANA_MS });
    return true;
  }
  registro.total += 1;
  return registro.total <= MAX_INTENTOS;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return fail('Método no permitido', 405);
  }

  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!url || !serviceKey) {
    return fail('La función no está configurada correctamente', 500);
  }

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const alias = String(body.alias ?? body.email ?? '').trim();
  const password = String(body.password ?? '');
  if (!alias || !password) {
    return fail('Escribe tu usuario y tu contraseña.', 400);
  }

  const ip = (req.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim();
  if (!permitirIntento(`${ip}|${normalizar(alias)}`)) {
    return fail('Demasiados intentos. Espera un momento e intenta de nuevo.', 429);
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // --- resolución del alias contra el personal activo -----------------------
  const { data: personal, error: errorPersonal } = await admin
    .from('iafe_personal')
    .select('id, nombre, apellidos, email, activo')
    .eq('activo', true);

  if (errorPersonal) {
    return fail('No fue posible validar la cuenta. Intenta de nuevo.', 500);
  }

  const objetivo = normalizar(alias);
  const candidatos = (personal ?? []).filter((persona) => {
    const correo = normalizar(persona.email ?? '');
    const nombre = normalizar(persona.nombre ?? '');
    const completo = normalizar(`${persona.nombre ?? ''} ${persona.apellidos ?? ''}`);
    const local = correo.split('@')[0] ?? '';
    return (
      correo === objetivo ||
      nombre === objetivo ||
      completo === objetivo ||
      local === objetivo
    );
  });

  if (candidatos.length !== 1) {
    return fail(ERROR_GENERICO, 401);
  }

  // --- verificación de la contraseña y emisión de la sesión ----------------
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || serviceKey;
  const cliente = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data, error } = await cliente.auth.signInWithPassword({
    email: candidatos[0].email,
    password,
  });

  if (error || !data?.session) {
    return fail(ERROR_GENERICO, 401);
  }

  return json({
    ok: true,
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    expires_in: data.session.expires_in,
    id: data.user.id,
  });
});
