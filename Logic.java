// Error propagation in Java, with the same rules and the same digits as lib.js.
// Quadrature is written sqrt(a*a + b*b) in every language, and every number is written
// down by fmtNum, which rounds half away from zero. One command per line on stdin.
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.util.ArrayList;
import java.util.List;

public final class Logic {

    private static final class Result {
        boolean ok;
        String reason = "";
        double value;
        double quad;
        double linear;
        boolean hasRel;
        double rel;
    }

    private static Result bad(String reason) {
        Result r = new Result();
        r.ok = false;
        r.reason = reason;
        return r;
    }

    private static Result pack(double value, double quad, double lin) {
        Result r = new Result();
        r.ok = true;
        r.value = value;
        r.quad = quad;
        r.linear = lin;
        r.hasRel = value != 0.0;
        r.rel = r.hasRel ? Math.abs(quad / value) * 100.0 : 0.0;
        return r;
    }

    private static String fmtNum(double x, int dp) {
        if (!Double.isFinite(x)) {
            return "-";
        }
        final double p = Math.pow(10.0, Math.abs(dp));
        final double rounded = dp >= 0 ? Math.floor(Math.abs(x) * p + 0.5)
                                       : Math.floor(Math.abs(x) / p + 0.5) * p;
        final long n = (long) rounded;
        String s = Long.toString(n);
        if (dp > 0) {
            final int want = dp + 1;
            if (s.length() < want) {
                s = "0".repeat(want - s.length()) + s;
            }
            s = s.substring(0, s.length() - dp) + "." + s.substring(s.length() - dp);
        }
        return ((x < 0.0 && n != 0) ? "-" : "") + s;
    }

    private static String shortest(double x) {
        if (!Double.isFinite(x)) {
            return "-";
        }
        if (x == Math.rint(x) && Math.abs(x) < 1e15) {
            return Long.toString((long) x);
        }
        String s = fmtNum(x, 6);
        final int dot = s.indexOf('.');
        if (dot >= 0) {
            int last = s.length() - 1;
            while (last > dot && s.charAt(last) == '0') {
                last -= 1;
            }
            s = last > dot ? s.substring(0, last + 1) : s.substring(0, dot);
        }
        return s;
    }

    private static double quad2(double a, double b) {
        return Math.sqrt(a * a + b * b);
    }

    private static String check(double a, double da, double b, double db) {
        if (!Double.isFinite(a) || !Double.isFinite(da) || !Double.isFinite(b) || !Double.isFinite(db)) {
            return "Every value must be a number.";
        }
        if (da < 0.0 || db < 0.0) {
            return "An uncertainty cannot be negative.";
        }
        return "";
    }

    private static Result add(double a, double da, double b, double db) {
        String e = check(a, da, b, db);
        if (!e.isEmpty()) {
            return bad(e);
        }
        return pack(a + b, quad2(da, db), da + db);
    }

    private static Result sub(double a, double da, double b, double db) {
        String e = check(a, da, b, db);
        if (!e.isEmpty()) {
            return bad(e);
        }
        return pack(a - b, quad2(da, db), da + db);
    }

    private static Result mul(double a, double da, double b, double db) {
        String e = check(a, da, b, db);
        if (!e.isEmpty()) {
            return bad(e);
        }
        if (a == 0.0 || b == 0.0) {
            return bad("A zero value has no relative uncertainty; use the addition rule on absolute values instead.");
        }
        final double v = a * b;
        final double ra = da / Math.abs(a);
        final double rb = db / Math.abs(b);
        return pack(v, Math.abs(v) * quad2(ra, rb), Math.abs(v) * (ra + rb));
    }

    private static Result div(double a, double da, double b, double db) {
        String e = check(a, da, b, db);
        if (!e.isEmpty()) {
            return bad(e);
        }
        if (b == 0.0) {
            return bad("Cannot divide by zero.");
        }
        if (a == 0.0) {
            return bad("A zero numerator has no relative uncertainty.");
        }
        final double v = a / b;
        final double ra = da / Math.abs(a);
        final double rb = db / Math.abs(b);
        return pack(v, Math.abs(v) * quad2(ra, rb), Math.abs(v) * (ra + rb));
    }

