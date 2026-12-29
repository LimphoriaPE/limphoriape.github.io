// Guardado en el celular (localStorage). Cada mundo tiene su propia partida; son pocos datos (unos 10 KB por mundo).
//   limphoria-partida            la partida del mundo original, en el mismo sitio y formato de siempre
//   limphoria-respaldo           copia intacta de esa partida, hecha una sola vez al estrenar los mundos (4.44)
//   limphoria-mundos             la lista de mundos y cuál está abierto
//   limphoria-mundo-<id>         la partida de cada mundo nuevo
//   limphoria-mundo-<id>@rx,rz   lo propio de cada territorio que ya visitaste en ese mundo: economía y haciendas
// La partida lleva un número de formato. Si una versión futura cambia qué se guarda, sube FORMATO
// y agrega una función en MIGRACIONES que convierta un guardado viejo al nuevo: así las partidas no se pierden.
import { PAISAJES } from '../mundo/generador.js';

export const FORMATO = 1, ORIGEN = 'origen';
const CLAVE = 'limphoria-partida';
const VIEJA = 'limphoria-juego';            // partida sin formato (hasta la versión 3.7 del juego)
const RESPALDO = 'limphoria-respaldo', INDICE = 'limphoria-mundos', PRE = 'limphoria-mundo-';
const CLAVE_NOMBRE = 'limphoria-nombre';    // también la usa el multijugador
const AJUSTES = ['limphoria-calidad', 'limphoria-opc', 'limphoria-fps', 'limphoria-desenfoque', 'limphoria-tinta']; // configuración gráfica y de controles
export const MAX_MUNDOS = 50; const MAX_TERRITORIOS = 100; // para que el almacenamiento no se llene

const leer = k => { try { return localStorage.getItem(k); } catch { return null; } };
const leerJSON = k => { try { const v = JSON.parse(leer(k)); return v && typeof v === 'object' ? v : null; } catch { return null; } };
const borrarClave = k => { try { localStorage.removeItem(k); } catch {} };
const escribirYa = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const escribir = (k, v) => escribirYa(k, v) || (podar(20) && escribirYa(k, v)); // sin espacio: se sueltan territorios viejos y se intenta otra vez
const claves = () => { try { return Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)); } catch { return []; } };

/* ───────── lista de mundos ───────── */
const NOM_ORIGEN = 'Lalaquiz', entero = v => Number.isInteger(v) && Math.abs(v) < 1e5 ? v : 0;
const limpiarNombreMundo = (n, si = 'Mundo') => String(n ?? '').replace(/\s+/g, ' ').trim().slice(0, 28) || si;
const mundoValido = m => m && typeof m === 'object' && /^[a-z0-9]{4,16}$/.test(m.id) && m.id !== ORIGEN && Number.isFinite(m.semilla) && PAISAJES[m.paisaje];
const ordenar = m => ({ id: m.id, nombre: limpiarNombreMundo(m.nombre), semilla: m.semilla >>> 0, paisaje: m.paisaje, creado: +m.creado || 0, jugado: +m.jugado || 0, lugar: String(m.lugar || ''), dinero: Number.isFinite(m.dinero) ? m.dinero : null, visita: !!m.visita });
function leerIndice() {
  const i = leerJSON(INDICE), L = [], vistos = new Set(); for (const m of Array.isArray(i?.mundos) ? i.mundos : []) if (mundoValido(m) && !vistos.has(m.id)) { vistos.add(m.id); L.push(ordenar(m)); }
  // si la lista se dañó, se rehace con lo que cada partida sabe de su mundo
  if (!i) for (const k of claves()) if (k?.startsWith(PRE) && !k.includes('@')) { const m = leerJSON(k)?.mundo; if (mundoValido(m) && k === PRE + m.id && !vistos.has(m.id)) { vistos.add(m.id); L.push(ordenar(m)); } }
  return { activo: vistos.has(i?.activo) ? i.activo : ORIGEN, nombreOrigen: limpiarNombreMundo(i?.nombreOrigen, NOM_ORIGEN), mundos: L };
}
const escribirIndice = i => escribir(INDICE, JSON.stringify({ v: 1, ...i }));
let activo = leerIndice().activo;

