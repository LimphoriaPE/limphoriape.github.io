// Multijugador por salas (2 a 4 jugadores) con PeerJS (WebRTC), sin servidor propio.
// El que crea la sala es el anfitrión: su peer ID es "limphoria-" + código. Los demás se conectan a él
// y el anfitrión reenvía los mensajes a todos. Este archivo no toca nada del juego si no se entra a una sala.
// PeerJS se baja de internet solo al usar el multijugador: el juego abre sin conexión aunque no cargue.
import { leerNombre, guardarNombre } from './core/guardado.js';
import { crearAvioneta } from './mundo/avioneta3d.js';

const PEERJS = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
const PREFIJO = 'limphoria-';
const MAX = 4;                 // jugadores por sala (anfitrión incluido)
const ENVIO_MS = 1000 / 15;    // ~15 envíos por segundo
const LATIDO_MS = 2500;        // aunque no se mueva, avisa que sigue ahí
const SILENCIO_MS = 60000;     // sin noticias en 60 s (p. ej. el celular se suspendió): se considera desconectado
const RETRASO = 140;           // ms de retraso de la interpolación (suaviza los saltos)
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const COLORES = ['#d9b46a', '#4fb3e8', '#e8664f', '#7bd36a'];

const ICONO_AMIGOS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c.6-3.4 3-5.2 6-5.2s5.4 1.8 6 5.2"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 13.9c2.4.2 4 1.8 4.5 4.6"/></svg>';
const ICONO_CHAT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v10H10l-4.5 3.5v-3.5H4z"/></svg>';

const CSS = `
.mp-fondo{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(0,0,0,.55);padding:16px}
.mp-caja{width:min(440px,100%);max-height:calc(100svh - 32px);overflow:auto;padding:22px 22px 18px;border-radius:18px;background:rgba(12,12,12,.95);border:1px solid var(--linea);box-shadow:0 30px 80px rgba(0,0,0,.6);text-align:center;-webkit-user-select:text;user-select:text}
.mp-caja small{display:block;font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:var(--oro)}
.mp-caja h2{margin:4px 0 10px;font:700 24px Overlock,sans-serif}
.mp-caja p{margin:6px 0 12px;color:#d6d6d2;font-size:15px}
.mp-codigo{font:700 34px/1.1 Overlock,sans-serif;letter-spacing:.18em;color:var(--oro);margin:4px 0 6px}
.mp-botones{display:flex;flex-direction:column;gap:10px;margin-top:14px}
.mp-btn{min-height:50px;padding:0 20px;border-radius:999px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.04);color:var(--hueso);font:500 15px Jost,sans-serif;letter-spacing:.04em;cursor:pointer;touch-action:manipulation}
.mp-btn:active{transform:scale(.98)}
.mp-btn.oro{border-color:var(--oro);background:linear-gradient(135deg,rgba(217,180,106,.35),rgba(217,180,106,.08))}
.mp-btn.wa{border-color:#25d366;background:rgba(37,211,102,.16)}
.mp-btn.suave{border-color:transparent;background:none;color:var(--gris)}
.mp-campo{width:100%;min-height:50px;padding:0 16px;border-radius:12px;border:1px solid var(--linea);background:rgba(255,255,255,.06);color:var(--hueso);font:400 17px Jost,sans-serif;-webkit-user-select:text;user-select:text;touch-action:manipulation}
.mp-campo:focus{outline:none;border-color:var(--oro)}
.mp-campos{display:flex;flex-direction:column;gap:10px}.mp-campo-cod{text-align:center;letter-spacing:.2em;font-weight:600}.mp-error{margin:0!important;color:#f0a58a!important;font-size:14px!important}
.mp-lista{list-style:none;margin:10px 0 0;padding:0;text-align:left}
.mp-lista li{display:flex;align-items:center;gap:10px;padding:8px 4px;border-top:1px solid var(--linea);font-size:15px}
.mp-lista i{width:12px;height:12px;border-radius:50%;flex:none}
.mp-lista em{margin-left:auto;font-style:normal;font-size:12px;color:var(--gris)}
.mp-lista .mp-ir{margin-left:8px;min-height:36px;padding:0 12px;font-size:13px}
.mp-hud{display:none}
body.mp-en-sala .mp-hud{display:grid}
.mp-hud{width:44px!important;height:44px!important;position:relative}
.mp-hud .mp-num{position:absolute;right:0;top:0;min-width:17px;height:17px;border-radius:9px;background:var(--oro);color:#0a0a0a;font:600 11px/17px Jost,sans-serif;text-align:center}
.mp-log{position:fixed;z-index:20;left:max(14px,env(safe-area-inset-left));top:calc(max(12px,env(safe-area-inset-top)) + 54px);width:min(340px,44vw);display:flex;flex-direction:column;gap:4px;pointer-events:none}
.mp-log div{padding:5px 11px;border-radius:12px;background:rgba(10,10,10,.6);font-size:14px;line-height:1.35;overflow-wrap:anywhere;transition:opacity .8s}
.mp-log div.ido{opacity:0}
.mp-log b{font-weight:600}
.mp-log .sis{color:var(--oro);font-style:italic}
.mp-escribir{position:fixed;z-index:61;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);width:min(560px,calc(100vw - 24px));display:flex;gap:8px;padding:8px;border-radius:16px;background:rgba(12,12,12,.92);border:1px solid var(--oro)}
.mp-escribir .mp-campo{flex:1;min-width:0}
.mp-escribir .mp-btn{flex:none}
@media (max-height:500px){.mp-log{width:min(300px,40vw);top:calc(max(8px,env(safe-area-inset-top)) + 48px)}.mp-log div{font-size:13px}.mp-caja{padding:16px}.mp-codigo{font-size:28px}}
`;