    private static Result power(double x, double dx, double n) {
        if (!Double.isFinite(x) || !Double.isFinite(dx) || !Double.isFinite(n)) {
            return bad("Every value must be a number.");
        }
        if (dx < 0.0) {
            return bad("An uncertainty cannot be negative.");
        }
        if (x == 0.0) {
            return bad("x = 0 has no relative uncertainty.");
        }
        if (x < 0.0 && Math.floor(n) != n) {
            return bad("A negative number needs a whole-number power.");
        }
        final double v = Math.pow(x, n);
        final double u = Math.abs(n) * (dx / Math.abs(x)) * Math.abs(v);
        return pack(v, u, u);
    }

    private static Result scale(double k, double x, double dx) {
        if (!Double.isFinite(k) || !Double.isFinite(x) || !Double.isFinite(dx)) {
            return bad("Every value must be a number.");
        }
        if (dx < 0.0) {
            return bad("An uncertainty cannot be negative.");
        }
        return pack(k * x, Math.abs(k) * dx, Math.abs(k) * dx);
    }

    private static Result percentError(double measured, double accepted) {
        if (!Double.isFinite(measured) || !Double.isFinite(accepted)) {
            return bad("Both values must be numbers.");
        }
        if (accepted == 0.0) {
            return bad("The accepted value cannot be zero.");
        }
        Result r = new Result();
        r.ok = true;
        r.value = measured - accepted;
        r.quad = r.value / Math.abs(accepted) * 100.0;
        r.linear = Math.abs((measured - accepted) / accepted) * 100.0;
        return r;
    }

    private static final class MeanResult {
        boolean ok;
        String reason = "";
        long n;
        double mean;
        boolean hasSpread;
        double sd;
        double se;
        double halfRange;
    }

    private static MeanResult mean(List<Double> values) {
        MeanResult r = new MeanResult();
        if (values.isEmpty()) {
            r.reason = "Enter at least one numeric reading.";
            return r;
        }
        double sum = 0.0;
        for (double v : values) {
            if (!Double.isFinite(v)) {
                r.reason = "Enter at least one numeric reading.";
                return r;
            }
            sum += v;
        }
        final long n = values.size();
        final double m = sum / n;
        r.ok = true;
        r.n = n;
        r.mean = m;
        if (n == 1) {
            r.hasSpread = false;
            r.halfRange = 0.0;
            return r;
        }
        double ss = 0.0;
        for (double v : values) {
            ss += (v - m) * (v - m);
        }
        final double sd = Math.sqrt(ss / (n - 1));
        r.hasSpread = true;
        r.sd = sd;
        r.se = sd / Math.sqrt(n);
        double lo = values.get(0);
        double hi = values.get(0);
        for (double v : values) {
            if (v < lo) {
                lo = v;
            }
            if (v > hi) {
                hi = v;
            }
        }
        r.halfRange = (hi - lo) / 2.0;
        return r;
    }

    private static final class ReportResult {
        boolean ok;
        String text = "";
    }

    private static ReportResult report(double value, double unc) {
        ReportResult r = new ReportResult();
        if (!Double.isFinite(value) || !Double.isFinite(unc) || unc < 0.0) {
            return r;
        }
        r.ok = true;
        if (unc == 0.0) {
            r.text = shortest(value) + " \u00b1 0";
            return r;
        }
        final double exp = Math.floor(Math.log10(unc));
        final double lead = Math.floor(unc / Math.pow(10.0, exp));
        final int sig = lead == 1.0 ? 2 : 1;
        final int dp = sig - 1 - (int) exp;
        r.text = fmtNum(value, dp) + " \u00b1 " + fmtNum(unc, dp);
        return r;
    }

