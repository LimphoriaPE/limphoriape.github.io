// Reglas de dónde crece cada planta. Lo usan el hilo principal y el worker de vegetación,
// así las posiciones salen idénticas en ambos y no hace falta guardar nada: hash(celda, i, especie).

export const CELDA_VEG = 250; // metros por celda de vegetación

// especies: separación media (m), si tiene billboard y hasta qué fracción de la distancia de billboard llega,
// fracción de la distancia de malla que usa (las plantas bajas no necesitan malla tan lejos) y raleo lejano (m)
export const ESPECIES = [
  { id: 'arbol', sep: 6.5, bb: 1, malla: 1, raleo: 600 },
  { id: 'eucalipto', sep: 22, bb: 1, malla: 1, raleo: 900 },
  { id: 'helecho', sep: 9, bb: .45, malla: .8, raleo: 300 },
  { id: 'platano', sep: 9, bb: .55, malla: .9, raleo: 400 },
  { id: 'naranjo', sep: 26, bb: .5, malla: .9, raleo: 500 },
  { id: 'mango', sep: 30, bb: .6, malla: 1, raleo: 600 },
  { id: 'cafe', sep: 2.2, bb: .2, malla: .55, raleo: 150 },
  { id: 'arbusto', sep: 5, bb: .25, malla: .6, raleo: 160 },
  { id: 'pajonal', sep: 3.2, bb: 0, malla: .45, raleo: 0 },
];

const fr = x => x - Math.floor(x);
export const hash3 = (a, b, c) => fr(Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453);
export const hash4 = (a, b, c, d) => fr(Math.sin(a * 12.9898 + b * 78.233 + c * 37.719 + d * 4.581) * 43758.5453);
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return lerp(lerp(hash3(xi, yi, 0), hash3(xi + 1, yi, 0), u), lerp(hash3(xi, yi + 1, 0), hash3(xi + 1, yi + 1, 0), u), v); };
export const ruido = (x, y) => vnoise(x, y) * .6 + vnoise(x * 2.1, y * 2.1) * .3 + vnoise(x * 4.3, y * 4.3) * .1;
const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const banda = (h, a, b, borde = 120) => suave(a - borde, a + borde, h) * (1 - suave(b - borde, b + borde, h));

