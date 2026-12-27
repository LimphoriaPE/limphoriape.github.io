// Custom HUD: el jugador mueve, agranda, achica o quita los botones y piezas de la pantalla.
// Cada pieza editable lleva data-hud="clave" en index.html. Lo elegido se guarda en este equipo (localStorage).
// Posición = desplazamiento desde su lugar original, en fracción de la pantalla (así sobrevive a girar el celular).

const CLAVE = 'limphoria-hud';
// clave → [nombre que ve el jugador, ¿se puede quitar?, ¿solo táctil?]
export const PIEZAS = {
  dinero: ['Dinero', true], altitud: ['Altura', true], garaje: ['Botón de cámara', true], ajustes: ['Botón de ajustes', false],
  minimapa: ['Minimapa', true], encargos: ['Encargos', true],
  joy: ['Joystick', true, 1], 'pie-usar': ['Usar', false, 1], 'pie-salto': ['Saltar', true, 1], 'pie-agachar': ['Agachar', true, 1], 'pie-vista': ['Vista', true, 1], 'pie-inv': ['Alforja', true, 1], 'pie-socio': ['Llamar a Socio', true, 1],
  'aire-turbo': ['Turbo', true, 1], 'aire-frenos': ['Frenos', true, 1], 'aire-usar': ['Bajar', false, 1], 'aire-camara': ['Cámara', true, 1], 'aire-socio': ['Llamar a Socio', true, 1], palanca: ['Palanca del motor', false, 1],
};
// Acomodo por defecto en celular (el que armó el dueño, 4.18): minimapa y alforja a la izquierda, dinero y altura a la derecha, sin «Vista».
const PRED = {
  minimapa: { x: -.809, y: -.006 }, 'pie-inv': { x: -.84, y: -.161, s: .65 }, joy: { x: .016, y: -.056, s: .55 },
  altitud: { x: .7585, y: .002, s: 1.6 }, dinero: { x: .861, y: .094, s: 1.1 }, garaje: { x: .693, y: .398, s: 1.1 },
  'pie-salto': { x: .09, y: -.213 }, 'pie-agachar': { x: .0645, y: .12 }, 'pie-usar': { x: -.1035, y: -.084 }, 'pie-vista': { h: true },
};
const copia = o => JSON.parse(JSON.stringify(o));
const leer = pred => { try { const g = localStorage.getItem(CLAVE); return g ? JSON.parse(g) || {} : copia(pred); } catch { return copia(pred); } };

