// Pistas de aterrizaje de las haciendas: una franja de pasto cortado cerca de cada casona, para llegar y salir en avioneta.
// Solo lógica (sin Three). buscarPistas elige el sitio donde menos hay que mover la tierra y con un extremo libre para
// despegar; nivelarPistas empareja el relieve ahí. No usa azar(): la semilla del mundo no se mueve.
// Una pista: { id, x, z, y, ang, g, largo, ancho, sal } — ang: hacia dónde va el eje u; g: subida por metro; sal: extremo libre (±1).

export const LARGO = 230, ANCHO = 13.5;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), suave = t => t * t * (3 - 2 * t);
/** medidas de la explanada según el detalle del relieve: la parte pareja y el talud que la une con el cerro */
const medidas = CELDA => ({ plano: ANCHO / 2 + 3 + CELDA * 1.15, talud: Math.max(34, CELDA * 1.5) });
/** punto (u a lo largo, v a lo ancho) → mundo */
export const enPista = (P, u, v) => { const c = Math.cos(P.ang), s = Math.sin(P.ang); return [P.x + c * u - s * v, P.z + s * u + c * v]; };

/**
 * haciendas: [{ id, x, z }] · altura(x, z) · libre(x, z): ¿se puede mover tierra aquí? (ni agua, ni caminos, ni casas)
 * lugares: [{ x, z, r }] círculos que no se tocan
 */
export function buscarPistas({ haciendas, altura, libre, lugares, MITAD, CELDA }) {
  const { plano, talud } = medidas(CELDA), MED = LARGO / 2, ancho = plano + talud, puestas = [], CASA = 50;
  const alSegmento = (px, pz, x, z, c, s, m) => { const dx = px - x, dz = pz - z, u = clamp(dx * c + dz * s, -m, m); return Math.hypot(dx - c * u, dz - s * u); };
  // tres vueltas: primero el mejor sitio; si una hacienda no lo tiene, uno donde haya que mover más tierra; y al final, más lejos
  const vuelta = (h, { tope, lejos, afloja, hueco }) => {
    let mejor = null;
    for (const mas of lejos) { const d0 = ancho + CASA + mas;
      if (mejor && mejor.nota < 9 + d0 * .02) break; // ya hay una buena más cerca de la casa
      for (let b = 0; b < 20; b++) { const x = h.x + Math.cos(b / 20 * 6.283) * d0, z = h.z + Math.sin(b / 20 * 6.283) * d0;
        if (Math.abs(x) > MITAD - 420 || Math.abs(z) > MITAD - 420) continue;
        for (let k = 0; k < 12; k++) { const ang = k / 12 * Math.PI, c = Math.cos(ang), s = Math.sin(ang), P = { x, z, ang };
          if (haciendas.some(q => alSegmento(q.x, q.z, x, z, c, s, MED + 40) < ancho + CASA)) continue;
          if (lugares.some(q => alSegmento(q.x, q.z, x, z, c, s, MED + 40) < ancho + q.r * afloja)) continue;
          if (puestas.some(q => Math.hypot(q.x - x, q.z - z) < LARGO + hueco)) continue;
          const Y = (u, v) => altura(...enPista(P, u, v)), ya = Y(-MED * .7, 0), yb = Y(MED * .7, 0), g = clamp((yb - ya) / (LARGO * .7), -.045, .045);
          let suma = 0, n = 0; for (let u = -MED; u <= MED; u += MED / 3) { suma += Y(u, 0) - g * u; n++; } const y = suma / n;
          // tierra que hay que mover: al centro y en los bordes de la explanada
          let nota = 0, peor = 0; for (let u = -MED; u <= MED; u += MED / 3) for (const v of [-plano, 0, plano]) { const d = Math.abs(Y(u, v) - y - g * u); nota += d / 21; if (d > peor) peor = d; }
          if (peor > tope || (mejor && nota + peor * .25 > mejor.nota)) continue;
          // salida: a dónde despegar sin cerros delante (subiendo 1 metro cada 7)
          const cerro = sal => { let m = 0; for (const d of [30, 80, 150, 240, 360, 520, 720]) m = Math.max(m, Y(sal * (MED + d), 0) - y - g * sal * MED - d * .14); return m; }, a1 = cerro(1), a2 = cerro(-1), sal = a1 <= a2 ? 1 : -1;
          nota += peor * .25 + Math.min(a1, a2) * .5 + d0 * .012; if (mejor && nota >= mejor.nota) continue;
          let ok = true; for (let u = -MED - 45; u <= MED + 45 && ok; u += 22) for (let v = -ancho; v <= ancho && ok; v += 16) if (!libre(...enPista(P, u, v))) ok = false;
          if (ok) mejor = { id: h.id, x, z, y, ang, g, largo: LARGO, ancho: ANCHO, sal, nota, libreDe: Math.min(a1, a2) };
        } }
    }
    if (mejor) puestas.push(mejor); return !!mejor;
  };
  const CERCA = [8, 60, 130, 220, 330, 460], VUELTAS = [{ tope: 30, lejos: CERCA, afloja: 1, hueco: 2 * ancho }, { tope: 60, lejos: [...CERCA, 620, 800], afloja: .75, hueco: 90 }, { tope: 90, lejos: [...CERCA, 620, 800, 1000, 1250, 1500], afloja: .6, hueco: 40 }];
  let faltan = haciendas; for (const v of VUELTAS) faltan = faltan.filter(h => !vuelta(h, v));
  return puestas;
}

/** cuánto pesa la explanada en un punto (0–1) y a qué altura queda */
export function explanada(P, x, z, CELDA) {
  const { plano, talud } = medidas(CELDA), c = Math.cos(P.ang), s = Math.sin(P.ang), dx = x - P.x, dz = z - P.z, u = dx * c + dz * s, v = -dx * s + dz * c, fin = P.largo / 2 + 6 + CELDA * 1.15;
  const k = clamp(1 - (Math.abs(u) - fin) / talud, 0, 1) * clamp(1 - (Math.abs(v) - plano) / talud, 0, 1); return [suave(k), P.y + P.g * clamp(u, -fin, fin)];
}
/** empareja el relieve (rejilla N × N) en cada pista. Devuelve cuántos puntos cambió. */
export function nivelarPistas(pistas, { ALT, N, CELDA, MITAD }) {
  let n = 0; for (const P of pistas) { const R = P.largo / 2 + CELDA * 3 + 60, c0 = Math.max(0, Math.floor((P.x - R + MITAD) / CELDA)), c1 = Math.min(N - 1, Math.ceil((P.x + R + MITAD) / CELDA)), r0 = Math.max(0, Math.floor((P.z - R + MITAD) / CELDA)), r1 = Math.min(N - 1, Math.ceil((P.z + R + MITAD) / CELDA));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const [k, y] = explanada(P, c * CELDA - MITAD, r * CELDA - MITAD, CELDA); if (k > 0) { ALT[r * N + c] += (y - ALT[r * N + c]) * k; n++; } } }
  return n;
}
