// The worked examples, asserted on the numbers the page and the four languages share.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const E = require('./lib.js');
const close = (got, want, tol, label) =>
  assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, expected ${want}`);

test('adding and subtracting combine the uncertainties in quadrature', () => {
  const s = E.add(12.3, 0.2, 4.5, 0.3);
  close(s.value, 16.8, 1e-12, 'sum');
  close(s.quad, Math.sqrt(0.2 * 0.2 + 0.3 * 0.3), 1e-12, 'quadrature');
  close(s.quad, 0.360555, 1e-6, 'the README figure');
  close(s.linear, 0.5, 1e-12, 'worst case adds');
  close(s.relQuad, (Math.sqrt(0.13) / 16.8) * 100, 1e-12, 'relative');
  const d = E.sub(12.3, 0.2, 4.5, 0.3);
  close(d.value, 7.8, 1e-12, 'difference');
  close(d.quad, s.quad, 1e-12, 'the same uncertainty on a subtraction');
});

test('multiplying and dividing combine relative uncertainties', () => {
  const m = E.mul(4, 0.1, 5, 0.2);
  close(m.value, 20, 1e-12, 'product');
  close(m.quad, 20 * Math.sqrt(0.025 * 0.025 + 0.04 * 0.04), 1e-12, 'quadrature relative');
  close(m.quad, 0.943398, 1e-6, 'the README figure');
  close(m.linear, 20 * (0.1 / 4 + 0.2 / 5), 1e-12, 'worst case adds the relative parts');
  const d = E.div(4, 0.1, 5, 0.2);
  close(d.value, 0.8, 1e-12, 'quotient');
  close(d.quad, 0.8 * Math.sqrt(0.025 * 0.025 + 0.04 * 0.04), 1e-12, 'same rule as multiplication');
});

test('a power multiplies the relative uncertainty by the exponent', () => {
  const p = E.power(2, 0.05, 3);
  close(p.value, 8, 1e-12, '2 cubed');
  close(p.quad, 0.6, 1e-12, 'three times the relative uncertainty');
  const r = E.power(9, 0.1, 0.5);
  close(r.value, 3, 1e-12, 'square root of 9');
  close(r.quad, 0.5 * (0.1 / 9) * 3, 1e-12, 'half the relative uncertainty');
  const q = E.power(4, 0.2, -1);
  close(q.value, 0.25, 1e-12, 'reciprocal');
  close(q.quad, 0.0125, 1e-12, 'one times the relative uncertainty');
});

test('scaling multiplies the uncertainty by the size of the factor', () => {
  close(E.scale(3, 7, 0.2).quad, 0.6, 1e-12, 'uncertainty scaled');
  close(E.scale(-2, 7, 0.2).value, -14, 1e-12, 'negative factor');
  close(E.scale(-2, 7, 0.2).quad, 0.4, 1e-12, 'negative factor uses its size');
});

test('percent error against an accepted value', () => {
  const p = E.percentError(9.6, 9.8);
  close(p.error, -0.2, 1e-12, 'difference');
  close(p.percent, -2.040816, 1e-6, 'signed percent');
  close(p.absPercent, 2.040816, 1e-6, 'unsigned percent');
  const neg = E.percentError(9.6, -9.8);
  close(neg.error, 19.4, 1e-9, 'difference against a negative accepted value');
  assert.equal(E.percentError(1, 0).ok, false, 'zero accepted value refused');
});

test('repeated readings: mean, sample standard deviation, standard error, half range', () => {
  const values = [9.8, 9.9, 9.7, 9.85];
  const m = E.mean(values);
  close(m.n, 4, 0, 'count');
  close(m.mean, 9.8125, 1e-12, 'mean');
  const sd = Math.sqrt(values.reduce((s, v) => s + (v - 9.8125) ** 2, 0) / 3);
  close(m.sd, sd, 1e-12, 'sample sd uses n - 1');
  close(m.sd, 0.085391, 1e-6, 'the README figure');
  close(m.se, sd / 2, 1e-12, 'standard error');
  close(m.halfRange, 0.1, 1e-12, 'half range');
  assert.equal(E.mean([5]).sd, null, 'one reading has no spread');
  assert.equal(E.mean([]).ok, false, 'no readings refused');
});

test('the list parser reads the separators a paste brings, and refuses words', () => {
  const p = E.parseList('1.2, 1.3 1.4;\u22121.5');
  assert.equal(p.ok, true);
  assert.deepEqual(p.values, [1.2, 1.3, 1.4, -1.5]);
  assert.equal(E.parseList('1.2, abc').ok, false);
});

test('reporting rounds the uncertainty to one significant figure, two when it starts with 1', () => {
  assert.equal(E.report(9.8125, 0.12).text, '9.81 \u00b1 0.12');
  assert.equal(E.report(9.8125, 0.4).text, '9.8 \u00b1 0.4');
  assert.equal(E.report(1234, 30).text, '1230 \u00b1 30');
  assert.equal(E.report(0.1234, 0.0056).text, '0.123 \u00b1 0.006');
  assert.equal(E.report(-0.4125, 0.035).text, '-0.41 \u00b1 0.04');
  assert.equal(E.report(5, 0).text, '5 \u00b1 0');
  assert.equal(E.report(1, -0.1), null, 'a negative uncertainty cannot be reported');
});

test('refusals: non-numbers, negative uncertainties, zero in a product, division by zero', () => {
  assert.equal(E.add(1, 0.1, NaN, 0.1).ok, false);
  assert.equal(E.add(1, -0.1, 2, 0.1).ok, false);
  assert.equal(E.mul(0, 0.1, 5, 0.2).ok, false, 'zero value has no relative uncertainty');
  assert.equal(E.div(4, 0.1, 0, 0.2).ok, false, 'division by zero');
  assert.equal(E.div(0, 0.1, 4, 0.2).ok, false, 'zero numerator');
  assert.equal(E.power(0, 0.1, 2).ok, false);
  assert.equal(E.power(-4, 0.1, 0.5).ok, false, 'fractional power of a negative number');
  assert.equal(E.power(-4, 0.1, 2).ok, true, 'whole power of a negative number is fine');
});

test('the quadrature result is never larger than the worst case', () => {
  let seed = 24680;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 200; i += 1) {
    const a = 1 + rnd() * 100, da = rnd(), b = 1 + rnd() * 100, db = rnd();
    const s = E.add(a, da, b, db);
    assert.ok(s.quad <= s.linear + 1e-12, 'quadrature never exceeds the linear sum');
    assert.ok(s.quad >= Math.max(da, db) - 1e-12, 'quadrature is at least the larger uncertainty');
    const m = E.mul(a, da, b, db);
    assert.ok(m.quad <= m.linear + 1e-9, 'same for a product');
  }
});
