import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const E = require("../lib.js");
const close = (got, want, tol, label) =>
  assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, expected ${want}`);

test("adding and subtracting combine the uncertainties in quadrature", () => {
  const s = E.add(12.3, 0.2, 4.5, 0.3);
  close(s.value, 16.8, 1e-12, "sum");
  close(s.quad, Math.hypot(0.2, 0.3), 1e-12, "quadrature");
  close(s.linear, 0.5, 1e-12, "worst case adds");
  close(s.relQuad, (Math.hypot(0.2, 0.3) / 16.8) * 100, 1e-12, "relative");

  const d = E.sub(12.3, 0.2, 4.5, 0.3);
  close(d.value, 7.8, 1e-12, "difference");
  close(d.quad, Math.hypot(0.2, 0.3), 1e-12, "same uncertainty on a subtraction");
});

test("multiplying and dividing combine relative uncertainties", () => {
  const m = E.mul(4, 0.1, 5, 0.2);
  close(m.value, 20, 1e-12, "product");
  close(m.quad, 20 * Math.hypot(0.1 / 4, 0.2 / 5), 1e-12, "quadrature relative");
  close(m.linear, 20 * (0.1 / 4 + 0.2 / 5), 1e-12, "worst case adds the relative parts");

  const d = E.div(4, 0.1, 5, 0.2);
  close(d.value, 0.8, 1e-12, "quotient");
  close(d.quad, 0.8 * Math.hypot(0.1 / 4, 0.2 / 5), 1e-12, "same rule as multiplication");
});

test("a power multiplies the relative uncertainty by the exponent", () => {
  const p = E.power(2, 0.05, 3);
  close(p.value, 8, 1e-12, "2 cubed");
  close(p.quad, 3 * (0.05 / 2) * 8, 1e-12, "three times the relative uncertainty");
  const r = E.power(9, 0.1, 0.5);
  close(r.value, 3, 1e-12, "square root of 9");
  close(r.quad, 0.5 * (0.1 / 9) * 3, 1e-12, "half the relative uncertainty");
});

test("scaling multiplies the uncertainty by the factor", () => {
  const s = E.scale(3, 7, 0.2);
  close(s.value, 21, 1e-12, "value");
  close(s.quad, 0.6, 1e-12, "uncertainty scaled");
  close(E.scale(-2, 7, 0.2).quad, 0.4, 1e-12, "negative factor uses its size");
});

test("percent error against an accepted value", () => {
  const p = E.percentError(9.6, 9.8);
  close(p.error, -0.2, 1e-12, "difference");
  close(p.percent, (-0.2 / 9.8) * 100, 1e-12, "signed percent");
  close(p.absPercent, Math.abs(-0.2 / 9.8) * 100, 1e-12, "unsigned percent");
  const neg = E.percentError(9.6, -9.8);
  close(neg.error, 19.4, 1e-9, "difference against a negative accepted value");
  close(neg.absPercent, Math.abs((19.4 / -9.8) * 100), 1e-9, "unsigned percent, still positive");
  assert.equal(E.percentError(1, 0).ok, false, "zero accepted value refused");
});

test("repeated readings: mean, sample standard deviation, standard error, half range", () => {
  const m = E.mean([9.8, 9.9, 9.7, 9.85]);
  close(m.n, 4, 0, "count");
  close(m.mean, 9.8125, 1e-12, "mean");
  const sd = Math.sqrt(([9.8, 9.9, 9.7, 9.85].reduce((s, v) => s + (v - 9.8125) ** 2, 0)) / 3);
  close(m.sd, sd, 1e-12, "sample sd uses n - 1");
  close(m.se, sd / 2, 1e-12, "standard error");
  close(m.halfRange, (9.9 - 9.7) / 2, 1e-12, "half range");
  const one = E.mean([5]);
  assert.equal(one.sd, null, "one reading has no spread");
});

test("parsing a list of readings, including a typographic minus", () => {
  const p = E.parseList("1.2, 1.3 1.4;−1.5");
  assert.equal(p.ok, true);
  assert.deepEqual(p.values, [1.2, 1.3, 1.4, -1.5]);
  assert.equal(E.parseList("1.2, abc").ok, false);
  assert.equal(E.mean([]).ok, false);
});

test("reporting rounds the uncertainty to one significant figure, two when it starts with 1", () => {
  assert.equal(E.report(9.8125, 0.12).text, "9.81 ± 0.12");
  assert.equal(E.report(9.8125, 0.4).text, "9.8 ± 0.4");
  assert.equal(E.report(1234, 30).text, "1230 ± 30");
  assert.equal(E.report(0.1234, 0.0056).text, "0.123 ± 0.006");
  assert.equal(E.report(5, 0).text, "5 ± 0");
});

test("refusals: non-numbers, negative uncertainties, zero in a product, division by zero", () => {
  assert.equal(E.add(1, 0.1, NaN, 0.1).ok, false);
  assert.equal(E.add(1, -0.1, 2, 0.1).ok, false);
  assert.equal(E.mul(0, 0.1, 5, 0.2).ok, false, "zero value has no relative uncertainty");
  assert.equal(E.div(4, 0.1, 0, 0.2).ok, false, "division by zero");
  assert.equal(E.div(0, 0.1, 4, 0.2).ok, false, "zero numerator");
  assert.equal(E.power(0, 0.1, 2).ok, false);
  assert.equal(E.power(-4, 0.1, 0.5).ok, false, "fractional power of a negative number");
  assert.equal(E.power(-4, 0.1, 2).ok, true, "whole power of a negative number is fine");
});

test("the quadrature result is never larger than the worst case", () => {
  let seed = 24680;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 200; i += 1) {
    const a = 1 + rnd() * 100, da = rnd(), b = 1 + rnd() * 100, db = rnd();
    const s = E.add(a, da, b, db);
    assert.ok(s.quad <= s.linear + 1e-12, "quadrature never exceeds the linear sum");
    assert.ok(s.quad >= Math.max(da, db) - 1e-12, "quadrature is at least the larger uncertainty");
    const m = E.mul(a, da, b, db);
    assert.ok(m.quad <= m.linear + 1e-9, "same for a product");
  }
});

test("the worked examples printed in the README are the numbers the code gives", () => {
  const s = E.add(12.3, 0.2, 4.5, 0.3);
  close(s.value, 16.8, 1e-12, "sum");
  close(s.quad, 0.3606, 1e-4, "quadrature uncertainty");
  close(s.linear, 0.5000, 1e-12, "worst case uncertainty");
  const m = E.mul(4, 0.1, 5, 0.2);
  close(m.value, 20, 1e-12, "product");
  close(m.quad, 0.9434, 1e-4, "product uncertainty");
  close(E.power(2, 0.05, 3).quad, 0.6000, 1e-12, "power uncertainty");
  const r = E.mean([9.8, 9.9, 9.7, 9.85]);
  close(r.mean, 9.8125, 1e-12, "mean");
  close(r.sd, 0.0854, 1e-4, "sample sd");
  close(r.se, 0.0427, 1e-4, "standard error");
  close(r.halfRange, 0.1000, 1e-12, "half range");
  close(E.percentError(9.6, 9.8).percent, -2.0408, 1e-4, "percent error");
  assert.equal(E.report(9.8125, 0.12).text, "9.81 ± 0.12");
  assert.equal(E.report(0.1234, 0.0056).text, "0.123 ± 0.006");
});
