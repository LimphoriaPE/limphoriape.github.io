// Ventana «Mis mundos»: la lista para entrar, crear, cambiar el nombre y borrar. Se abre desde el inicio y desde Ajustes.
// No depende de juego.js: funciona aunque el mundo todavía esté cargando. Para cambiar de mundo se recarga la página,
// así el celular suelta toda la memoria del mundo anterior.
import { dialogo } from './app.js';
import { listarMundos, mundoActivo, crearMundo, renombrarMundo, borrarMundo, elegirMundo, MAX_MUNDOS } from './guardado.js';
import { PAISAJES, LISTA_PAISAJES, numeroSemilla, vistaPrevia, nombreTerritorio } from '../mundo/generador.js';

const $ = s => document.querySelector(s), panel = $('#mundos'), lista = $('#mu-lista'), vLista = $('#mu-ver-lista'), vCrear = $('#mu-ver-crear');
const el = (t, clase, txt) => { const e = document.createElement(t); if (clase) e.className = clase; if (txt !== undefined) e.textContent = txt; return e; };

/* ───────── dibujo del relieve (miniatura) ───────── */
const COL = [[0, [150, 141, 88]], [700, [138, 150, 84]], [1000, [92, 134, 66]], [1900, [62, 104, 58]], [2350, [96, 116, 82]], [2460, [226, 233, 238]], [5000, [250, 252, 255]]];
const SECO = [[0, [150, 112, 74]], [700, [172, 118, 74]], [1000, [186, 124, 76]], [1900, [196, 148, 98]], [2350, [176, 156, 118]], [2460, [230, 232, 234]], [5000, [250, 252, 255]]];
function pintarRelieve(cv, h, n, tam, seco) {
  cv.width = cv.height = n; const g = cv.getContext('2d'), d = g.createImageData(n, n), paso = tam / n, tabla = seco ? SECO : COL;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const i = r * n + c, a = h[i], dx = h[r * n + Math.min(n - 1, c + 1)] - h[r * n + Math.max(0, c - 1)], dy = h[Math.min(n - 1, r + 1) * n + c] - h[Math.max(0, r - 1) * n + c];
    let k = 0; while (k < tabla.length - 2 && a > tabla[k + 1][0]) k++; const [a0, p] = tabla[k], [a1, q] = tabla[k + 1], t = Math.min(1, Math.max(0, (a - a0) / (a1 - a0))), luz = Math.min(1.35, Math.max(.45, .95 - (dx + dy) / (2 * paso) * .6));
    for (let j = 0; j < 3; j++) d.data[i * 4 + j] = (p[j] + (q[j] - p[j]) * t) * luz; d.data[i * 4 + 3] = 255; }
  g.putImageData(d, 0, 0);
}
let origen = null; // relieve real de Lalaquiz, leído una vez
function relieveOrigen() { return origen ??= new Promise((ok, mal) => { const i = new Image(); i.onload = () => { const n = 72, c = document.createElement('canvas'), N = c.width = c.height = i.width; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, N, N).data, h = new Float32Array(n * n);
  for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) { const k = (Math.floor(r / n * N) * N + Math.floor(q / n * N)) * 4; h[r * n + q] = (d[k] * 256 + d[k + 1]) / 10; } ok(h); }; i.onerror = mal; i.src = 'terreno/heightmap.png'; }); }
const miniatura = (cv, m) => { if (m.original) relieveOrigen().then(h => pintarRelieve(cv, h, 72, 12000)).catch(() => {}); else pintarRelieve(cv, vistaPrevia(m.semilla, m.paisaje, 72), 72, 12000, m.paisaje === 'canones'); };