export function crearHud({ TACTIL, enJuego, alAbrir, alCerrar }) {
  const pred = TACTIL ? PRED : {};
  let conf = leer(pred), editando = false, sel = null, arrastre = null, tab = 'pie', enAireAntes = false;
  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(conf)); } catch {} };
  const els = k => document.querySelectorAll(`[data-hud="${k}"]`);

  function aplicarUna(k) { const c = conf[k] || {};
    for (const el of els(k)) {
      el.style.translate = c.x || c.y ? `${(c.x || 0) * innerWidth}px ${(c.y || 0) * innerHeight}px` : '';
      el.style.scale = c.s && c.s !== 1 ? String(c.s) : '';
      el.classList.toggle('hud-oculto', !!c.h && PIEZAS[k][1]);
    } }
  function encuadrar(k) { // nunca se sale de la pantalla (si no, se perdería)
    const c = conf[k]; if (!c) return; const el = [...els(k)].find(e => e.getClientRects().length); if (!el) return;
    const r = el.getBoundingClientRect(), m = 4; let dx = 0, dy = 0;
    if (r.left < m) dx = m - r.left; else if (r.right > innerWidth - m) dx = innerWidth - m - r.right;
    if (r.top < m) dy = m - r.top; else if (r.bottom > innerHeight - m) dy = innerHeight - m - r.bottom;
    if (dx || dy) { c.x = (c.x || 0) + dx / innerWidth; c.y = (c.y || 0) + dy / innerHeight; aplicarUna(k); } }
  const aplicar = () => Object.keys(PIEZAS).forEach(aplicarUna);
  addEventListener('resize', () => { aplicar(); if (editando) { Object.keys(conf).forEach(encuadrar); if (posB) posB = ponerBarra(...posB); } });

  // ── barra del editor ──
  const barra = document.createElement('div'); barra.id = 'hud-editor'; barra.className = 'hud-editor'; barra.hidden = true;
  barra.innerHTML = `<div class="he-cab"><b class="he-mover" title="Arrastra para mover esta barra">⠿ Custom HUD</b><span class="he-tabs" ${TACTIL ? '' : 'hidden'}><button type="button" data-tab="pie" class="on">A pie · moto · carro</button><button type="button" data-tab="aire">Avioneta</button></span></div>
    <p class="he-ayuda">Arrastra cualquier pieza para moverla. Tócala para cambiar su tamaño o quitarla.</p>
    <div class="he-sel" hidden><span class="he-nombre"></span><label>Tamaño <input type="range" min="50" max="170" step="5" class="he-tam"><em class="he-pct"></em></label><button type="button" class="he-quitar"></button><button type="button" class="he-reset1">Como estaba</button></div>
    <div class="he-pie"><button type="button" class="he-todo">Restablecer todo</button><button type="button" class="he-listo">Listo</button></div>`;
  document.body.appendChild(barra);
  const q = s => barra.querySelector(s), tam = q('.he-tam');
  // la barra se mueve arrastrando su título (así no tapa lo que quieres acomodar)
  const CLAVE_B = 'limphoria-hud-barra';
  function ponerBarra(fx, fy) { const r = barra.getBoundingClientRect();
    const x = Math.min(Math.max(fx * innerWidth, 4), innerWidth - r.width - 4), y = Math.min(Math.max(fy * innerHeight, 4), innerHeight - r.height - 4);
    Object.assign(barra.style, { left: x + 'px', top: y + 'px', transform: 'none' }); return [x / innerWidth, y / innerHeight]; }
  let posB = null; try { posB = JSON.parse(localStorage.getItem(CLAVE_B)); } catch {}
  let movB = null;
  q('.he-cab').addEventListener('pointerdown', e => { if (e.target.closest('button')) return; const r = barra.getBoundingClientRect();
    movB = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top }; q('.he-cab').setPointerCapture(e.pointerId); e.preventDefault(); });
  q('.he-cab').addEventListener('pointermove', e => { if (!movB || e.pointerId !== movB.id) return; posB = ponerBarra((e.clientX - movB.dx) / innerWidth, (e.clientY - movB.dy) / innerHeight); });
  const soltarB = e => { if (!movB || e.pointerId !== movB.id) return; movB = null; try { localStorage.setItem(CLAVE_B, JSON.stringify(posB)); } catch {} };
  q('.he-cab').addEventListener('pointerup', soltarB); q('.he-cab').addEventListener('pointercancel', soltarB);

  function elegir(k) { sel = k; document.querySelectorAll('[data-hud].hud-elegido').forEach(e => e.classList.remove('hud-elegido'));
    q('.he-sel').hidden = !k; q('.he-ayuda').hidden = !!k; if (!k) return;
    els(k).forEach(e => e.classList.add('hud-elegido'));
    const c = conf[k] || {}, [nombre, quitable] = PIEZAS[k];
    q('.he-nombre').textContent = nombre; tam.value = Math.round((c.s || 1) * 100); q('.he-pct').textContent = tam.value + '%';
    const b = q('.he-quitar'); b.disabled = !quitable; b.textContent = !quitable ? 'No se puede quitar' : c.h ? 'Mostrar' : 'Quitar'; }
  tam.addEventListener('input', () => { if (!sel) return; (conf[sel] ??= {}).s = tam.value / 100; q('.he-pct').textContent = tam.value + '%'; aplicarUna(sel); encuadrar(sel); guardar(); });
  q('.he-quitar').addEventListener('click', () => { if (!sel || !PIEZAS[sel][1]) return; const c = (conf[sel] ??= {}); c.h = !c.h; aplicarUna(sel); guardar(); elegir(sel); });
  q('.he-reset1').addEventListener('click', () => { if (!sel) return; if (pred[sel]) conf[sel] = copia(pred[sel]); else delete conf[sel]; aplicarUna(sel); guardar(); elegir(sel); });
  q('.he-todo').addEventListener('click', () => { conf = copia(pred); aplicar(); guardar(); elegir(null); });
  q('.he-listo').addEventListener('click', () => cerrar());
  barra.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; barra.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === b)); mostrarTab(); elegir(null); }));
  function mostrarTab() { const t = document.getElementById('tactil'); if (t && editando) t.classList.toggle('en-aire', tab === 'aire'); } // muestra los botones de esa pestaña

  // ── arrastrar: escucha en captura para que el juego no reciba estos toques ──
  const pieza = e => e.target instanceof Element ? e.target.closest('[data-hud]') : null;
  const enBarra = e => e.target instanceof Element && barra.contains(e.target);
  function bloquear(e) { if (!editando || enBarra(e)) return; e.stopImmediatePropagation(); if (e.cancelable && e.type !== 'pointerdown') e.preventDefault(); }
  addEventListener('pointerdown', e => { if (!editando || enBarra(e)) return; e.stopImmediatePropagation(); const p = pieza(e);
    if (!p) return elegir(null);
    const k = p.dataset.hud, c = conf[k] || {}; elegir(k);
    arrastre = { id: e.pointerId, k, x0: e.clientX, y0: e.clientY, cx: c.x || 0, cy: c.y || 0, movio: false }; }, true);
  addEventListener('pointermove', e => { if (!editando || !arrastre || e.pointerId !== arrastre.id) return; e.stopImmediatePropagation();
    const dx = e.clientX - arrastre.x0, dy = e.clientY - arrastre.y0; if (Math.hypot(dx, dy) > 4) arrastre.movio = true;
    const c = (conf[arrastre.k] ??= {}); c.x = arrastre.cx + dx / innerWidth; c.y = arrastre.cy + dy / innerHeight; aplicarUna(arrastre.k); encuadrar(arrastre.k); }, true);
  const soltar = e => { if (!editando) return; if (arrastre && e.pointerId === arrastre.id) { if (arrastre.movio) guardar(); arrastre = null; } if (!enBarra(e)) e.stopImmediatePropagation(); };
  addEventListener('pointerup', soltar, true); addEventListener('pointercancel', soltar, true);
  for (const t of ['click', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'contextmenu']) addEventListener(t, bloquear, { capture: true, passive: false });

  function abrir() { if (!enJuego()) return false; const t = document.getElementById('tactil'); enAireAntes = !!t?.classList.contains('en-aire'); tab = enAireAntes ? 'aire' : 'pie';
    barra.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x.dataset.tab === tab));
    editando = true; document.body.classList.add('editando-hud'); document.body.classList.toggle('editando-tactil', TACTIL); barra.hidden = false; elegir(null); mostrarTab(); if (posB) posB = ponerBarra(...posB); alAbrir?.(); return true; }
  function cerrar() { editando = false; arrastre = null; elegir(null); document.body.classList.remove('editando-hud', 'editando-tactil'); barra.hidden = true; document.getElementById('tactil')?.classList.toggle('en-aire', enAireAntes); alCerrar?.(); }
  aplicar();
  return { abrir, cerrar, aplicar, get editando() { return editando; } };
}
