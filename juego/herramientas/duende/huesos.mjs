// Esqueleto del duende: nombre, padre y lugar (metros) en la pose de molde, con los brazos a 30°.
const L = []; const h = (n, p, x, y, z) => L.push({ n, p: p ? L.findIndex(q => q.n === p) : -1, c: [x, y, z] });
h('raiz', null, 0, 0, 0); h('cadera', 'raiz', 0, .47, 0); h('espalda', 'cadera', 0, .6, 0); h('pecho', 'espalda', 0, .75, 0); h('cuello', 'pecho', 0, .935, -.012); h('cabeza', 'cuello', 0, 1.0, 0);
h('mandibula', 'cabeza', 0, 1.06, .01); h('barba1', 'mandibula', 0, .985, .1); h('barba2', 'barba1', 0, .91, .15); h('barba3', 'barba2', 0, .84, .18);
h('sombrero', 'cabeza', 0, 1.235, -.012); h('casco', 'cabeza', 0, 1.18, -.012);
for (const s of [-1, 1]) { const k = s < 0 ? 'I' : 'D', b = (n, p, x, y, z) => h(n + k, p, s * x, y, z);
  b('bigote', 'cabeza', .012, 1.048, .172); b('comisura', 'cabeza', .076, 1.04, .12); b('ceja', 'cabeza', .06, 1.195, .125); b('ojo', 'cabeza', .06, 1.146, .105); b('parpado', 'cabeza', .06, 1.146, .105);
  b('oreja', 'cabeza', .14, 1.105, -.008); L.at(-1).n = 'oreja' + k + '1'; b('oreja', 'oreja' + k + '1', .2, 1.12, -.022); L.at(-1).n = 'oreja' + k + '2'; b('oreja', 'oreja' + k + '2', .278, 1.118, -.05); L.at(-1).n = 'oreja' + k + '3';
  b('hombro', 'pecho', .07, .895, 0); b('brazo', 'hombro' + k, .172, .885, 0); b('codo', 'brazo' + k, .255, .7411, 0); b('mano', 'codo' + k, .3345, .6036, 0); b('dedosA', 'mano' + k, .3835, .519, 0); b('dedosB', 'dedosA' + k, .4055, .4808, 0); b('pulgar', 'mano' + k, .352, .565, .04);
  b('muslo', 'cadera', .092, .455, 0); b('rodilla', 'muslo' + k, .104, .255, .008); b('pie', 'rodilla' + k, .109, .085, -.006); b('punta', 'pie' + k, .12, .028, .066);
  b('ponL', 'pecho', .24, .82, 0); }
h('ponF1', 'pecho', 0, .85, .17); h('ponF2', 'ponF1', 0, .67, .225); h('ponA1', 'pecho', 0, .85, -.16); h('ponA2', 'ponA1', 0, .67, -.195); h('taza', 'cadera', .185, .52, .09);
export const HUESOS = L; const M = new Map(L.map((q, i) => [q.n, i])); export const hueso = n => { const i = M.get(n) ?? -1; if (i < 0) throw new Error('hueso ' + n); return i; };
