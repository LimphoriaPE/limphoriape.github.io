// Economía de los pueblos (solo lógica, sin gráficos).
// Cada pueblo produce unas cosas y necesita otras. Sus precios suben cuando escasea algo y bajan cuando sobra.
// Los pueblos acumulan riqueza con lo que producen y con el comercio: sus arrieros llevan lo que les sobra
// adonde se paga mejor. Tú puedes comprar, transportar y vender, o aceptar fletes (llevar carga ajena por un pago).
// El tiempo es el del juego: 1 hora del juego = 1 minuto real.

const VEL_ARRIERO = 2.6;        // m/s de una caravana de burros
const MAX_CARAVANAS = 8;
const COSTO_KM = 4;             // lo que le cuesta a una caravana cada km (comida, pasto, jornal)
// por carretera: camiones de carga y tráileres llevan mucho más, más rápido, pero solo entre pueblos con carretera
const CARGA = { camion: { kg: 900, vel: 9, km: 9, nombre: 'un camión de carga' }, trailer: { kg: 2400, vel: 8, km: 16, nombre: 'un tráiler' } };
const MAX_CAMIONES = 5;
export const NIVELES = [[0, 'Humilde'], [600, 'En crecimiento'], [1800, 'Próspero'], [4500, 'Rico']];

// qué produce y qué necesita cada pueblo (lo de afuera —arroz, gaseosa, velas— entra por El Papayo)
const PERFILES = {
  'El Papayo': { prod: ['pan', 'bizcocho', 'arroz', 'gaseosa', 'velas'], nec: ['cafe', 'queso_f', 'platano', 'naranja', 'chirimoya'] },
  'Tunal': { prod: ['panela', 'platano'], nec: ['arroz', 'pan', 'queso_f'] },
  'La Laguna': { prod: ['queso_f', 'queso_m', 'quesillo'], nec: ['panela', 'arroz', 'platano'] },
  'Los Ranchos': { prod: ['cafe', 'naranja'], nec: ['pan', 'velas', 'queso_m'] },
  'San Martín de Pajonal': { prod: ['chirimoya', 'platano'], nec: ['queso_f', 'velas', 'arroz'] },
  'Papayal Bajo': { prod: ['platano', 'naranja'], nec: ['queso_f', 'pan'] },
  'Sapse': { prod: ['cafe'], nec: ['panela', 'arroz'] },
  'Chacchacal': { prod: ['panela', 'rompope'], nec: ['cafe', 'pan'] },
  'Shuturume': { prod: ['queso_f', 'quesillo'], nec: ['platano', 'velas'] },
  'La Santísima Cruz': { prod: ['queso_m'], nec: ['naranja', 'gaseosa'] },
  'Maray': { prod: ['cafe', 'chirimoya'], nec: ['queso_f', 'arroz'] },
  'Maray Chico': { prod: ['panela'], nec: ['queso_m', 'pan'] },
  'San Juan de los Guayaquiles': { prod: ['naranja', 'platano'], nec: ['arroz', 'velas'] },
};