    private static double number(String token) {
        try {
            final double v = Double.parseDouble(token);
            if (!Double.isFinite(v)) {
                throw new NumberFormatException("range");
            }
            return v;
        } catch (NumberFormatException error) {
            throw new IllegalArgumentException("Every value must be a number.");
        }
    }

    private static String num(double x) {
        return fmtNum(x, 6);
    }

    private static String lineOut(Result r, boolean withRel) {
        String out = "OK " + num(r.value) + " " + num(r.quad) + " " + num(r.linear);
        if (withRel) {
            out += " " + (r.hasRel ? num(r.rel) : "null");
        }
        return out;
    }

    private static String run(String line) {
        String[] parts = line.trim().split("\\s+");
        final String cmd = parts[0];
        if (cmd.equals("add") || cmd.equals("sub") || cmd.equals("mul") || cmd.equals("div")) {
            Result r;
            if (cmd.equals("add")) {
                r = add(number(parts[1]), number(parts[2]), number(parts[3]), number(parts[4]));
            } else if (cmd.equals("sub")) {
                r = sub(number(parts[1]), number(parts[2]), number(parts[3]), number(parts[4]));
            } else if (cmd.equals("mul")) {
                r = mul(number(parts[1]), number(parts[2]), number(parts[3]), number(parts[4]));
            } else {
                r = div(number(parts[1]), number(parts[2]), number(parts[3]), number(parts[4]));
            }
            if (!r.ok) {
                throw new IllegalArgumentException(r.reason);
            }
            return lineOut(r, true);
        }
        if (cmd.equals("power")) {
            Result r = power(number(parts[1]), number(parts[2]), number(parts[3]));
            if (!r.ok) {
                throw new IllegalArgumentException(r.reason);
            }
            return lineOut(r, true);
        }
        if (cmd.equals("scale")) {
            Result r = scale(number(parts[1]), number(parts[2]), number(parts[3]));
            if (!r.ok) {
                throw new IllegalArgumentException(r.reason);
            }
            return lineOut(r, true);
        }
        if (cmd.equals("pct")) {
            Result r = percentError(number(parts[1]), number(parts[2]));
            if (!r.ok) {
                throw new IllegalArgumentException(r.reason);
            }
            return "OK " + num(r.value) + " " + num(r.quad) + " " + num(r.linear);
        }
        if (cmd.equals("mean")) {
            List<Double> values = new ArrayList<>();
            for (int i = 1; i < parts.length; i += 1) {
                try {
                    double v = Double.parseDouble(parts[i]);
                    if (!Double.isFinite(v)) {
                        throw new NumberFormatException("range");
                    }
                    values.add(v);
                } catch (NumberFormatException error) {
                    throw new IllegalArgumentException("\"" + parts[i] + "\" is not a number.");
                }
            }
            MeanResult m = mean(values);
            if (!m.ok) {
                throw new IllegalArgumentException(m.reason);
            }
            String out = "OK " + m.n + " " + num(m.mean) + " ";
            out += m.hasSpread ? num(m.sd) + " " + num(m.se) + " " + num(m.halfRange)
                               : "null null " + num(m.halfRange);
            return out;
        }
        if (cmd.equals("report")) {
            ReportResult r = report(number(parts[1]), number(parts[2]));
            if (!r.ok) {
                throw new IllegalArgumentException("Every value must be a number.");
            }
            return "OK " + r.text;
        }
        throw new IllegalArgumentException("UNKNOWN_COMMAND " + cmd);
    }

    public static void main(String[] args) throws IOException {
        if (args.length > 0) {
            try {
                System.out.println(run(String.join(" ", args)));
            } catch (IllegalArgumentException error) {
                System.out.println("ERROR " + error.getMessage());
            }
            return;
        }
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        String line;
        while ((line = in.readLine()) != null) {
            if (line.trim().isEmpty()) {
                continue;
            }
            try {
                System.out.println(run(line));
            } catch (IllegalArgumentException error) {
                System.out.println("ERROR " + error.getMessage());
            }
        }
    }
}