export function crearBioma(P) {
  const { N, CELDA, MITAD, ALT, PROF, ORILLA, EXC, CLIMA_V } = P, ox = CLIMA_V?.ox || 0, oz = CLIMA_V?.oz || 0, verde = CLIMA_V?.verde ?? 1; // en los mundos generados: manchas de bosque propias y qué tan verde es
  const muestra = (arr, x, z) => {
    const fx = clamp((x + MITAD) / CELDA, 0, N - 1.001), fz = clamp((z + MITAD) / CELDA, 0, N - 1.001), c = Math.floor(fx), r = Math.floor(fz), u = fx - c, v = fz - r, i = r * N + c;
    return arr[i] * (1 - u) * (1 - v) + arr[i + 1] * u * (1 - v) + arr[i + N] * (1 - u) * v + arr[i + N + 1] * u * v;
  };
  const altura = (x, z) => muestra(ALT, x, z), prof = (x, z) => muestra(PROF, x, z);
  // agua y orillas: el máximo de las 4 esquinas de la celda (la malla del agua cubre la celda entera si una esquina está mojada)
  const orilla = (x, z) => { if (!ORILLA) return 0; const fx = clamp((x + MITAD) / CELDA, 0, N - 1.001), fz = clamp((z + MITAD) / CELDA, 0, N - 1.001), i = Math.floor(fz) * N + Math.floor(fx); return Math.max(ORILLA[i], ORILLA[i + 1], ORILLA[i + N], ORILLA[i + N + 1]); };
  const pendiente = (x, z) => { const e = 8; return Math.atan(Math.hypot(altura(x + e, z) - altura(x - e, z), altura(x, z + e) - altura(x, z - e)) / (2 * e)); };
  const excluido = (x, z) => {
    if (Math.abs(x) > MITAD - 40 || Math.abs(z) > MITAD - 40) return true;
    if (EXC.masc) { const M = EXC.masc, c = Math.floor((x + M.mitad) / M.cel), r = Math.floor((z + M.mitad) / M.cel); if (c >= 0 && r >= 0 && c < M.n && r < M.n && M.d[r * M.n + c] > 70) return true; } // caminos y casas
    for (const c of EXC.circulos) if ((x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r) return true;
    for (const q of EXC.rects) { const dx = x - q.x, dz = z - q.z, u = dx * q.c + dz * q.s, v = -dx * q.s + dz * q.c; if (Math.abs(u) < q.w && Math.abs(v) < q.d) return true; }
    return false;
  };
  // probabilidad de que una planta de la especie crezca aquí (0–1)
  function probabilidad(id, x, z, h, sl, p) { const q = probabilidad0(id, x, z, h, sl, p); return verde === 1 || id === 'pajonal' ? q : q * (id === 'arbusto' ? Math.min(1, verde * 2.4) : verde); }
  function probabilidad0(id, x, z, h, sl, p) {
    if (p > -.4) return 0; // agua y orillas mojadas
    const o = orilla(x, z); if (o === 2) return 0; // el cauce queda limpio
    if (o === 1) return id === 'helecho' ? .55 : id === 'arbusto' ? .6 : 0; // en la orilla solo flora de río
    const bosque = ruido(x / 420 + ox, z / 420 + oz), claro = ruido(x / 140 + 7 + ox, z / 140 + oz);
    switch (id) {
      case 'arbol': return sl > .9 ? 0 : banda(h, 650, 2650, 150) * (h > 1850 ? .95 : .62 + .4 * bosque) * (claro > .72 ? .25 : 1);
      case 'eucalipto': return sl > .65 ? 0 : banda(h, 1150, 2250, 120) * (bosque < .5 ? .9 : .25);
      case 'helecho': return sl > .95 ? 0 : banda(h, 1800, 2600, 120);
      case 'platano': return sl > .6 ? 0 : banda(h, 320, 1300, 120) * (ruido(x / 200 + 3, z / 200) > .45 ? 1 : .2);
      case 'naranjo': return sl > .55 ? 0 : banda(h, 320, 1350, 100) * .8;
      case 'mango': return sl > .55 ? 0 : banda(h, 320, 1050, 100) * .8;
      case 'cafe': { if (sl > .6) return 0; const parcela = ruido(x / 260 + 11 + ox, z / 260 - 4 + oz); return banda(h, 950, 1850, 80) * (parcela > .56 ? 1 : 0); }
      case 'arbusto': return sl > 1 ? 0 : banda(h, 420, 2600, 150) * (.55 + .45 * claro);
      case 'pajonal': return sl > 1 ? 0 : suave(2380, 2520, h);
    }
    return 0;
  }
  // todas las plantas de una celda: Float32Array por especie con [x, y, z, escala, giro, tono, azar] por planta
  function celda(cx, cz) {
    const out = {}, x0 = cx * 250 - MITAD, z0 = cz * 250 - MITAD;
    ESPECIES.forEach((e, k) => {
      const n = Math.round((250 / e.sep) ** 2), arr = [];
      for (let i = 0; i < n; i++) {
        const x = x0 + hash4(cx, cz, i, k * 3 + 1) * 250, z = z0 + hash4(cx, cz, i, k * 3 + 2) * 250, q = hash4(cx, cz, i, k * 3 + 3);
        if (excluido(x, z)) continue;
        const h = altura(x, z); if (q > probabilidad(e.id, x, z, h, pendiente(x, z), prof(x, z))) continue;
        arr.push(x, h, z, .7 + hash3(x, z, k) * .7, hash3(z, x, k) * 6.283, .78 + hash3(x + 1, z, k) * .22, hash3(x, z + 1, k));
      }
      out[e.id] = new Float32Array(arr);
    });
    return out;
  }
  // densidad de bosque (para la capa lejana de copas y el color del terreno)
  const bosque = (x, z) => { const h = altura(x, z), sl = pendiente(x, z), p = prof(x, z); if (excluido(x, z)) return 0; return Math.max(probabilidad('arbol', x, z, h, sl, p), probabilidad('eucalipto', x, z, h, sl, p) * .6, probabilidad('helecho', x, z, h, sl, p) * .5); };
  return { altura, prof, orilla, pendiente, excluido, probabilidad, celda, bosque };
}