/** todos los mundos, el que jugaste último primero. El original siempre está. */
export function listarMundos() {
  const i = leerIndice(), g = leerJSON(CLAVE), o = { id: ORIGEN, original: true, nombre: i.nombreOrigen, paisaje: 'original', jugado: +g?.fecha || 0, lugar: g?.lugar || '', dinero: Number.isFinite(g?.partida?.dinero) ? g.partida.dinero : null };
  return [o, ...i.mundos].map(m => ({ ...m, abierto: m.id === activo })).sort((a, b) => b.jugado - a.jugado || (b.creado || 0) - (a.creado || 0));
}
export const mundoActivo = () => listarMundos().find(m => m.abierto) || listarMundos().find(m => m.original);
const nuevoId = () => Array.from({ length: 8 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)]).join('');
/** crea un mundo (todavía sin partida). Devuelve su id, o null si no se pudo guardar. */
export function crearMundo({ nombre, semilla, paisaje, visita = false }) {
  const i = leerIndice(); if (!PAISAJES[paisaje] || i.mundos.length >= MAX_MUNDOS) return null;
  let id = nuevoId(); while (i.mundos.some(m => m.id === id)) id = nuevoId();
  i.mundos.push({ id, nombre: limpiarNombreMundo(nombre, 'Mundo ' + (i.mundos.length + 2)), semilla: semilla >>> 0, paisaje, creado: Date.now(), jugado: Date.now(), lugar: '', dinero: null, visita });
  return escribirIndice(i) ? id : null;
}
export function renombrarMundo(id, nombre) {
  const i = leerIndice(); if (id === ORIGEN) i.nombreOrigen = limpiarNombreMundo(nombre, NOM_ORIGEN); else { const m = i.mundos.find(q => q.id === id); if (!m) return false; m.nombre = limpiarNombreMundo(nombre, m.nombre); }
  return escribirIndice(i);
}
/** borra un mundo con todo lo suyo. El original no se puede borrar. */
export function borrarMundo(id) {
  if (id === ORIGEN) return false; const i = leerIndice(), n = i.mundos.length; i.mundos = i.mundos.filter(m => m.id !== id); if (i.mundos.length === n) return false;
  if (i.activo === id) i.activo = ORIGEN; escribirIndice(i); for (const k of claves()) if (k === PRE + id || k?.startsWith(PRE + id + '@')) borrarClave(k);
  if (activo === id) activo = null; // el juego que está abierto ya no debe volver a escribirlo
  return true;
}
/** deja elegido el mundo que se abrirá al recargar */
export function elegirMundo(id) { const i = leerIndice(); i.activo = i.mundos.some(m => m.id === id) ? id : ORIGEN; return escribirIndice(i); }

/* ───────── territorios de un mundo ───────── */
const claveDe = id => id === ORIGEN ? CLAVE : PRE + id, claveTerr = (id, t) => `${PRE}${id}@${t[0]},${t[1]}`;
const terrDe = g => Array.isArray(g?.terr) ? [entero(g.terr[0]), entero(g.terr[1])] : [0, 0];
export const territorioActual = () => activo === ORIGEN || !activo ? [0, 0] : terrDe(leerJSON(claveDe(activo)));
// quita los territorios que hace más tiempo no visitas; nunca uno donde tengas haciendas
function podar(cuantos) {
  const L = claves().filter(k => k?.startsWith(PRE) && k.includes('@')).map(k => { const t = leerJSON(k); return { k, f: +t?.fecha || 0, mio: Object.keys(t?.tycoon?.mias || {}).length }; }).filter(q => !q.mio).sort((a, b) => a.f - b.f).slice(0, cuantos);
  L.forEach(q => borrarClave(q.k)); return L.length > 0;
}
// cambia lo propio del territorio (economía, haciendas, pista) por lo del destino; lo demás de la partida viaja contigo
function cambiarTerritorio(id, g, destino, entrada = null) {
  const de = terrDe(g), p = g.partida; if (de[0] === destino[0] && de[1] === destino[1]) return true;
  if (g.nueva) { g.terr = destino; return escribir(claveDe(id), JSON.stringify(g)); } // sin empezar: no hay nada que guardar
  if (!escribir(claveTerr(id, de), JSON.stringify({ fecha: Date.now(), eco: p.eco, tycoon: p.tycoon, pista: p.pista }))) return false;
  const t = leerJSON(claveTerr(id, destino)); g.partida = { ...p, eco: t?.eco, tycoon: t?.tycoon || null, pista: t?.pista || null, pos: null, viaje: null, cruce: entrada }; g.terr = destino; g.lugar = '';
  if (!escribir(claveDe(id), JSON.stringify(g))) return false; borrarClave(claveTerr(id, destino));
  const n = claves().filter(k => k?.startsWith(PRE) && k.includes('@')).length; if (n > MAX_TERRITORIOS) podar(n - MAX_TERRITORIOS); return true;
}
/** pasa al territorio vecino: guarda este y deja lista la partida para abrir el otro al recargar */
export function cruzarTerritorio(partida, destino, entrada) {
  if (activo === ORIGEN || !activo || !guardarPartida({ partida, lugar: '' })) return false;
  const g = leerJSON(claveDe(activo)); return !!g && cambiarTerritorio(activo, g, destino, entrada) && elegirMundo(activo);
}

