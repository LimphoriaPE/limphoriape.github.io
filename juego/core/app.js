// La app instalable: registra el service worker (juego sin conexión), muestra "Instalar juego"
// y avisa cuando hay una versión nueva. También ofrece un diálogo simple que usa el resto del juego.

const $ = s => document.querySelector(s);

/* ───────── diálogo simple ───────── */
// botones: [{ txt, clase, fn }] — fn se llama dentro del mismo toque (sirve para pantalla completa)
export function dialogo({ etiqueta = '', titulo, texto = '', botones = [{ txt: 'Entendido' }] }) {
  const d = $('#dialogo'); if (!d) return;
  $('#dialogo-e').textContent = etiqueta; $('#dialogo-t').textContent = titulo; $('#dialogo-p').textContent = texto; $('#dialogo-p').hidden = !texto;
  const zona = $('#dialogo-b'); zona.textContent = '';
  for (const b of botones) {
    const el = document.createElement('button'); el.type = 'button'; el.className = b.clase || 'boton-sec'; el.textContent = b.txt;
    el.addEventListener('click', () => { cerrarDialogo(); b.fn?.(); }); zona.append(el);
  }
  document.exitPointerLock?.(); d.hidden = false; zona.firstChild?.focus({ preventScroll: true });
}
export function cerrarDialogo() { const d = $('#dialogo'); if (d) d.hidden = true; }
{ const d = $('#dialogo');
  // que las teclas y toques del diálogo no muevan al personaje
  for (const ev of ['keydown', 'keyup']) d?.addEventListener(ev, e => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Escape') cerrarDialogo(); });
  for (const ev of ['pointerdown', 'touchstart', 'mousedown']) d?.addEventListener(ev, e => e.stopPropagation(), { passive: true }); }

/* ───────── instalar ───────── */
const esIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const esSafari = esIOS && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(navigator.userAgent);
export const instalada = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
let aviso = null; // evento beforeinstallprompt guardado (Android y PC)
const botonInstalar = $('#instalar');
function pintarInstalar() { if (botonInstalar) botonInstalar.hidden = instalada() || !(aviso || esIOS); }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); aviso = e; pintarInstalar(); });
addEventListener('appinstalled', () => { aviso = null; pintarInstalar(); });
botonInstalar?.addEventListener('click', async () => {
  if (aviso) { const a = aviso; aviso = null; a.prompt(); try { await a.userChoice; } catch {} pintarInstalar(); return; }
  if (esIOS) dialogo({ etiqueta: 'Instalar en iPhone', titulo: 'Agrega el juego a tu inicio',
    texto: esSafari ? 'Toca Compartir → Agregar a inicio. Luego ábrelo desde el ícono de Limphoria, como cualquier app.'
      : 'Abre esta página en Safari y toca Compartir → Agregar a inicio. Luego ábrelo desde el ícono de Limphoria.' });
});
pintarInstalar();

/* ───────── sin conexión y actualizaciones ───────── */
if ('serviceWorker' in navigator) {
  let nuevo = null, recargando = false;
  const botonAct = $('#actualizar');
  const avisar = w => { if (!navigator.serviceWorker.controller) return; nuevo = w; if (botonAct) botonAct.hidden = false; };
  botonAct?.addEventListener('click', () => {
    if (!nuevo) return location.reload();
    dispatchEvent(new Event('limphoria:guardar')); // el juego guarda la partida antes de recargar
    recargando = true; botonAct.textContent = 'Actualizando…'; nuevo.postMessage('actualizar');
    setTimeout(() => location.reload(), 4000); // por si el aviso de cambio no llega
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (recargando) location.reload(); });
  const registrar = async () => {
    try {
      const reg = await navigator.serviceWorker.register('sw.js');
      if (reg.waiting) avisar(reg.waiting);
      reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') avisar(w); }); });
      const revisar = () => { if (navigator.onLine) reg.update().catch(() => {}); };
      setInterval(revisar, 30 * 60 * 1000); // cada 30 min busca una versión nueva
      document.addEventListener('visibilitychange', () => { if (!document.hidden) revisar(); });
    } catch {}
  };
  if (document.readyState === 'complete') registrar(); else addEventListener('load', registrar, { once: true });
}

// inicio: solo el botón principal a la vista; lo demás (nueva partida, amigos, ajustes, instalar) en «Más opciones»
{
  const mas = document.getElementById('mas-opciones'), sec = document.getElementById('inicio-sec');
  mas?.addEventListener('click', () => { const abrir = sec.hidden; sec.hidden = !abrir; mas.setAttribute('aria-expanded', String(abrir)); mas.textContent = abrir ? 'Menos opciones' : 'Más opciones'; });
}
