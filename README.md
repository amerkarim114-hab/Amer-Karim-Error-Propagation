# Amer Karim - Error Propagation

The uncertainty arithmetic a lab report needs: adding, subtracting, multiplying, dividing, powers,
scaling, percent error, the statistics of repeated readings, and the rule for writing the answer with
the uncertainty rounded properly. Every number on the page comes from `lib.js`, the file the test
suite runs.

Built by **Amer Karim**.

- Live page: https://amerkarim114-hab.github.io/Amer-Karim-Error-Propagation/
- Source: https://github.com/amerkarim114-hab/Amer-Karim-Error-Propagation

## The rules it applies

```
add, subtract:   Δ = √(Δa² + Δb²)            (worst case: Δa + Δb)
multiply, divide: Δ = |value| √((Δa/a)² + (Δb/b)²)
power xⁿ:        Δ = |n| (Δx/|x|) |xⁿ|
scale by k:      Δ = |k| Δx
repeated readings: sample sd with n − 1, standard error sd/√n, half range (max − min)/2
writing it down: the uncertainty to one significant figure, two if it starts with 1
```

The page shows both the quadrature answer and the worst-case answer, because school reports use both.

## Worked examples the tests assert

- **12.3 ± 0.2 plus 4.5 ± 0.3** = 16.8 with uncertainty **0.3606** (quadrature) or **0.5** (worst case).
- **4 ± 0.1 times 5 ± 0.2** = 20 with uncertainty **0.9434**, which is the relative rule, not the
  addition rule.
- **2 ± 0.05 cubed** = 8 with uncertainty **0.6**, three times the relative uncertainty.
- **Readings 9.8, 9.9, 9.7, 9.85:** mean **9.8125**, sample sd **0.0854** (dividing by n − 1 = 3, not
  by 4), standard error **0.0427**, half range **0.1000**.
- **9.6 measured against 9.8 accepted:** −0.2, which is **−2.0408 %**.
- **Writing it down:** 9.8125 with 0.12 becomes **9.81 ± 0.12**; 0.1234 with 0.0056 becomes
  **0.123 ± 0.006**; 1234 with 30 becomes **1230 ± 30**.

## What the tests also check

- A subtraction uses the same quadrature rule as an addition.
- Scaling with a negative factor uses the size of the factor.
- Refusals: a non-number, a negative uncertainty, a zero value in a product or quotient (no relative
  uncertainty exists), division by zero, a fractional power of a negative number, and a zero accepted
  value in percent error. A whole power of a negative number is allowed.
- 200 seeded random cases where the quadrature uncertainty never exceeds the linear sum and is never
  smaller than the larger input uncertainty.

This repo needed no bug fix in the library: the suite passed against the shipped code (one of my own
expectations for a negative accepted value was wrong; the library was right).

## Tests

```bash
npm test          # node --test, 11 groups
```

## Layout

```
index.html   the page: the five rules, the readings box, the rounding preview
lib.js       the library (UMD: browser global ErrLib, or require in Node)
test/        node:test suite against lib.js
```

## Limits

- Independent, uncorrelated uncertainties only: no covariance term.
- The quadrature rule assumes the inputs are independent, which the page states.
- The rounding rule is the school convention (one significant figure, two when it starts with 1), not
  every journal's convention.

## License

MIT, Copyright (c) 2026 Amer Karim. See [LICENSE](LICENSE).