/* ───────── mundo de una sala de amigos: ?sala=CODIGO&m=semilla.paisaje.rx.rz ───────── */
export const codigoMundo = () => { const m = mundoActivo(); return m.original ? '' : [m.semilla, m.paisaje, ...territorioActual()].join('.'); };
export function leerCodigoMundo(c) { const q = /^(\d{1,10})\.([a-z]+)\.(-?\d{1,4})\.(-?\d{1,4})$/.exec(String(c || '')); return q && PAISAJES[q[2]] ? { semilla: Number(q[1]) >>> 0, paisaje: q[2], terr: [Number(q[3]) || 0, Number(q[4]) || 0] } : null; }
// un link de sala abre el mundo del anfitrión solo por esta vez; tu mundo elegido no cambia. Lo que avances ahí queda en tu lista.
try {
  const q = new URLSearchParams(location.search);
  if (q.get('sala')) { const c = leerCodigoMundo(q.get('m')); if (!c) activo = ORIGEN; else {
    const m = leerIndice().mundos.find(x => x.semilla === c.semilla && x.paisaje === c.paisaje), id = m ? m.id : crearMundo({ nombre: 'Mundo de amigos', semilla: c.semilla, paisaje: c.paisaje, visita: true });
    if (id) { activo = id; const g = leerJSON(claveDe(id)) || { formato: FORMATO, fecha: Date.now(), nombre: leer(CLAVE_NOMBRE) || '', partida: {}, nueva: true }; if (g.partida) cambiarTerritorio(id, g, c.terr); } } }
} catch {}

/* ───────── la partida ───────── */
// una sola vez: copia intacta de la partida que ya existía antes de que hubiera varios mundos
{ const cruda = leer(CLAVE) ?? leer(VIEJA); if (cruda && leer(RESPALDO) === null) escribirYa(RESPALDO, JSON.stringify({ fecha: Date.now(), copia: cruda })); }

// MIGRACIONES[n] recibe un guardado de formato n y devuelve uno de formato n + 1
const MIGRACIONES = [
  g => ({ formato: 1, fecha: g.fecha || Date.now(), nombre: leer(CLAVE_NOMBRE) || '', lugar: '', partida: g.partida, ajustes: {} }),
];

/** las haciendas compradas en el territorio abierto, tal como se guardaron (se necesitan antes de armar el mundo) */
export function haciendasGuardadas() { const g = leerJSON(claveDe(activo || ORIGEN)), m = g && !g.nueva && (g.partida || g).tycoon?.mias; return m && typeof m === 'object' ? m : {}; }

/** Lee la partida del mundo abierto. Devuelve null si no hay ninguna (o está dañada). */
export function cargarPartida(inicial) {
  let g = leerJSON(claveDe(activo || ORIGEN));
  if (activo === ORIGEN && !g?.partida) {
    if (leer(CLAVE) !== null) { try { const r = JSON.parse(leerJSON(RESPALDO).copia); g = r.partida ? r : { formato: 0, partida: r }; } catch {} } // la partida se dañó: vuelve la copia
    else { const vieja = leerJSON(VIEJA); if (vieja) g = { formato: 0, partida: vieja }; } // ¿partida de una versión anterior?
  }
  if (!g || g.nueva || typeof g.partida !== 'object' || !g.partida) return null;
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

/** Guarda la partida del mundo abierto. datos: { partida, lugar } */
export function guardarPartida({ partida, lugar }) {
  if (!activo) return false; // el mundo abierto se acaba de borrar
  const ajustes = {}; for (const k of AJUSTES) { const v = leer(k); if (v != null) ajustes[k] = v; }
  const g = { formato: FORMATO, fecha: Date.now(), nombre: leerNombre(), lugar: lugar || '', partida, ajustes };
  if (activo === ORIGEN) return escribir(CLAVE, JSON.stringify(g));
  const i = leerIndice(), m = i.mundos.find(q => q.id === activo); if (!m) return false; // se borró desde otra ventana
  Object.assign(m, { jugado: g.fecha, lugar: g.lugar, dinero: partida.dinero }); g.mundo = m; g.terr = territorioActual();
  return escribir(claveDe(activo), JSON.stringify(g)) && escribirIndice(i);
}

/** Borra la partida del mundo abierto (para "Nueva partida"). El mundo, el nombre y los ajustes se conservan. */
export function borrarPartida() {
  if (activo === ORIGEN) { borrarClave(CLAVE); borrarClave(VIEJA); return; }
  for (const k of claves()) if (k?.startsWith(PRE + activo + '@')) borrarClave(k); // lo ganado en los otros territorios también empieza de cero
  const t = territorioActual(); escribir(claveDe(activo), JSON.stringify({ formato: FORMATO, fecha: Date.now(), terr: t, mundo: mundoActivo(), nueva: true }));
}

export const leerNombre = () => leer(CLAVE_NOMBRE) || '';
export const guardarNombre = n => escribir(CLAVE_NOMBRE, String(n || '').replace(/\s+/g, ' ').trim().slice(0, 16));
