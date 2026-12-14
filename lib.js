// The uncertainty arithmetic for the error propagation tool.
// This file is the reference: the page and the tests both use it, and logic.py,
// logic.cpp and Logic.java repeat the same rules so all four agree number for number.
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ErrLib = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function fin(x) { return typeof x === 'number' && isFinite(x); }
  function bad(m) { return { ok: false, reason: m }; }
  function chk(a, da, b, db) {
    if (![a, da, b, db].every(fin)) return 'Every value must be a number.';
    if (da < 0 || db < 0) return 'An uncertainty cannot be negative.';
    return null;
  }
  // Quadrature written as sqrt(a^2 + b^2) rather than Math.hypot, so every language
  // runs the same three operations and the digits match.
  function quad2(a, b) { return Math.sqrt(a * a + b * b); }
  function pack(value, quad, lin) {
    return { ok: true, value: value, quad: quad, linear: lin, relQuad: value === 0 ? null : Math.abs(quad / value) * 100, relLinear: value === 0 ? null : Math.abs(lin / value) * 100 };
  }
  function add(a, da, b, db) { var e = chk(a, da, b, db); if (e) return bad(e); return pack(a + b, quad2(da, db), da + db); }
  function sub(a, da, b, db) { var e = chk(a, da, b, db); if (e) return bad(e); return pack(a - b, quad2(da, db), da + db); }
  function mul(a, da, b, db) {
    var e = chk(a, da, b, db); if (e) return bad(e);
    if (a === 0 || b === 0) return bad('A zero value has no relative uncertainty; use the addition rule on absolute values instead.');
    var v = a * b, ra = da / Math.abs(a), rb = db / Math.abs(b);
    return pack(v, Math.abs(v) * quad2(ra, rb), Math.abs(v) * (ra + rb));
  }
  function div(a, da, b, db) {
    var e = chk(a, da, b, db); if (e) return bad(e);
    if (b === 0) return bad('Cannot divide by zero.');
    if (a === 0) return bad('A zero numerator has no relative uncertainty.');
    var v = a / b, ra = da / Math.abs(a), rb = db / Math.abs(b);
    return pack(v, Math.abs(v) * quad2(ra, rb), Math.abs(v) * (ra + rb));
  }
  // x^n, n any real number (x must be positive for a non-integer n)
  function power(x, dx, n) {
    if (![x, dx, n].every(fin)) return bad('Every value must be a number.');
    if (dx < 0) return bad('An uncertainty cannot be negative.');
    if (x === 0) return bad('x = 0 has no relative uncertainty.');
    if (x < 0 && Math.floor(n) !== n) return bad('A negative number needs a whole-number power.');
    var v = Math.pow(x, n), rel = dx / Math.abs(x);
    var u = Math.abs(n) * rel * Math.abs(v);
    return pack(v, u, u);
  }
  function scale(k, x, dx) {
    if (![k, x, dx].every(fin)) return bad('Every value must be a number.');
    if (dx < 0) return bad('An uncertainty cannot be negative.');
    return pack(k * x, Math.abs(k) * dx, Math.abs(k) * dx);
  }
  function percentError(measured, accepted) {
    if (!fin(measured) || !fin(accepted)) return bad('Both values must be numbers.');
    if (accepted === 0) return bad('The accepted value cannot be zero.');
    return { ok: true, error: measured - accepted, percent: (measured - accepted) / Math.abs(accepted) * 100, absPercent: Math.abs((measured - accepted) / accepted) * 100 };
  }
  // repeated readings -> mean, sample standard deviation, standard error of the mean
  function mean(values) {
    if (!values.length || !values.every(fin)) return bad('Enter at least one numeric reading.');
    var n = values.length, m = values.reduce(function (s, v) { return s + v; }, 0) / n;
    if (n === 1) return { ok: true, n: 1, mean: m, sd: null, se: null, halfRange: 0 };
    var ss = values.reduce(function (s, v) { return s + (v - m) * (v - m); }, 0);
    var sd = Math.sqrt(ss / (n - 1));
    return { ok: true, n: n, mean: m, sd: sd, se: sd / Math.sqrt(n), halfRange: (Math.max.apply(null, values) - Math.min.apply(null, values)) / 2 };
  }
  function parseList(str) {
    var parts = String(str).replace(/\u2212/g, '-').split(/[\s,;]+/).filter(function (p) { return p !== ''; }), out = [];
    for (var i = 0; i < parts.length; i++) { var v = Number(parts[i]); if (!fin(v)) return { ok: false, reason: '"' + parts[i] + '" is not a number.' }; out.push(v); }
    return { ok: true, values: out };
  }
  // One way to write a number down, used by the page and by all four languages:
  // round half away from zero at the requested number of decimals, then pad.
  function fmtNum(x, dp) {
    if (!fin(x)) return '\u2014';
    var k = Math.abs(dp), p = Math.pow(10, k), n;
    if (dp >= 0) n = Math.floor(Math.abs(x) * p + 0.5); else n = Math.floor(Math.abs(x) / p + 0.5) * p;
    var s = String(n);
    if (dp > 0) { while (s.length <= dp) s = '0' + s; s = s.slice(0, s.length - dp) + '.' + s.slice(s.length - dp); }
    return (x < 0 && n !== 0 ? '-' : '') + s;
  }
  // Shortest exact form of a number: whole numbers as they are, others at six decimals trimmed.
  function shortest(x) {
    if (!fin(x)) return '\u2014';
    if (x === Math.trunc(x) && Math.abs(x) < 1e15) return String(x);
    var s = fmtNum(x, 6);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s;
  }
  // round the uncertainty to one significant figure (two if it starts with 1), round the value to match
  function report(value, unc) {
    if (!fin(value) || !fin(unc) || unc < 0) return null;
    if (unc === 0) return { value: shortest(value), unc: '0', text: shortest(value) + ' \u00b1 0' };
    var exp = Math.floor(Math.log10(unc)), lead = Math.floor(unc / Math.pow(10, exp));
    var sig = lead === 1 ? 2 : 1, dp = sig - 1 - exp;
    var shown = fmtNum(value, dp), uText = fmtNum(unc, dp);
    return { value: shown, unc: uText, text: shown + ' \u00b1 ' + uText };
  }
  return { add: add, sub: sub, mul: mul, div: div, power: power, scale: scale, percentError: percentError, mean: mean, parseList: parseList, fmtNum: fmtNum, shortest: shortest, report: report };
});
