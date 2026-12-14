/* Wiederverwendbarer Würfel */
import { svg } from './util.js';
import { asset } from '../assets.js';

const POS = [[26, 26], [74, 26], [26, 50], [74, 50], [26, 74], [74, 74], [50, 50]];
const ON = { 1: [6], 2: [0, 5], 3: [0, 5, 6], 4: [0, 1, 4, 5], 5: [0, 1, 4, 5, 6], 6: [0, 1, 2, 3, 4, 5] };

export function createDie() {
  const pips = POS.map(([cx, cy]) => svg('circle', { cx, cy, r: 9, class: 'off' }));
  const img = svg('image', { width: 100, height: 100, class: 'off' });
  const el = svg('svg', { viewBox: '0 0 100 100', class: 'die', role: 'img', 'aria-label': 'Würfel' }, svg('rect', { x: 4, y: 4, width: 92, height: 92, rx: 18 }), ...pips, img);
  let timer = null;
  const face = n => {
    const src = n && asset('wuerfel.' + n);
    if (src) img.setAttribute('href', src);
    img.classList.toggle('off', !src);
    pips.forEach((p, i) => p.classList.toggle('off', !!src || !n || !ON[n].includes(i)));
  };
  return {
    el,
    /* n = Augenzahl oder null, seat färbt den Rand, roll = Wurf-Animation */
    show(n, { seat = null, roll = false } = {}) {
      clearInterval(timer); el.classList.remove('rolling');
      [0, 1, 2, 3].forEach(i => el.classList.toggle('p' + i, i === seat));
      el.setAttribute('aria-label', n ? 'Würfel: ' + n : 'Würfel');
      if (!roll) return face(n);
      el.classList.add('rolling');
      let k = 0;
      timer = setInterval(() => { if (++k < 6) face(1 + Math.floor(Math.random() * 6)); else { clearInterval(timer); el.classList.remove('rolling'); face(n); } }, 75);
    }
  };
}
