<!-- ak-author -->
<p align="center">
  <a href="https://eng-amer-karim.vercel.app"><img src="author.png" width="88" height="88" alt="Eng. Amer Karim"></a><br>
  <a href="https://eng-amer-karim.vercel.app"><b>Eng. Amer Karim</b> — Senior 2027 · One Day or Day One</a>
</p>

---

# Amer Karim - Error Propagation

The uncertainty arithmetic a lab report needs: adding, subtracting, multiplying, dividing, powers,
scaling, percent error, the statistics of repeated readings, and the rule for writing the answer with
the uncertainty rounded properly.

Built by **Amer Karim**.

- Live page: https://amerkarim114-hab.github.io/Amer-Karim-Error-Propagation/
- Source: https://github.com/amerkarim114-hab/Amer-Karim-Error-Propagation

## The rules it applies

```
add, subtract:    delta = sqrt(deltaa^2 + deltab^2)           (worst case: deltaa + deltab)
multiply, divide: delta = |value| sqrt((deltaa/a)^2 + (deltab/b)^2)
power x^n:         delta = |n| (deltax/|x|) |x^n|
scale by k:       delta = |k| deltax
repeated readings: sample sd with n - 1, standard error sd/sqrtn, half range (max - min)/2
writing it down:  the uncertainty to one significant figure, two if it starts with 1
```

The page shows both the quadrature answer and the worst-case answer, because school reports use both.

## The files

| File | What it does |
| --- | --- |
| `index.html`, `style.css` | the page: the same four panels, the same words, the same ids |
| `lib.js` | the rules in JavaScript; the page and the tests both use this file |
| `app.mjs` | reads the fields, calls `lib.js`, writes the table |
| `cli.mjs` | the same rules as a command line, one command per line |
| `logic.py`, `logic.cpp`, `Logic.java` | the same rules in Python, C++ and Java |
| `cases.json` | 29 fixtures, each storing the whole expected output line |
| `verify.py` | runs the fixtures through all four languages and compares the text |
| `logic.test.mjs`, `test/errors.test.mjs` | the worked examples, asserted with node |

## Running it

```
node --test          # the worked examples
python3 verify.py    # the same 29 fixtures in JavaScript, Python, C++ and Java
node cli.mjs "add 12.3 0.2 4.5 0.3"
```

The command line takes one command per line on stdin:

```
add a da b db      sub a da b db      mul a da b db      div a da b db
power x dx n       scale k x dx       pct measured accepted
mean v1 v2 ...     report value unc
```

## Two decisions that keep the four languages identical

- **Quadrature is written `sqrt(a*a + b*b)`**, not `hypot`. `hypot` is allowed to differ in the last
  digit between libraries, and the fixtures compare text, so all four do the same three operations.
- **Every number is written down by one function, `fmtNum`**, which rounds half away from zero at the
  requested number of decimals. Language formatters disagree on halves (Java and Python round half to
  even, `printf` follows the hardware mode), so the rule is written out instead of borrowed.

## Worked examples the tests assert

- **12.3 +/- 0.2 plus 4.5 +/- 0.3** = 16.8 with uncertainty **0.360555** (quadrature) or **0.5** (worst case).
- **4 +/- 0.1 times 5 +/- 0.2** = 20 with uncertainty **0.943398**, which is the relative rule, not the
  addition rule.
- **Repeated readings 9.8, 9.9, 9.7, 9.85** = mean **9.8125**, sample sd **0.085391**, standard error
  **0.042696**, half range **0.1**.
- **Writing 9.8125 +/- 0.12 down** gives **9.81 +/- 0.12**; the uncertainty takes two figures because it
  starts with 1. Writing 1234 +/- 30 down gives **1230 +/- 30**.