// juego: { THREE, escena, estado(), irA(x,y,z), aviso(t,ms), entrar(), enJuego() }
export function iniciarMultijugador(juego) {
  const { THREE, escena, crearAmigo } = juego;
  const $ = s => document.querySelector(s);
  const estilo = document.createElement('style'); estilo.textContent = CSS; document.head.append(estilo);

  /* ───────── estado de la red ───────── */
  let peer = null, soyAnfitrion = false, codigo = null, miId = null, saliendo = false;
  let anfitrion = null, tAnfitrion = 0;                      // conexión al anfitrión (si soy invitado)
  const conexiones = new Map();              // id → conexión (si soy anfitrión)
  const jugadores = new Map();               // id → { nombre, color, est, buf, g, ... } (otros jugadores)
  let miNombre = leerNombre(), miColor = COLORES[0];
  let ultimoEnviado = null, tUltimoEnvio = 0, relojEnvio = null, relojSilencio = null;

  const limpiarNombre = n => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Viajero';
  const limpiarTexto = t => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 100);
  const nuevoCodigo = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => LETRAS[b % LETRAS.length]).join('');
  const miMundo = () => juego.mundo?.codigo() || ''; // vacío = el mundo original
  const linkSala = () => location.origin + location.pathname + '?sala=' + codigo + (miMundo() ? '&m=' + miMundo() : '');
  const enSala = () => !!codigo && (soyAnfitrion ? !!peer : !!anfitrion?.open);

  function cargarPeerJS() {
    if (window.Peer) return Promise.resolve();
    return new Promise((ok, mal) => { const s = document.createElement('script'); s.src = PEERJS; s.onload = ok; s.onerror = () => mal(new Error('sin-peerjs')); document.head.append(s); });
  }
  function ponerURL(c) {
    const u = new URL(location.href); if (c) u.searchParams.set('sala', c); else u.searchParams.delete('sala'); if (c && miMundo()) u.searchParams.set('m', miMundo()); else u.searchParams.delete('m');
    history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  }

  /* ───────── crear sala (anfitrión) ───────── */
  async function crearSala(intento = 0) {
    await cargarPeerJS();
    cerrarRed(true);
    codigo = nuevoCodigo(); soyAnfitrion = true; saliendo = false;
    return new Promise((ok, mal) => {
      const p = new Peer(PREFIJO + codigo, { debug: 0 }); peer = p;
      p.on('open', id => { miId = id; miColor = COLORES[0]; ponerURL(codigo); empezarEnvio(); actualizarHUD(); ok(); });
      p.on('connection', c => recibirInvitado(c));
      p.on('disconnected', () => { if (!saliendo && peer === p) setTimeout(() => { try { if (!p.destroyed) p.reconnect(); } catch {} }, 1500); });
      p.on('error', e => {
        if (e.type === 'unavailable-id' && intento < 4) { p.destroy(); crearSala(intento + 1).then(ok, mal); return; }
        if (!miId) { cerrarRed(true); mal(e); }
      });
    });
  }

  function recibirInvitado(c) {
    c.on('open', () => {
      if (jugadores.size + 1 >= MAX) { c.send({ t: 'lleno' }); setTimeout(() => c.close(), 400); return; }
      conexiones.set(c.peer, c);
    });
    c.on('data', d => mensajeDeInvitado(c, d));
    c.on('close', () => quitarJugador(c.peer));
    c.on('error', () => quitarJugador(c.peer));
  }

  function mensajeDeInvitado(c, d) {
    if (!d || typeof d !== 'object' || !conexiones.has(c.peer)) return;
    const id = c.peer, j = jugadores.get(id);
    if (j) j.visto = performance.now();
    if (d.t === 'hola') {
      if (j) return;
      const usados = new Set([miColor, ...[...jugadores.values()].map(x => x.color)]);
      const color = COLORES.find(x => !usados.has(x)) || COLORES[1];
      const nombre = limpiarNombre(d.nombre), est = validarEstado(d.e);
      c.send({ t: 'bienvenida', id, color, mundo: miMundo(), anfitrion: miId, jugadores: [{ id: miId, nombre: miNombre, color: miColor, e: miEstadoRed() }, ...[...jugadores].map(([k, x]) => ({ id: k, nombre: x.nombre, color: x.color, e: x.est }))] });
      agregarJugador(id, nombre, color, est);
      reenviar({ t: 'entra', id, nombre, color, e: est }, id);
    } else if (d.t === 'e') {
      const est = validarEstado(d.e); if (!est || !j) return;
      recibirEstado(j, est); reenviar({ t: 'e', id, e: est }, id);
    } else if (d.t === 'chat') {
      const txt = limpiarTexto(d.txt); if (!txt || !j) return;
      mostrarChat(j.nombre, j.color, txt); reenviar({ t: 'chat', id, txt }, id);
    } else if (d.t === 'adios') quitarJugador(id);
  }

  function reenviar(m, excepto) { for (const [k, c] of conexiones) if (k !== excepto && c.open) try { c.send(m); } catch {} }

  /* ───────── unirse a una sala (invitado) ───────── */
  async function unirse(cod) {
    await cargarPeerJS();
    cerrarRed(true);
    codigo = cod; soyAnfitrion = false; saliendo = false;
    return new Promise((ok, mal) => {
      let listo = false; const fallar = e => { if (listo) return; listo = true; clearTimeout(t); cerrarRed(true); mal(e); };
      const t = setTimeout(() => fallar({ type: 'tiempo' }), 20000);
      const p = new Peer({ debug: 0 }); peer = p;
      p.on('open', () => {
        const c = p.connect(PREFIJO + cod, { serialization: 'json', reliable: true }); anfitrion = c;
        c.on('open', () => { c.send({ t: 'hola', nombre: miNombre, e: miEstadoRed() }); });
        c.on('data', d => {
          if (d?.t === 'bienvenida' && !listo && String(d.mundo || '') !== miMundo()) { fallar({ type: 'mundo', mundo: String(d.mundo || '') }); return; } // el anfitrión está en otro mundo
          if (d?.t === 'bienvenida' && !listo) { listo = true; clearTimeout(t); miId = d.id; miColor = d.color; for (const x of d.jugadores || []) agregarJugador(x.id, limpiarNombre(x.nombre), x.color, validarEstado(x.e), true); ponerURL(cod); empezarEnvio(); actualizarHUD(); ok(d); return; }
          if (d?.t === 'lleno') { fallar({ type: 'lleno' }); return; }
          tAnfitrion = performance.now(); mensajeDeAnfitrion(d);
        });
        c.on('close', () => { if (anfitrion !== c) return; if (listo) anfitrionSeFue(performance.now() - tAnfitrion > 15000); else fallar({ type: 'peer-unavailable' }); });
        c.on('error', () => { if (!listo) fallar({ type: 'peer-unavailable' }); });
      });
      p.on('error', e => { if (!listo) fallar(e); else if (e.type === 'peer-unavailable' || e.type === 'network') { /* la conexión de datos avisa al cerrarse */ } });
      p.on('disconnected', () => { /* el servidor de señales se cayó: los datos siguen fluyendo por WebRTC */ });
    });
  }

  function mensajeDeAnfitrion(d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'e') { const j = jugadores.get(d.id), est = validarEstado(d.e); if (j && est) { j.visto = performance.now(); recibirEstado(j, est); } }
    else if (d.t === 'entra') { if (d.id !== miId) agregarJugador(d.id, limpiarNombre(d.nombre), d.color, validarEstado(d.e)); }
    else if (d.t === 'sale') quitarJugador(d.id);
    else if (d.t === 'chat') { const j = jugadores.get(d.id), txt = limpiarTexto(d.txt); if (j && txt) mostrarChat(j.nombre, j.color, txt); }
    else if (d.t === 'cierra') anfitrionSeFue();
  }

  // perdida = hacía rato que no llegaba nada (este celular se suspendió o se cortó internet)
  function anfitrionSeFue(perdida) {
    if (saliendo || soyAnfitrion || !codigo) return;
    const cod = codigo;
    cerrarRed(true); ponerURL(null); actualizarHUD();
    if (perdida) return dialogo({ etiqueta: 'Multijugador', titulo: 'Se perdió la conexión con la sala', texto: `Puede que tu celular se haya suspendido o que se cortara internet. Puedes volver a entrar a la sala ${cod}.`,
      botones: [{ txt: 'Volver a entrar', clase: 'oro', fn: () => accionUnirse(cod) }, { txt: 'Crear sala nueva', fn: () => accionCrear() }, { txt: 'Seguir solo', clase: 'suave', fn: cerrarDialogo }] });
    dialogo({ etiqueta: 'Sala cerrada', titulo: 'El anfitrión cerró la sala', texto: 'Puedes seguir jugando solo o crear una sala nueva para tus amigos.',
      botones: [{ txt: 'Crear sala nueva', clase: 'oro', fn: () => accionCrear() }, { txt: 'Seguir solo', clase: 'suave', fn: cerrarDialogo }] });
  }

  /* ───────── salir / limpiar ───────── */
  function cerrarRed(silencioso) {
    saliendo = true;
    clearInterval(relojEnvio); clearInterval(relojSilencio); relojEnvio = relojSilencio = null;
    if (soyAnfitrion) reenviar({ t: 'cierra' }); else if (anfitrion?.open) try { anfitrion.send({ t: 'adios' }); } catch {}
    const p = peer; peer = null; anfitrion = null; conexiones.clear();
    if (p) setTimeout(() => { try { p.destroy(); } catch {} }, 150);
    for (const id of [...jugadores.keys()]) quitarJugador(id, silencioso);
    codigo = null; miId = null; soyAnfitrion = false; ultimoEnviado = null;
    actualizarHUD();
  }
  function salirDeSala() { juego.guardar?.(); cerrarRed(true); ponerURL(null); cerrarDialogo(); juego.aviso('Saliste de la sala. Tu partida quedó guardada', 2400); }
  addEventListener('pagehide', () => { if (codigo) cerrarRed(true); });

  /* ───────── mi estado: enviar solo si cambió ───────── */
  // estado de red: [x, y, z, rumbo, cabeceo, alabeo, modo]; modo: 'pie' | 'avion' | 'nado'
  function miEstadoRed() { const s = juego.estado(); return [r2(s[0]), r2(s[1]), r2(s[2]), r3(s[3]), r3(s[4]), r3(s[5]), s[6]]; }
  const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
  function validarEstado(e) {
    if (!Array.isArray(e) || e.length < 7) return null;
    for (let i = 0; i < 6; i++) if (typeof e[i] !== 'number' || !isFinite(e[i])) return null;
    return [e[0], e[1], e[2], e[3], e[4], e[5], e[6] === 'avion' || e[6] === 'nado' ? e[6] : 'pie'];
  }
  function cambio(a, b) {
    if (!a) return true; if (a[6] !== b[6]) return true;
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > .03) return true;
    return Math.abs(a[3] - b[3]) + Math.abs(a[4] - b[4]) + Math.abs(a[5] - b[5]) > .01;
  }
  function empezarEnvio() {
    clearInterval(relojEnvio); clearInterval(relojSilencio); saliendo = false;
    relojEnvio = setInterval(() => {
      if (!codigo || !miId) return;
      const e = miEstadoRed(), ahora = performance.now();
      if (!cambio(ultimoEnviado, e) && ahora - tUltimoEnvio < LATIDO_MS) return; // quieto: no se envía nada
      ultimoEnviado = e; tUltimoEnvio = ahora;
      if (soyAnfitrion) reenviar({ t: 'e', id: miId, e });
      else if (anfitrion?.open) try { anfitrion.send({ t: 'e', e }); } catch {}
    }, ENVIO_MS);
    relojSilencio = setInterval(() => { // el celular puede cerrarse sin avisar
      const ahora = performance.now();
      if (soyAnfitrion) for (const [id, j] of jugadores) if (ahora - j.visto > SILENCIO_MS) { try { conexiones.get(id)?.close(); } catch {} quitarJugador(id); }
    }, 5000);
  }

  /* ───────── jugadores remotos: modelo simple + nombre ───────── */
  const geo = {
    franja: new THREE.BoxGeometry(.62, .2, 1.36), // cada jugador lleva su color en las puntas de las alas
  };
  function crearModelo(nombre, color) {
    const g = new THREE.Group(); g.rotation.order = 'YXZ';
    const mc = new THREE.MeshLambertMaterial({ color });
    const { g: persona, anim } = crearAmigo(color); // el mismo duende, con el poncho de su color
    const av = crearAvioneta({ sombra: false }), avion = av.g; // la misma avioneta roja que la tuya
    for (const l of [-1, 1]) { const f = new THREE.Mesh(geo.franja, mc); f.position.set(l * 5.12, 1.445, .48); f.rotation.z = l * .045; av.cuerpo.children[0].add(f); }
    avion.visible = false;
    const etiqueta = crearEtiqueta(nombre, color);
    g.add(persona, avion, etiqueta); g.visible = false;
    escena.add(g);
    return { g, persona, anim, avion, asiento: av.asiento, etiqueta, mc, ant: null, vel: 0, vy: 0, giro: 0, modo: '' };
  }

  function crearEtiqueta(nombre, color) {
    const cv = document.createElement('canvas'), x = cv.getContext('2d'), fuente = '600 44px Jost, system-ui, sans-serif';
    x.font = fuente; const w = Math.ceil(x.measureText(nombre).width) + 64; cv.width = w; cv.height = 72;
    x.font = fuente; x.fillStyle = 'rgba(10,10,10,.72)'; x.beginPath(); x.roundRect?.(0, 0, w, 72, 36) ?? x.rect(0, 0, w, 72); x.fill();
    x.fillStyle = color; x.beginPath(); x.arc(30, 36, 9, 0, 7); x.fill();
    x.fillStyle = '#f4f4f2'; x.textBaseline = 'middle'; x.fillText(nombre, 48, 38);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, sizeAttenuation: false, transparent: true, fog: false }));
    const alto = .058; s.scale.set(alto * w / 72, alto, 1); s.center.set(.5, 0); s.renderOrder = 999;
    return s;
  }

  function agregarJugador(id, nombre, color, est, sinAviso) {
    if (!id || id === miId || jugadores.has(id)) return;
    const m = crearModelo(nombre, color || COLORES[1]);
    const j = { id, nombre, color: color || COLORES[1], est: est || null, buf: [], visto: performance.now(), ...m };
    jugadores.set(id, j);
    if (est) recibirEstado(j, est);
    if (!sinAviso) mostrarSistema(`${nombre} se unió`);
    actualizarHUD(); pintarSala();
  }

  function quitarJugador(id, silencioso) {
    const j = jugadores.get(id); conexiones.delete(id); if (!j) return;
    jugadores.delete(id);
    escena.remove(j.g); j.mc.dispose(); j.etiqueta.material.map.dispose(); j.etiqueta.material.dispose();
    if (soyAnfitrion) reenviar({ t: 'sale', id });
    if (!silencioso) mostrarSistema(`${j.nombre} salió`);
    actualizarHUD(); pintarSala();
  }

  function recibirEstado(j, est) {
    const t = performance.now(), b = j.buf, ult = b[b.length - 1];
    // si venía quieto (sin mensajes), se repite el último punto justo antes para no "deslizarse" desde muy atrás
    if (ult && t - ult.t > 250) b.push({ t: t - ENVIO_MS, e: ult.e });
    b.push({ t, e: est }); j.est = est;
    while (b.length > 2 && b[1].t < t - RETRASO - 1000) b.shift();
    if (b.length > 30) b.splice(0, b.length - 30);
  }

  const angLerp = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
  function interpolar(j) {
    const b = j.buf; if (!b.length) return null;
    const rt = performance.now() - RETRASO;
    if (rt <= b[0].t) return b[0].e;
    for (let i = b.length - 1; i > 0; i--) {
      if (b[i - 1].t <= rt) {
        if (rt >= b[i].t) return b[i].e;
        const a = b[i - 1].e, c = b[i].e, k = (rt - b[i - 1].t) / (b[i].t - b[i - 1].t);
        if (a[6] !== c[6]) return k < .5 ? a : c;
        return [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k, angLerp(a[3], c[3], k), angLerp(a[4], c[4], k), angLerp(a[5], c[5], k), c[6]];
      }
    }
    return b[b.length - 1].e;
  }

  /** mueve los huesos de un amigo según cómo cambia su lugar */
  function animar(j, e, dt) {
    const a = j.ant; if (a && dt > 0) { const k = 1 - Math.exp(-dt * 8), v = Math.min(30, Math.hypot(e[0] - a[0], e[2] - a[2]) / dt); j.vel += (v - j.vel) * k; j.vy += ((e[1] - a[1]) / dt - j.vy) * k; let q = (e[3] - a[3]) % (Math.PI * 2); if (q > Math.PI) q -= Math.PI * 2; if (q < -Math.PI) q += Math.PI * 2; j.giro += (q / dt - j.giro) * k; } j.ant = e;
    const m = e[6] === 'avion' ? 'avion' : e[6] === 'nado' ? 'nado' : 'pie'; if (m !== j.modo) { if (m === 'avion') { j.asiento.add(j.persona); j.persona.scale.setScalar(.94); } else if (j.persona.parent !== j.g) { j.g.add(j.persona); j.persona.scale.setScalar(1); } j.anim.fijar(m === 'pie' ? 'quieto' : m); j.modo = m; }
    j.anim.paso(dt, { modo: m, v: m === 'avion' ? 0 : j.vel < .15 ? 0 : j.vel, vy: j.vy, suelo: Math.abs(j.vy) < 3.2 || j.vel > 2, giro: j.giro, timon: Math.sin(e[5] || 0) });
  }
  let tAnim = 0;
  // se llama en cada cuadro del juego; sin sala no hace nada
  function paso() {
    const ahora = performance.now(), dt = Math.min(.1, (ahora - tAnim) / 1000); tAnim = ahora;
    if (!jugadores.size) return;
    for (const j of jugadores.values()) {
      const e = interpolar(j); if (!e) { j.g.visible = false; continue; }
      const g = j.g; g.visible = true; g.position.set(e[0], e[1], e[2]);
      if (e[6] === 'avion') {
        j.avion.visible = true; g.rotation.set(e[4], e[3], e[5]); j.etiqueta.position.set(0, 3.2, 0);
      } else {
        j.avion.visible = false;
        if (e[6] === 'nado') { g.rotation.set(1.15, e[3], 0); g.position.y += .92; j.etiqueta.position.set(0, 1.2, -1.6); }
        else { g.rotation.set(0, e[3], 0); j.etiqueta.position.set(0, 1.75, 0); }
      }
      animar(j, e, dt);
    }
  }

  // puntos de los amigos en el minimapa
  function mapa(pto) { for (const j of jugadores.values()) { const e = j.est; if (e) pto(e[0], e[2], j.color, 4.5, j.nombre); } }

  /* ───────── chat y avisos ───────── */
  const log = document.createElement('div'); log.className = 'mp-log'; log.setAttribute('aria-live', 'polite'); document.body.append(log);
  function lineaLog(nodo) {
    log.append(nodo); while (log.children.length > 5) log.firstChild.remove();
    setTimeout(() => nodo.classList.add('ido'), 9000); setTimeout(() => nodo.remove(), 9900);
  }
  function mostrarChat(nombre, color, txt) {
    const d = document.createElement('div'), b = document.createElement('b'); b.textContent = nombre + ': '; b.style.color = color;
    d.append(b, document.createTextNode(txt)); lineaLog(d);
  }
  function mostrarSistema(txt) { const d = document.createElement('div'); d.className = 'sis'; d.textContent = txt; lineaLog(d); }

  const escribir = document.createElement('form'); escribir.className = 'mp-escribir'; escribir.hidden = true;
  escribir.innerHTML = '<input class="mp-campo" maxlength="100" enterkeyhint="send" autocomplete="off" placeholder="Escribe un mensaje (máx. 100)" aria-label="Mensaje"><button class="mp-btn oro" type="submit">Enviar</button><button class="mp-btn" type="button" aria-label="Cerrar chat">×</button>';
  document.body.append(escribir);
  const campoChat = escribir.querySelector('input');
  // que escribir no mueva al personaje ni active atajos del juego
  for (const ev of ['keydown', 'keyup', 'keypress']) escribir.addEventListener(ev, e => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Escape') cerrarChat(); });
  for (const ev of ['pointerdown', 'touchstart', 'mousedown']) escribir.addEventListener(ev, e => e.stopPropagation(), { passive: true });
  escribir.addEventListener('submit', e => { e.preventDefault(); enviarChat(campoChat.value); campoChat.value = ''; cerrarChat(); });
  escribir.querySelector('button[type=button]').addEventListener('click', cerrarChat);
  function abrirChat() { if (!codigo) return; document.exitPointerLock?.(); escribir.hidden = false; campoChat.focus(); }
  function cerrarChat() { escribir.hidden = true; campoChat.blur(); }
  function enviarChat(t) {
    const txt = limpiarTexto(t); if (!txt || !codigo) return;
    mostrarChat(miNombre, miColor, txt);
    if (soyAnfitrion) reenviar({ t: 'chat', id: miId, txt }); else if (anfitrion?.open) try { anfitrion.send({ t: 'chat', txt }); } catch {}
  }
  addEventListener('keydown', e => {
    if (e.code !== 'KeyT' || e.repeat || !codigo || !juego.enJuego() || !escribir.hidden || document.activeElement?.matches?.('input,textarea')) return;
    e.preventDefault(); abrirChat();
  });

  /* ───────── interfaz ───────── */
  let fondo = null;
  function cerrarDialogo() { fondo?.remove(); fondo = null; }
  function dialogo({ etiqueta, titulo, texto, html, botones = [] }) {
    cerrarDialogo(); document.exitPointerLock?.();
    fondo = document.createElement('div'); fondo.className = 'mp-fondo';
    const caja = document.createElement('div'); caja.className = 'mp-caja'; caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-modal', 'true');
    caja.innerHTML = `<small></small><h2></h2>${texto ? '<p></p>' : ''}<div class="mp-cont"></div><div class="mp-botones"></div>`;
    caja.querySelector('small').textContent = etiqueta || 'Jugar con amigos'; caja.querySelector('h2').textContent = titulo;
    if (texto) caja.querySelector('p').textContent = texto;
    if (html) caja.querySelector('.mp-cont').append(html);
    const zb = caja.querySelector('.mp-botones');
    for (const b of botones) { const el = document.createElement('button'); el.type = 'button'; el.className = 'mp-btn ' + (b.clase || ''); el.textContent = b.txt; el.addEventListener('click', () => b.fn(el)); zb.append(el); }
    for (const ev of ['keydown', 'keyup']) caja.addEventListener(ev, e => e.stopPropagation());
    for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'wheel']) fondo.addEventListener(ev, e => e.stopPropagation(), { passive: true });
    fondo.addEventListener('click', e => { if (e.target === fondo && botones.length) cerrarDialogo(); });
    fondo.append(caja); document.body.append(fondo);
    return caja;
  }

  // pide el nombre; al aceptar llama a fn(nombre) dentro del mismo toque (para pantalla completa)
  function pedirNombre({ titulo, texto, boton, fn }) {
    const campo = document.createElement('input'); campo.className = 'mp-campo'; campo.maxLength = 16; campo.placeholder = 'Tu nombre'; campo.value = leerNombre() || miNombre; campo.autocomplete = 'nickname'; campo.setAttribute('aria-label', 'Tu nombre'); campo.enterKeyHint = 'go';
    const aceptar = () => { miNombre = limpiarNombre(campo.value); guardarNombre(miNombre); cerrarDialogo(); fn(miNombre); };
    campo.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); aceptar(); } });
    dialogo({ titulo, texto, html: campo, botones: [{ txt: boton, clase: 'oro', fn: aceptar }, { txt: 'Cancelar', clase: 'suave', fn: () => { cerrarDialogo(); if (!juego.enJuego()) ponerURL(null); } }] });
    if (!matchMedia('(pointer:coarse)').matches || !miNombre) setTimeout(() => campo.focus(), 50);
  }

  function mostrarEsperando(txt) { dialogo({ titulo: txt, texto: 'Un momento…', botones: [] }); }

  const sinConexion = () => { if (navigator.onLine !== false) return false;
    dialogo({ etiqueta: 'Multijugador', titulo: 'Sin conexión', texto: 'Necesitas conexión para jugar con amigos. Puedes seguir jugando solo; tu partida se guarda en este celular.', botones: [{ txt: 'Jugar solo', clase: 'oro', fn: () => { cerrarDialogo(); if (!juego.enJuego()) juego.entrar(); } }] });
    return true; };

  async function accionCrear() {
    if (sinConexion()) return;
    miNombre = limpiarNombre(leerNombre() || miNombre);
    cerrarDialogo(); if (!juego.enJuego()) juego.entrar();
    mostrarEsperando('Creando la sala');
    try { await crearSala(); cerrarDialogo(); abrirSala(true); }
    catch { cerrarDialogo(); errorRed('No se pudo crear la sala', 'Revisa tu conexión a internet e inténtalo otra vez.'); }
  }

  async function accionUnirse(cod) {
    if (sinConexion()) return;
    miNombre = limpiarNombre(leerNombre() || miNombre);
    cerrarDialogo(); if (!juego.enJuego()) juego.entrar();
    mostrarEsperando('Entrando a la sala ' + cod);
    try {
      const d = await unirse(cod); cerrarDialogo();
      const anf = jugadores.get(d.anfitrion);
      juego.aviso(`Estás en la sala ${cod}${anf ? ' con ' + anf.nombre : ''}`, 2600);
      // apareces junto al anfitrión si los dos están a pie
      if (anf?.est && anf.est[6] !== 'avion') juego.irA(anf.est[0], anf.est[1], anf.est[2]);
    } catch (e) {
      cerrarDialogo();
      if (e?.type === 'mundo') { // se abre el mundo del anfitrión (con recarga) y se entra a la misma sala
        const m = e.mundo && juego.mundo?.leer(e.mundo) ? e.mundo : ''; juego.guardar?.();
        if (e.mundo && !m) { ponerURL(null); return errorRed('No se pudo entrar a la sala', 'El mundo de tu amigo necesita la versión más nueva del juego. Actualiza e inténtalo otra vez.'); }
        dialogo({ etiqueta: 'Multijugador', titulo: 'Tu amigo está en otro mundo', texto: 'Voy a abrir ese mundo para que jueguen juntos. Tu partida de aquí ya quedó guardada.', botones: [{ txt: 'Ir a su mundo', clase: 'oro', fn: () => location.replace(location.pathname + '?sala=' + cod + (m ? '&m=' + m : '')) }, { txt: 'Quedarme aquí', clase: 'suave', fn: () => { ponerURL(null); cerrarDialogo(); } }] }); return; }
      ponerURL(null);
      if (e?.type === 'lleno') errorRed('La sala está llena', `Ya hay ${MAX} jugadores en la sala ${cod}. Puedes crear tu propia sala.`);
      else if (e?.type === 'peer-unavailable' || e?.type === 'tiempo') errorRed('No se encontró la sala', `La sala ${cod} no existe o el anfitrión ya la cerró.`);
      else errorRed('No se pudo entrar a la sala', 'Revisa tu conexión a internet e inténtalo otra vez.');
    }
  }

  function errorRed(titulo, texto) {
    dialogo({ etiqueta: 'Multijugador', titulo, texto, botones: [{ txt: 'Crear sala nueva', clase: 'oro', fn: () => accionCrear() }, { txt: 'Jugar solo', clase: 'suave', fn: cerrarDialogo }] });
  }

  async function copiarLink(btn) {
    const l = linkSala(); let ok = false;
    try { await navigator.clipboard.writeText(l); ok = true; } catch {
      const t = document.createElement('textarea'); t.value = l; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch {} t.remove(); }
    if (btn) { const ant = btn.textContent; btn.textContent = ok ? '¡Link copiado!' : l; setTimeout(() => btn.textContent = ant, 2200); }
  }
  function compartirWhatsApp() {
    const txt = `¡Vuela conmigo en Limphoria! Entra a mi sala ${codigo}: ${linkSala()}`;
    window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener');
  }

  // panel de la sala: código, compartir, lista de jugadores
  let listaSala = null;
  function abrirSala(recien) {
    if (!codigo) return;
    const cont = document.createElement('div');
    cont.innerHTML = '<div class="mp-codigo"></div><ul class="mp-lista"></ul>';
    cont.querySelector('.mp-codigo').textContent = codigo; listaSala = cont.querySelector('.mp-lista');
    const botones = [];
    if (soyAnfitrion) botones.push({ txt: 'Copiar link', clase: 'oro', fn: copiarLink }, { txt: 'Compartir por WhatsApp', clase: 'wa', fn: compartirWhatsApp });
    botones.push({ txt: 'Guardar partida', clase: 'oro', fn: guardarAvance }, { txt: 'Volver al juego', fn: cerrarDialogo }, { txt: soyAnfitrion ? 'Cerrar la sala' : 'Salir de la sala', clase: 'suave', fn: salirDeSala });
    dialogo({ etiqueta: soyAnfitrion ? 'Eres el anfitrión' : 'Sala', titulo: recien ? '¡Sala creada!' : 'Tu sala',
      texto: soyAnfitrion ? `Comparte el link con tus amigos (hasta ${MAX} jugadores).` : 'Estás jugando con:', html: cont, botones });
    pintarSala();
  }
  function pintarSala() {
    if (!listaSala?.isConnected) return; listaSala.textContent = '';
    const fila = (nombre, color, nota, j) => {
      const li = document.createElement('li'), i = document.createElement('i'), s = document.createElement('span'), em = document.createElement('em');
      i.style.background = color; s.textContent = nombre; em.textContent = nota; li.append(i, s, em);
      if (j) { const b = document.createElement('button'); b.type = 'button'; b.className = 'mp-btn mp-ir'; b.textContent = 'Ir'; b.addEventListener('click', () => irCon(j)); li.append(b); }
      listaSala.append(li);
    };
    fila(miNombre + ' (tú)', miColor, soyAnfitrion ? 'anfitrión' : '');
    for (const j of jugadores.values()) fila(j.nombre, j.color, j.est?.[6] === 'avion' ? 'volando' : j.est?.[6] === 'nado' ? 'nadando' : 'a pie', j);
    if (!jugadores.size) { const li = document.createElement('li'); li.textContent = 'Esperando a tus amigos…'; li.style.color = 'var(--gris)'; listaSala.append(li); }
  }
  function irCon(j) {
    const e = j.est; if (!e) return;
    if (e[6] === 'avion') { juego.aviso(`${j.nombre} está volando. Espera a que aterrice`, 2200); return; }
    const r = juego.irA(e[0], e[1], e[2]);
    if (r) juego.aviso(r, 2200); else { cerrarDialogo(); juego.aviso(`Estás junto a ${j.nombre}`, 1800); }
  }

  // botones del HUD (solo se ven dentro de una sala)
  const hud = $('#hud .hud-sup');
  const bAmigos = document.createElement('button'); bAmigos.type = 'button'; bAmigos.className = 'chip chip-btn chip-icono mp-hud'; bAmigos.setAttribute('aria-label', 'Sala de amigos'); bAmigos.innerHTML = ICONO_AMIGOS + '<span class="mp-num">1</span>';
  const bChat = document.createElement('button'); bChat.type = 'button'; bChat.className = 'chip chip-btn chip-icono mp-hud'; bChat.setAttribute('aria-label', 'Chat'); bChat.title = 'Chat (T)'; bChat.innerHTML = ICONO_CHAT;
  hud?.append(bAmigos, bChat);
  bAmigos.addEventListener('click', () => abrirSala(false)); bChat.addEventListener('click', () => escribir.hidden ? abrirChat() : cerrarChat());
  function actualizarHUD() {
    document.body.classList.toggle('mp-en-sala', !!codigo);
    bAmigos.querySelector('.mp-num').textContent = jugadores.size + 1;
    if (!codigo) cerrarChat();
  }

  // inicio → «Jugar con amigos», o menú → «Amigos»
  function crear() {
    if (sinConexion()) return;
    // si ya guardaste tu nombre (Ajustes o una sala anterior) se usa directo
    leerNombre() ? accionCrear() : pedirNombre({ titulo: 'Crear sala', texto: '¿Cómo te llamas? Así te verán tus amigos.', boton: 'Crear sala', fn: () => accionCrear() });
  }
  function unirseConCodigo() {
    if (sinConexion()) return;
    const cont = document.createElement('div'); cont.className = 'mp-campos';
    const nom = document.createElement('input'); nom.className = 'mp-campo'; nom.maxLength = 16; nom.placeholder = 'Tu nombre'; nom.value = leerNombre() || miNombre; nom.autocomplete = 'nickname'; nom.setAttribute('aria-label', 'Tu nombre');
    const cod = document.createElement('input'); cod.className = 'mp-campo mp-campo-cod'; cod.maxLength = 8; cod.placeholder = 'Código de la sala'; cod.autocomplete = 'off'; cod.autocapitalize = 'characters'; cod.spellcheck = false; cod.enterKeyHint = 'go'; cod.setAttribute('aria-label', 'Código de la sala');
    const err = document.createElement('p'); err.className = 'mp-error'; err.hidden = true;
    cont.append(nom, cod, err);
    cod.addEventListener('input', () => { cod.value = cod.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); err.hidden = true; });
    const aceptar = () => {
      const c = cod.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      if (c.length < 4) { err.textContent = 'Escribe el código que te pasó tu amigo.'; err.hidden = false; cod.focus(); return; }
      miNombre = limpiarNombre(nom.value); guardarNombre(miNombre); ponerURL(c); accionUnirse(c);
    };
    for (const el of [nom, cod]) el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); el === nom ? cod.focus() : aceptar(); } });
    dialogo({ etiqueta: 'Multijugador', titulo: 'Unirme a una sala', texto: 'Pídele a tu amigo el código de su sala (aparece en su pantalla).', html: cont,
      botones: [{ txt: 'Entrar a la sala', clase: 'oro', fn: aceptar }, { txt: 'Cancelar', clase: 'suave', fn: cerrarDialogo }] });
    if (!matchMedia('(pointer:coarse)').matches) setTimeout(() => (nom.value ? cod : nom).focus(), 50);
  }
  // guarda lo que hiciste en la sala (plata, alforja, encargos y dónde estás) en este celular
  function guardarAvance(btn) {
    const ok = juego.guardar?.();
    if (btn) { const ant = btn.textContent; btn.textContent = ok ? '¡Partida guardada!' : 'No se pudo guardar'; setTimeout(() => { if (btn.isConnected) btn.textContent = ant; }, 2000); }
    else if (ok) juego.aviso('Partida guardada', 1800);
  }

  // si se abrió un link con ?sala=CODIGO, entra directo a esa sala
  const cod = (new URLSearchParams(location.search).get('sala') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (cod) {
    if (navigator.onLine === false) sinConexion();
    else pedirNombre({ titulo: `Te invitaron a la sala ${cod}`, texto: leerNombre() ? 'Entrarás con este nombre (puedes cambiarlo):' : '¿Cómo te llamas? Así te verán tus amigos.', boton: 'Entrar a la sala', fn: () => accionUnirse(cod) });
  }

  return { paso, mapa, crear, unirseConCodigo, guardar: guardarAvance, get enSala() { return enSala(); }, get codigo() { return codigo; }, get jugadores() { return jugadores; } };
}
