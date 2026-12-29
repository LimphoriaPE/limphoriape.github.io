// Tycoon de haciendas (fase 1): lógica pura, sin Three ni DOM.
// Positivismo geográfico: cada actividad tiene su piso ecológico (altura, pendiente, agua, clima, suelo).
// Las haciendas se generan con su PROPIA semilla (nunca con azar() de juego.js): todos los celulares
// y todos los jugadores de una sala ven las mismas haciendas en el mismo lugar.
// Diseño: docs/tycoon/GDD.md

export const GEN = 1; // versión de la generación: si cambia, las haciendas compradas que ya no existan se devuelven
const V = 1;          // versión del guardado E.tycoon
const SEMILLA = 0x7C0FFEE;

// PRNG propio (mulberry32)
const prng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hash = (...n) => { let h = 2166136261; for (const v of n) { h ^= v | 0; h = Math.imul(h, 16777619); } return h >>> 0; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const trap = (h, [a, b, c, d]) => h <= a || h >= d ? 0 : h < b ? (h - a) / (b - a) : h <= c ? 1 : (d - h) / (d - c);
const r2 = n => Math.round(n * 100) / 100;

/* ───────── tabla de ajuste (todo número del tycoon vive aquí) ───────── */
export const CFG = {
  jornal: 20,                    // S/ por peón por día de juego
  cuidadoSolo: .15,              // lo que rinde una hacienda sin peones (el dueño solo)
  bodegaBase: 300,               // kg de almacén
  rehabHa: 40, rehabHoras: 48,   // rehabilitar una abandonada
  ampliarHa: 1.15,               // ampliar 1 ha cuesta precio_ha × esto
  acopiador: .7,                 // el acopiador de la hacienda paga 70 % del precio (sin viajar)
  arriero: { kmh: 2.5, kgMula: 100, solesKmMula: 2 },  // mula: barata y lenta
  avioneta: { solesKm: 9, kg: 80 },                   // avioneta: rápida y cara
  fumigarHa: 40, roya: .03, curarAnimal: 15,
  credito: { tasaDia: .012, plazoDias: 12 },
  niveles: [[0, 'Peón con sueños', 1500], [5000, 'Chacarero', 6000], [20000, 'Finquero', 20000], [60000, 'Hacendado', 50000], [150000, 'Gran Hacendado de Lalaquiz', 50000]],
  offline: { maxMin: 240, rinde: .5 },
  descubrir: { pie: 120, avionAlto: 300, avionLado: 250 },
};

// productos que no están en la economía de los pueblos: solo se venden al acopiador o con arriero
export const EXTRA = { papa: { n: 'Papa', u: 'kg', i: '🥔', p: 1.5, kg: 1 }, lana: { n: 'Lana de oveja', u: 'kg', i: '🧶', p: 7, kg: 1 }, cabrito: { n: 'Cabrito', u: 'u', i: '🐐', p: 70, kg: 12 } };

// tipos de hacienda: piso ecológico (trapecio de altura), pendiente máx., suelo preferido, producción
// rinde = unidades por ha (o por animal) por hora de juego con cuidado completo
export const TIPOS = {
  cafetal:   { n: 'cafetalera', alt: [900, 1300, 2000, 2300], pend: 25, suelo: { franco: 1, andosol: .9, aluvial: .7, pedregoso: .4 }, ha: [5, 20], precioHa: 300, prod: 'cafe', rinde: .1, peonHa: .5, cuota: 5, hum: .6 },
  canera:    { n: 'cañera con trapiche', alt: [300, 500, 1300, 1700], pend: 18, suelo: { aluvial: 1, franco: .8, andosol: .5, pedregoso: .2 }, ha: [8, 25], precioHa: 220, prod: 'panela', rinde: .25, peonHa: .4, cuota: 2, hum: .5 },
  frutal:    { n: 'de frutales', alt: [400, 600, 1500, 1900], pend: 22, suelo: { aluvial: 1, franco: .9, andosol: .6, pedregoso: .3 }, ha: [5, 15], precioHa: 240, prod: 'naranja', rinde: .3, peonHa: .3, cuota: 2, hum: .5 },
  mixta:     { n: 'mixta (café y plátano)', alt: [800, 1000, 1500, 1800], pend: 22, suelo: { franco: 1, aluvial: .9, andosol: .8, pedregoso: .3 }, ha: [6, 16], precioHa: 260, prod: 'cafe', prod2: 'platano', rinde: .06, rinde2: .25, peonHa: .5, cuota: 1, hum: .55 },
  panllevar: { n: 'de panllevar (papa)', alt: [1400, 1800, 2500, 2800], pend: 22, suelo: { andosol: 1, franco: .9, aluvial: .7, pedregoso: .3 }, ha: [10, 30], precioHa: 180, prod: 'papa', rinde: .55, peonHa: .3, cuota: 2, hum: .5 },
  vacuno:    { n: 'ganadera (vacas)', alt: [1300, 1700, 2700, 2900], pend: 24, suelo: { andosol: 1, franco: 1, aluvial: .9, pedregoso: .4 }, ha: [12, 35], precioHa: 150, animal: 'vaca', carga: 1, porPeon: 8, prod: 'queso_f', rinde: 2 / 24, cuota: 3, hum: .5 },
  ovejas:    { n: 'ovejera', alt: [1900, 2300, 2800, 3000], pend: 30, suelo: { andosol: 1, franco: .9, pedregoso: .7, aluvial: .6 }, ha: [20, 60], precioHa: 90, animal: 'oveja', carga: 4, porPeon: 25, prod: 'lana', rinde: .25 / 24, cuota: 1, hum: .45 },
  cabras:    { n: 'cabrera', alt: [300, 350, 800, 1100], pend: 40, suelo: { pedregoso: 1, franco: .8, aluvial: .5, andosol: .4 }, ha: [15, 40], precioHa: 70, animal: 'cabra', carga: 3, porPeon: 20, prod: 'queso_f', rinde: .5 / 24, cuota: 2, hum: .2, seco: true },
};
export const ANIMALES = {
  vaca:  { n: 'vacas', uno: 'vaca', precio: 1200, nace: .02, vida: 240, enferma: .01 },  // días de juego
  oveja: { n: 'ovejas', uno: 'oveja', precio: 180, nace: .03, vida: 160, enferma: .012 },
  cabra: { n: 'cabras', uno: 'cabra', precio: 150, nace: .035, vida: 150, enferma: .01, cria: 'cabrito' },
};

/* ───────── nombres (docs/tycoon/04-narrativa.md) ───────── */
const A = ['Pampa', 'Loma', 'Huayco', 'Quebrada', 'Cerro', 'Alto', 'Bajo', 'Rinconada', 'Chorro', 'Ladera', 'Llano', 'Portachuelo', 'Hoyada'];
const ART = { Huayco: 'El', Cerro: 'El', Alto: 'El', Bajo: 'El', Chorro: 'El', Llano: 'El', Portachuelo: 'El', Pampa: 'La', Loma: 'La', Quebrada: 'La', Ladera: 'La', Rinconada: 'La', Hoyada: 'La' };
const B = { alto: ['Aliso', 'Pajuro', 'Nogal'], medio: ['Guaba', 'Lúcumo', 'Lanche', 'Nogal'], bajo: ['Faique', 'Penca', 'Carrizo', 'Higuerón'] };
const C = ['San Isidro', 'Santa Rosa', 'San José', 'Santa Bárbara', 'San Antonio', 'El Carmen'];
const D = { alto: ['Rumi', 'Puqui', 'Huanca'], medio: ['Pata', 'Yaco', 'Pucyo'], bajo: ['Chaqui', 'Yaco', 'Huanca'] };
const E_ = ['bamba', 'pampa', 'cal', 'al', 'ume', 'ate', 'ique', 'shita', 'nga'];
const NEGRA = ['tunal', 'la laguna', 'los ranchos', 'san martin de pajonal', 'papayal bajo', 'sapse', 'chacchacal', 'shuturume', 'la santisima cruz', 'maray', 'maray chico', 'san juan de los guayaquiles', 'el papayo',
  'sondor', 'sondorillo', 'huarmaca', 'canchaque', 'ayabaca', 'pacaipampa', 'lalaquiz', 'mitupampa', 'chalaco', 'frias', 'sapalache', 'huancabamba'];
const sinTilde = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const vocal = c => 'aeiouáéíóú'.includes(c);
const pegar = (raiz, suf) => vocal(raiz.at(-1)) && vocal(suf[0]) ? raiz.slice(0, -1) + suf : raiz + suf;
const DEL = b => (b === 'Penca' || b === 'Guaba' ? 'de la ' : 'del ') + b;
function inventarNombre(rnd, alt) {
  const piso = alt > 1900 ? 'alto' : alt > 900 ? 'medio' : 'bajo', pick = a => a[Math.floor(rnd() * a.length)], f = rnd();
  if (f < .35) { const a = pick(A); return `${ART[a]} ${a} ${rnd() < .6 ? DEL(pick(B[piso])) : 'de ' + pegar(pick(D[piso]), pick(E_))}`.replace(/^(El|La) /, (m) => rnd() < .5 ? '' : m).trim(); }
  if (f < .6) return pegar(pick(B[piso]), pick(E_));
  if (f < .8) { const a = pick(A); return `${pick(C)} ${rnd() < .5 ? 'de ' + (ART[a] === 'El' ? 'l ' : 'la ') + a : 'de ' + pegar(pick(D[piso]), pick(E_))}`.replace('de l ', 'del '); }
  return pegar(pick(D[piso]), pick(E_));
}
const DUENOS = ['Don Eleuterio Huamán', 'Doña Rosaura Peña', 'Don Fortunato Guerrero', 'Don Celestino Alberca', 'Doña Hermelinda García', 'Don Avelino Ramírez', 'Don Segundo Abad', 'Doña Teodolinda Chinchay', 'Don Wilmer Córdova', 'Doña Clementina Adrianzén'];
const MAYORDOMOS = ['Don Eleuterio', 'Doña Rosaura', 'Don Santos', 'Doña Marleni', 'Don Elmer', 'Doña Flor'];

/* ───────── textos (rumores y mayordomo) ───────── */
const RUMORES = [
  'Dicen que pasando el huayco, al {rumbo}, está la hacienda {nombre}, {estado}.',
  'Oiga, caserito, mi compadre vio humo al {rumbo}. Por ahí queda la hacienda {nombre}.',
  'La hacienda {nombre} daba buen {prod} antes. Está al {rumbo}, a unos {km} km.',
  'Si sigue la acequia al {rumbo}, llega a la hacienda {nombre}. Dicen que {estado}.',
  'Un arriero me dijo que el camino de herradura al {rumbo} muere en la hacienda {nombre}.',
  'Mi tío fue mayordomo en la hacienda {nombre}, al {rumbo}. Dice que la casa sigue en pie.',
  'Ya le digo, caserito: buena agua, buena tierra, al {rumbo}. La hacienda {nombre}, se llama.',
  'Al {rumbo}, después de la quebrada, la hacienda {nombre} espera quien la vuelva a levantar.',
];
const RUMBO = (dx, dz) => ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'][((Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) % 8) + 8) % 8];

export function crearTycoon({ altura, pendiente, distAgua = () => 1e9, enCamino = () => 0, lugares = [], FINCA, PISTA, PUEBLO, ITEMS = {}, MITAD = 6000, haciendas = null, gran = null, propias = {} }) { // haciendas: las ya generadas (el relieve pudo emparejarse después para sus pistas)
  const BIEN = id => ITEMS[id] || EXTRA[id];
  const precioBase = id => BIEN(id)?.p || 0;

  /* ───── clima y suelo (docs/tycoon/01-geografia.md) ───── */
  const temp = h => 28 - 6 * (h - 300) / 1000;
  const humedad = (h, dr) => clamp(.25 + .6 * trap(h, [900, 1900, 2600, 3200]) + .35 * (1 - Math.min(1, dr / 800)) - .25 * Math.max(0, (900 - h) / 600), 0, 1);
  const suelo = (h, pendG, dr) => dr < 200 && pendG < 12 && h < 1800 ? 'aluvial' : pendG > 28 ? 'pedregoso' : h >= 2300 ? 'andosol' : 'franco';
  const zona = h => h > 2450 ? 'Pajonal de las cumbres' : h > 1900 ? 'Bosque de neblina' : h > 900 ? 'Cafetales' : 'Valle del río';
  function sitio(x, z) { const alt = altura(x, z), pend = pendiente(x, z) * 180 / Math.PI, dr = distAgua(x, z); return { alt, pend, dr, t: temp(alt), hum: humedad(alt, dr), suelo: suelo(alt, pend, dr), zona: zona(alt) }; }
  // aptitud 0..1 de un sitio para un tipo de hacienda
  function aptitudTipo(s, T) {
    const a = trap(s.alt, T.alt); if (!a) return 0;
    const p = s.pend > T.pend ? Math.max(0, 1 - (s.pend - T.pend) / 10) : 1;
    const agua = s.dr < 1200 ? 1 - .5 * s.dr / 1200 : .3;
    const hum = T.seco ? 1 - Math.abs(s.hum - .25) : 1 - Math.abs(s.hum - T.hum) * .8;
    return clamp(a * p * agua * (T.suelo[s.suelo] ?? .5) * (.6 + .4 * hum), 0, 1);
  }
  // café: mientras más alto (sin helada) mejor taza; la humedad ayuda
  const calidadCafe = (h, hum) => { const k = h < 1000 ? .75 : h < 1300 ? .75 + .25 * (h - 1000) / 300 : h < 1800 ? 1 + .3 * (h - 1300) / 500 : h < 2100 ? 1.3 + .15 * (h - 1800) / 300 : Math.max(.9, 1.45 - (h - 2100) / 800); return r2(k * (.8 + .2 * hum)); };
  function aptitud(x, z) { const s = sitio(x, z); let mejor = null, v = 0; for (const [k, T] of Object.entries(TIPOS)) { const a = aptitudTipo(s, T); if (a > v) { v = a; mejor = k; } } return { v, tipo: mejor, ...s }; }

  /* ───── generación (una vez, semilla propia) ───── */
  const lejos = (x, z) => {
    if (Math.abs(x) > MITAD - 300 || Math.abs(z) > MITAD - 300) return false;
    if (PUEBLO && Math.hypot(x - PUEBLO.x, z - PUEBLO.z) < 700) return false;   // nunca junto a un pueblo
    for (const q of [FINCA, PISTA]) if (q && Math.hypot(x - q.x, z - q.z) < 500) return false;
    for (const l of lugares) if (Math.hypot(x - l.x, z - l.z) < (l.tipo === 'pueblo' ? 700 : 350)) return false;
    if (distAgua(x, z) < 110) return false;                                        // fuera del cauce
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; if (enCamino(x + Math.cos(a) * 45, z + Math.sin(a) * 45) > .04) return false; } // lejos de la vía
    return enCamino(x, z) < .02;
  };
  function generar() {
    const rnd = prng(SEMILLA), cands = [], paso = 250;
    for (let i = 0, gx = -MITAD + 300; gx <= MITAD - 300; gx += paso, i++) for (let j = 0, gz = -MITAD + 300; gz <= MITAD - 300; gz += paso, j++) {
      const x = gx + (rnd() - .5) * paso * .7, z = gz + (rnd() - .5) * paso * .7;
      if (pendiente(x, z) * 180 / Math.PI > 26 && !(altura(x, z) < 1100 && pendiente(x, z) * 180 / Math.PI < 40)) continue; // casa en terreno manejable (las cabras toleran más)
      if (!lejos(x, z)) continue;
      const s = sitio(x, z), apt = {}; for (const [k, T] of Object.entries(TIPOS)) apt[k] = aptitudTipo(s, T) * (T.prod === 'cafe' && !T.prod2 ? .55 + .35 * calidadCafe(s.alt, s.hum) : 1); // café: se prefiere la altura
      cands.push({ id: `h${i}-${j}`, x, z, s, apt });
    }
    const elegidas = [], libre = (x, z) => elegidas.every(h => Math.hypot(h.x - x, h.z - z) > 900);
    const tomar = (c, tipo) => { elegidas.push({ ...c, tipo }); };
    // primero las cuotas por tipo (de lo más raro a lo más común), siempre las de mejor aptitud
    for (const tipo of Object.keys(TIPOS).sort((a, b) => cands.filter(c => c.apt[a] > .5).length - cands.filter(c => c.apt[b] > .5).length)) {
      const orden = cands.filter(c => c.apt[tipo] > .35).sort((a, b) => b.apt[tipo] - a.apt[tipo]); let n = 0;
      for (const c of orden) { if (n >= TIPOS[tipo].cuota) break; if (libre(c.x, c.z)) { tomar(c, tipo); n++; } }
    }
    // relleno hasta 18 con la mejor aptitud que quede
    const resto = cands.map(c => { let t = null, v = 0; for (const k in c.apt) if (c.apt[k] > v) { v = c.apt[k]; t = k; } return { c, t, v }; }).filter(o => o.v > .45).sort((a, b) => b.v - a.v);
    for (const o of resto) { if (elegidas.length >= 18) break; if (libre(o.c.x, o.c.z)) tomar(o.c, o.t); }
    return elegidas.map(datos);
  }
  // datos fijos de cada hacienda
  const usados = new Set();
  function datos(c, k) {
      const r = prng(hash(SEMILLA, k, Math.round(c.x), Math.round(c.z))), T = TIPOS[c.tipo], apt = c.apt[c.tipo];
      let nombre; for (let t = 0; t < 20; t++) { nombre = inventarNombre(r, c.s.alt); const n = sinTilde(nombre); if (!usados.has(n) && !NEGRA.some(b => n === b || n.includes(b))) break; }
      usados.add(sinTilde(nombre));
      const ha = Math.round(T.ha[0] + (T.ha[1] - T.ha[0]) * (.3 + .7 * r()) * (.6 + .4 * apt));
      const animales = T.animal ? Math.max(3, Math.round(ha * T.carga * (.35 + .3 * r()))) : 0;
      const valor = Math.round(ha * T.precioHa * (.6 + .8 * apt) + animales * ANIMALES[T.animal || 'vaca'].precio * (T.animal ? .8 : 0));
      const e = r(), estado = e < .4 ? 'abandonada' : e < .65 ? 'venta' : 'npc';
      const rot = r() * Math.PI * 2;
      return { id: c.id, nombre, x: r2(c.x), z: r2(c.z), y: r2(c.s.alt), rot, tipo: c.tipo, apt: r2(apt), ha, animales, valor, estadoInicial: estado,
        dueno: estado === 'npc' ? DUENOS[Math.floor(r() * DUENOS.length)] : null, mayordomo: MAYORDOMOS[Math.floor(r() * MAYORDOMOS.length)],
        zona: c.s.zona, pend: Math.round(c.s.pend), suelo: c.s.suelo, hum: r2(c.s.hum), temp: Math.round(c.s.t), aguaM: Math.round(Math.min(c.s.dr, 9999)),
        calidad: T.prod === 'cafe' ? calidadCafe(c.s.alt, c.s.hum) : 1 };
  }
  /* El detalle del relieve depende de la calidad gráfica, y con otro detalle se elegían otras haciendas: una comprada podía desaparecer.
     Las tuyas se conservan siempre: con sus datos guardados o, si la partida es anterior a la 4.45, calculadas otra vez desde su id. */
  const CAMPOS = ['id', 'nombre', 'x', 'z', 'rot', 'tipo', 'apt', 'ha', 'animales', 'valor', 'estadoInicial', 'dueno', 'mayordomo', 'zona', 'pend', 'suelo', 'hum', 'temp', 'aguaM', 'calidad'];
  function rehacer(id, m) {
    const f = m?.ficha; if (f && f.id === id && TIPOS[f.tipo] && [f.x, f.z, f.rot, f.ha, f.valor, f.apt].every(Number.isFinite)) return { ...Object.fromEntries(CAMPOS.map(k => [k, f[k] ?? null])), y: r2(altura(f.x, f.z)) };
    const q = /^h(\d+)-(\d+)$/.exec(id); if (!q) return null; const rnd = prng(SEMILLA), paso = 250; // mismo recorrido y mismos sorteos que generar()
    for (let i = 0, gx = -MITAD + 300; gx <= MITAD - 300; gx += paso, i++) for (let j = 0, gz = -MITAD + 300; gz <= MITAD - 300; gz += paso, j++) {
      const x = gx + (rnd() - .5) * paso * .7, z = gz + (rnd() - .5) * paso * .7; if (i !== +q[1] || j !== +q[2]) continue;
      const s = sitio(x, z), apt = {}; let tipo = null, v = -1; for (const [k, T] of Object.entries(TIPOS)) { apt[k] = aptitudTipo(s, T); const sirve = !!T.animal === (num0(m?.animales) > 0); if (apt[k] + (sirve ? 1 : 0) > v) { v = apt[k] + (sirve ? 1 : 0); tipo = k; } }
      return datos({ id, x, z, s, apt, tipo }, 100 + i * 50 + j); }
    return null;
  }
  const num0 = v => Number.isFinite(v) ? v : 0;
  function conPropias(L) {
    for (const [id, m] of Object.entries(propias || {})) { const esta = L.findIndex(h => h.id === id); if (esta >= 0 && !m?.ficha) continue; const h = rehacer(id, m); if (!h) continue; if (esta >= 0) { L[esta] = h; continue; }
      L = L.filter(o => propias[o.id] || Math.hypot(o.x - h.x, o.z - h.z) > 900); while (L.length >= 18) { let k = L.length - 1; while (k >= 0 && propias[L[k].id]) k--; if (k < 0) break; L.splice(k, 1); } L.push(h); }
    return L;
  }
  let HAC = []; const porId = new Map();
  try { HAC = haciendas || conPropias(generar()); } catch (e) { console.warn('tycoon: no se pudieron generar haciendas', e); }
  for (const h of HAC) porId.set(h.id, h);

  /* ───── estado guardado ───── */
  let E = null, s = null;
  const nuevo = () => ({ v: V, gen: GEN, t: 0, ultimo: Date.now(), mias: {}, conocidas: {}, credito: { deuda: 0, vence: 0 }, rumorDia: {}, envios: [], stats: { vendido: 0, cosechado: 0, descubiertas: 0 } });
  const num = (v, d = 0) => Number.isFinite(v) ? v : d;
  function validar(t) {
    if (!t || typeof t !== 'object' || t.v !== V) return nuevo();
    const o = { ...nuevo(), ...t };
    o.t = num(o.t); o.ultimo = num(o.ultimo, Date.now());
    o.mias = {}; for (const [id, m] of Object.entries(t.mias || {})) if (porId.has(id) && m && typeof m === 'object') o.mias[id] = limpiarMia(m, porId.get(id));
    o.conocidas = {}; o.otras = {}; for (const [id, k] of Object.entries({ ...t.otras, ...t.conocidas })) (porId.has(id) ? o.conocidas : o.otras)[id] = k === 'oida' ? 'oida' : 'vista'; // otras: descubiertas con otra calidad gráfica; vuelven con ella
    o.credito = { deuda: Math.max(0, num(t.credito?.deuda)), vence: num(t.credito?.vence) };
    o.envios = Array.isArray(t.envios) ? t.envios.filter(e => e && BIEN(e.id) && num(e.q) > 0).slice(0, 12) : [];
    o.rumorDia = typeof t.rumorDia === 'object' && t.rumorDia ? t.rumorDia : {};
    o.stats = { vendido: num(t.stats?.vendido), cosechado: num(t.stats?.cosechado), descubiertas: num(t.stats?.descubiertas) };
    return o;
  }
  function limpiarMia(m, h) {
    const b = {}; for (const [id, q] of Object.entries(m.bodega || {})) if (BIEN(id) && num(q) > 0) b[id] = num(q);
    return { desde: num(m.desde), ha: clamp(Math.round(num(m.ha, h.ha)), 1, 200), peones: clamp(Math.round(num(m.peones)), 0, 99), bodega: b,
      rehab: Math.max(0, num(m.rehab)), plaga: !!m.plaga, animales: Math.max(0, Math.round(num(m.animales))), enfermos: Math.max(0, Math.round(num(m.enfermos))),
      edad: Math.max(0, num(m.edad, 40)), frac: num(m.frac), hoy: num(m.hoy), ayer: num(m.ayer), sinPago: Math.round(num(m.sinPago)), ficha: Object.fromEntries(CAMPOS.map(k => [k, h[k] ?? null])) }; // ficha: para que siga siendo la misma con otra calidad gráfica
  }
  const estadoDe = id => s?.mias[id] ? 'tuya' : porId.get(id)?.estadoInicial;
  const precioCompra = h => estadoDe(h.id) === 'abandonada' ? Math.round(h.valor * .3) : estadoDe(h.id) === 'npc' ? Math.round(h.valor * 1.3) : h.valor;

  /* ───── números del jugador ───── */
  const valorMia = (h, m) => Math.round(m.ha * TIPOS[h.tipo].precioHa * (.6 + .8 * h.apt) + (TIPOS[h.tipo].animal ? m.animales * ANIMALES[TIPOS[h.tipo].animal].precio * .8 : 0));
  const patrimonio = () => Math.round((E?.dinero || 0) + Object.entries(s.mias).reduce((t, [id, m]) => t + valorMia(porId.get(id), m), 0) - s.credito.deuda);
  const nivel = () => { const p = patrimonio(), n = Object.keys(s.mias).length; let k = 0; CFG.niveles.forEach(([min], i) => { if (p >= min) k = i; }); if (n >= 3) k = Math.max(k, 2); return k; };
  const peonesNecesarios = (h, m) => { const T = TIPOS[h.tipo]; return T.animal ? Math.max(1, Math.ceil(m.animales / T.porPeon)) : Math.max(1, Math.ceil(m.ha * T.peonHa)); };
  const cuidado = (h, m) => Math.max(CFG.cuidadoSolo, Math.min(1, m.peones / peonesNecesarios(h, m)));
  const bodegaUsada = m => Object.entries(m.bodega).reduce((t, [id, q]) => t + q * (BIEN(id)?.kg || 1), 0);
  const bodegaMax = () => CFG.bodegaBase;
  // producción por hora de juego (unidades) y en soles al precio base
  function produccionHora(h, m) {
    const T = TIPOS[h.tipo]; if (m.rehab > 0) return {};
    const c = cuidado(h, m), out = {};
    if (T.animal) { const sanos = Math.max(0, m.animales - m.enfermos), viejo = m.edad > ANIMALES[T.animal].vida * .7 ? .7 : 1, pasto = Math.min(1, m.ha * T.carga / Math.max(1, m.animales));
      out[T.prod] = sanos * T.rinde * c * viejo * (.6 + .4 * pasto) * (.7 + .3 * h.apt); }
    else { const plaga = m.plaga ? .3 : 1; out[T.prod] = m.ha * T.rinde * c * plaga * (.5 + .5 * h.apt); if (T.prod2) out[T.prod2] = m.ha * T.rinde2 * c * (.5 + .5 * h.apt); }
    return out;
  }
  const solesHora = (h, m) => Object.entries(produccionHora(h, m)).reduce((t, [id, q]) => t + q * precioBase(id) * (id === 'cafe' ? h.calidad : 1), 0);

  /* ───── el tiempo ───── */
  let acum = 0, eventos = []; // eventos: mensajes para el juego (avisos)
  const avisar = (a, b) => { eventos.push([a, b]); if (eventos.length > 8) eventos.shift(); };
  function hora({ offline = false } = {}) {
    s.t++; const dia = Math.floor(s.t / 24), finDia = s.t % 24 === 0;
    for (const [id, m] of Object.entries(s.mias)) {
      const h = porId.get(id), T = TIPOS[h.tipo];
      if (m.rehab > 0) { m.rehab = Math.max(0, m.rehab - (m.peones > 0 ? Math.min(1, .25 + m.peones * .25) : .2)); if (!m.rehab && !offline) avisar('Hacienda lista', `${h.nombre} ya está rehabilitada y produce`); continue; }
      const p = produccionHora(h, m), k = offline ? CFG.offline.rinde : 1;
      for (const [pid, q] of Object.entries(p)) { const lleno = bodegaUsada(m) >= bodegaMax(); if (lleno) break; m.bodega[pid] = r2((m.bodega[pid] || 0) + q * k); m.hoy += q * k * precioBase(pid); s.stats.cosechado += q * k; }
      if (finDia) {
        m.ayer = Math.round(m.hoy); m.hoy = 0;
        if (!offline && m.peones) { const pago = m.peones * CFG.jornal; if ((E.dinero || 0) >= pago) { E.dinero = r2(E.dinero - pago); m.sinPago = 0; } else if (++m.sinPago >= 2) { avisar('Se fue tu gente', `En ${h.nombre} no hubo jornal dos días: los peones se fueron`); m.peones = 0; m.sinPago = 0; } else avisar('Falta el jornal', `En ${h.nombre} la gente pide su pago (S/ ${pago})`); }
        const r = prng(hash(SEMILLA, dia, ...[...id].map(c => c.charCodeAt(0))));
        if (T.prod === 'cafe' && !m.plaga && !offline && r() < CFG.roya) { m.plaga = true; avisar('Roya en el cafetal', `${h.nombre}: hojas amarillas. Fumiga desde el panel de la hacienda`); }
        if (T.animal) ganadoDia(h, m, r, offline);
      }
    }
    if (finDia && s.credito.deuda > 0 && !offline) s.credito.deuda = r2(s.credito.deuda * (1 + CFG.credito.tasaDia));
    // envíos con arriero o avioneta: llegan y se cobran
    for (const e of [...s.envios]) if (s.t >= e.llega) { s.envios.splice(s.envios.indexOf(e), 1); E.dinero = r2((E.dinero || 0) + e.pago); s.stats.vendido += e.pago; avisar('Llegó tu carga', `${e.como} vendió ${fmtQ(e.id, e.q)} en ${e.a}: +S/ ${e.pago.toFixed(2)}`); }
  }
  // el ganado nace, envejece, se enferma (sin pasto, sin agua o sin cuidado) y muere
  function ganadoDia(h, m, r, offline) {
    const T = TIPOS[h.tipo], A = ANIMALES[T.animal], c = cuidado(h, m), cap = m.ha * T.carga, pasto = Math.min(1, cap / Math.max(1, m.animales)), agua = h.aguaM < 600 ? 1 : h.aguaM < 1200 ? .7 : .4;
    const sanos = m.animales - m.enfermos;
    // nacimientos (si hay pasto y agua)
    m.frac += sanos * A.nace * pasto * agua * (.5 + .5 * c) * (m.animales < cap * 1.2 ? 1 : 0);
    const nacen = Math.floor(m.frac); m.frac -= nacen;
    if (nacen) { m.edad = (m.edad * m.animales) / (m.animales + nacen); m.animales += nacen; if (A.cria) m.bodega[A.cria] = (m.bodega[A.cria] || 0) + Math.floor(nacen / 2); }
    m.edad += 1;
    // se enferman
    const pEnf = A.enferma + .05 * (1 - c) + .05 * (1 - pasto) + .04 * (1 - agua);
    let nuevos = 0; for (let i = 0; i < sanos; i++) if (r() < pEnf) nuevos++;
    m.enfermos = Math.min(m.animales, m.enfermos + nuevos);
    // mueren: enfermos y viejos
    let mueren = 0; for (let i = 0; i < m.enfermos; i++) { const q = r(); if (q < .12) mueren++; else if (q < .12 + (c >= 1 ? .2 : .05)) m.enfermos--; }
    const pVieja = .002 * Math.pow(m.edad / A.vida, 3); for (let i = 0; i < m.animales - m.enfermos; i++) if (r() < pVieja) mueren++;
    mueren = Math.min(mueren, m.animales); m.enfermos = Math.max(0, Math.min(m.enfermos, m.animales - mueren)); m.animales -= mueren;
    if (!offline && nuevos >= 2) avisar('Ganado enfermo', `${h.nombre}: ${nuevos} ${A.n} se enfermaron. ${c < 1 ? 'Faltan peones que las cuiden.' : pasto < 1 ? 'No alcanza el pasto.' : 'Llama al curador.'}`);
    if (!offline && mueren) avisar('Se murió ganado', `${h.nombre}: ${mueren} ${mueren > 1 ? A.n : A.uno}`);
  }
  const fmtQ = (id, q) => `${Math.round(q * 10) / 10} ${BIEN(id).u} de ${BIEN(id).n.toLowerCase()}`;

  /* ───── API ───── */
  const TY = {
    GEN, CFG, TIPOS, ANIMALES, EXTRA, aptitud, sitio, calidadCafe,
    get HACIENDAS() { return HAC; },
    get estado() { return s; },
    usar(partida, { fechaGuardado } = {}) {
      E = partida; try { s = validar(E.tycoon); } catch { s = nuevo(); }
      if (!E.tycoon && fechaGuardado) s.ultimo = fechaGuardado;
      E.tycoon = s; return TY.ponerAlDia(Date.now());
    },
    paso(dt) { if (!s) return; acum += dt / 60; let n = 0; while (acum >= 1 && n++ < 6) { acum -= 1; hora(); s.ultimo = Date.now(); } },
    ponerAlDia(ahora) {
      if (!s) return { horas: 0 }; const base = s.ultimo || ahora;
      if (ahora < base || ahora - base > 30 * 864e5) { s.ultimo = ahora; return { horas: 0 }; }
      const horas = Math.floor(clamp((ahora - base) / 60000, 0, CFG.offline.maxMin) * CFG.offline.rinde);
      const antes = Object.fromEntries(Object.entries(s.mias).map(([id, m]) => [id, bodegaUsada(m)]));
      for (let k = 0; k < horas; k++) hora({ offline: true });
      s.ultimo = ahora;
      const res = Object.entries(s.mias).map(([id, m]) => ({ nombre: porId.get(id).nombre, kg: Math.round(bodegaUsada(m) - (antes[id] || 0)) })).filter(r => r.kg > 0);
      return { horas, res };
    },
    eventos() { const e = eventos; eventos = []; return e; },
    conocidas: () => Object.keys(s?.conocidas || {}),
    mias: () => Object.keys(s?.mias || {}),
    get(id) { return porId.get(id); },
    // ¿descubriste alguna? (a pie cerca, o sobrevolando bajo)
    revisar(x, z, yAvion = null) {
      if (!s) return null; const D = CFG.descubrir;
      for (const h of HAC) {
        if (s.conocidas[h.id] === 'vista') continue; const d = Math.hypot(h.x - x, h.z - z);
        const ok = yAvion === null ? d < D.pie : d < D.avionLado && yAvion - h.y < D.avionAlto;
        if (ok) { s.conocidas[h.id] = 'vista'; s.stats.descubiertas++; return TY.ficha(h.id); }
      }
      return null;
    },
    // rumores del mercado: 1 por pueblo por día, de una hacienda que aún no conoces
    rumores(pueblo) {
      if (!s || !HAC.length) return []; const l = lugares.find(q => q.nombre === pueblo); if (!l) return [];
      const dia = Math.floor(s.t / 24), clave = `${pueblo}`; let id = s.rumorDia[clave]?.d === dia ? s.rumorDia[clave].id : null;
      if (!id) { const c = HAC.filter(h => !s.conocidas[h.id]).sort((a, b) => Math.hypot(a.x - l.x, a.z - l.z) - Math.hypot(b.x - l.x, b.z - l.z)).slice(0, 3);
        if (!c.length) return []; const r = prng(hash(SEMILLA, dia, pueblo.length, pueblo.charCodeAt(0))); id = c[Math.floor(r() * c.length)].id; s.rumorDia[clave] = { d: dia, id };
        const ks = Object.keys(s.rumorDia); if (ks.length > 16) delete s.rumorDia[ks[0]]; }
      const h = porId.get(id); if (!h) return [];
      if (!s.conocidas[id]) s.conocidas[id] = 'oida';
      const r = prng(hash(SEMILLA, dia, id.length, Math.round(h.x))), t = RUMORES[Math.floor(r() * RUMORES.length)];
      const est = { abandonada: 'abandonada desde la muerte del viejo', venta: 'la están vendiendo', npc: `es de ${h.dueno}`, tuya: 'ahora tiene dueño nuevo' }[estadoDe(id)];
      return [t.replace('{rumbo}', RUMBO(h.x - l.x, h.z - l.z)).replace('{nombre}', h.nombre).replace('{estado}', est).replace('{km}', (Math.hypot(h.x - l.x, h.z - l.z) / 1000).toFixed(1)).replace('{prod}', BIEN(TIPOS[h.tipo].prod).n.toLowerCase())];
    },
    ficha(id) {
      const h = porId.get(id); if (!h) return null; const m = s?.mias[id], T = TIPOS[h.tipo], est = estadoDe(id);
      return { ...h, tipoN: T.n, estado: est, mia: !!m, conocida: s?.conocidas[id] || null, precio: precioCompra(h), m,
        prodHora: m ? produccionHora(h, m) : null, solesDia: m ? Math.round(solesHora(h, m) * 24) : Math.round(solesHora(h, { ha: h.ha, peones: 99, rehab: 0, animales: h.animales, enfermos: 0, edad: 40, plaga: false }) * 24),
        necesarios: m ? peonesNecesarios(h, m) : null, bodegaUsada: m ? Math.round(bodegaUsada(m)) : 0, bodegaMax: bodegaMax(), animal: T.animal ? ANIMALES[T.animal] : null,
        rehabCosto: Math.round(h.ha * CFG.rehabHa * (m ? m.rehab / CFG.rehabHoras : 1)), ampliar: Math.round(T.precioHa * CFG.ampliarHa * (.6 + .8 * h.apt)), fumigar: m ? Math.round(m.ha * CFG.fumigarHa) : 0 };
    },
    nivel() { const k = nivel(); return { k: k + 1, nombre: k === CFG.niveles.length - 1 && gran || CFG.niveles[k][1], patrimonio: patrimonio(), sig: CFG.niveles[k + 1]?.[0] ?? null, topeCredito: CFG.niveles[k][2] }; },
    credito() { const k = nivel(); return { deuda: s.credito.deuda, vence: s.credito.vence, tope: CFG.niveles[k][2], diasQuedan: s.credito.deuda ? Math.ceil((s.credito.vence - s.t) / 24) : 0 }; },
    pedirCredito(monto) {
      monto = Math.round(monto); const c = TY.credito();
      if (c.deuda > 0 && s.t > c.vence) return { ok: false, msg: 'Tienes un crédito vencido: págalo primero' };
      if (monto <= 0 || c.deuda + monto > c.tope) return { ok: false, msg: `El banco te presta hasta S/ ${c.tope} en total` };
      s.credito.deuda = r2(c.deuda + monto); s.credito.vence = s.t + CFG.credito.plazoDias * 24; E.dinero = r2(E.dinero + monto);
      return { ok: true, msg: `Te prestaron S/ ${monto}. Interés ${+(CFG.credito.tasaDia * 100).toFixed(1)} % por día, plazo ${CFG.credito.plazoDias} días` };
    },
    pagar(monto) { monto = Math.min(r2(monto), s.credito.deuda, E.dinero); if (monto <= 0) return { ok: false, msg: 'No hay qué pagar o no tienes plata' }; s.credito.deuda = r2(s.credito.deuda - monto); E.dinero = r2(E.dinero - monto); if (s.credito.deuda < .01) s.credito.deuda = 0; return { ok: true, msg: s.credito.deuda ? `Pagaste S/ ${monto.toFixed(2)}. Debes S/ ${s.credito.deuda.toFixed(2)}` : '¡Crédito pagado! Sin deudas', saldado: !s.credito.deuda }; },
    comprar(id) {
      const h = porId.get(id); if (!h || s.mias[id]) return { ok: false, msg: 'No se puede comprar' };
      const p = precioCompra(h); if (E.dinero < p) return { ok: false, msg: `Te faltan S/ ${(p - E.dinero).toFixed(2)}` };
      if (Object.keys(s.mias).length >= [2, 3, 5, 8, 18][nivel()]) return { ok: false, msg: 'Sube de nivel para tener más haciendas' };
      E.dinero = r2(E.dinero - p); const ab = estadoDe(id) === 'abandonada';
      s.mias[id] = limpiarMia({ desde: s.t, ha: h.ha, peones: 0, bodega: {}, rehab: ab ? CFG.rehabHoras : 0, animales: ab ? Math.round(h.animales * .3) : h.animales, enfermos: 0, edad: 60, frac: 0 }, h);
      s.conocidas[id] = 'vista';
      return { ok: true, msg: ab ? `Compraste ${h.nombre} por S/ ${p}. Contrata peones para rehabilitarla` : `¡${h.nombre} es tuya! Contrata peones para que produzca`, costo: p };
    },
    // rehabilitar: sola avanza despacio (más rápido con peones); con una minga pagada se termina al toque
    rehabilitar(id) { const m = s.mias[id], h = porId.get(id); if (!m || !(m.rehab > 0)) return { ok: false, msg: 'No necesita rehabilitarse' }; const p = Math.round(h.ha * CFG.rehabHa * m.rehab / CFG.rehabHoras); if (E.dinero < p) return { ok: false, msg: `Te faltan S/ ${(p - E.dinero).toFixed(2)}` }; E.dinero = r2(E.dinero - p); m.rehab = 0; return { ok: true, msg: 'Hiciste minga con los vecinos: la hacienda quedó rehabilitada' }; },
    contratar(id, n) { const m = s.mias[id]; if (!m) return { ok: false }; m.peones = clamp(m.peones + n, 0, 99); return { ok: true, msg: n > 0 ? `Contrataste un peón (S/ ${CFG.jornal} por día)` : 'Despediste un peón' }; },
    ampliar(id) { const m = s.mias[id], f = TY.ficha(id); if (!m) return { ok: false }; if (E.dinero < f.ampliar) return { ok: false, msg: `Te faltan S/ ${(f.ampliar - E.dinero).toFixed(2)}` }; E.dinero = r2(E.dinero - f.ampliar); m.ha++; return { ok: true, msg: `Ahora tienes ${m.ha} ha` }; },
    fumigar(id) { const m = s.mias[id], p = Math.round((m?.ha || 0) * CFG.fumigarHa); if (!m?.plaga) return { ok: false, msg: 'No hay roya' }; if (E.dinero < p) return { ok: false, msg: `Te faltan S/ ${(p - E.dinero).toFixed(2)}` }; E.dinero = r2(E.dinero - p); m.plaga = false; return { ok: true, msg: 'Fumigaste: el cafetal se recupera', logro: 'roya' }; },
    curar(id) { const m = s.mias[id], p = (m?.enfermos || 0) * CFG.curarAnimal; if (!m?.enfermos) return { ok: false, msg: 'No hay animales enfermos' }; if (E.dinero < p) return { ok: false, msg: `Te faltan S/ ${(p - E.dinero).toFixed(2)}` }; E.dinero = r2(E.dinero - p); m.enfermos = 0; return { ok: true, msg: 'El curador atendió a los animales' }; },
    comprarAnimal(id) { const m = s.mias[id], h = porId.get(id), A = ANIMALES[TIPOS[h?.tipo]?.animal]; if (!m || !A) return { ok: false }; if (E.dinero < A.precio) return { ok: false, msg: `Te faltan S/ ${(A.precio - E.dinero).toFixed(2)}` }; E.dinero = r2(E.dinero - A.precio); m.edad = (m.edad * m.animales + 30) / (m.animales + 1); m.animales++; return { ok: true, msg: `Compraste una ${A.uno}` }; },
    venderAnimal(id) { const m = s.mias[id], h = porId.get(id), A = ANIMALES[TIPOS[h?.tipo]?.animal]; if (!m || !A || m.animales - m.enfermos < 1) return { ok: false, msg: 'No hay animales sanos para vender' }; const p = Math.round(A.precio * (m.edad > A.vida * .7 ? .45 : .7)); m.animales--; E.dinero = r2(E.dinero + p); return { ok: true, msg: `Vendiste una ${A.uno} por S/ ${p}` }; },
    // vender la bodega: acopiador (al toque, 70 %), arriero con mulas (barato y lento) o avioneta (rápido y caro)
    opcionesVenta(id, destino) {
      const h = porId.get(id), m = s.mias[id]; if (!h || !m) return [];
      const kg = bodegaUsada(m), valor = Object.entries(m.bodega).reduce((t, [pid, q]) => t + q * precioBase(pid) * (pid === 'cafe' ? h.calidad : 1), 0);
      const km = destino ? Math.hypot(destino.x - h.x, destino.z - h.z) / 1000 * 1.35 : 3, mulas = Math.max(1, Math.ceil(kg / CFG.arriero.kgMula)), viajesAv = Math.max(1, Math.ceil(kg / CFG.avioneta.kg));
      return [
        { como: 'acopiador', n: 'Vender al acopiador', pago: r2(valor * CFG.acopiador), horas: 0, costo: 0 },
        { como: 'arriero', n: `Mandar arriero (${mulas} mula${mulas > 1 ? 's' : ''})`, pago: r2(valor - km * CFG.arriero.solesKmMula * mulas), horas: Math.ceil(km / CFG.arriero.kmh), costo: r2(km * CFG.arriero.solesKmMula * mulas) },
        { como: 'avioneta', n: `Fletar avioneta (${viajesAv} viaje${viajesAv > 1 ? 's' : ''})`, pago: r2(valor - km * CFG.avioneta.solesKm * viajesAv), horas: 1, costo: r2(km * CFG.avioneta.solesKm * viajesAv) },
      ].map(o => ({ ...o, kg: Math.round(kg), valor: r2(valor), km: r2(km) }));
    },
    vender(id, como, destino) {
      const h = porId.get(id), m = s.mias[id]; if (!m) return { ok: false }; const o = TY.opcionesVenta(id, destino).find(q => q.como === como);
      if (!o || o.kg <= 0) return { ok: false, msg: 'La bodega está vacía' }; if (o.pago <= 0) return { ok: false, msg: 'El flete cuesta más que la carga' };
      const items = Object.entries(m.bodega); m.bodega = {};
      if (como === 'acopiador') { E.dinero = r2(E.dinero + o.pago); s.stats.vendido += o.pago; return { ok: true, msg: `El acopiador te pagó S/ ${o.pago.toFixed(2)}`, primera: true }; }
      for (const [pid, q] of items) s.envios.push({ id: pid, q, como: como === 'arriero' ? `El arriero de ${h.nombre}` : 'La avioneta', a: destino?.nombre || 'el pueblo', llega: s.t + o.horas, pago: r2(o.pago * (q * precioBase(pid)) / Math.max(1, items.reduce((t, [p2, q2]) => t + q2 * precioBase(p2), 0))) });
      return { ok: true, msg: `Salió la carga: llega en ${o.horas} h de juego y te pagan S/ ${o.pago.toFixed(2)}`, primera: true };
    },
    // cargar a tu alforja lo que se vende en los mercados (lo demás va por acopiador o arriero)
    cargar(id, libreKg) {
      const m = s.mias[id]; if (!m) return { ok: false }; let kg = 0; const llevado = {};
      for (const [pid, q] of Object.entries(m.bodega)) { if (!ITEMS[pid]) continue; const pk = ITEMS[pid].kg || 1, n = Math.min(Math.floor(q), Math.floor((libreKg - kg) / pk)); if (n <= 0) continue;
        m.bodega[pid] = r2(q - n); if (m.bodega[pid] < .01) delete m.bodega[pid]; llevado[pid] = n; kg += n * pk; E.inv[pid] = (E.inv[pid] || 0) + n; }
      return Object.keys(llevado).length ? { ok: true, llevado, msg: 'Cargaste: ' + Object.entries(llevado).map(([p, n]) => fmtQ(p, n)).join(', ') } : { ok: false, msg: libreKg < 1 ? 'Ya no te entra más carga' : 'No hay nada que se pueda llevar al mercado' };
    },
    resumen() { return Object.keys(s?.mias || {}).map(id => TY.ficha(id)); },
  };
  return TY;
}
