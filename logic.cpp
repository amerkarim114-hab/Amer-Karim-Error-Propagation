// Error propagation in C++, with the same rules and the same digits as lib.js.
// Quadrature is written sqrt(a*a + b*b) in every language, and every number is written
// down by fmt_num, which rounds half away from zero. One command per line on stdin.
#include <algorithm>
#include <cmath>
#include <iostream>
#include <sstream>
#include <stdexcept>
#include <string>
#include <vector>

namespace {

struct Result {
    bool ok = false;
    std::string reason;
    double value = 0.0;
    double quad = 0.0;
    double linear = 0.0;
    bool hasRel = false;
    double rel = 0.0;
};

Result bad(const std::string& reason) {
    Result r;
    r.ok = false;
    r.reason = reason;
    return r;
}

Result pack(double value, double quad, double lin) {
    Result r;
    r.ok = true;
    r.value = value;
    r.quad = quad;
    r.linear = lin;
    r.hasRel = value != 0.0;
    r.rel = r.hasRel ? std::fabs(quad / value) * 100.0 : 0.0;
    return r;
}

std::string fmtNum(double x, int dp) {
    if (!std::isfinite(x)) return "-";
    const double p = std::pow(10.0, std::abs(dp));
    double rounded = 0.0;
    if (dp >= 0) {
        rounded = std::floor(std::fabs(x) * p + 0.5);
    } else {
        rounded = std::floor(std::fabs(x) / p + 0.5) * p;
    }
    long long n = static_cast<long long>(rounded);
    std::string s = std::to_string(n);
    if (dp > 0) {
        const std::size_t want = static_cast<std::size_t>(dp) + 1;
        if (s.size() < want) s.insert(0, want - s.size(), '0');
        s = s.substr(0, s.size() - dp) + "." + s.substr(s.size() - dp);
    }
    return ((x < 0.0 && n != 0) ? "-" : "") + s;
}

std::string shortest(double x) {
    if (!std::isfinite(x)) return "-";
    if (x == std::trunc(x) && std::fabs(x) < 1e15) {
        return std::to_string(static_cast<long long>(x));
    }
    std::string s = fmtNum(x, 6);
    const std::size_t dot = s.find('.');
    if (dot != std::string::npos) {
        std::size_t last = s.find_last_not_of('0');
        if (last != std::string::npos && last > dot) {
            s = s.substr(0, last + 1);
        } else {
            s = s.substr(0, dot);
        }
    }
    return s;
}

double quad2(double a, double b) { return std::sqrt(a * a + b * b); }

std::string check(double a, double da, double b, double db) {
    if (!std::isfinite(a) || !std::isfinite(da) || !std::isfinite(b) || !std::isfinite(db)) {
        return "Every value must be a number.";
    }
    if (da < 0.0 || db < 0.0) return "An uncertainty cannot be negative.";
    return "";
}

Result add(double a, double da, double b, double db) {
    const std::string e = check(a, da, b, db);
    if (!e.empty()) return bad(e);
    return pack(a + b, quad2(da, db), da + db);
}

Result sub(double a, double da, double b, double db) {
    const std::string e = check(a, da, b, db);
    if (!e.empty()) return bad(e);
    return pack(a - b, quad2(da, db), da + db);
}

Result mul(double a, double da, double b, double db) {
    const std::string e = check(a, da, b, db);
    if (!e.empty()) return bad(e);
    if (a == 0.0 || b == 0.0) {
        return bad("A zero value has no relative uncertainty; use the addition rule on absolute values instead.");
    }
    const double v = a * b;
    const double ra = da / std::fabs(a);
    const double rb = db / std::fabs(b);
    return pack(v, std::fabs(v) * quad2(ra, rb), std::fabs(v) * (ra + rb));
}

Result div(double a, double da, double b, double db) {
    const std::string e = check(a, da, b, db);
    if (!e.empty()) return bad(e);
    if (b == 0.0) return bad("Cannot divide by zero.");
    if (a == 0.0) return bad("A zero numerator has no relative uncertainty.");
    const double v = a / b;
    const double ra = da / std::fabs(a);
    const double rb = db / std::fabs(b);
    return pack(v, std::fabs(v) * quad2(ra, rb), std::fabs(v) * (ra + rb));
}

Result power(double x, double dx, double n) {
    if (!std::isfinite(x) || !std::isfinite(dx) || !std::isfinite(n)) {
        return bad("Every value must be a number.");
    }
    if (dx < 0.0) return bad("An uncertainty cannot be negative.");
    if (x == 0.0) return bad("x = 0 has no relative uncertainty.");
    if (x < 0.0 && std::floor(n) != n) return bad("A negative number needs a whole-number power.");
    const double v = std::pow(x, n);
    const double u = std::fabs(n) * (dx / std::fabs(x)) * std::fabs(v);
    return pack(v, u, u);
}

Result scale(double k, double x, double dx) {
    if (!std::isfinite(k) || !std::isfinite(x) || !std::isfinite(dx)) {
        return bad("Every value must be a number.");
    }
    if (dx < 0.0) return bad("An uncertainty cannot be negative.");
    return pack(k * x, std::fabs(k) * dx, std::fabs(k) * dx);
}

Result percentError(double measured, double accepted) {
    if (!std::isfinite(measured) || !std::isfinite(accepted)) return bad("Both values must be numbers.");
    if (accepted == 0.0) return bad("The accepted value cannot be zero.");
    Result r;
    r.ok = true;
    r.value = measured - accepted;
    r.quad = r.value / std::fabs(accepted) * 100.0;
    r.linear = std::fabs((measured - accepted) / accepted) * 100.0;
    return r;
}

struct MeanResult {
    bool ok = false;
    std::string reason;
    long long n = 0;
    double mean = 0.0;
    bool hasSpread = false;
    double sd = 0.0;
    double se = 0.0;
    double halfRange = 0.0;
};

MeanResult mean(const std::vector<double>& values) {
    MeanResult r;
    if (values.empty()) {
        r.reason = "Enter at least one numeric reading.";
        return r;
    }
    double sum = 0.0;
    for (double v : values) {
        if (!std::isfinite(v)) {
            r.reason = "Enter at least one numeric reading.";
            return r;
        }
        sum += v;
    }
    const long long n = static_cast<long long>(values.size());
    const double m = sum / static_cast<double>(n);
    r.ok = true;
    r.n = n;
    r.mean = m;
    if (n == 1) {
        r.hasSpread = false;
        r.halfRange = 0.0;
        return r;
    }
    double ss = 0.0;
    for (double v : values) ss += (v - m) * (v - m);
    const double sd = std::sqrt(ss / static_cast<double>(n - 1));
    r.hasSpread = true;
    r.sd = sd;
    r.se = sd / std::sqrt(static_cast<double>(n));
    const auto range = std::minmax_element(values.begin(), values.end());
    r.halfRange = (*range.second - *range.first) / 2.0;
    return r;
}

struct ReportResult {
    bool ok = false;
    std::string text;
};

ReportResult report(double value, double unc) {
    ReportResult r;
    if (!std::isfinite(value) || !std::isfinite(unc) || unc < 0.0) return r;
    r.ok = true;
    if (unc == 0.0) {
        r.text = shortest(value) + " \u00b1 0";
        return r;
    }
    const double exp = std::floor(std::log10(unc));
    const double lead = std::floor(unc / std::pow(10.0, exp));
    const int sig = (lead == 1.0) ? 2 : 1;
    const int dp = sig - 1 - static_cast<int>(exp);
    r.text = fmtNum(value, dp) + " \u00b1 " + fmtNum(unc, dp);
    return r;
}

std::vector<std::string> split(const std::string& line) {
    std::istringstream in(line);
    std::vector<std::string> parts;
    std::string token;
    while (in >> token) parts.push_back(token);
    return parts;
}

double number(const std::string& token) {
    try {
        const double v = std::stod(token);
        if (!std::isfinite(v)) throw std::invalid_argument("range");
        return v;
    } catch (const std::exception&) {
        throw std::invalid_argument("Every value must be a number.");
    }
}

std::string num(double x) { return fmtNum(x, 6); }

std::string lineOut(const Result& r, bool withRel) {
    std::string out = "OK " + num(r.value) + " " + num(r.quad) + " " + num(r.linear);
    if (withRel) out += " " + (r.hasRel ? num(r.rel) : std::string("null"));
    return out;
}

std::string run(const std::string& line) {
    const std::vector<std::string> parts = split(line);
    if (parts.empty()) return "";
    const std::string& cmd = parts[0];
    if (cmd == "add" || cmd == "sub" || cmd == "mul" || cmd == "div") {
        if (parts.size() < 5) throw std::invalid_argument("Every value must be a number.");
        const double a = number(parts[1]), da = number(parts[2]), b = number(parts[3]), db = number(parts[4]);
        Result r;
        if (cmd == "add") r = add(a, da, b, db);
        else if (cmd == "sub") r = sub(a, da, b, db);
        else if (cmd == "mul") r = mul(a, da, b, db);
        else r = div(a, da, b, db);
        if (!r.ok) throw std::invalid_argument(r.reason);
        return lineOut(r, true);
    }
    if (cmd == "power") {
        if (parts.size() < 4) throw std::invalid_argument("Every value must be a number.");
        const Result r = power(number(parts[1]), number(parts[2]), number(parts[3]));
        if (!r.ok) throw std::invalid_argument(r.reason);
        return lineOut(r, true);
    }
    if (cmd == "scale") {
        if (parts.size() < 4) throw std::invalid_argument("Every value must be a number.");
        const Result r = scale(number(parts[1]), number(parts[2]), number(parts[3]));
        if (!r.ok) throw std::invalid_argument(r.reason);
        return lineOut(r, true);
    }
    if (cmd == "pct") {
        if (parts.size() < 3) throw std::invalid_argument("Both values must be numbers.");
        const Result r = percentError(number(parts[1]), number(parts[2]));
        if (!r.ok) throw std::invalid_argument(r.reason);
        return "OK " + num(r.value) + " " + num(r.quad) + " " + num(r.linear);
    }
    if (cmd == "mean") {
        std::vector<double> values;
        for (std::size_t i = 1; i < parts.size(); ++i) {
            try {
                const double v = std::stod(parts[i]);
                if (!std::isfinite(v)) throw std::invalid_argument("range");
                values.push_back(v);
            } catch (const std::exception&) {
                throw std::invalid_argument("\"" + parts[i] + "\" is not a number.");
            }
        }
        const MeanResult m = mean(values);
        if (!m.ok) throw std::invalid_argument(m.reason);
        std::string out = "OK " + std::to_string(m.n) + " " + num(m.mean) + " ";
        out += m.hasSpread ? num(m.sd) + " " + num(m.se) + " " + num(m.halfRange)
                           : "null null " + num(m.halfRange);
        return out;
    }
    if (cmd == "report") {
        if (parts.size() < 3) throw std::invalid_argument("Every value must be a number.");
        const ReportResult r = report(number(parts[1]), number(parts[2]));
        if (!r.ok) throw std::invalid_argument("Every value must be a number.");
        return "OK " + r.text;
    }
    throw std::invalid_argument("UNKNOWN_COMMAND " + cmd);
}

}  // namespace

int main(int argc, char** argv) {
    if (argc > 1) {
        std::string joined;
        for (int i = 1; i < argc; ++i) {
            if (i > 1) joined += " ";
            joined += argv[i];
        }
        try {
            const std::string out = run(joined);
            if (!out.empty()) std::cout << out << "\n";
        } catch (const std::exception& error) {
            std::cout << "ERROR " << error.what() << "\n";
        }
        return 0;
    }
    std::string line;
    while (std::getline(std::cin, line)) {
        if (line.find_first_not_of(" \t\r\n") == std::string::npos) continue;
        try {
            const std::string out = run(line);
            if (!out.empty()) std::cout << out << "\n";
        } catch (const std::exception& error) {
            std::cout << "ERROR " << error.what() << "\n";
        }
    }
    return 0;
}