export function nivel(riqueza) { let n = NIVELES[0][1]; for (const [r, t] of NIVELES) if (riqueza >= r) n = t; return n; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = v => Math.round(v * 100) / 100;
const UNIDADES = { u: ['unidad', 'unidades'], kg: ['kg', 'kg'], paq: ['paquete', 'paquetes'] };

/**
 * ITEMS: los productos del juego ({ p: precio base, kg }).
 * lugares: [{ nombre, x, z, tipo: 'pueblo' | 'village' | 'hamlet' }]
 */
export function crearEconomia({ ITEMS, lugares }) {
  const BIENES = Object.keys(ITEMS).filter(id => ITEMS[id].kg > 0);
  let azar = Math.random;
  // datos fijos de cada pueblo
  const P = lugares.map((l, i) => {
    let perfil = l.perfil || PERFILES[l.nombre]; // en los mundos generados cada lugar trae su perfil según la altura
    if (!perfil) { const a = BIENES[(i * 5 + 3) % BIENES.length], b = BIENES[(i * 7 + 1) % BIENES.length]; perfil = { prod: [a], nec: [b === a ? 'arroz' : b] }; }
    const tam = l.tipo === 'pueblo' ? 2 : l.tipo === 'village' ? 1.3 : 1;
    return { ...l, prod: perfil.prod.filter(id => ITEMS[id]), nec: perfil.nec.filter(id => ITEMS[id]), tam };
  });
  const porNombre = new Map(P.map(p => [p.nombre, p]));
  // «3 atados de panela», «1 unidad de queso fresco»
  const cant = (id, q) => { const u = ITEMS[id].u, [uno, varios] = UNIDADES[u] || [u, u + 's']; return `${q} ${q === 1 ? uno : varios} de ${ITEMS[id].n.toLowerCase().replace(' (6)', '')}`; };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  let S = null; // estado guardado (E.eco), se modifica en el sitio

  const eq = (p, id) => (p.prod.includes(id) ? 140 : p.nec.includes(id) ? 50 : 30) * p.tam; // existencias "normales"
  const est = p => S.pueblos[p.nombre];
  // precio justo en el pueblo según lo que hay: escasez = caro, abundancia = barato
  function precio(p, id, stock = est(p).stock[id] || 0) {
    const tipo = p.prod.includes(id) ? .72 : p.nec.includes(id) ? 1.3 : 1;
    return ITEMS[id].p * tipo * clamp(Math.sqrt(eq(p, id) / Math.max(stock, 1)), .55, 2.3);
  }

  /* ───── estado inicial y carga ───── */
  function nuevo() {
    const s = { v: 1, t: 0, pueblos: {}, caravanas: [], carga: [], noticias: [], conocidos: {}, sig: 1 };
    for (const p of P) {
      const stock = {}; for (const id of BIENES) stock[id] = Math.round(eq(p, id) * (.7 + azar() * .6));
      s.pueblos[p.nombre] = { stock, riqueza: Math.round((p.tipo === 'pueblo' ? 2600 : p.tipo === 'village' ? 900 : 420) * (.85 + azar() * .3)), hist: [], fletes: [] };
    }
    return s;
  }
  // E es la partida: la economía se guarda dentro de E.eco
  function usar(E) {
    let s = E.eco, recien = false;
    if (!s || typeof s !== 'object' || !s.pueblos) { s = nuevo(); recien = true; }
    // completa pueblos o productos que falten (p. ej. después de una actualización)
    const base = nuevo();
    for (const p of P) {
      const e = s.pueblos[p.nombre];
      if (!e || typeof e !== 'object') { s.pueblos[p.nombre] = base.pueblos[p.nombre]; continue; }
      e.stock ||= {}; for (const id of BIENES) if (!isFinite(e.stock[id])) e.stock[id] = base.pueblos[p.nombre].stock[id];
      if (!isFinite(e.riqueza)) e.riqueza = base.pueblos[p.nombre].riqueza;
      if (!Array.isArray(e.hist)) e.hist = []; if (!Array.isArray(e.fletes)) e.fletes = [];
    }
    for (const k of ['caravanas', 'carga', 'noticias']) if (!Array.isArray(s[k])) s[k] = [];
    s.caravanas = s.caravanas.filter(c => porNombre.has(c.de) && porNombre.has(c.a) && ITEMS[c.item]);
    s.carga = s.carga.filter(c => porNombre.has(c.de) && porNombre.has(c.a) && ITEMS[c.item]);
    if (!s.conocidos || typeof s.conocidos !== 'object') s.conocidos = {};
    if (!isFinite(s.t)) s.t = 0; if (!isFinite(s.sig)) s.sig = 1;
    S = E.eco = s;
    if (recien) for (let i = 0; i < 4; i++) hora(); // el mundo ya estaba andando: primeras caravanas y fletes
  }

  const noticia = txt => { S.noticias.unshift({ t: S.t, txt }); S.noticias.length = Math.min(S.noticias.length, 12); };

  /* ───── cada hora del juego ───── */
  let acum = 0;
  function hora() {
    S.t += 1;
    for (const p of P) {
      const e = est(p);
      for (const id of BIENES) {
        const q = eq(p, id); let s = e.stock[id];
        if (p.prod.includes(id)) s += q * .04;                                  // cosecha, ordeño, trapiche…
        s -= q * (p.nec.includes(id) ? .05 : .02) * (1 + Math.min(e.riqueza, 6000) / 12000); // los pueblos ricos consumen más
        e.stock[id] = clamp(s, 0, q * 3);
      }
      // ingresos por lo que produce; rinde más si tiene lo que necesita (bienestar)
      const cubiertas = p.nec.filter(id => e.stock[id] >= eq(p, id) * .3).length / Math.max(1, p.nec.length);
      const ingreso = p.prod.reduce((s, id) => s + eq(p, id) * .04 * ITEMS[id].p * .3, 0) * (.6 + .4 * cubiertas);
      e.riqueza = Math.max(0, e.riqueza + ingreso - e.riqueza * .003);
      if (S.t % 6 === 0) { e.hist.push(Math.round(e.riqueza)); if (e.hist.length > 8) e.hist.shift(); }
    }
    // los arrieros salen a vender lo que sobra
    for (const p of P) {
      if (S.caravanas.filter(c => !c.v).length >= MAX_CARAVANAS) break;
      if (S.caravanas.some(c => c.de === p.nombre && !c.v) || azar() > .3) continue;
      const mejor = mejorNegocio(p); if (!mejor) continue;
      const { id, a, q } = mejor; est(p).stock[id] -= q;
      S.caravanas.push({ de: p.nombre, a: a.nombre, item: id, q, prog: 0, dist: dist(p, a) });
      noticia(`Sale de ${p.nombre} una caravana con ${cant(id, q)} hacia ${a.nombre}`);
    }
    // camiones y tráileres: los pueblos grandes despachan carga pesada por carretera
    for (const p of P) {
      if (p.tipo === 'hamlet' || S.caravanas.filter(c => c.v).length >= MAX_CAMIONES) continue;
      if (S.caravanas.some(c => c.de === p.nombre && c.v) || azar() > (p.tipo === 'pueblo' ? .35 : .15)) continue;
      const v = p.tipo === 'pueblo' && azar() < .5 ? 'trailer' : 'camion', T = CARGA[v];
      const mejor = mejorNegocio(p, T.kg, T.km, 40); if (!mejor) continue;
      const { id, a, q } = mejor; est(p).stock[id] -= q;
      S.caravanas.push({ v, de: p.nombre, a: a.nombre, item: id, q, prog: 0, dist: dist(p, a) * 1.35 }); // la carretera da vueltas
      noticia(`Sale de ${p.nombre} ${T.nombre} con ${cant(id, q)} hacia ${a.nombre}`);
    }
    // fletes: los pueblos buscan quién les lleve carga
    for (const p of P) {
      const e = est(p); e.fletes = e.fletes.filter(f => S.t - f.desde < 10);
      if (e.fletes.length < 2 && azar() < .5) { const f = nuevoFlete(p); if (f) e.fletes.push(f); }
    }
  }

  function mejorNegocio(p, kgMax = 120, costoKm = COSTO_KM, minGan = 15) {
    let mejor = null, gan = minGan;
    for (const id of p.prod) {
      const sobra = Math.floor(est(p).stock[id] - eq(p, id) * .6); if (sobra < 4) continue;
      const pOrig = precio(p, id);
      for (const a of P) {
        if (a === p) continue;
        const pDest = precio(a, id), km = dist(p, a) / 1000;
        const q = Math.min(Math.floor(kgMax / ITEMS[id].kg), sobra, Math.floor(est(a).riqueza * .5 / pDest));
        if (q < 4) continue;
        const g = (pDest * .92 - pOrig) * q - km * costoKm;
        if (g > gan) { gan = g; mejor = { id, a, q }; }
      }
    }
    return mejor;
  }

  function nuevoFlete(p) {
    const e = est(p), opciones = p.prod.filter(id => e.stock[id] > eq(p, id) * .5); if (!opciones.length) return null;
    const id = opciones[Math.floor(azar() * opciones.length)];
    const destinos = P.filter(a => a !== p && a.nec.includes(id)), lista = destinos.length ? destinos : P.filter(a => a !== p);
    const a = lista[Math.floor(azar() * lista.length)];
    const r = azar(), kgObj = r < .45 ? 10 + azar() * 14 : r < .8 ? 40 + azar() * 60 : 220 + azar() * 300; // a pie · moto o burro · camioneta
    const q = Math.max(1, Math.min(Math.round(kgObj / ITEMS[id].kg), Math.floor(e.stock[id] * .5))), kg = r2(q * ITEMS[id].kg);
    const km = dist(p, a) / 1000;
    return { id: S.sig++, de: p.nombre, a: a.nombre, item: id, q, kg, km: r2(km), pago: Math.round(8 + km * (4 + kg * .05)), plazo: Math.ceil(3 + km * 2.4), desde: S.t };
  }

  /* ───── cada cuadro: el tiempo avanza y las caravanas caminan ───── */
  function paso(dt) {
    if (!S) return;
    acum += dt / 60; while (acum >= 1) { acum -= 1; hora(); } // 1 hora del juego por minuto real
    for (let i = S.caravanas.length - 1; i >= 0; i--) {
      const c = S.caravanas[i]; c.prog += (c.v ? CARGA[c.v].vel : VEL_ARRIERO) * dt;
      if (c.prog >= c.dist) { S.caravanas.splice(i, 1); llegar(c); }
    }
  }
  function llegar(c) {
    const de = porNombre.get(c.de), a = porNombre.get(c.a), ea = est(a), ed = est(de);
    const pago = Math.min(ea.riqueza * .6, c.q * precio(a, c.item) * .92);
    ea.stock[c.item] = Math.min(ea.stock[c.item] + c.q, eq(a, c.item) * 3); ea.riqueza -= pago; ed.riqueza += pago;
    noticia(`Llegó a ${a.nombre} ${c.v ? (c.v === 'trailer' ? 'el tráiler' : 'el camión') : 'la caravana'} de ${de.nombre}: vendió ${cant(c.item, c.q)} por S/ ${Math.round(pago)}`);
  }
  // posición de una caravana (para dibujarla en el mundo y en el mapa)
  function posCaravana(c) { const de = porNombre.get(c.de), a = porNombre.get(c.a), k = clamp(c.prog / c.dist, 0, 1); return { x: de.x + (a.x - de.x) * k, z: de.z + (a.z - de.z) * k, dx: a.x - de.x, dz: a.z - de.z }; }

  /* ───── tú comerciando ───── */
  // cotiza n unidades una por una (cada compra encarece la siguiente)
  function cotizar(nombre, id, n, op) {
    const p = porNombre.get(nombre), e = est(p); let s = e.stock[id], total = 0, q = 0;
    for (; q < n; q++) {
      if (op === 'compra') { if (s < 1) break; total += precio(p, id, s) * 1.1; s -= 1; }
      else { const v = precio(p, id, s) * .9; if (s >= eq(p, id) * 3 - 1 || e.riqueza < total + v) break; total += v; s += 1; }
    }
    return { q, total: r2(total) };
  }
  function comprar(nombre, id, q, total) { const e = est(porNombre.get(nombre)); e.stock[id] -= q; e.riqueza += total; }
  function vender(nombre, id, q, total) { const e = est(porNombre.get(nombre)); e.stock[id] += q; e.riqueza = Math.max(0, e.riqueza - total); }
  // lo que pagan por cada producto: se anota cuando visitas el mercado
  function anotar(nombre) { const v = {}; for (const id of BIENES) v[id] = r2(cotizar(nombre, id, 1, 'venta').total || precio(porNombre.get(nombre), id) * .9); S.conocidos[nombre] = { t: S.t, v }; }
  function mejorConocido(id, aqui) {
    let m = null; for (const [n, c] of Object.entries(S.conocidos)) if (n !== aqui && porNombre.has(n) && c.v?.[id] && (!m || c.v[id] > m.precio)) m = { nombre: n, precio: c.v[id], hace: S.t - c.t };
    return m;
  }

  /* ───── fletes ───── */
  function aceptarFlete(nombre, idFlete) {
    const e = est(porNombre.get(nombre)), i = e.fletes.findIndex(f => f.id === idFlete); if (i < 0) return null;
    const f = e.fletes.splice(i, 1)[0]; e.stock[f.item] = Math.max(0, e.stock[f.item] - f.q);
    const c = { ...f, limite: S.t + f.plazo }; S.carga.push(c); return c;
  }
  function entregarFlete(idFlete) {
    const i = S.carga.findIndex(c => c.id === idFlete); if (i < 0) return null;
    const c = S.carga.splice(i, 1)[0], a = porNombre.get(c.a), de = porNombre.get(c.de), ea = est(a), ed = est(de);
    const tarde = S.t > c.limite, pago = tarde ? Math.round(c.pago * .5) : c.pago;
    const valor = Math.min(ea.riqueza * .6, c.q * precio(a, c.item) * .9);
    ea.stock[c.item] = Math.min(ea.stock[c.item] + c.q, eq(a, c.item) * 3); ea.riqueza -= valor; ed.riqueza = Math.max(0, ed.riqueza + valor - pago);
    noticia(`Entregaste en ${a.nombre} ${cant(c.item, c.q)} de ${de.nombre}`);
    return { ...c, pagado: pago, tarde };
  }
  function abandonarFlete(idFlete) { const i = S.carga.findIndex(c => c.id === idFlete); if (i >= 0) S.carga.splice(i, 1); }

  /* ───── resumen para la interfaz ───── */
  function ficha(nombre) {
    const p = porNombre.get(nombre), e = est(p), h = e.hist, antes = h.length >= 4 ? h[h.length - 4] : h[0];
    return { ...p, riqueza: e.riqueza, nivel: nivel(e.riqueza), tendencia: antes ? e.riqueza - antes : 0, stock: e.stock, fletes: e.fletes, precio: id => precio(p, id), eq: id => eq(p, id) };
  }
  const ranking = () => P.map(p => ficha(p.nombre)).sort((a, b) => b.riqueza - a.riqueza);

  return {
    BIENES, lugares: P, usar, paso, posCaravana, cotizar, comprar, vender, anotar, mejorConocido, aceptarFlete, entregarFlete, abandonarFlete, ficha, ranking,
    get estado() { return S; }, get hora() { return S?.t || 0; }, set azar(f) { azar = f; }, horaAhora: hora,
  };
}
