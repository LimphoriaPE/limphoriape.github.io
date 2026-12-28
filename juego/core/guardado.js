// Guardado de la partida en el celular (localStorage: son pocos datos, ~1 KB).
// El guardado lleva un número de formato. Si una versión futura cambia qué se guarda, sube FORMATO
// y agrega una función en MIGRACIONES que convierta un guardado viejo al nuevo: así las partidas no se pierden.

export const FORMATO = 1;
const CLAVE = 'limphoria-partida';
const VIEJA = 'limphoria-juego';            // partida sin formato (hasta la versión 3.7 del juego)
const CLAVE_NOMBRE = 'limphoria-nombre';    // también la usa el multijugador
const AJUSTES = ['limphoria-calidad', 'limphoria-opc', 'limphoria-fps', 'limphoria-desenfoque', 'limphoria-tinta']; // configuración gráfica y de controles

const leer = k => { try { return localStorage.getItem(k); } catch { return null; } };
const escribir = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const borrarClave = k => { try { localStorage.removeItem(k); } catch {} };

// MIGRACIONES[n] recibe un guardado de formato n y devuelve uno de formato n + 1
const MIGRACIONES = [
  g => ({ formato: 1, fecha: g.fecha || Date.now(), nombre: leer(CLAVE_NOMBRE) || '', lugar: '', partida: g.partida, ajustes: {} }),
];

/** Lee la partida guardada. Devuelve null si no hay ninguna (o está dañada). */
export function cargarPartida(inicial) {
  let g = null;
  try { g = JSON.parse(leer(CLAVE)); } catch {}
  if (!g || typeof g !== 'object') { // ¿partida de una versión anterior?
    let vieja = null; try { vieja = JSON.parse(leer(VIEJA)); } catch {}
    if (vieja && typeof vieja === 'object') g = { formato: 0, partida: vieja };
  }
  if (!g || typeof g.partida !== 'object' || !g.partida) return null;
  let f = Number.isInteger(g.formato) ? g.formato : 0;
  try { while (f < FORMATO) { g = MIGRACIONES[f](g); f = g.formato; } } catch { return null; }
  // un guardado de una versión más nueva se usa igual: los campos que no conocemos se conservan
  g.partida = limpiarPartida(g.partida, inicial());
  restaurarAjustes(g.ajustes);
  if (g.nombre && !leer(CLAVE_NOMBRE)) escribir(CLAVE_NOMBRE, g.nombre);
  return g;
}

// completa lo que falte con los valores iniciales y descarta valores dañados
function limpiarPartida(p, base) {
  const r = { ...base, ...p };
  if (typeof r.dinero !== 'number' || !isFinite(r.dinero)) r.dinero = base.dinero;
  if (typeof r.hora !== 'number' || !isFinite(r.hora)) r.hora = base.hora;
  if (typeof r.rep !== 'number' || !isFinite(r.rep)) r.rep = base.rep;
  for (const k of ['inv', 'encargos', 'logros']) if (!r[k] || typeof r[k] !== 'object') r[k] = { ...base[k] };
  if (!Array.isArray(r.pos) || r.pos.length !== 3 || !r.pos.every(v => typeof v === 'number' && isFinite(v))) r.pos = null;
  if (r.modo !== 'pie' && r.modo !== 'avion') r.modo = base.modo;
  return r;
}

// si el navegador borró los ajustes sueltos pero la partida los tiene, se recuperan
function restaurarAjustes(aj) {
  if (!aj || typeof aj !== 'object') return;
  for (const k of AJUSTES) if (typeof aj[k] === 'string' && leer(k) == null) escribir(k, aj[k]);
}

/** Guarda la partida. datos: { partida, lugar } */
export function guardarPartida({ partida, lugar }) {
  const ajustes = {}; for (const k of AJUSTES) { const v = leer(k); if (v != null) ajustes[k] = v; }
  return escribir(CLAVE, JSON.stringify({ formato: FORMATO, fecha: Date.now(), nombre: leerNombre(), lugar: lugar || '', partida, ajustes }));
}

/** Borra la partida (para "Nueva partida"). El nombre y los ajustes se conservan. */
export function borrarPartida() { borrarClave(CLAVE); borrarClave(VIEJA); }

export const leerNombre = () => leer(CLAVE_NOMBRE) || '';
export const guardarNombre = n => escribir(CLAVE_NOMBRE, String(n || '').replace(/\s+/g, ' ').trim().slice(0, 16));