/* ───────── lista ───────── */
const hace = f => { if (!f) return ''; const d = Math.floor((Date.now() - f) / 864e5); return d < 1 ? 'hoy' : d === 1 ? 'ayer' : d < 31 ? `hace ${d} días` : new Date(f).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' }); };
const detalle = m => [m.original ? 'Tu mundo original, la sierra real de Lalaquiz' : PAISAJES[m.paisaje].n, m.visita && 'de una sala', m.lugar && (/^(tu finca|la pista|la cumbre)$/.test(m.lugar) ? 'en ' : 'cerca de ') + m.lugar, m.dinero !== null && 'S/ ' + m.dinero.toFixed(2), m.dinero !== null ? hace(m.jugado) : 'sin empezar'].filter(Boolean).join(' · ');
const enSala = () => document.body.classList.contains('mp-en-sala');
let editando = null;
function pintarLista() {
  const L = listarMundos(); lista.textContent = '';
  for (const m of L) {
    const li = el('li', m.abierto ? 'mu-abierto' : ''), cv = el('canvas', 'mu-mini'), datos = el('div', 'mu-datos'), bot = el('div', 'mu-bot'); cv.setAttribute('aria-hidden', 'true');
    if (editando === m.id) {
      const c = el('input', 'aj-texto mu-campo'); c.maxLength = 28; c.value = m.nombre; c.setAttribute('aria-label', 'Nombre del mundo'); c.enterKeyHint = 'done';
      const listo = () => { renombrarMundo(m.id, c.value); editando = null; pintarLista(); pintarActual(); }; c.addEventListener('keydown', e => { if (e.key === 'Enter') listo(); });
      const b = el('button', '', 'Guardar'); b.type = 'button'; b.addEventListener('click', listo); datos.append(c); bot.append(b); setTimeout(() => { c.focus(); c.select(); }, 30);
    } else {
      const n = el('b', '', m.nombre); if (m.abierto) n.append(el('span', 'mu-aqui', 'Abierto')); datos.append(n, el('small', '', detalle(m)));
      const fila = el('div', 'mu-extra'), r = el('button', 'mu-txt', 'Cambiar nombre'); r.type = 'button'; r.addEventListener('click', () => { editando = m.id; pintarLista(); }); fila.append(r);
      if (!m.original) { const x = el('button', 'mu-txt mu-borrar', 'Borrar'); x.type = 'button'; x.addEventListener('click', () => confirmarBorrar(m)); fila.append(x); } datos.append(fila);
      const e = el('button', m.abierto ? '' : 'mu-entrar', m.abierto ? 'Seguir' : 'Entrar'); e.type = 'button'; e.addEventListener('click', () => m.abierto ? cerrar() : entrar(m.id)); bot.append(e);
    }
    li.append(cv, datos, bot); lista.append(li); setTimeout(() => miniatura(cv, m), 0);
  }
  $('#mu-cuenta').textContent = L.length === 1 ? 'Tienes 1 mundo' : `Tienes ${L.length} mundos`; $('#mu-nuevo').disabled = L.length > MAX_MUNDOS;
}
function confirmarBorrar(m) {
  dialogo({ etiqueta: 'Borrar mundo', titulo: `¿Borrar «${m.nombre}»?`, texto: `Se borra para siempre todo lo que hiciste en ese mundo${m.dinero !== null ? `: tus S/ ${m.dinero.toFixed(2)}, tu alforja y tus haciendas de ahí` : ''}. Tus otros mundos no cambian.`,
    botones: [{ txt: 'No, conservarlo', clase: 'boton-oro' }, { txt: 'Sí, borrar', clase: 'boton-sec', fn: () => { const abierto = m.abierto; if (!borrarMundo(m.id)) return; if (abierto) recargar(); else pintarLista(); } }] });
}
function recargar() { document.body.classList.add('mu-saliendo'); location.replace(location.pathname + (/[?&]calidad=\w+/.exec(location.search)?.[0].replace('&', '?') || '')); }
function entrar(id) {
  if (enSala()) return dialogo({ etiqueta: 'Estás en una sala', titulo: 'Primero sal de la sala', texto: 'Para cambiar de mundo, sal de la sala desde el botón de amigos.' });
  dispatchEvent(new Event('limphoria:guardar')); // guarda el mundo en el que estás
  if (!elegirMundo(id)) return dialogo({ etiqueta: 'Mis mundos', titulo: 'No se pudo abrir', texto: 'El celular no tiene espacio para guardar. Libera un poco e inténtalo otra vez.' });
  recargar();
}

/* ───────── crear ───────── */
let elegido = 'sierra', auto = 0;
const semillaAzar = () => 1 + Math.floor(Math.random() * 999999999);
const semillaActual = () => { const t = $('#mu-semilla').value.trim(); return t ? numeroSemilla(t) : auto; };
function pintarPrevia() {
  const s = semillaActual(); pintarRelieve($('#mu-previa'), vistaPrevia(s, elegido, 110), 110, 12000, elegido === 'canones'); $('#mu-previa-t').textContent = nombreTerritorio(s, elegido);
  document.querySelectorAll('#mu-paisajes button').forEach(b => { const si = b.dataset.p === elegido; b.setAttribute('aria-checked', String(si)); }); $('#mu-paisaje-t').textContent = PAISAJES[elegido].txt;
}
for (const k of LISTA_PAISAJES) { const b = el('button', '', PAISAJES[k].n); b.type = 'button'; b.dataset.p = k; b.setAttribute('role', 'radio'); b.style.setProperty('--c', PAISAJES[k].color); b.addEventListener('click', () => { elegido = k; pintarPrevia(); }); $('#mu-paisajes').append(b); }
function verCrear() { auto = semillaAzar(); elegido = LISTA_PAISAJES[Math.floor(Math.random() * LISTA_PAISAJES.length)]; $('#mu-nombre').value = ''; $('#mu-semilla').value = ''; vLista.hidden = true; vCrear.hidden = false; $('#mu-titulo').textContent = 'Crear mundo'; panel.scrollTop = 0; pintarPrevia(); }
function verLista() { editando = null; vCrear.hidden = true; vLista.hidden = false; $('#mu-titulo').textContent = 'Mis mundos'; panel.scrollTop = 0; pintarLista(); }
$('#mu-nuevo').addEventListener('click', verCrear); $('#mu-volver').addEventListener('click', verLista);
$('#mu-semilla').addEventListener('input', pintarPrevia); $('#mu-otra').addEventListener('click', () => { $('#mu-semilla').value = ''; auto = semillaAzar(); pintarPrevia(); });
$('#mu-crear').addEventListener('click', () => {
  const s = semillaActual(), id = crearMundo({ nombre: $('#mu-nombre').value.trim() || nombreTerritorio(s, elegido), semilla: s, paisaje: elegido });
  if (!id) return dialogo({ etiqueta: 'Crear mundo', titulo: 'No se pudo crear', texto: 'El celular no tiene espacio para guardar otro mundo. Borra alguno que ya no uses.' });
  entrar(id);
});

/* ───────── abrir y cerrar ───────── */
function abrir() { document.querySelectorAll('.panel').forEach(p => p.hidden = true); document.exitPointerLock?.(); verLista(); panel.hidden = false; try { if (!history.state?.juego) history.pushState({ juego: 1 }, ''); } catch {} } // «Atrás» del celular cierra la ventana
function cerrar() { panel.hidden = true; }
panel.querySelector('[data-cerrar]').addEventListener('click', cerrar);
for (const ev of ['keydown', 'keyup']) panel.addEventListener(ev, e => { if (e.key !== 'Escape') e.stopPropagation(); else if (ev === 'keydown') { e.stopPropagation(); cerrar(); } }); // lo que escribes aquí no mueve al personaje
for (const b of ['#btn-mundos', '#aj-mundos']) $(b)?.addEventListener('click', abrir);
function pintarActual() { const b = $('#btn-mundos'); if (b) b.querySelector('b').textContent = mundoActivo().nombre; }
pintarActual();
