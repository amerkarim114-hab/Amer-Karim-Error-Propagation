"""Error propagation in Python, with the same rules and the same digits as lib.js.

Quadrature is written sqrt(a*a + b*b) in every language, and every number is written
down by fmt_num, which rounds half away from zero. One command per line on stdin.
"""
import math
import sys


def fmt_num(x, dp):
    if not math.isfinite(x):
        return '-'
    p = 10.0 ** abs(dp)
    if dp >= 0:
        n = math.floor(abs(x) * p + 0.5)
    else:
        n = math.floor(abs(x) / p + 0.5) * p
    n = int(n)
    s = str(n)
    if dp > 0:
        s = s.rjust(dp + 1, '0')
        s = s[:-dp] + '.' + s[-dp:]
    return ('-' if (x < 0 and n != 0) else '') + s


def shortest(x):
    if not math.isfinite(x):
        return '-'
    if x == math.trunc(x) and abs(x) < 1e15:
        return str(int(x))
    s = fmt_num(x, 6)
    if '.' in s:
        s = s.rstrip('0').rstrip('.')
    return s


def quad2(a, b):
    return math.sqrt(a * a + b * b)


def pack(value, quad, lin):
    return {'ok': True, 'value': value, 'quad': quad, 'linear': lin,
            'relQuad': None if value == 0 else abs(quad / value) * 100}


def bad(reason):
    return {'ok': False, 'reason': reason}


def chk(a, da, b, db):
    if not all(math.isfinite(v) for v in (a, da, b, db)):
        return 'Every value must be a number.'
    if da < 0 or db < 0:
        return 'An uncertainty cannot be negative.'
    return None


def add(a, da, b, db):
    e = chk(a, da, b, db)
    return bad(e) if e else pack(a + b, quad2(da, db), da + db)


def sub(a, da, b, db):
    e = chk(a, da, b, db)
    return bad(e) if e else pack(a - b, quad2(da, db), da + db)


def mul(a, da, b, db):
    e = chk(a, da, b, db)
    if e:
        return bad(e)
    if a == 0 or b == 0:
        return bad('A zero value has no relative uncertainty; use the addition rule on absolute values instead.')
    v = a * b
    ra, rb = da / abs(a), db / abs(b)
    return pack(v, abs(v) * quad2(ra, rb), abs(v) * (ra + rb))


def div(a, da, b, db):
    e = chk(a, da, b, db)
    if e:
        return bad(e)
    if b == 0:
        return bad('Cannot divide by zero.')
    if a == 0:
        return bad('A zero numerator has no relative uncertainty.')
    v = a / b
    ra, rb = da / abs(a), db / abs(b)
    return pack(v, abs(v) * quad2(ra, rb), abs(v) * (ra + rb))


def power(x, dx, n):
    if not all(math.isfinite(v) for v in (x, dx, n)):
        return bad('Every value must be a number.')
    if dx < 0:
        return bad('An uncertainty cannot be negative.')
    if x == 0:
        return bad('x = 0 has no relative uncertainty.')
    if x < 0 and math.floor(n) != n:
        return bad('A negative number needs a whole-number power.')
    v = math.pow(x, n)
    u = abs(n) * (dx / abs(x)) * abs(v)
    return pack(v, u, u)


def scale(k, x, dx):
    if not all(math.isfinite(v) for v in (k, x, dx)):
        return bad('Every value must be a number.')
    if dx < 0:
        return bad('An uncertainty cannot be negative.')
    return pack(k * x, abs(k) * dx, abs(k) * dx)


def percent_error(measured, accepted):
    if not (math.isfinite(measured) and math.isfinite(accepted)):
        return bad('Both values must be numbers.')
    if accepted == 0:
        return bad('The accepted value cannot be zero.')
    return {'ok': True, 'error': measured - accepted,
            'percent': (measured - accepted) / abs(accepted) * 100,
            'absPercent': abs((measured - accepted) / accepted) * 100}


