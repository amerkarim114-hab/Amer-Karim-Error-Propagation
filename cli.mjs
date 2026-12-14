// Command line for the error propagation rules: one command per line on stdin.
// The output is plain text so verify.py can compare it exactly in every language.
import { createInterface } from 'node:readline';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const E = require('./lib.js');

function num(x) { return x === null || x === undefined ? 'null' : E.fmtNum(x, 6); }

function run(line) {
  const parts = line.trim().split(/\s+/);
  const cmd = parts[0];
  const arg = i => {
    const v = Number(parts[i]);
    if (!isFinite(v)) throw new Error('Every value must be a number.');
    return v;
  };
  if (cmd === 'add' || cmd === 'sub' || cmd === 'mul' || cmd === 'div') {
    const r = E[cmd](arg(1), arg(2), arg(3), arg(4));
    if (!r.ok) throw new Error(r.reason);
    return ['OK', num(r.value), num(r.quad), num(r.linear), num(r.relQuad)].join(' ');
  }
  if (cmd === 'power') {
    const r = E.power(arg(1), arg(2), arg(3));
    if (!r.ok) throw new Error(r.reason);
    return ['OK', num(r.value), num(r.quad), num(r.linear), num(r.relQuad)].join(' ');
  }
  if (cmd === 'scale') {
    const r = E.scale(arg(1), arg(2), arg(3));
    if (!r.ok) throw new Error(r.reason);
    return ['OK', num(r.value), num(r.quad), num(r.linear), num(r.relQuad)].join(' ');
  }
  if (cmd === 'pct') {
    const r = E.percentError(arg(1), arg(2));
    if (!r.ok) throw new Error(r.reason);
    return ['OK', num(r.error), num(r.percent), num(r.absPercent)].join(' ');
  }
  if (cmd === 'mean') {
    const values = [];
    for (const token of parts.slice(1)) {
      const v = Number(token);
      if (!isFinite(v)) throw new Error('"' + token + '" is not a number.');
      values.push(v);
    }
    const m = E.mean(values);
    if (!m.ok) throw new Error(m.reason);
    return ['OK', String(m.n), num(m.mean), num(m.sd), num(m.se), num(m.halfRange)].join(' ');
  }
  if (cmd === 'report') {
    const r = E.report(arg(1), arg(2));
    if (!r) throw new Error('Every value must be a number.');
    return 'OK ' + r.text;
  }
  throw new Error('UNKNOWN_COMMAND ' + cmd);
}

const args = process.argv.slice(2);
const lines = args.length ? [args.join(' ')] : createInterface({ input: process.stdin });
for await (const line of lines) {
  if (!line.trim()) continue;
  try { console.log(run(line)); } catch (error) { console.log('ERROR ' + error.message); }
}
