// Page wiring for the error propagation tool: read the fields, call lib.js, write the table.
// Every number comes from lib.js; this file only moves values in and out of the page.
const ErrLib = window.ErrLib;

function $(id){ return document.getElementById(id); }
function num(id){ var v = $(id).value; if (String(v).trim() === '') return NaN; return Number(v); }
function fmt(v, dp){
  if (v === null || v === undefined || !isFinite(v)) return '\u2014';
  var p = Math.pow(10, dp === undefined ? 4 : dp), r = Math.round(v * p) / p;
  if (Object.is(r, -0)) r = 0;
  return String(r);
}
function table(el, pairs){
  var h = '<table>';
  for (var i = 0; i < pairs.length; i++) h += '<tr><td>' + pairs[i][0] + '</td><td>' + pairs[i][1] + '</td></tr>';
  el.innerHTML = h + '</table>';
}
function fail(el, m){ el.innerHTML = '<span class="err">' + m + '</span>'; }

function pair(r){ return r.ok ? r : null; }
function rows(r, label){
  var rep = ErrLib.report(r.value, r.quad), repL = ErrLib.report(r.value, r.linear);
  return [[label, fmt(r.value, 6)], ['Uncertainty, independent errors (add in quadrature)', fmt(r.quad, 6)], ['Reported result', rep ? rep.text : '\u2014'], ['Percentage uncertainty', r.relQuad === null ? '\u2014' : fmt(r.relQuad, 3) + ' %'],
    ['Worst case (add directly)', fmt(r.linear, 6)], ['Worst case reported', repL ? repL.text : '\u2014']];
}
$('btnTwo').onclick = function(){
  var a = num('ta'), da = num('tda'), b = num('tb'), db = num('tdb'), op = $('top').value;
  var f = { add: ErrLib.add, sub: ErrLib.sub, mul: ErrLib.mul, div: ErrLib.div }[op];
  var r = f(a, da, b, db);
  if (!r.ok) { fail($('outTwo'), r.reason); return; }
  table($('outTwo'), rows(r, 'Result'));
};
$('btnPow').onclick = function(){
  var r = ErrLib.power(num('px'), num('pdx'), num('pn'));
  if (!r.ok) { fail($('outPow'), r.reason); return; }
  table($('outPow'), rows(r, 'x^n'));
};
$('btnPct').onclick = function(){
  var r = ErrLib.percentError(num('em'), num('ea'));
  if (!r.ok) { fail($('outPct'), r.reason); return; }
  table($('outPct'), [['Error (measured \u2212 accepted)', fmt(r.error, 6)], ['Percent error', fmt(r.percent, 3) + ' %'], ['Size of the percent error', fmt(r.absPercent, 3) + ' %']]);
};
$('btnMean').onclick = function(){
  var p = ErrLib.parseList($('ml').value);
  if (!p.ok) { fail($('outMean'), p.reason); return; }
  var m = ErrLib.mean(p.values);
  if (!m.ok) { fail($('outMean'), m.reason); return; }
  var out = [['Readings', String(m.n)], ['Mean', fmt(m.mean, 6)]];
  if (m.sd === null) out.push(['Spread', 'one reading, so no spread can be found']);
  else { var rep = ErrLib.report(m.mean, m.se); out.push(['Sample standard deviation', fmt(m.sd, 6)], ['Standard error of the mean', fmt(m.se, 6)], ['Half the range (simple estimate)', fmt(m.halfRange, 6)], ['Reported mean', rep ? rep.text : '\u2014']); }
  table($('outMean'), out);
};
