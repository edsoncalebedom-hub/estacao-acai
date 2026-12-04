import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const htmlPath = path.resolve(process.cwd(), 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const match = html.match(/\/\* PURE_START \*\/([\s\S]*?)\/\* PURE_END \*\//);
assert.ok(match, 'Expected PURE_START..PURE_END block in index.html');

const context: Record<string, any> = {};
vm.runInNewContext(
  `${match[1]}
   this.__exports = {
     COUPE_FILL,
     BAND,
     FLAVOURS,
     PROP_BOXES,
     hexToRgb,
     lerpColor,
     easeInOut,
     computeLayoutMetrics,
     computeBowlState,
     REVIEWS,
     filterReviews
   };`,
  context
);

const {
  COUPE_FILL,
  BAND,
  FLAVOURS,
  hexToRgb,
  lerpColor,
  easeInOut,
  computeLayoutMetrics,
  computeBowlState,
  REVIEWS,
  filterReviews
} = context.__exports;

test('ring band and coupe fill constants match specification', () => {
  assert.equal(COUPE_FILL, 0.985);
  assert.ok(Math.abs(BAND - 0.8827) < 0.0001);
  assert.equal(FLAVOURS.length, 8);
  assert.ok(FLAVOURS.every((f: { url: string }) => f.url.startsWith('/src/assets/images/')));
});

test('easeInOut endpoints, symmetry, and monotonicity', () => {
  assert.equal(easeInOut(0), 0);
  assert.equal(easeInOut(1), 1);
  assert.ok(Math.abs(easeInOut(0.5) - 0.5) < 1e-6);
  let prev = 0;
  for (let i = 1; i <= 20; i++) {
    const val = easeInOut(i / 20);
    assert.ok(val >= prev, `Expected monotonic easeInOut at ${i / 20}`);
    prev = val;
  }
});

test('lerpColor interpolates RGB channels linearly', () => {
  assert.deepEqual([...hexToRgb('#9C8FD0')], [156, 143, 208]);
  assert.equal(lerpColor('#000000', '#FFFFFF', 0), 'rgb(0, 0, 0)');
  assert.equal(lerpColor('#000000', '#FFFFFF', 1), 'rgb(255, 255, 255)');
  assert.equal(lerpColor('#000000', '#64C832', 0.5), 'rgb(50, 100, 25)');
});

test('desktop and portrait layout metrics match specification', () => {
  const desktop = computeLayoutMetrics(1440, 900);
  assert.equal(desktop.portrait, false);
  assert.equal(desktop.u, 1);
  assert.equal(desktop.cx, 720);
  assert.equal(desktop.cy, -12);
  assert.equal(desktop.titleTargetWidth, 1062);

  const shortLandscape = computeLayoutMetrics(844, 390);
  assert.equal(shortLandscape.portrait, false);
  assert.ok(Math.abs(shortLandscape.u - 390 / 770) < 1e-9);

  const portrait = computeLayoutMetrics(390, 844);
  assert.equal(portrait.portrait, true);
  assert.equal(portrait.u, 1);
  assert.equal(portrait.stageW, 390);
  assert.equal(portrait.stageH, 844);
  assert.equal(portrait.titleTargetWidth, 350);
});

test('bowl geometry places front bowl at bottom-centre and wraps 8 items cleanly across 72-degree slots', () => {
  const desktop = computeLayoutMetrics(1440, 900);
  const front = computeBowlState(0, 0, desktop);
  assert.equal(front.diff, 0);
  assert.equal(front.angleDeg, 90);
  assert.ok(Math.abs(front.x - 720) < 1e-6);
  assert.ok(Math.abs(front.y - 418) < 1e-6);
  assert.equal(front.scale, 1);
  assert.equal(front.rotation, 0);
  assert.equal(front.z, 104);
  assert.equal(front.visible, true);

  const next = computeBowlState(1, 0, desktop);
  assert.equal(next.diff, 1);
  assert.equal(next.angleDeg, 18);
  assert.ok(Math.abs(next.scale - 292 / 470) < 1e-9);
  assert.equal(next.rotation, -72);
  assert.equal(next.z, 84);
  assert.equal(next.visible, true);

  const prev = computeBowlState(7, 0, desktop);
  assert.equal(prev.diff, -1);
  assert.equal(prev.angleDeg, 162);
  assert.equal(prev.rotation, 72);
  assert.equal(prev.visible, true);

  const backOffscreen = computeBowlState(4, 0, desktop);
  assert.equal(backOffscreen.visible, false);
});

test('reviews dataset contains all 10 customer reviews and filterReviews filters by category', () => {
  assert.equal(REVIEWS.length, 10);
  assert.equal(filterReviews(REVIEWS, 'all').length, 10);
  assert.ok(REVIEWS.every((r: { author: string; text: string; rating: number }) => r.author && r.text && r.rating === 5));

  const sabor = filterReviews(REVIEWS, 'sabor');
  const atendimento = filterReviews(REVIEWS, 'atendimento');
  const ambiente = filterReviews(REVIEWS, 'ambiente');
  assert.equal(sabor.length, 9);
  assert.equal(atendimento.length, 6);
  assert.equal(ambiente.length, 5);
});

test('menu, cart, BUY NOW, and footer include exact Instagram and WhatsApp links', () => {
  assert.ok(html.includes('https://www.instagram.com/estacao_acai306?igsh=ZTk4bGEwcWZvNDV5'));
  assert.ok(html.includes('https://wa.me/5561998182106'));
  assert.ok(html.includes('Pedidos pelo WhatsApp'));
  assert.ok(html.includes('(61) 99818-2106'));
  assert.match(html, /<a[\s\S]*class="buy"[\s\S]*href="https:\/\/wa\.me\/5561998182106"/);
});