def mean(values):
    if not values or not all(math.isfinite(v) for v in values):
        return bad('Enter at least one numeric reading.')
    n = len(values)
    m = sum(values) / n
    if n == 1:
        return {'ok': True, 'n': 1, 'mean': m, 'sd': None, 'se': None, 'halfRange': 0.0}
    ss = 0.0
    for v in values:
        ss += (v - m) * (v - m)
    sd = math.sqrt(ss / (n - 1))
    return {'ok': True, 'n': n, 'mean': m, 'sd': sd, 'se': sd / math.sqrt(n),
            'halfRange': (max(values) - min(values)) / 2}


def report(value, unc):
    if not (math.isfinite(value) and math.isfinite(unc)) or unc < 0:
        return None
    if unc == 0:
        return {'value': shortest(value), 'unc': '0', 'text': shortest(value) + ' \u00b1 0'}
    exp = math.floor(math.log10(unc))
    lead = math.floor(unc / math.pow(10.0, exp))
    sig = 2 if lead == 1 else 1
    dp = sig - 1 - exp
    shown = fmt_num(value, dp)
    u_text = fmt_num(unc, dp)
    return {'value': shown, 'unc': u_text, 'text': shown + ' \u00b1 ' + u_text}


def number(token):
    try:
        v = float(token)
    except ValueError:
        raise ValueError('Every value must be a number.')
    if not math.isfinite(v):
        raise ValueError('Every value must be a number.')
    return v


def num(x):
    return 'null' if x is None else fmt_num(x, 6)


def run(line):
    parts = line.split()
    cmd = parts[0]
    if cmd in ('add', 'sub', 'mul', 'div'):
        r = {'add': add, 'sub': sub, 'mul': mul, 'div': div}[cmd](
            number(parts[1]), number(parts[2]), number(parts[3]), number(parts[4]))
        if not r['ok']:
            raise ValueError(r['reason'])
        return ' '.join(['OK', num(r['value']), num(r['quad']), num(r['linear']), num(r['relQuad'])])
    if cmd == 'power':
        r = power(number(parts[1]), number(parts[2]), number(parts[3]))
        if not r['ok']:
            raise ValueError(r['reason'])
        return ' '.join(['OK', num(r['value']), num(r['quad']), num(r['linear']), num(r['relQuad'])])
    if cmd == 'scale':
        r = scale(number(parts[1]), number(parts[2]), number(parts[3]))
        if not r['ok']:
            raise ValueError(r['reason'])
        return ' '.join(['OK', num(r['value']), num(r['quad']), num(r['linear']), num(r['relQuad'])])
    if cmd == 'pct':
        r = percent_error(number(parts[1]), number(parts[2]))
        if not r['ok']:
            raise ValueError(r['reason'])
        return ' '.join(['OK', num(r['error']), num(r['percent']), num(r['absPercent'])])
    if cmd == 'mean':
        values = []
        for token in parts[1:]:
            try:
                v = float(token)
            except ValueError:
                raise ValueError('"' + token + '" is not a number.')
            if not math.isfinite(v):
                raise ValueError('"' + token + '" is not a number.')
            values.append(v)
        m = mean(values)
        if not m['ok']:
            raise ValueError(m['reason'])
        return ' '.join(['OK', str(m['n']), num(m['mean']), num(m['sd']), num(m['se']), num(m['halfRange'])])
    if cmd == 'report':
        r = report(number(parts[1]), number(parts[2]))
        if r is None:
            raise ValueError('Every value must be a number.')
        return 'OK ' + r['text']
    raise ValueError('UNKNOWN_COMMAND ' + cmd)


def main(argv):
    lines = [' '.join(argv)] if argv else sys.stdin.read().splitlines()
    for line in lines:
        if not line.strip():
            continue
        try:
            print(run(line.strip()))
        except ValueError as error:
            print('ERROR ' + str(error))


if __name__ == '__main__':
    main(sys.argv[1:])
