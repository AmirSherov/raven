// SAT-level math item templates. Every skill has a pool of templates per difficulty level; numbers are
// drawn from a seeded RNG and every answer is computed, never typed by hand.
//
// A template is (rng, ctx) => {
//   prompt, explanation,
//   ans,              number, or a string (fractions like '7/3' in ASCII, or text for choice-only items)
//   wrong: [...],     distractors built from typical mistakes (at least 3 distinct for text answers)
//   mcq?: true        choice-only item (text or expression answers)
//   spr?: true        student-produced response only
//   table?: {...}     optional data table
// }
import { NAMES, CITIES, STORES } from './contexts';

import { MINUS, gcd, lcm, round4, num, fracA, fracD, sgn, par, SUP, tm, poly, piF, isInt, money, comma, TRIPLES } from './math-util';
import { expansion } from './math-expansion';
import { EXTRA } from './math-extra';

// ---------------------------------------------------------------------------------------------
// Algebra: linear equations in one variable
// ---------------------------------------------------------------------------------------------
const LIN_EQ = {
  e: [
    (r) => {
      const x = r.nonzero(-9, 12), a = r.int(4, 9), c = r.int(1, a - 2), b = r.nonzero(-15, 15), d = (a - c) * x + b;
      return {
        prompt: `${poly([a, b])} = ${poly([c, d])}\n\nWhat value of x is the solution to the given equation?`,
        explanation: `Subtract ${poly([c, 0])} from both sides: ${poly([a - c, b])} = ${num(d)}. Subtract ${par(b)}: ${poly([a - c, 0])} = ${num(d - b)}. Divide by ${a - c}: x = ${num(x)}.`,
        ans: x, wrong: [-x, d - b, (d + b) / (a - c)],
      };
    },
    (r, c) => {
      const f = r.int(3, 12) * 5, rate = r.int(4, 12) * 5, h = r.int(2, 9), T = f + rate * h;
      return {
        prompt: `${c.who} rents a kayak. The rental company charges a one-time fee of ${money(f)} plus ${money(rate)} per hour. ${c.who} paid a total of ${money(T)}. For how many hours was the kayak rented?`,
        explanation: `${f} + ${rate}h = ${T}, so ${rate}h = ${T - f} and h = ${h}.`,
        ans: h, wrong: [Math.floor(T / rate), h + 1, h + 2],
      };
    },
    (r) => {
      const x = r.int(-6, 9), a = r.int(2, 6), b = r.nonzero(-7, 7), k = r.int(2, 5), rhs = k * (a * x + b);
      return {
        prompt: `${k}(${poly([a, b])}) = ${num(rhs)}\n\nWhat is the solution to the given equation?`,
        explanation: `Divide both sides by ${k}: ${poly([a, b])} = ${num(rhs / k)}. Then ${poly([a, 0])} = ${num(rhs / k - b)}, so x = ${num(x)}.`,
        ans: x, wrong: [(rhs - b) / (k * a), x + b, -x],
      };
    },
  ],
  m: [
    (r) => {
      const opts = [2, 3, 4, 5, 6, 8];
      const a = r.pick(opts); let c = r.pick(opts); while (c === a) c = r.pick(opts);
      const L = lcm(a, c), x = L * r.nonzero(-3, 3), b = r.nonzero(-9, 9), d = x / a + b - x / c;
      if (d === 0) return null;
      return {
        prompt: `x/${a} ${sgn(b)} = x/${c} ${sgn(d)}\n\nWhat value of x satisfies the equation above?`,
        explanation: `Multiply both sides by ${L}: ${poly([L / a, L * b])} = ${poly([L / c, L * d])}. Collect terms: ${poly([L / a - L / c, 0])} = ${num(L * (d - b))}, so x = ${num(x)}.`,
        ans: x, wrong: [x / L, (d - b) * (a + c), -x],
      };
    },
    (r) => {
      const x = r.int(-5, 9), a = r.int(2, 7), b = r.nonzero(-12, 12), cst = a * x + b, k = r.int(2, 4), m = r.nonzero(-9, 9);
      const ans = k * (cst - b) + m;
      return {
        prompt: `If ${poly([a, b])} = ${num(cst)}, what is the value of ${poly([k * a, m])}?`,
        explanation: `You do not need x itself. From the equation, ${poly([a, 0])} = ${num(cst - b)}. Since ${poly([k * a, 0])} = ${k}(${poly([a, 0])}) = ${num(k * (cst - b))}, the expression equals ${num(k * (cst - b))} ${sgn(m)} = ${num(ans)}.`,
        ans, wrong: [x, k * cst + m, k * (cst - b)],
      };
    },
    (r) => {
      const m = r.int(2, 6), p = r.int(1, 5), q = r.nonzero(-9, 9), s = r.nonzero(-6, 6), R = m * p + s;
      const v = r.int(0, 2);
      const right = v === 0 ? poly([R, m * q]) : v === 1 ? poly([R, m * q + r.nonzero(-5, 5)]) : poly([R + r.nonzero(-3, 3) || R + 1, m * q]);
      const ansText = ['Infinitely many', 'Zero', 'Exactly one'][v];
      return {
        prompt: `${m}(${poly([p, q])}) ${s < 0 ? MINUS : '+'} ${Math.abs(s) === 1 ? '' : Math.abs(s)}x = ${right}\n\nHow many solutions does the given equation have?`,
        explanation: `The left side simplifies to ${poly([R, m * q])}. ${v === 0 ? 'Both sides are identical, so every value of x works: infinitely many solutions.' : v === 1 ? 'The x-terms are equal but the constants differ, so the equation reduces to a false statement: zero solutions.' : 'The x-coefficients differ, so exactly one value of x makes the sides equal.'}`,
        ans: ansText, wrong: ['Infinitely many', 'Zero', 'Exactly one', 'Exactly two'].filter((t) => t !== ansText), mcq: true,
      };
    },
    (r, c) => {
      const p = r.int(8, 20), q = p + r.int(3, 9), t = r.int(4, 14), a = r.int(20, 80), b = a + (q - p) * t;
      // Plan A: b upfront + p per month; Plan B: a upfront + q per month
      return {
        prompt: `Gym A charges a ${money(b)} sign-up fee and ${money(p)} per month. Gym B charges a ${money(a)} sign-up fee and ${money(q)} per month. After how many months will the total amount paid to the two gyms be the same?`,
        explanation: `${b} + ${p}m = ${a} + ${q}m gives ${b - a} = ${q - p}m, so m = ${t}.`,
        ans: t, wrong: [Math.round((a + b) / (p + q)), t + 1, (b - a) / p],
      };
    },
  ],
  h: [
    (r) => {
      const a = r.int(2, 7), K = r.nonzero(-6, 8), b = r.nonzero(-9, 9), d = r.nonzero(-20, 20);
      if (d === -a * b) return null;
      return {
        prompt: `${a}(kx ${sgn(-b)}) = ${poly([a * K, d])}\n\nIn the given equation, k is a constant. If the equation has no solution, what is the value of k?`,
        explanation: `Distribute: ${a}kx ${sgn(-a * b)} = ${poly([a * K, d])}. A linear equation has no solution when the x-coefficients are equal but the constants are not. ${a}k = ${a * K} gives k = ${num(K)}, and ${num(-a * b)} ≠ ${num(d)}, so the equation has no solution.`,
        ans: K, wrong: [a * K, -K, K + b],
      };
    },
    (r) => {
      const m = r.int(2, 6), a = r.int(2, 6), t = r.nonzero(-8, 8), s = r.nonzero(-9, 9), R = m * a + s;
      if (R === 0) return null;
      const b = m * t;
      return {
        prompt: `${m}(ax ${sgn(t)}) ${s < 0 ? MINUS : '+'} ${Math.abs(s) === 1 ? '' : Math.abs(s)}x = ${R === 1 ? '' : R === -1 ? MINUS : num(R)}x + b\n\nIn the given equation, a and b are constants. If the equation has infinitely many solutions, what is the value of a + b?`,
        explanation: `The left side is ${m}ax ${sgn(m * t)} ${s < 0 ? MINUS : '+'} ${Math.abs(s)}x = (${m}a ${sgn(s)})x ${sgn(m * t)}. For infinitely many solutions both sides must be identical: ${m}a ${sgn(s)} = ${num(R)}, so a = ${a}, and b = ${num(b)}. Therefore a + b = ${num(a + b)}.`,
        ans: a + b, wrong: [a + t, R + b, a - b],
      };
    },
    (r) => {
      const a = r.int(1, 6), b = r.nonzero(-9, 9), mm = r.int(2, 7), c = r.int(1, 5), d = r.nonzero(-9, 9), n = r.int(2, 7);
      if (mm === n || n * a === mm * c) return null;
      const N = mm * d - n * b, D = n * a - mm * c;
      if (N % D === 0) return null;
      return {
        prompt: `(${poly([a, b])})/${mm} = (${poly([c, d])})/${n}\n\nWhat value of x is the solution to the given equation?`,
        explanation: `Cross-multiply: ${n}(${poly([a, b])}) = ${mm}(${poly([c, d])}), so ${poly([n * a, n * b])} = ${poly([mm * c, mm * d])}. Then ${poly([D, 0])} = ${num(N)}, and x = ${fracD(N, D)}.`,
        ans: fracA(N, D), wrong: [fracA(mm * d + n * b, D), fracA(N, mm * a - n * c || 1), fracA(-N, D)], spr: r.next() < 0.7,
      };
    },
    (r, c) => {
      const hrs = r.int(3, 8), extra = r.int(2, 6), base = r.int(12, 20), ot = base * 1.5, pay = base * hrs * 5 + ot * extra;
      return {
        prompt: `${c.who} earns ${money(base)} per hour for the first ${hrs * 5} hours worked in a week and 1.5 times that rate for every hour beyond ${hrs * 5}. Last week ${c.who} earned ${money(pay)}. How many hours did ${c.who} work last week?`,
        explanation: `The first ${hrs * 5} hours pay ${base} × ${hrs * 5} = ${base * hrs * 5}. The remaining ${num(pay - base * hrs * 5)} dollars were earned at ${num(ot)} per hour: ${num(pay - base * hrs * 5)} / ${num(ot)} = ${extra} hours. Total: ${hrs * 5 + extra} hours.`,
        ans: hrs * 5 + extra, wrong: [round4(pay / base), extra, hrs * 5 + Math.round((pay - base * hrs * 5) / base)],
      };
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// Algebra: linear functions
// ---------------------------------------------------------------------------------------------
const LIN_CTX = [
  { f: 'W', v: 't', what: 'the number of gallons of water remaining in a tank t minutes after it began draining', sign: -1, unitRate: 'gallons each minute', start: 'the tank held', unit: 'gallons', s: [30, 90, 10], rt: [5, 25] },
  { f: 'h', v: 't', what: 'the height, in centimeters, of a candle t hours after it was lit', sign: -1, unitRate: 'centimeters each hour', start: 'the candle was', unit: 'centimeters tall', s: [18, 40, 1], rt: [2, 4] },
  { f: 'S', v: 'w', what: 'the amount of money, in dollars, in a savings account w weeks after it was opened', sign: 1, unitRate: 'dollars each week', start: 'the account contained', unit: 'dollars', s: [10, 60, 10], rt: [15, 60] },
  { f: 'L', v: 'd', what: 'the length, in millimeters, of a plant seedling d days after it was first measured', sign: 1, unitRate: 'millimeters each day', start: 'the seedling was', unit: 'millimeters long', s: [12, 40, 1], rt: [2, 9] },
];
const LIN_FN = {
  e: [
    (r) => {
      const m = r.nonzero(-6, 8), b = r.int(-10, 15), k = r.nonzero(-5, 9), v = m * k + b;
      return {
        prompt: `The function f is defined by f(x) = ${poly([m, b])}. What is the value of f(${num(k)})?`,
        explanation: `f(${num(k)}) = ${num(m)}(${num(k)}) ${sgn(b)} = ${num(v)}.`,
        ans: v, wrong: [m * k - b, m + k + b, m * (k + b)],
      };
    },
    (r) => {
      const m = r.nonzero(-4, 6), b = r.int(-9, 9), xs = [1, 3, 5, 7];
      const table = { headers: ['x', 'f(x)'], rows: xs.map((x) => [x, m * x + b]) };
      return {
        prompt: 'The table shows four values of x and their corresponding values of f(x), where f is a linear function. Which equation defines f?',
        table,
        explanation: `Each time x increases by 2, f(x) changes by ${num(2 * m)}, so the slope is ${num(2 * m)}/2 = ${num(m)}. Using (1, ${num(m + b)}): ${num(m + b)} = ${num(m)}(1) + b, so b = ${num(b)}. f(x) = ${poly([m, b])}.`,
        ans: `f(x) = ${poly([m, b])}`,
        wrong: [`f(x) = ${poly([2 * m, b])}`, `f(x) = ${poly([m, m + b])}`, `f(x) = ${poly([b || 1, m])}`, `f(x) = ${poly([-m, b])}`], mcq: true,
      };
    },
  ],
  m: [
    (r) => {
      const m = r.nonzero(-5, 6), b = r.int(-12, 12), x1 = r.int(-4, 2), x2 = x1 + r.int(2, 5), x3 = x2 + r.int(1, 6);
      return {
        prompt: `For the linear function f, f(${num(x1)}) = ${num(m * x1 + b)} and f(${num(x2)}) = ${num(m * x2 + b)}. What is the value of f(${num(x3)})?`,
        explanation: `Slope = (${num(m * x2 + b)} − ${par(m * x1 + b)}) / (${num(x2)} − ${par(x1)}) = ${num(m)}. Then f(${num(x3)}) = f(${num(x2)}) + ${num(m)}(${x3 - x2}) = ${num(m * x3 + b)}.`,
        ans: m * x3 + b, wrong: [m * x3, m * (x3 - x2), m * x3 + b + m],
      };
    },
    (r) => {
      const ctx = r.pick(LIN_CTX), rate = r.int(ctx.rt[0], ctx.rt[1]), start = r.int(ctx.s[0], ctx.s[1]) * ctx.s[2];
      if (rate === start) return null;
      const askRate = r.next() < 0.5;
      const formula = `${ctx.f}(${ctx.v}) = ${start} ${ctx.sign < 0 ? MINUS : '+'} ${rate}${ctx.v}`;
      const rateText = `${ctx.sign < 0 ? 'Decreases' : 'Increases'} by ${rate} ${ctx.unitRate}.`;
      const startText = `When the measurements began, ${ctx.start} ${start} ${ctx.unit}.`;
      return {
        prompt: `The function ${formula} models ${ctx.what}. What is the best interpretation of ${askRate ? rate : start} in this context?`,
        explanation: `In a linear model, the coefficient of ${ctx.v} is the rate of change and the constant term is the value when ${ctx.v} = 0. ${askRate ? `So ${rate} is the amount the quantity ${ctx.sign < 0 ? 'decreases' : 'increases'} per unit of ${ctx.v}.` : `So ${start} is the starting value.`}`,
        ans: askRate ? `The quantity ${rateText.charAt(0).toLowerCase() + rateText.slice(1)}` : startText,
        wrong: askRate
          ? [startText.replace(String(start), String(rate)), `The quantity will reach 0 after ${rate} units of ${ctx.v}.`, `The quantity ${ctx.sign < 0 ? 'decreases' : 'increases'} by ${rate}% per unit of ${ctx.v}.`]
          : [`The quantity ${rateText.charAt(0).toLowerCase() + rateText.slice(1)}`.replace(String(rate), String(start)), `The greatest possible value of the quantity is ${start + rate} ${ctx.unit.split(' ')[0]}.`, `It takes ${start} units of ${ctx.v} for the quantity to ${ctx.sign < 0 ? 'reach 0' : 'double'}.`],
        mcq: true,
      };
    },
    (r) => {
      const x1 = r.int(-6, 2), dx = r.pick([2, 3, 4, 5]), dy = r.nonzero(-9, 9), y1 = r.int(-8, 8);
      if (gcd(dx, dy) !== 1) return null;
      const x2 = x1 + dx, y2 = y1 + dy;
      const bN = y1 * dx - dy * x1; // b = y1 - (dy/dx) x1
      return {
        prompt: `In the xy-plane, a line passes through the points (${num(x1)}, ${num(y1)}) and (${num(x2)}, ${num(y2)}). What is the y-coordinate of the y-intercept of the line?`,
        explanation: `Slope = ${num(dy)}/${dx}. Using y = mx + b with (${num(x1)}, ${num(y1)}): b = ${num(y1)} − (${fracD(dy, dx)})(${num(x1)}) = ${fracD(bN, dx)}.`,
        ans: fracA(bN, dx), wrong: [fracA(y1 * dx + dy * x1, dx), fracA(dy, dx), fracA(y2, 1)],
      };
    },
  ],
  h: [
    (r) => {
      const A = r.int(1, 7), B = r.int(2, 9), C = r.int(-20, 30), p = r.int(-6, 6), q = r.int(-8, 8);
      if (A === B || gcd(A, B) !== 1) return null;
      return {
        prompt: `Line ℓ in the xy-plane is defined by ${poly([A, 0])} + ${B}y = ${num(C)}. Line k is perpendicular to line ℓ and passes through the point (${num(p)}, ${num(q)}). What is the y-coordinate of the y-intercept of line k?`,
        explanation: `Solving for y, line ℓ has slope ${fracD(-A, B)}. Perpendicular slopes are negative reciprocals, so line k has slope ${fracD(B, A)}. Then b = ${num(q)} − (${fracD(B, A)})(${num(p)}) = ${fracD(q * A - B * p, A)}.`,
        ans: fracA(q * A - B * p, A), wrong: [fracA(q * B + A * p, B), fracA(q * A + B * p, A), fracA(C, B)],
      };
    },
    (r) => {
      const s = r.pick([2, 3, 4]), slope = r.nonzero(-4, 5), d = slope * s, b = r.int(-10, 10), n = r.int(5, 12);
      return {
        prompt: `For the linear function f, f(0) = ${num(b)} and f(x + ${s}) = f(x) ${sgn(d)} for all values of x. What is the value of f(${n})?`,
        explanation: `Increasing x by ${s} changes f(x) by ${num(d)}, so the slope is ${num(d)}/${s} = ${num(slope)}. With f(0) = ${num(b)}, f(x) = ${poly([slope, b])} and f(${n}) = ${num(slope * n + b)}.`,
        ans: slope * n + b, wrong: [d * n + b, slope * n, b + d],
      };
    },
    (r) => {
      const m = r.nonzero(-5, 5), b = r.int(-10, 10), k = r.int(2, 9), h = r.int(1, 6);
      const ans = b - k - m * h;
      return {
        prompt: `The graph of y = ${poly([m, b])} in the xy-plane is translated ${k} units down and ${h} units to the right. What is the y-coordinate of the y-intercept of the resulting graph?`,
        explanation: `Shifting right ${h} replaces x with (x − ${h}); shifting down ${k} subtracts ${k}: y = ${num(m)}(x − ${h}) ${sgn(b)} − ${k} = ${poly([m, ans])}. The y-intercept is ${num(ans)}.`,
        ans, wrong: [b - k + m * h, b + k - m * h, b - k],
      };
    },
    (r) => {
      const s2 = r.pick([1, 3, 5, 7]), d1 = r.pick([2, 4, 6]), span = r.pick([4, 6, 8]), base = r.int(3, 12);
      const s = s2 / 2, h1 = base + s * d1, d2 = d1 + span, h2 = base + s * d2;
      return {
        prompt: `A botanist models the height of a plant as a linear function of time. The plant was ${num(h1)} centimeters tall ${d1} days after it was planted and ${num(h2)} centimeters tall ${d2} days after it was planted. According to the model, what was the height of the plant, in centimeters, when it was planted?`,
        explanation: `The growth rate is (${num(h2)} − ${num(h1)}) / (${d2} − ${d1}) = ${num(s)} cm per day. Working back ${d1} days from day ${d1}: ${num(h1)} − ${num(s)}(${d1}) = ${num(base)}.`,
        ans: base, wrong: [h1 - s, h1 - d1, round4(h1 - (h2 - h1))],
      };
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// Algebra: systems of two linear equations
// ---------------------------------------------------------------------------------------------
const SYSTEMS = {
  e: [
    (r) => {
      const x = r.int(-6, 9), y = r.int(-6, 9), a = r.int(1, 5), b = r.nonzero(-4, 4), c = r.int(1, 5), e = r.nonzero(-4, 4);
      if (a * e - b * c === 0) return null;
      return {
        prompt: `${poly([a, 0])} ${b < 0 ? MINUS : '+'} ${Math.abs(b) === 1 ? '' : Math.abs(b)}y = ${num(a * x + b * y)}\n${poly([c, 0])} ${e < 0 ? MINUS : '+'} ${Math.abs(e) === 1 ? '' : Math.abs(e)}y = ${num(c * x + e * y)}\n\nThe solution to the given system of equations is (x, y). What is the value of x?`,
        explanation: `Eliminate y (or substitute) to get x = ${num(x)}; then y = ${num(y)}. Check in both equations.`,
        ans: x, wrong: [y, x - y, x + y],
      };
    },
    (r, c) => {
      const pa = r.int(9, 16), pc = r.int(4, pa - 2), na = r.int(20, 90), nc = r.int(20, 90), n = na + nc, R = pa * na + pc * nc;
      return {
        prompt: `A theater sold ${n} tickets for a single performance. Adult tickets cost ${money(pa)} each and student tickets cost ${money(pc)} each. If ticket sales totaled ${money(R)}, how many adult tickets were sold?`,
        explanation: `Let a + s = ${n} and ${pa}a + ${pc}s = ${R}. Substitute s = ${n} − a: ${pa}a + ${pc}(${n} − a) = ${R}, so ${pa - pc}a = ${R - pc * n} and a = ${na}.`,
        ans: na, wrong: [nc, Math.round(R / pa), Math.round(n / 2)],
      };
    },
  ],
  m: [
    (r) => {
      const p = r.int(1, 4), q = r.nonzero(-3, 4), k = r.int(2, 4), a = r.int(1, 7), b = r.nonzero(-6, 6);
      const c = k * p - a, d = k * q - b, x = r.int(-5, 8), y = r.int(-5, 8);
      if (c === 0 || d === 0 || a * d - b * c === 0) return null;
      const r1 = a * x + b * y, r2 = c * x + d * y;
      const target = poly([p, 0]) + ` ${q < 0 ? MINUS : '+'} ${Math.abs(q) === 1 ? '' : Math.abs(q)}y`;
      const line = (u, v, w) => `${poly([u, 0])} ${v < 0 ? MINUS : '+'} ${Math.abs(v) === 1 ? '' : Math.abs(v)}y = ${num(w)}`;
      return {
        prompt: `${line(a, b, r1)}\n${line(c, d, r2)}\n\nIf (x, y) is the solution to the given system, what is the value of ${target}?`,
        explanation: `Add the equations: ${poly([a + c, 0])} ${tm(b + d, 'y')} = ${num(r1 + r2)}. The left side is ${k}(${target}), so ${target} = ${num(r1 + r2)}/${k} = ${num(p * x + q * y)}. (Solving fully gives x = ${num(x)}, y = ${num(y)}.)`,
        ans: p * x + q * y, wrong: [r1 + r2, x + y, r1 - r2],
      };
    },
    (r) => {
      const a = r.int(1, 6), b = r.nonzero(-6, 6), c1 = r.int(-12, 12), m = r.int(2, 4), v = r.int(0, 2);
      const second = v === 0 ? [m * a, m * b, m * c1] : v === 1 ? [m * a, m * b, m * c1 + r.nonzero(-5, 5)] : [m * a + 1, m * b, m * c1];
      const line = ([u, w, z]) => `${poly([u, 0])} ${w < 0 ? MINUS : '+'} ${Math.abs(w) === 1 ? '' : Math.abs(w)}y = ${num(z)}`;
      const ansText = ['Infinitely many', 'Zero', 'Exactly one'][v];
      return {
        prompt: `${line([a, b, c1])}\n${line(second)}\n\nHow many solutions does the given system of equations have?`,
        explanation: v === 0 ? `The second equation is ${m} times the first, so both describe the same line: infinitely many solutions.`
          : v === 1 ? `The left side of the second equation is ${m} times the first, but the right side is not. The lines are parallel and distinct, so there are zero solutions.`
            : 'The ratio of the x-coefficients differs from the ratio of the y-coefficients, so the lines have different slopes and intersect at exactly one point.',
        ans: ansText, wrong: ['Infinitely many', 'Zero', 'Exactly one', 'Exactly two'].filter((t) => t !== ansText), mcq: true,
      };
    },
    (r) => {
      const x0 = r.int(-4, 6), y0 = r.nonzero(-5, 6), P = r.int(2, 6), a = r.nonzero(-5, 6), b = r.nonzero(-5, 7), Q = r.int(2, 6);
      const R1 = P * x0 + a * y0, R2 = b * x0 - Q * y0;
      if (x0 === 0) return null;
      return {
        prompt: `${poly([P, 0])} + ay = ${num(R1)}\nbx − ${Q}y = ${num(R2)}\n\nIn the given system, a and b are constants. If (${num(x0)}, ${num(y0)}) is a solution to the system, what is the value of a + b?`,
        explanation: `Substitute the point. First equation: ${P}(${num(x0)}) + a(${num(y0)}) = ${num(R1)}, so a = ${num(a)}. Second: b(${num(x0)}) − ${Q}(${num(y0)}) = ${num(R2)}, so b = ${num(b)}. a + b = ${num(a + b)}.`,
        ans: a + b, wrong: [a - b, a * b, a + b + Q],
      };
    },
  ],
  h: [
    (r) => {
      const a = r.int(1, 6), b = r.nonzero(-5, 5), r1 = r.int(-10, 10), m = r.pick([2, 3, 4, -2, -3]), r2 = m * r1 + r.nonzero(-6, 6);
      return {
        prompt: `${poly([a, 0])} ${b < 0 ? MINUS : '+'} ${Math.abs(b) === 1 ? '' : Math.abs(b)}y = ${num(r1)}\n${poly([m * a, 0])} + ky = ${num(r2)}\n\nIn the given system of equations, k is a constant. If the system has no solution, what is the value of k?`,
        explanation: `A system of two linear equations has no solution when the lines are parallel and distinct: the coefficients are proportional but the constants are not. The x-coefficient is multiplied by ${m}, so k = ${m}(${num(b)}) = ${num(m * b)}. Check: ${m}(${num(r1)}) = ${num(m * r1)} ≠ ${num(r2)}.`,
        ans: m * b, wrong: [b, -m * b, m * a],
      };
    },
    (r) => {
      const a = r.int(1, 6), b = r.nonzero(-7, 7), c1 = r.nonzero(-12, 12), m = r.int(2, 5);
      return {
        prompt: `${poly([a, 0])} ${b < 0 ? MINUS : '+'} ${Math.abs(b) === 1 ? '' : Math.abs(b)}y = ${num(c1)}\npx + qy = ${num(m * c1)}\n\nIn the given system, p and q are constants. If the system has infinitely many solutions, what is the value of p + q?`,
        explanation: `Infinitely many solutions means the second equation is a multiple of the first. Since ${num(m * c1)} = ${m}(${num(c1)}), p = ${m * a} and q = ${num(m * b)}, so p + q = ${num(m * (a + b))}.`,
        ans: m * (a + b), wrong: [a + b, m * a, m * (a - b)],
      };
    },
    (r) => {
      const p1 = r.pick([10, 15, 20, 25]), p2 = r.pick([40, 50, 60]), L = r.int(2, 9) * 10;
      const p = p1 + (p2 - p1) * r.pick([0.2, 0.25, 0.4, 0.5, 0.6, 0.75, 0.8]);
      const x = L * (p2 - p) / (p2 - p1);
      if (!isInt(x) || !isInt(p)) return null;
      return {
        prompt: `A chemist mixes a ${p1}% acid solution with a ${p2}% acid solution to make ${L} liters of a ${num(p)}% acid solution. How many liters of the ${p1}% solution does the chemist use?`,
        explanation: `Let x be liters of ${p1}% solution, so ${L} − x liters are ${p2}%. Acid: ${p1 / 100}x + ${p2 / 100}(${L} − x) = ${round4(p / 100)}(${L}). Then ${round4(p2 * L / 100)} − ${round4((p2 - p1) / 100)}x = ${round4(p * L / 100)}, so x = ${num(x)}.`,
        ans: x, wrong: [L - x, L / 2, round4(L * (p - p1) / (p2 - p1) + 1)],
      };
    },
    (r) => {
      const k = r.int(2, 6), c = k * k, mult = r.pick([1, 2]);
      return {
        prompt: `y = ${mult === 1 ? '' : mult}x² + c\ny = ${2 * k * mult}x\n\nIn the given system of equations, c is a positive constant. If the system has exactly one distinct real solution, what is the value of c?`,
        explanation: `Set the expressions equal: ${poly([mult, -2 * k * mult, 0])} + c = 0. There is exactly one solution when the discriminant is 0: (${2 * k * mult})² − 4(${mult})c = 0, so c = ${num(4 * k * k * mult * mult)}/${4 * mult} = ${num(c * mult)}.`,
        ans: c * mult, wrong: [2 * k * mult, k, 4 * k * k * mult],
      };
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// Algebra: linear inequalities
// ---------------------------------------------------------------------------------------------
const LIN_INEQ = {
  e: [
    (r) => {
      const a = r.int(2, 7), b = r.int(1, 20), ans = r.int(2, 12), c = b + a * ans + r.int(0, a - 1);
      return {
        prompt: `What is the greatest integer value of x that satisfies ${poly([a, b])} ≤ ${c}?`,
        explanation: `${poly([a, 0])} ≤ ${c - b}, so x ≤ ${fracD(c - b, a)}. The greatest integer is ${ans}.`,
        ans, wrong: [ans + 1, c - b, ans - 1],
      };
    },
    (r, c) => {
      const fee = r.int(2, 8) * 10, per = r.int(15, 40), budget = fee + per * r.int(5, 14) + r.int(0, per - 1);
      const ok = `${fee} + ${per}m ≤ ${budget}`;
      return {
        prompt: `A music school charges a one-time registration fee of ${money(fee)} and ${money(per)} per lesson. ${c.who} wants to spend no more than ${money(budget)} in total. Which inequality represents the possible numbers of lessons, m, that ${c.who} can take?`,
        explanation: `Total cost = fee + cost of lessons = ${fee} + ${per}m, and "no more than" means ≤ ${budget}.`,
        ans: ok, wrong: [`${per} + ${fee}m ≤ ${budget}`, `${fee} + ${per}m ≥ ${budget}`, `${per}(${fee} + m) ≤ ${budget}`], mcq: true,
      };
    },
  ],
  m: [
    (r) => {
      const v = r.nonzero(-6, 8), b = r.int(2, 6), c = r.int(1, 5), d = r.int(-12, 12), a = d + (b + c) * v;
      return {
        prompt: `${num(a)} − ${b}x > ${poly([c, d])}\n\nWhich inequality represents all solutions to the given inequality?`,
        explanation: `Move the x-terms to one side: ${num(a - d)} > ${b + c}x, so x < ${num(v)}. (If you divide by a negative coefficient instead, remember to reverse the inequality.)`,
        ans: `x < ${num(v)}`, wrong: [`x > ${num(v)}`, `x < ${num(-v)}`, `x > ${num(-v)}`], mcq: true,
      };
    },
    (r, c) => {
      const p1 = r.int(4, 9), p2 = r.int(10, 18), n1 = r.int(3, 9), B = r.int(10, 25) * 10;
      const ans = Math.floor((B - p1 * n1) / p2);
      if (ans < 2) return null;
      return {
        prompt: `${c.who} has at most ${money(B)} to spend on supplies at ${c.store}. ${c.who} buys ${n1} notebooks at ${money(p1)} each and wants to spend the rest on sketchbooks that cost ${money(p2)} each. What is the greatest number of sketchbooks ${c.who} can buy?`,
        explanation: `${p1}(${n1}) + ${p2}s ≤ ${B}, so ${p2}s ≤ ${B - p1 * n1} and s ≤ ${num((B - p1 * n1) / p2)}. Sketchbooks come in whole numbers, so the greatest is ${ans}.`,
        ans, wrong: [ans + 1, Math.floor(B / p2), Math.round((B - p1 * n1) / p1)],
      };
    },
    (r) => {
      const m1 = r.nonzero(-3, 3), b1 = r.int(-4, 4), m2 = r.nonzero(-3, 3), b2 = b1 + r.int(3, 8);
      if (m1 === m2) return null;
      const sat = (x, y) => y > m1 * x + b1 && y <= m2 * x + b2;
      const pts = [];
      for (let x = -4; x <= 4; x++) for (let y = -8; y <= 12; y++) pts.push([x, y]);
      const good = r.shuffle(pts.filter(([x, y]) => sat(x, y)));
      const bad = r.shuffle(pts.filter(([x, y]) => !sat(x, y) && Math.abs(y - m1 * x - b1) <= 3));
      if (!good.length || bad.length < 3) return null;
      const f = ([x, y]) => `(${num(x)}, ${num(y)})`;
      return {
        prompt: `y > ${poly([m1, b1])}\ny ≤ ${poly([m2, b2])}\n\nFor which of the following points (x, y) is the given system of inequalities satisfied?`,
        explanation: `Test each point in both inequalities. For ${f(good[0])}: ${num(good[0][1])} > ${num(m1 * good[0][0] + b1)} and ${num(good[0][1])} ≤ ${num(m2 * good[0][0] + b2)}, so both hold. Every other choice fails at least one inequality (watch the strict ">" on the first).`,
        ans: f(good[0]), wrong: bad.slice(0, 3).map(f), mcq: true,
      };
    },
  ],
  h: [
    (r) => {
      const p = r.int(-6, 0), q = p + r.int(4, 9), rr = r.int(-3, 3), s = rr + r.int(2, 6);
      const lo = p - s, hi = q - rr;
      const inside = r.int(lo + 1, hi - 1);
      return {
        prompt: `If ${num(p)} < x < ${num(q)} and ${num(rr)} < y < ${num(s)}, which of the following could be the value of x − y?`,
        explanation: `x − y is largest when x is near ${num(q)} and y near ${num(rr)}, and smallest when x is near ${num(p)} and y near ${num(s)}. So ${num(lo)} < x − y < ${num(hi)}. The endpoints themselves are not possible because the inequalities are strict. Only ${num(inside)} lies strictly inside the interval.`,
        ans: inside, wrong: [hi, lo, hi + 2, lo - 1],
      };
    },
    (r) => {
      const m1 = r.int(1, 4), m2 = r.nonzero(-3, -1), b2 = r.int(4, 12), x0 = r.int(1, 5), y0 = m2 * x0 + b2 + r.int(1, 4);
      const minB = y0 - m1 * x0;
      const opts = r.shuffle([minB - 1, minB - 3, minB - 5].map((v) => v)).slice(0, 3);
      const ans = minB + r.int(0, 4);
      return {
        prompt: `y ≤ ${poly([m1, 0])} + b\ny ≥ ${poly([m2, b2])}\n\nIn the given system of inequalities, b is a constant. If the point (${x0}, ${num(y0)}) is a solution to the system, which of the following could be the value of b?`,
        explanation: `The second inequality holds: ${num(y0)} ≥ ${num(m2 * x0 + b2)}. The first requires ${num(y0)} ≤ ${m1}(${x0}) + b, so b ≥ ${num(minB)}. Only ${num(ans)} satisfies this.`,
        ans, wrong: opts,
      };
    },
    (r, c) => {
      const cap = r.int(18, 30) * 100, driver = r.int(70, 95), crate = r.int(35, 60), nCr = r.int(10, 25), box = r.int(12, 25);
      const ans = Math.floor((cap - driver - crate * nCr) / box);
      if (ans < 5) return null;
      return {
        prompt: `A delivery van can safely carry at most ${comma(cap)} kilograms, including the driver. The driver weighs ${driver} kilograms. The van is already loaded with ${nCr} crates that weigh ${crate} kilograms each. If each box weighs ${box} kilograms, what is the maximum number of boxes that can be added?`,
        explanation: `${driver} + ${crate}(${nCr}) + ${box}b ≤ ${cap}, so ${box}b ≤ ${cap - driver - crate * nCr} and b ≤ ${num((cap - driver - crate * nCr) / box)}. The maximum whole number is ${ans}.`,
        ans, wrong: [ans + 1, Math.floor((cap - crate * nCr) / box), Math.floor(cap / box)],
      };
    },
    (r) => {
      const a = r.int(2, 5), lo = r.int(-8, 2), width = r.int(3, 6), hi = lo + width, b = r.int(-6, 6);
      // lo <= (x - b)/a < hi  ->  a*lo + b <= x < a*hi + b
      const L = a * lo + b, H = a * hi + b, count = H - L;
      return {
        prompt: `${num(lo)} ≤ (x ${sgn(-b)})/${a} < ${num(hi)}\n\nHow many integer values of x satisfy the given compound inequality?`,
        explanation: `Multiply all parts by ${a}: ${num(a * lo)} ≤ x ${sgn(-b)} < ${num(a * hi)}. Add ${par(b)}: ${num(L)} ≤ x < ${num(H)}. The integers from ${num(L)} to ${num(H - 1)} inclusive number ${count}.`,
        ans: count, wrong: [count + 1, width, count - 1],
      };
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// Advanced Math: nonlinear equations and quadratics
// ---------------------------------------------------------------------------------------------
const QUADRATIC = {
  e: [
    (r) => {
      const r1 = r.int(-9, 9), r2 = r.int(-9, 9);
      if (r1 === r2) return null;
      const big = Math.max(r1, r2);
      return {
        prompt: `What is the greater solution to the equation ${poly([1, -(r1 + r2), r1 * r2])} = 0?`,
        explanation: `Factor: (x ${sgn(-r1)})(x ${sgn(-r2)}) = 0, so x = ${num(r1)} or x = ${num(r2)}. The greater solution is ${num(big)}.`,
        ans: big, wrong: [-big, Math.min(r1, r2), r1 * r2],
      };
    },
    (r) => {
      const a = r.int(1, 5), h = r.nonzero(-7, 7), k = r.int(-12, 12), max = r.next() < 0.4;
      const A = max ? -a : a;
      return {
        prompt: `The function f is defined by f(x) = ${A === 1 ? '' : A === -1 ? MINUS : num(A)}(x ${sgn(-h)})² ${sgn(k)}. What is the ${max ? 'maximum' : 'minimum'} value of f?`,
        explanation: `In vertex form f(x) = a(x − h)² + k, the vertex is (h, k). Since a ${max ? '< 0, the parabola opens down' : '> 0, the parabola opens up'}, the ${max ? 'maximum' : 'minimum'} value is k = ${num(k)}, reached at x = ${num(h)}.`,
        ans: k, wrong: [h, -h, k + A],
      };
    },
  ],
  m: [
    (r) => {
      const p = r.int(2, 5), q = r.nonzero(-9, 9), s = r.nonzero(-8, 8);
      if (q % p === 0) return null;
      // (p x - q)(x - s) = p x² - (q + p s) x + q s
      return {
        prompt: `${poly([p, -(q + p * s), q * s])} = 0\n\nWhat is the sum of the solutions to the given equation?`,
        explanation: `Factor: (${poly([p, -q])})(x ${sgn(-s)}) = 0, so x = ${fracD(q, p)} or x = ${num(s)}. Their sum is ${fracD(q + p * s, p)}. (Shortcut: sum = −b/a = ${num(q + p * s)}/${p}.)`,
        ans: fracA(q + p * s, p), wrong: [fracA(q + p * s, 1), fracA(-(q + p * s), p), fracA(q * s, p)],
      };
    },
    (r) => {
      const r1 = r.int(-9, 9), r2 = r.int(-9, 9);
      if (r1 === r2) return null;
      return {
        prompt: `The function g is defined by g(x) = (x ${sgn(-r1)})(x ${sgn(-r2)}). In the xy-plane, the graph of y = g(x) is a parabola. What is the x-coordinate of the vertex of the parabola?`,
        explanation: `The zeros are x = ${num(r1)} and x = ${num(r2)}. A parabola is symmetric about its vertex, so the vertex lies halfway between the zeros: (${num(r1)} + ${par(r2)})/2 = ${fracD(r1 + r2, 2)}.`,
        ans: fracA(r1 + r2, 2), wrong: [fracA(-(r1 + r2), 2), fracA(r1 * r2, 1), fracA(r1 - r2, 2)],
      };
    },
    (r) => {
      const v = r.int(0, 2), a = r.int(1, 4);
      let b, c;
      if (v === 0) { b = r.nonzero(-9, 9); c = Math.floor((b * b) / (4 * a)) + r.int(1, 6); }
      else if (v === 1) { const h = r.nonzero(-5, 5); b = -2 * a * h; c = a * h * h; }
      else { b = r.nonzero(-11, 11); c = Math.floor((b * b) / (4 * a)) - r.int(1, 8); if (Number.isInteger(Math.sqrt(b * b - 4 * a * c))) return null; }
      const D = b * b - 4 * a * c;
      const ansText = ['Zero', 'Exactly one', 'Exactly two'][v];
      return {
        prompt: `${poly([a, b, c])} = 0\n\nHow many distinct real solutions does the given equation have?`,
        explanation: `The discriminant is b² − 4ac = (${num(b)})² − 4(${a})(${num(c)}) = ${num(D)}. ${D < 0 ? 'A negative discriminant means no real solutions.' : D === 0 ? 'A discriminant of 0 means exactly one real solution.' : 'A positive discriminant means two distinct real solutions.'}`,
        ans: ansText, wrong: ['Zero', 'Exactly one', 'Exactly two', 'Infinitely many'].filter((t) => t !== ansText), mcq: true,
      };
    },
  ],
  h: [
    (r) => {
      const a = r.int(2, 6), b = r.nonzero(-12, 12);
      if ((b * b) % (4 * a) === 0) return null;
      return {
        prompt: `${poly([a, b, 0])} + c = 0\n\nIn the given equation, c is a constant. The equation has exactly one real solution. What is the value of c?`,
        explanation: `Exactly one real solution means the discriminant is 0: (${num(b)})² − 4(${a})c = 0, so c = ${b * b}/${4 * a} = ${fracD(b * b, 4 * a)}.`,
        ans: fracA(b * b, 4 * a), wrong: [fracA(b * b, 2 * a), fracA(b, 2 * a), fracA(-b * b, 4 * a)],
      };
    },
    (r) => {
      const b = r.nonzero(-8, 8), m = r.nonzero(-6, 6), c = r.int(-10, 10);
      if ((b - m) % 2 !== 0 || b === m) return null;
      const k = c - ((b - m) * (b - m)) / 4;
      return {
        prompt: `y = ${poly([1, b, c])}\ny = ${poly([m, 0])} + k\n\nIn the given system of equations, k is a constant. The system has exactly one distinct real solution. What is the value of k?`,
        explanation: `Setting the right sides equal gives x² ${tm(b - m, 'x')} ${sgn(c)} − k = 0. Exactly one solution requires a zero discriminant: (${num(b - m)})² − 4(${num(c)} − k) = 0, so ${num(c)} − k = ${num(((b - m) * (b - m)) / 4)} and k = ${num(k)}.`,
        ans: k, wrong: [c + ((b - m) * (b - m)) / 4, c, -k],
      };
    },
    (r) => {
      const d = r.int(2, 9);
      return {
        prompt: `x² − 2px + p² − ${d * d} = 0\n\nIn the given equation, p is a constant. What is the positive difference between the two solutions of the equation?`,
        explanation: `The left side is (x − p)² − ${d * d}. So (x − p)² = ${d * d}, giving x = p + ${d} and x = p − ${d}. The difference is ${2 * d}, no matter what p is.`,
        ans: 2 * d, wrong: [d, d * d, 4 * d],
      };
    },
    (r) => {
      const b = r.int(1, 6), x0 = b + r.int(2, 6), x1 = 2 * b + 1 - x0, a = b * b - x0 * x1;
      if (x1 >= b || a <= 0 || x1 === x0) return null;
      return {
        prompt: `√(x ${sgn(a)}) = x ${sgn(-b)}\n\nWhat is the solution to the given equation?`,
        explanation: `Square both sides: x ${sgn(a)} = x² − ${2 * b}x + ${b * b}, so x² − ${2 * b + 1}x + ${b * b - a} = 0, which factors as (x − ${x0})(x ${sgn(-x1)}) = 0. Check: x = ${num(x1)} makes the right side ${num(x1 - b)}, which is negative, so it is extraneous. Only x = ${x0} works.`,
        ans: x0, wrong: [x1, x0 + x1, b], mcq: true,
      };
    },
    (r) => {
      const k = r.int(2, 6), v = 16 * k, h0 = r.int(2, 30) * 2, max = h0 + 4 * k * k;
      return {
        prompt: `A ball is launched upward from a platform. Its height above the ground, in feet, t seconds after launch is modeled by h(t) = −16t² + ${v}t + ${h0}. What is the maximum height, in feet, that the ball reaches?`,
        explanation: `The vertex occurs at t = −b/(2a) = ${v}/32 = ${num(v / 32)}. Then h(${num(v / 32)}) = −16(${num((v / 32) ** 2)}) + ${v}(${num(v / 32)}) + ${h0} = ${max}.`,
        ans: max, wrong: [v / 32, h0 + v, max - h0],
      };
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// Advanced Math: exponential functions
// ---------------------------------------------------------------------------------------------
const EXPONENTIAL = {
  e: [
    (r, c) => {
      const grow = r.next() < 0.6, pct = r.pick([2, 3, 4, 5, 6, 8, 12, 15]), p0 = r.int(2, 9) * 1000;
      const b = grow ? 1 + pct / 100 : 1 - pct / 100;
      return {
        prompt: `The population of a town near ${c.city} can be modeled by P(t) = ${comma(p0)}(${b})^t, where t is the number of years since 2020. Which statement best describes how the population changes?`,
        explanation: `A growth factor of ${b} means each year's value is ${round4(b * 100)}% of the previous year's: a ${pct}% ${grow ? 'increase' : 'decrease'} each year.`,
        ans: `It ${grow ? 'increases' : 'decreases'} by ${pct}% each year.`,
        wrong: [`It ${grow ? 'increases' : 'decreases'} by ${round4(p0 * pct / 100)} people each year.`, `It ${grow ? 'increases' : 'decreases'} by ${b}% each year.`, `It ${grow ? 'decreases' : 'increases'} by ${pct}% each year.`], mcq: true,
      };
    },
    (r) => {
      const a = r.int(2, 9), b = r.pick([2, 3, 4]), t = r.int(2, 4);
      return {
        prompt: `The function f is defined by f(x) = ${a}(${b})^x. What is the value of f(${t})?`,
        explanation: `f(${t}) = ${a} · ${b}^${t} = ${a} · ${b ** t} = ${a * b ** t}.`,
        ans: a * b ** t, wrong: [(a * b) ** t, a * b * t, a + b ** t],
      };
    },
  ],
  m: [
    (r) => {
      const d = r.pick([3, 4, 5, 6, 10]), n = r.int(2, 4), p0 = r.int(2, 9) * 100, t = d * n;
      return {
        prompt: `A colony of bacteria contains ${comma(p0)} cells and doubles in size every ${d} hours. How many cells will the colony contain ${t} hours from now?`,
        explanation: `${t} hours is ${t}/${d} = ${n} doubling periods. ${comma(p0)} · 2^${n} = ${comma(p0 * 2 ** n)}.`,
        ans: p0 * 2 ** n, wrong: [p0 * 2 * n, p0 * 2 ** (n + 1), p0 + p0 * n],
      };
    },
    (r) => {
      const [sq, root] = r.pick([[1.21, 1.1], [1.44, 1.2], [0.81, 0.9], [1.69, 1.3], [0.64, 0.8], [0.49, 0.7]]);
      const a = r.int(2, 9) * 100;
      return {
        prompt: `The function f(t) = ${a}(${sq})^t models a quantity t years after it was first measured. Which of the following equivalent forms of f shows the factor by which the quantity changes every half-year?`,
        explanation: `${sq} = (${root})², so (${sq})^t = (${root})^(2t). Every half-year, 2t increases by 1, so the quantity is multiplied by ${root}.`,
        ans: `f(t) = ${a}(${root})^(2t)`, wrong: [`f(t) = ${a}(${root})^(t/2)`, `f(t) = ${a}(${round4(sq / 2)})^(2t)`, `f(t) = ${a}(${round4(sq * sq)})^(t/2)`], mcq: true,
      };
    },
    (r) => {
      const a = r.int(2, 9), b = r.pick([2, 3, 4, 5]);
      const table = { headers: ['x', 'f(x)'], rows: [0, 1, 2, 3].map((x) => [x, a * b ** x]) };
      return {
        prompt: 'The table shows some values of x and f(x) for the function f. Which equation could define f?',
        table,
        explanation: `f(0) = ${a}, and each time x increases by 1, f(x) is multiplied by ${b}. So f(x) = ${a}(${b})^x.`,
        ans: `f(x) = ${a}(${b})^x`, wrong: [`f(x) = ${b}(${a})^x`, `f(x) = ${a * b}x + ${a}`, `f(x) = ${a}x^${b}`], mcq: true,
      };
    },
  ],
  h: [
    (r) => {
      const c = r.int(2, 9), b = r.pick([2, 3, 4]);
      return {
        prompt: `For the function f, f(x) = a(b)^x, where a and b are positive constants. If f(0) = ${c} and f(2) = ${c * b * b}, what is the value of f(3)?`,
        explanation: `f(0) = a = ${c}. Then f(2) = ${c}b² = ${c * b * b}, so b² = ${b * b} and b = ${b} (b is positive). f(3) = ${c} · ${b}³ = ${c * b ** 3}.`,
        ans: c * b ** 3, wrong: [c * b * b * 2, c * b * 3, c * b * b + c * b],
      };
    },
    (r) => {
      const pct = r.pick([10, 15, 20, 25, 30]), k = r.pick([2, 3, 4, 5, 6]), p0 = r.int(3, 15) * 1000;
      return {
        prompt: `The value V, in dollars, of a machine t years after it was purchased is modeled by V(t) = ${comma(p0)}(${round4(1 - pct / 100)})^(t/${k}). Which statement is the best interpretation of the model?`,
        explanation: `The exponent t/${k} increases by 1 each time t increases by ${k}. So every ${k} years, V is multiplied by ${round4(1 - pct / 100)}: it loses ${pct}% of its value every ${k} years.`,
        ans: `The value decreases by ${pct}% every ${k} years.`,
        wrong: [`The value decreases by ${pct}% each year.`, `The value decreases by ${round4(pct / k)}% each year.`, `The value decreases by ${100 - pct}% every ${k} years.`], mcq: true,
      };
    },
    (r) => {
      const b = r.pick([1.5, 2, 3, 1.2]), d = r.pick([2, 3]), k = d * r.int(1, 3), a = r.int(2, 9) * 10;
      const ans = round4(b ** (k / d));
      return {
        prompt: `The function f is defined by f(x) = ${a}(${b})^(x/${d}). For every value of x, f(x + ${k}) = c · f(x), where c is a constant. What is the value of c?`,
        explanation: `f(x + ${k}) = ${a}(${b})^((x + ${k})/${d}) = ${a}(${b})^(x/${d}) · (${b})^(${k}/${d}) = f(x) · ${b}^${k / d}. So c = ${num(ans)}.`,
        ans, wrong: [round4(b * k), round4(b ** k), round4(a * b ** (k / d))],
      };
    },
    (r) => {
      const n = r.int(2, 5), d = r.pick([3, 4, 5, 6, 8]), fin = r.pick([5, 10, 15, 20, 25, 40]), m0 = fin * 2 ** n;
      return {
        prompt: `A laboratory sample contains ${m0} milligrams of a radioactive isotope. The isotope has a half-life of ${d} days, so the mass is cut in half every ${d} days. After how many days will exactly ${fin} milligrams of the isotope remain?`,
        explanation: `${m0} → ${[...Array(n)].map((_, i) => m0 / 2 ** (i + 1)).join(' → ')}: that is ${n} halvings. ${n} × ${d} = ${n * d} days.`,
        ans: n * d, wrong: [n, (m0 - fin) / d > 0 && Number.isInteger((m0 - fin) / d) ? (m0 - fin) / d : (n + 1) * d, (n - 1) * d],
      };
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// Advanced Math: equivalent expressions
// ---------------------------------------------------------------------------------------------
const xp = (e) => (/^\d+$/.test(e) ? `x^${e}` : `x^(${e})`);
const EQUIV = {
  e: [
    (r) => {
      const a = r.int(2, 7), b = r.nonzero(-9, 9), c = r.int(2, 6), e = r.nonzero(-9, 9);
      return {
        prompt: `Which expression is equivalent to ${a}(x ${sgn(b)}) − ${c}(x ${sgn(e)})?`,
        explanation: `Distribute, keeping the negative sign on the second product: ${poly([a, a * b])} − ${c}x ${sgn(-c * e)} = ${poly([a - c, a * b - c * e])}.`,
        ans: poly([a - c, a * b - c * e]), wrong: [poly([a - c, a * b + c * e]), poly([a + c, a * b - c * e]), poly([a - c, b - e])].filter((s) => s !== poly([a - c, a * b - c * e])), mcq: true,
      };
    },
    (r) => {
      const k = r.int(2, 8), m = r.int(2, 5), n = r.int(1, k);
      const e = k + m - n;
      return {
        prompt: `For x > 0, which expression is equivalent to (x^${k} · x^${m}) / x^${n}?`,
        explanation: `Add exponents when multiplying and subtract when dividing: ${k} + ${m} − ${n} = ${e}.`,
        ans: `x^${e}`, wrong: [`x^${k * m - n}`, `x^${k * m / n === Math.floor(k * m / n) ? k * m / n : k + m + n}`, `x^${k + m + n}`], mcq: true,
      };
    },
  ],
  m: [
    (r) => {
      const a = r.int(2, 7), b = r.nonzero(-9, 9), c = r.int(2, 6), e = r.nonzero(-9, 9);
      const A = a * c, B = a * e + b * c, C = b * e;
      return {
        prompt: `The expression (${poly([a, b])})(${poly([c, e])}) is equivalent to Ax² + Bx + C, where A, B, and C are constants. What is the value of B?`,
        explanation: `Expand: ${A}x² + (${a}·${par(e)} + ${par(b)}·${c})x ${sgn(C)}. So B = ${num(a * e)} ${sgn(b * c)} = ${num(B)}.`,
        ans: B, wrong: [A, C, a * e - b * c],
      };
    },
    (r) => {
      const p = r.int(1, 5), q = r.nonzero(-9, 9), rr = r.int(1, 4), s = r.nonzero(-9, 9);
      if (gcd(p, q) !== 1 || gcd(rr, s) !== 1 || (p === rr && q === s)) return null;
      const trueF = [poly([p, q]), poly([rr, s]), poly([-p, -q]), poly([-rr, -s])];
      const cands = [poly([p, -q]), poly([rr, -s]), poly([q, p]), poly([p, s]), poly([rr, q])].filter((f) => !trueF.includes(f));
      if (cands.length < 3) return null;
      return {
        prompt: `Which of the following is a factor of ${poly([p * rr, p * s + q * rr, q * s])}?`,
        explanation: `The expression factors as (${poly([p, q])})(${poly([rr, s])}). Check by expanding: ${p * rr}x² + (${num(p * s)} ${sgn(q * rr)})x ${sgn(q * s)}.`,
        ans: poly([p, q]), wrong: cands.slice(0, 3), mcq: true,
      };
    },
    (r) => {
      const a = r.int(2, 6), b = r.int(1, 9);
      return {
        prompt: `Which expression is equivalent to (${poly([a, -b])})²?`,
        explanation: `(u − v)² = u² − 2uv + v²: (${a}x)² − 2(${a}x)(${b}) + ${b}² = ${poly([a * a, -2 * a * b, b * b])}.`,
        ans: poly([a * a, -2 * a * b, b * b]), wrong: [poly([a * a, 0, -b * b]), poly([a * a, 0, b * b]), poly([a * a, -a * b, b * b])], mcq: true,
      };
    },
  ],
  h: [
    (r) => {
      const a = r.int(2, 5), q = r.int(2, 5), p = r.nonzero(-7, 7), rr = r.nonzero(-7, 7);
      const k = a * rr + p * q;
      return {
        prompt: `(${a}x + p)(qx ${sgn(rr)}) = ${poly([a * q, 0, 0])} + kx ${sgn(p * rr)}\n\nIn the given equation, p, q, and k are constants, and the equation is true for all values of x. What is the value of k?`,
        explanation: `Comparing x² terms: ${a}q = ${a * q}, so q = ${q}. Comparing constants: ${num(rr)}p = ${num(p * rr)}, so p = ${num(p)}. The x-term is ${a}(${num(rr)}) + p·q = ${num(a * rr)} ${sgn(p * q)} = ${num(k)}.`,
        ans: k, wrong: [a * rr - p * q, a * q + p * rr, p + q],
      };
    },
    (r) => {
      const p = r.int(1, 3), q = r.nonzero(-6, 6), rr = r.int(1, 4), s = r.nonzero(-7, 7), t = r.nonzero(-9, 9);
      if (gcd(p, q) !== 1) return null;
      const N = [p * rr, p * s + q * rr, q * s + t], den = poly([p, q]);
      const tail = (tt) => `${tt < 0 ? MINUS : '+'} ${Math.abs(tt)}/(${den})`;
      return {
        prompt: `Which expression is equivalent to (${poly(N)})/(${den})?`,
        explanation: `Divide: (${den})(${poly([rr, s])}) = ${poly([p * rr, p * s + q * rr, q * s])}. Subtracting from the numerator leaves a remainder of ${num(t)}. So the expression equals ${poly([rr, s])} ${tail(t)}.`,
        ans: `${poly([rr, s])} ${tail(t)}`, wrong: [`${poly([rr, -s])} ${tail(t)}`, `${poly([rr, s])} ${tail(-t)}`, `${poly([rr, s + t])}`], mcq: true,
      };
    },
    (r) => {
      const a = r.pick([1, 2, 4, 5, 7]), b = r.pick([1, 3, 5, 7]);
      const e = fracA(2 * a + 3 * b, 6);
      return {
        prompt: `For x > 0, which expression is equivalent to ∛(x${a === 1 ? '' : SUP[a] || `^${a}`}) · √(x${b === 1 ? '' : SUP[b] || `^${b}`})?`,
        explanation: `∛(x^${a}) = x^(${a}/3) and √(x^${b}) = x^(${b}/2). Multiply by adding exponents: ${a}/3 + ${b}/2 = ${2 * a}/6 + ${3 * b}/6 = ${e}.`,
        ans: xp(e), wrong: [xp(fracA(a + b, 5)), xp(fracA(a * b, 6)), xp(fracA(3 * a + 2 * b, 6))].filter((w) => w !== xp(e)), mcq: true,
      };
    },
    (r) => {
      const [B, P1, P2] = r.pick([[2, 4, 8], [3, 9, 27], [5, 25, 125]]), u = r.int(1, 6), v = r.int(1, 5);
      const N = 2 * u + 3 * v;
      return {
        prompt: `If ${P1}^a · ${P2}^b = ${B}^${N}, what is the value of 2a + 3b?`,
        explanation: `Rewrite with base ${B}: ${P1} = ${B}² and ${P2} = ${B}³. Then ${B}^(2a) · ${B}^(3b) = ${B}^(2a + 3b) = ${B}^${N}, so 2a + 3b = ${N}.`,
        ans: N, wrong: [N / 2 === Math.floor(N / 2) ? N / 2 : N + 1, N * 6 > 99 ? N - 2 : N * 6, u + v],
      };
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// Problem-Solving and Data Analysis: percentages
// ---------------------------------------------------------------------------------------------
const PERCENT = {
  e: [
    (r) => {
      const p = r.pick([12, 15, 35, 45, 65, 80, 120, 150]), n = r.int(2, 20) * 20;
      const v = (p * n) / 100;
      return { prompt: `What is ${p}% of ${n}?`, explanation: `${p}% of ${n} = ${p / 100} × ${n} = ${num(v)}.`, ans: v, wrong: [round4(n / p), v * 10, n - v] };
    },
    (r) => {
      const whole = r.int(4, 20) * 25, p = r.pick([8, 12, 16, 24, 36, 44, 52, 68]), part = (whole * p) / 100;
      if (!isInt(part) || whole % 100 === 0) return null;
      return { prompt: `${num(part)} is what percent of ${whole}?`, explanation: `${num(part)} / ${whole} = ${p / 100} = ${p}%.`, ans: p, wrong: [round4(whole / part), round4(part / 10), 100 - p] };
    },
  ],
  m: [
    (r, c) => {
      const price = r.int(4, 30) * 10, d = r.pick([10, 15, 20, 25, 30, 40]), t = r.pick([5, 6, 8, 10]);
      const v = round4(price * (1 - d / 100) * (1 + t / 100));
      return {
        prompt: `A jacket at ${c.store} has a regular price of ${money(price)}. During a sale, the price is reduced by ${d}%, and then a ${t}% sales tax is applied to the reduced price. What is the total cost of the jacket, in dollars?`,
        explanation: `Reduced price: ${price} × ${round4(1 - d / 100)} = ${num(price * (1 - d / 100))}. With tax: ${num(price * (1 - d / 100))} × ${round4(1 + t / 100)} = ${num(v)}.`,
        ans: v, wrong: [round4(price * (1 - (d - t) / 100)), round4(price * (1 - d / 100)), round4(price * (1 + (d + t) / 100))],
      };
    },
    (r) => {
      const orig = r.int(4, 40) * 5, p = r.pick([20, 25, 40, 50, 60, 15]), up = r.next() < 0.6, now = orig * (up ? 1 + p / 100 : 1 - p / 100);
      if (!isInt(now)) return null;
      return {
        prompt: `After a ${p}% ${up ? 'increase' : 'decrease'}, the price of a concert ticket is ${money(now)}. What was the price of the ticket, in dollars, before the ${up ? 'increase' : 'decrease'}?`,
        explanation: `The new price is ${up ? 100 + p : 100 - p}% of the original: ${round4(up ? 1 + p / 100 : 1 - p / 100)}x = ${now}, so x = ${orig}. (Taking ${p}% of ${now} and ${up ? 'subtracting' : 'adding'} it is a common mistake.)`,
        ans: orig, wrong: [round4(now * (up ? 1 - p / 100 : 1 + p / 100)), now, round4(now - (up ? p : -p))],
      };
    },
    (r) => {
      const a = r.int(8, 40) * 5, p = r.pick([12, 15, 20, 24, 30, 35, 45, 60]), down = r.next() < 0.4;
      const b = a * (down ? 1 - p / 100 : 1 + p / 100);
      if (!isInt(b)) return null;
      return {
        prompt: `The number of visitors to a museum was ${a} on Monday and ${num(b)} on Tuesday. By what percent did the number of visitors ${down ? 'decrease' : 'increase'} from Monday to Tuesday?`,
        explanation: `Percent change = |change| / original × 100 = ${num(Math.abs(b - a))} / ${a} × 100 = ${p}%.`,
        ans: p, wrong: [round4(Math.abs(b - a) / b * 100), Math.abs(b - a), round4(b / a * 100)],
      };
    },
  ],
  h: [
    (r) => {
      const p1 = r.pick([10, 20, 25, 30, 50]), p2 = r.pick([10, 20, 25, 40, 50]);
      const net = round4(((1 + p1 / 100) * (1 - p2 / 100) - 1) * 100);
      return {
        prompt: `The price of a share of stock increased by ${p1}% on Monday and then decreased by ${p2}% on Tuesday. The price at the end of Tuesday was p% of the price at the start of Monday. What is the value of p?`,
        explanation: `Multiply the factors: (${round4(1 + p1 / 100)})(${round4(1 - p2 / 100)}) = ${round4((1 + p1 / 100) * (1 - p2 / 100))}, so p = ${num(100 + net)}. Adding and subtracting the percents (${p1} − ${p2}) ignores that the second change applies to a new base.`,
        ans: round4(100 + net), wrong: [100 + p1 - p2, round4(100 + p1 - p2 - 1), round4(100 - net)],
      };
    },
    (r) => {
      const p = r.pick([20, 25, 30, 40, 50, 60]), q = r.pick([10, 20, 25, 40, 50]);
      const v = round4((1 + p / 100) * (1 - q / 100) * 100);
      return {
        prompt: `The number a is ${p}% greater than the number b, and the number b is ${q}% less than the number c. The number a is what percent of c?`,
        explanation: `a = ${round4(1 + p / 100)}b and b = ${round4(1 - q / 100)}c, so a = ${round4(1 + p / 100)} × ${round4(1 - q / 100)}c = ${round4(v / 100)}c, which is ${num(v)}% of c.`,
        ans: v, wrong: [100 + p - q, round4((1 + p / 100) / (1 - q / 100) * 100), p + q],
      };
    },
    (r) => {
      const p = r.pick([20, 25, 50, 60]), q = r.pick([10, 20, 25, 40]), base = r.int(2, 12) * 100;
      const y21 = base * (1 + p / 100) * (1 - q / 100);
      if (!isInt(y21)) return null;
      return {
        prompt: `The membership of a hiking club increased by ${p}% from 2019 to 2020 and then decreased by ${q}% from 2020 to 2021. The club had ${comma(y21)} members in 2021. How many members did the club have in 2019?`,
        explanation: `Let m be the 2019 membership. m(${round4(1 + p / 100)})(${round4(1 - q / 100)}) = ${y21}, so m = ${y21} / ${round4((1 + p / 100) * (1 - q / 100))} = ${base}.`,
        ans: base, wrong: [round4(y21 * (1 - (p - q) / 100)), y21, round4(y21 / (1 + (p - q) / 100))],
      };
    },
    (r) => {
      const p = r.pick([20, 25, 40, 50, 80]), q = r.pick([10, 20, 25, 50]), x = r.int(2, 30) * 40;
      const k = x * p / 100 * q / 100;
      if (!isInt(k * 100)) return null;
      return {
        prompt: `If ${p}% of ${q}% of a number x is ${num(k)}, what is the value of x?`,
        explanation: `${p}% of ${q}% is ${p / 100} × ${q / 100} = ${round4(p * q / 10000)}. So ${round4(p * q / 10000)}x = ${num(k)} and x = ${x}.`,
        ans: x, wrong: [round4(k / ((p + q) / 100)), round4(k * p * q / 10000), round4(k / (p / 100))],
      };
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// Problem-Solving and Data Analysis: ratios, rates, proportions, units
// ---------------------------------------------------------------------------------------------
const RATIO = {
  e: [
    (r) => {
      const a = r.int(2, 7), b = r.int(2, 9), k = r.int(2, 9);
      if (a === b) return null;
      return {
        prompt: `In a recipe, the ratio of flour to sugar, by volume, is ${a} to ${b}. If ${a * k} cups of flour are used, how many cups of sugar are needed?`,
        explanation: `Scale factor = ${a * k}/${a} = ${k}. Sugar = ${b} × ${k} = ${b * k}.`,
        ans: b * k, wrong: [a * k, b + k, round4(a * k * a / b)],
      };
    },
    (r, c) => {
      const p = r.int(12, 40), m = r.pick([3, 4, 5, 6]), t = m * r.int(4, 15);
      return {
        prompt: `${c.who} types ${p * m} words every ${m} minutes. At this rate, how many words does ${c.who} type in ${t} minutes?`,
        explanation: `Rate = ${p * m}/${m} = ${p} words per minute. ${p} × ${t} = ${p * t}.`,
        ans: p * t, wrong: [p * m * t, p * t / m, p * (t + m)],
      };
    },
  ],
  m: [
    (r) => {
      const a = r.int(2, 7), b = r.int(3, 9), k = r.int(3, 15);
      if (a >= b || gcd(a, b) !== 1) return null;
      return {
        prompt: `In a school choir, the ratio of tenors to sopranos is ${a} to ${b}. There are ${(a + b) * k} singers in the choir, all of whom are either tenors or sopranos. How many more sopranos than tenors are in the choir?`,
        explanation: `The choir has ${a} + ${b} = ${a + b} parts, each worth ${(a + b) * k}/${a + b} = ${k} singers. Sopranos − tenors = (${b} − ${a}) × ${k} = ${(b - a) * k}.`,
        ans: (b - a) * k, wrong: [b * k, b - a, a * k],
      };
    },
    (r) => {
      const yd = r.int(3, 25);
      return {
        prompt: `A rectangular rug has an area of ${yd} square yards. What is the area of the rug in square feet? (1 yard = 3 feet)`,
        explanation: `1 square yard = 3 ft × 3 ft = 9 square feet. ${yd} × 9 = ${yd * 9}.`,
        ans: yd * 9, wrong: [yd * 3, round4(yd / 9), yd * 6],
      };
    },
    (r) => {
      const mph = r.pick([30, 36, 40, 45, 48, 54, 60, 75]), mins = r.pick([10, 15, 20, 25, 40, 50]);
      const miles = mph * mins / 60;
      if (!isInt(miles * 2)) return null;
      return {
        prompt: `A train travels ${num(miles)} miles in ${mins} minutes at a constant speed. What is the train's speed, in miles per hour?`,
        explanation: `${mins} minutes is ${mins}/60 hour. Speed = ${num(miles)} / (${fracD(mins, 60)}) = ${mph} miles per hour.`,
        ans: mph, wrong: [round4(miles / mins), round4(miles * mins / 60), round4(miles * 60)],
      };
    },
  ],
  h: [
    (r) => {
      const a = r.int(2, 5), b = r.int(a + 1, 8), c = r.int(2, 5), d = r.int(2, 6), n = r.int(2, 12) * 2;
      const den = c * b - d * a;
      if (den <= 0 || (d * n) % den !== 0 || c * b === d * a || c / d <= a / b || gcd(a, b) !== 1 || gcd(c, d) !== 1) return null;
      const k = (d * n) / den;
      if (k > 15) return null;
      return {
        prompt: `A jar contains only red and blue marbles in a ratio of ${a} to ${b}. After ${n} red marbles are added and no marbles are removed, the ratio of red to blue marbles is ${c} to ${d}. How many blue marbles are in the jar?`,
        explanation: `Let the original counts be ${a}k red and ${b}k blue. Then (${a}k + ${n})/(${b}k) = ${c}/${d}, so ${d}(${a}k + ${n}) = ${c}(${b}k): ${d * a}k + ${d * n} = ${c * b}k, which gives k = ${k}. Blue marbles: ${b} × ${k} = ${b * k}.`,
        ans: b * k, wrong: [a * k, a * k + n, b * k + n],
      };
    },
    (r) => {
      const inch = r.int(2, 9), mi = r.pick([5, 10, 20, 25]), area = r.int(2, 12);
      return {
        prompt: `On a map, ${inch} inches represent ${inch * mi} miles. A lake on the map has an area of ${area} square inches. What is the actual area of the lake, in square miles?`,
        explanation: `1 inch represents ${mi} miles, so 1 square inch represents ${mi} × ${mi} = ${mi * mi} square miles. ${area} × ${mi * mi} = ${area * mi * mi}.`,
        ans: area * mi * mi, wrong: [area * mi, area * inch * mi, area * mi * 2],
      };
    },
    (r) => {
      const per = r.int(3, 9) * 5, mins = r.pick([2, 3, 4]), hrs = r.int(2, 9), total = per / mins * 60 * hrs;
      if (!isInt(total)) return null;
      return {
        prompt: `A machine fills ${per} bottles every ${mins} minutes. At this rate, how many hours will it take the machine to fill ${comma(total)} bottles?`,
        explanation: `Rate = ${per}/${mins} = ${num(per / mins)} bottles per minute = ${num(per / mins * 60)} bottles per hour. ${comma(total)} / ${num(per / mins * 60)} = ${hrs} hours.`,
        ans: hrs, wrong: [round4(total / per), round4(total / per / 60), hrs * mins],
      };
    },
    (r) => {
      const dens = r.pick([2.7, 7.9, 8.9, 11.3, 19.3, 0.9, 1.2]), cm = r.int(2, 6);
      const g = round4(dens * cm ** 3);
      return {
        prompt: `A solid cube made of a certain material has edges of length ${cm} centimeters. The density of the material is ${dens} grams per cubic centimeter. What is the mass of the cube, in grams?`,
        explanation: `Volume = ${cm}³ = ${cm ** 3} cubic centimeters. Mass = density × volume = ${dens} × ${cm ** 3} = ${num(g)}.`,
        ans: g, wrong: [round4(dens * cm * cm), round4(dens * cm * 3), round4(cm ** 3 / dens)],
      };
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// Problem-Solving and Data Analysis: one-variable data
// ---------------------------------------------------------------------------------------------
const STATS = {
  e: [
    (r) => {
      const n = 5, vals = Array.from({ length: n }, () => r.int(2, 40));
      const s0 = vals.reduce((a, b) => a + b, 0);
      vals[n - 1] += (n - (s0 % n)) % n;
      const s = vals.reduce((a, b) => a + b, 0), sorted = [...vals].sort((a, b) => a - b);
      return {
        prompt: `What is the mean of the data set ${vals.join(', ')}?`,
        explanation: `Sum = ${s}. Mean = ${s}/${n} = ${s / n}.`,
        ans: s / n, wrong: [sorted[2], s, round4(s / (n - 1))],
      };
    },
    (r) => {
      const vals = r.shuffle(Array.from({ length: 7 }, () => r.int(1, 30)));
      const sorted = [...vals].sort((a, b) => a - b);
      return {
        prompt: `What is the median of the data set ${vals.join(', ')}?`,
        explanation: `In order: ${sorted.join(', ')}. With 7 values, the median is the 4th: ${sorted[3]}.`,
        ans: sorted[3], wrong: [vals[3], round4(sorted.reduce((a, b) => a + b, 0) / 7), sorted[6] - sorted[0]],
      };
    },
  ],
  m: [
    (r) => {
      const k = r.int(5, 12), mean = r.int(60, 88), add = r.int(70, 100), newMean = (k * mean + add) / (k + 1);
      if (!isInt(newMean * 10)) return null;
      return {
        prompt: `The mean score of ${k} students on a quiz was ${mean}. When one more student's score was included, the mean score of the ${k + 1} students was ${num(newMean)}. What was the score of the additional student?`,
        explanation: `Original total = ${k} × ${mean} = ${k * mean}. New total = ${k + 1} × ${num(newMean)} = ${num(newMean * (k + 1))}. The additional score is ${num(newMean * (k + 1))} − ${k * mean} = ${add}.`,
        ans: add, wrong: [round4(2 * newMean - mean), Math.round(newMean), add + k],
      };
    },
    (r) => {
      const values = [r.int(1, 3)]; for (let i = 0; i < 4; i++) values.push(values[i] + r.int(1, 3));
      const freqs = values.map(() => r.int(1, 7));
      const n = freqs.reduce((a, b) => a + b, 0);
      const list = values.flatMap((v, i) => Array(freqs[i]).fill(v));
      const med = n % 2 ? list[(n - 1) / 2] : (list[n / 2 - 1] + list[n / 2]) / 2;
      return {
        prompt: 'The frequency table summarizes the number of books each student in a class read over the summer. What is the median number of books read?',
        table: { headers: ['Books read', 'Frequency'], rows: values.map((v, i) => [v, freqs[i]]) },
        explanation: `There are ${n} students. The median is the ${n % 2 ? `${(n + 1) / 2}th value` : `average of the ${n / 2}th and ${n / 2 + 1}th values`}. Counting through the cumulative frequencies gives a median of ${num(med)}.`,
        ans: med, wrong: [values[2], round4(list.reduce((a, b) => a + b, 0) / n), Math.max(...freqs)],
      };
    },
    (r) => {
      const N = r.int(4, 20) * 500, s = r.pick([100, 125, 200, 250, 400]), yes = r.int(10, Math.floor(s * 0.7));
      const est = N * yes / s;
      if (!isInt(est)) return null;
      return {
        prompt: `A school district has ${comma(N)} students. A random sample of ${s} students found that ${yes} of them walk to school. Based on the sample, which is the best estimate of the number of students in the district who walk to school?`,
        explanation: `The sample proportion is ${yes}/${s} = ${round4(yes / s)}. Applied to the whole district: ${round4(yes / s)} × ${comma(N)} = ${comma(est)}.`,
        ans: est, wrong: [yes, round4(N / yes), round4(N - est)],
      };
    },
  ],
  h: [
    (r) => {
      const values = [r.int(0, 2)]; for (let i = 0; i < 3; i++) values.push(values[i] + r.int(1, 4));
      const freqs = values.map(() => r.int(2, 9));
      const n = freqs.reduce((a, b) => a + b, 0), s = values.reduce((a, v, i) => a + v * freqs[i], 0);
      return {
        prompt: 'The frequency table shows the number of pets owned by each household on a street. What is the mean number of pets per household? (Express your answer as a decimal or fraction.)',
        table: { headers: ['Number of pets', 'Number of households'], rows: values.map((v, i) => [v, freqs[i]]) },
        explanation: `Total pets = ${values.map((v, i) => `${v}(${freqs[i]})`).join(' + ')} = ${s}. Households = ${n}. Mean = ${s}/${n} = ${fracD(s, n)}.`,
        ans: fracA(s, n), wrong: [fracA(values.reduce((a, b) => a + b, 0), 4), fracA(s, 4), fracA(n, values.length)], spr: true,
      };
    },
    (r) => {
      const n1 = r.int(8, 25), m1 = r.int(60, 85), n2 = r.int(8, 25), m2 = r.int(70, 95);
      if (n1 === n2) return null;
      const avg = fracA(n1 * m1 + n2 * m2, n1 + n2);
      return {
        prompt: `Class A has ${n1} students with a mean test score of ${m1}. Class B has ${n2} students with a mean test score of ${m2}. What is the mean test score of all ${n1 + n2} students combined?`,
        explanation: `Total points = ${n1}(${m1}) + ${n2}(${m2}) = ${n1 * m1 + n2 * m2}. Divide by ${n1 + n2}: ${fracD(n1 * m1 + n2 * m2, n1 + n2)}. (The simple average ${num((m1 + m2) / 2)} ignores the different class sizes.)`,
        ans: avg, wrong: [fracA(m1 + m2, 2), fracA(n1 * m2 + n2 * m1, n1 + n2), fracA(n1 * m1 + n2 * m2, n1 + n2 + 1)], spr: true,
      };
    },
    (r) => {
      const c = r.int(20, 60), small = [-2, -1, 0, 1, 2].map((d) => c + d), big = [-12, -6, 0, 6, 12].map((d) => c + d);
      const askA = r.next() < 0.5;
      return {
        prompt: `Data set A: ${(askA ? big : small).join(', ')}\nData set B: ${(askA ? small : big).join(', ')}\n\nWhich statement correctly compares the means and standard deviations of the two data sets?`,
        explanation: `Both sets are symmetric about ${c}, so both means equal ${c}. The values in data set ${askA ? 'A' : 'B'} are farther from the mean, so its standard deviation is greater.`,
        ans: `The means are equal, and the standard deviation of data set ${askA ? 'A' : 'B'} is greater.`,
        wrong: [`The means are equal, and the standard deviation of data set ${askA ? 'B' : 'A'} is greater.`, 'The means are equal, and the standard deviations are equal.', `The mean of data set ${askA ? 'A' : 'B'} is greater, and the standard deviations are equal.`], mcq: true,
      };
    },
    (r) => {
      const M = r.int(8, 20), Md = r.int(M - 2, M + 3);
      const e = 5 * M - (1 + 2 + Md + Md + 1);
      if (e <= Md + 1 || Md < 4) return null;
      return {
        prompt: `A list of 5 different positive integers has a mean of ${M} and a median of ${Md}. What is the greatest possible value of the largest integer in the list?`,
        explanation: `The sum is 5 × ${M} = ${5 * M}. To make the largest value as big as possible, make the others as small as possible: the two smallest are 1 and 2, the median is ${Md}, and the fourth must exceed ${Md}, so it is ${Md + 1}. Largest = ${5 * M} − (1 + 2 + ${Md} + ${Md + 1}) = ${e}.`,
        ans: e, wrong: [5 * M - Md, e + Md, 5 * M - (Md * 2 + 1)],
      };
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// Problem-Solving and Data Analysis: probability
// ---------------------------------------------------------------------------------------------
const PROB_CTX = [
  { rows: ['Grade 10', 'Grade 11'], cols: ['Prefers science', 'Prefers arts'], who: 'student' },
  { rows: ['Morning shift', 'Evening shift'], cols: ['Walks to work', 'Drives to work'], who: 'employee' },
  { rows: ['Coastal site', 'Inland site'], cols: ['Tagged', 'Untagged'], who: 'bird' },
  { rows: ['Online customers', 'In-store customers'], cols: ['Bought a warranty', 'No warranty'], who: 'customer' },
];
function probTable(r) {
  const ctx = r.pick(PROB_CTX), a = r.int(6, 40), b = r.int(6, 40), c = r.int(6, 40), e = r.int(6, 40);
  const table = { headers: ['', ctx.cols[0], ctx.cols[1], 'Total'], rows: [[ctx.rows[0], a, b, a + b], [ctx.rows[1], c, e, c + e], ['Total', a + c, b + e, a + b + c + e]] };
  return { ctx, a, b, c, e, T: a + b + c + e, table };
}
const PROB = {
  e: [
    (r) => {
      const { ctx, a, b, c, e, T, table } = probTable(r);
      return {
        table, prompt: `The table summarizes data about ${T} ${ctx.who}s. If one ${ctx.who} is selected at random, what is the probability that the ${ctx.who} is in the "${ctx.cols[0]}" category?`,
        explanation: `${a} + ${c} = ${a + c} of the ${T} ${ctx.who}s are in that category, so the probability is ${fracD(a + c, T)}.`,
        ans: fracA(a + c, T), wrong: [fracA(a, T), fracA(a + c, b + e), fracA(b + e, T)],
      };
    },
    (r) => {
      const red = r.int(3, 15), blue = r.int(3, 15), green = r.int(3, 15), T = red + blue + green;
      return {
        prompt: `A bag contains ${red} red tiles, ${blue} blue tiles, and ${green} green tiles. One tile is selected at random. What is the probability that the tile is not red?`,
        explanation: `${blue} + ${green} = ${blue + green} tiles are not red, out of ${T}. Probability = ${fracD(blue + green, T)}.`,
        ans: fracA(blue + green, T), wrong: [fracA(red, T), fracA(blue + green, red), fracA(blue, T)],
      };
    },
  ],
  m: [
    (r) => {
      const { ctx, a, b, c, e, table } = probTable(r);
      return {
        table, prompt: `The table summarizes data about ${ctx.who}s. If a ${ctx.who} in the "${ctx.rows[1]}" row is selected at random, what is the probability that the ${ctx.who} is in the "${ctx.cols[0]}" category?`,
        explanation: `Restrict to the "${ctx.rows[1]}" row: ${c + e} ${ctx.who}s, of whom ${c} are in the "${ctx.cols[0]}" column. Probability = ${fracD(c, c + e)}.`,
        ans: fracA(c, c + e), wrong: [fracA(c, a + b + c + e), fracA(c, a + c), fracA(e, c + e)],
      };
    },
    (r) => {
      const n = r.int(80, 400), p = r.pick([0.02, 0.04, 0.05, 0.08, 0.1, 0.15]), N = n * 10;
      const exp = round4(N * p);
      if (!isInt(exp)) return null;
      return {
        prompt: `At a factory, the probability that a randomly selected light bulb is defective is ${p}. Based on this probability, how many defective bulbs would be expected in a shipment of ${comma(N)} bulbs?`,
        explanation: `Expected count = probability × total = ${p} × ${comma(N)} = ${num(exp)}.`,
        ans: exp, wrong: [round4(N * p * 10), round4(N / (p * 100)), round4(N - exp)],
      };
    },
  ],
  h: [
    (r) => {
      const { ctx, a, b, c, e, table } = probTable(r);
      return {
        table, prompt: `The table summarizes data about ${ctx.who}s. Given that a randomly selected ${ctx.who} is in the "${ctx.cols[1]}" category, what is the probability that the ${ctx.who} is in the "${ctx.rows[0]}" row?`,
        explanation: `"Given that" restricts the group to the "${ctx.cols[1]}" column: ${b + e} ${ctx.who}s. Of those, ${b} are in the "${ctx.rows[0]}" row. Probability = ${fracD(b, b + e)}.`,
        ans: fracA(b, b + e), wrong: [fracA(b, a + b), fracA(b, a + b + c + e), fracA(e, b + e)],
      };
    },
    (r) => {
      const red = r.int(2, 12) * 3, [p, q] = r.pick([[1, 3], [2, 5], [1, 4], [3, 8], [2, 7], [3, 5]]);
      const blue = red * (q - p) / p;
      if (!isInt(blue)) return null;
      return {
        prompt: `A bag contains ${red} red marbles and some blue marbles, and no other marbles. If one marble is selected at random, the probability that it is red is ${p}/${q}. How many blue marbles are in the bag?`,
        explanation: `${red}/(${red} + b) = ${p}/${q}, so ${p}(${red} + b) = ${q * red} and b = ${num(blue)}.`,
        ans: blue, wrong: [red * q / p, red * p / q > 0 && isInt(red * p / q) ? red * p / q : blue + p, blue + red],
      };
    },
    (r) => {
      const T = r.int(4, 16) * 50, pA = r.pick([20, 30, 40, 60]), pAd = r.pick([25, 40, 60, 75, 80]);
      const A = T * pA / 100, adults = A * pAd / 100, kids = A - adults;
      if (!isInt(adults)) return null;
      return {
        prompt: `In a survey of ${T} people, ${pA}% said they prefer audiobooks to printed books. Of the people who prefer audiobooks, ${pAd}% are adults and the rest are teenagers. If a person is selected at random from those surveyed, what is the probability that the person is a teenager who prefers audiobooks?`,
        explanation: `${pA}% of ${T} = ${A} prefer audiobooks. Teenagers are ${100 - pAd}% of those: ${kids}. Probability = ${kids}/${T} = ${fracD(kids, T)}.`,
        ans: fracA(kids, T), wrong: [fracA(100 - pAd, 100), fracA(kids, A), fracA(adults, T)],
      };
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// Geometry and Trigonometry: area and volume
// ---------------------------------------------------------------------------------------------
const AREA = {
  e: [
    (r) => {
      const w = r.int(3, 15), l = w + r.int(1, 10), P = 2 * (l + w);
      return {
        prompt: `A rectangle has a perimeter of ${P} centimeters and a length of ${l} centimeters. What is the area of the rectangle, in square centimeters?`,
        explanation: `2(${l} + w) = ${P}, so w = ${w}. Area = ${l} × ${w} = ${l * w}.`,
        ans: l * w, wrong: [l * (P - l), P * l / 2, l * (P / 2)],
      };
    },
    (r) => {
      const b = r.int(4, 20), h = r.int(3, 16);
      return {
        prompt: `A triangle has a base of ${b} inches and a height of ${h} inches. What is the area of the triangle, in square inches?`,
        explanation: `Area = ½ × base × height = ½ × ${b} × ${h} = ${num(b * h / 2)}.`,
        ans: b * h / 2, wrong: [b * h, b + h, 2 * (b + h)],
      };
    },
  ],
  m: [
    (r) => {
      const s = r.int(2, 9);
      return {
        prompt: `A cube has a surface area of ${6 * s * s} square inches. What is the volume of the cube, in cubic inches?`,
        explanation: `Each of the 6 faces has area ${6 * s * s}/6 = ${s * s}, so each edge is ${s}. Volume = ${s}³ = ${s ** 3}.`,
        ans: s ** 3, wrong: [s * s, 6 * s * s, s * 3],
      };
    },
    (r) => {
      const rr = r.int(2, 6), h = r.int(3, 12), cone = r.next() < 0.5;
      const k = cone ? round4(rr * rr * h / 3) : rr * rr * h;
      if (!isInt(k)) return null;
      return {
        prompt: `A right circular ${cone ? 'cone' : 'cylinder'} has a base radius of ${rr} centimeters and a height of ${h} centimeters. The volume of the ${cone ? 'cone' : 'cylinder'} is kπ cubic centimeters. What is the value of k?`,
        explanation: `V = ${cone ? '(1/3)' : ''}πr²h = ${cone ? '(1/3)' : ''}π(${rr})²(${h}) = ${k}π.`,
        ans: k, wrong: cone ? [rr * rr * h, round4(rr * h / 3) || rr, 2 * rr * h] : [2 * rr * h, rr * h, rr * rr * h * 2],
      };
    },
    (r) => {
      const k = r.pick([2, 3, 4, 5]);
      const dims = r.next() < 0.5;
      return {
        prompt: dims
          ? `Each edge length of a right rectangular prism is multiplied by ${k}. The volume of the new prism is how many times the volume of the original prism?`
          : `Each side length of a square is multiplied by ${k}. The area of the new square is how many times the area of the original square?`,
        explanation: dims ? `Volume scales with the cube of the length factor: ${k}³ = ${k ** 3}.` : `Area scales with the square of the length factor: ${k}² = ${k * k}.`,
        ans: dims ? k ** 3 : k * k, wrong: dims ? [k, 3 * k, k * k] : [k, 2 * k, 4 * k],
      };
    },
  ],
  h: [
    (r) => {
      const rr = r.pick([3, 6, 9, 12, 2, 4]), V = 4 * rr ** 3 / 3;
      if (!isInt(V)) return null;
      return {
        prompt: `A sphere has a volume of ${comma(V)}π cubic units. What is the surface area of the sphere, in square units? (The volume of a sphere is (4/3)πr³ and its surface area is 4πr².)`,
        explanation: `(4/3)πr³ = ${comma(V)}π gives r³ = ${rr ** 3}, so r = ${rr}. Surface area = 4π(${rr})² = ${4 * rr * rr}π.`,
        ans: `${4 * rr * rr}π`, wrong: [`${rr * rr}π`, `${2 * rr * rr}π`, `${4 * rr}π`], mcq: true,
      };
    },
    (r) => {
      const w = r.int(4, 12) * 2, l = r.int(8, 20), rad = w / 2;
      const A = l * w, semi = fracA(rad * rad, 2);
      return {
        prompt: `A rectangular garden is ${l} meters long and ${w} meters wide. A semicircular flower bed whose diameter is one of the ${w}-meter sides is cut out of the garden. What is the area, in square meters, of the part of the garden that remains?`,
        explanation: `Rectangle: ${l} × ${w} = ${A}. The semicircle has radius ${rad}, so its area is ½π(${rad})² = ${piF(rad * rad, 2)}. Remaining area = ${A} − ${piF(rad * rad, 2)}.`,
        ans: `${A} − ${piF(rad * rad, 2)}`, wrong: [`${A} − ${rad * rad}π`, `${A} − ${rad}π`, `${A} − ${w * w / 2}π`], mcq: true,
      };
    },
    (r) => {
      const a = r.int(1, 4), b = r.int(a + 1, 6), mult = r.int(1, 5), small = mult * a ** 3;
      if (gcd(a, b) !== 1) return null;
      return {
        prompt: `Two right circular cylinders are similar. The ratio of the radius of the smaller cylinder to the radius of the larger cylinder is ${a} to ${b}. If the volume of the smaller cylinder is ${small}π cubic inches, what is the volume of the larger cylinder, in cubic inches?`,
        explanation: `For similar solids, the volume ratio is the cube of the length ratio: (${b}/${a})³ = ${b ** 3}/${a ** 3}. Larger volume = ${small}π × ${b ** 3}/${a ** 3} = ${mult * b ** 3}π.`,
        ans: `${mult * b ** 3}π`, wrong: [`${round4(small * b / a)}π`, `${round4(small * b * b / (a * a))}π`, `${mult * b ** 3 * 3}π`].filter((x) => x !== `${mult * b ** 3}π`), mcq: true,
      };
    },
    (r) => {
      const s = r.int(2, 8), h = 2 * s, V = s * s * h;
      return {
        prompt: `A right rectangular prism has a square base. The height of the prism is twice the length of a side of its base, and its volume is ${V} cubic feet. What is the height of the prism, in feet?`,
        explanation: `Let the base side be s. Then V = s · s · 2s = 2s³ = ${V}, so s³ = ${s ** 3} and s = ${s}. Height = 2s = ${h}.`,
        ans: h, wrong: [s, round4(V / 2), round4(Math.cbrt(V))],
      };
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// Geometry and Trigonometry: right triangles
// ---------------------------------------------------------------------------------------------
const TRIANGLES = {
  e: [
    (r) => {
      const [a, b, c] = r.pick(TRIPLES), k = r.pick([1, 1, 2]);
      return {
        prompt: `A right triangle has legs of length ${a * k} and ${b * k}. What is the length of the hypotenuse?`,
        explanation: `c² = ${a * k}² + ${b * k}² = ${(a * a + b * b) * k * k}, so c = ${c * k}.`,
        ans: c * k, wrong: [(a + b) * k, c * k + 1, (b - a) * k],
      };
    },
    (r) => {
      const [a, b, c] = r.pick(TRIPLES);
      return {
        prompt: `A right triangle has a hypotenuse of length ${c} and one leg of length ${a}. What is the length of the other leg?`,
        explanation: `b² = ${c}² − ${a}² = ${c * c - a * a}, so b = ${b}.`,
        ans: b, wrong: [c - a, c + a, round4(Math.sqrt(c * c + a * a))],
      };
    },
  ],
  m: [
    (r) => {
      const s = r.int(2, 12), v = r.next() < 0.5;
      return v ? {
        prompt: `In a 30°-60°-90° triangle, the side opposite the 30° angle has length ${s}. The side opposite the 60° angle has length k√3. What is the value of k?`,
        explanation: `In a 30°-60°-90° triangle the sides are in the ratio 1 : √3 : 2. The longer leg is ${s}√3, so k = ${s}.`,
        ans: s, wrong: [2 * s, s * 3, s / 2],
      } : {
        prompt: `In an isosceles right triangle, the hypotenuse has length ${s}√2. What is the area of the triangle?`,
        explanation: `The legs are each hypotenuse/√2 = ${s}. Area = ½ × ${s} × ${s} = ${num(s * s / 2)}.`,
        ans: s * s / 2, wrong: [s * s, s * s * 2, s],
      };
    },
    (r) => {
      const [a, b, c] = r.pick(TRIPLES.slice(0, 5)), x1 = r.int(-6, 4), y1 = r.int(-6, 4);
      const flip = r.next() < 0.5;
      const x2 = x1 + (flip ? b : a) * r.pick([1, -1]), y2 = y1 + (flip ? a : b) * r.pick([1, -1]);
      return {
        prompt: `In the xy-plane, what is the distance between the points (${num(x1)}, ${num(y1)}) and (${num(x2)}, ${num(y2)})?`,
        explanation: `Horizontal change ${Math.abs(x2 - x1)}, vertical change ${Math.abs(y2 - y1)}. Distance = √(${Math.abs(x2 - x1)}² + ${Math.abs(y2 - y1)}²) = √${c * c} = ${c}.`,
        ans: c, wrong: [a + b, c * c, Math.abs(x2 - x1 + y2 - y1) || c + 2],
      };
    },
    (r) => {
      const [a, b, c] = r.pick([[5, 12, 13], [8, 15, 17], [3, 4, 5], [7, 24, 25], [20, 21, 29]]), k = r.pick([1, 2]);
      return {
        prompt: `An isosceles triangle has two sides of length ${c * k} and a base of length ${2 * a * k}. What is the area of the triangle?`,
        explanation: `The altitude to the base bisects it into two segments of ${a * k}. Altitude = √(${c * k}² − ${a * k}²) = ${b * k}. Area = ½ × ${2 * a * k} × ${b * k} = ${a * b * k * k}.`,
        ans: a * b * k * k, wrong: [2 * a * b * k * k, a * c * k * k, c * a * 2 * k * k],
      };
    },
  ],
  h: [
    (r) => {
      const [a, b, c] = r.pick(TRIPLES);
      return {
        prompt: `In right triangle ABC, angle C is a right angle, AC = ${b}, and BC = ${a}. Point D lies on hypotenuse AB such that CD is perpendicular to AB. What is the length of CD?`,
        explanation: `AB = √(${a}² + ${b}²) = ${c}. The area can be found two ways: ½(${a})(${b}) = ½(${c})(CD). So CD = ${a * b}/${c}${gcd(a * b, c) > 1 ? ` = ${fracD(a * b, c)}` : ''}.`,
        ans: fracA(a * b, c), wrong: [fracA(a * b, 2), fracA(a + b, 2), fracA(c, 2)],
      };
    },
    (r) => {
      const s = r.int(2, 10);
      return {
        prompt: `In a 30°-60°-90° triangle, the hypotenuse has length ${2 * s}. The area of the triangle is k√3. What is the value of k?`,
        explanation: `The short leg is ${s} and the long leg is ${s}√3. Area = ½ × ${s} × ${s}√3 = ${fracD(s * s, 2)}√3, so k = ${fracD(s * s, 2)}.`,
        ans: fracA(s * s, 2), wrong: [fracA(s * s, 1), fracA(2 * s * s, 1), fracA(s, 2)],
      };
    },
    (r) => {
      const [a, b, c] = r.pick([[7, 24, 25], [15, 20, 25], [6, 8, 10], [9, 12, 15], [12, 16, 20]]);
      // ladder c, base a, height b; base slides out to b, height becomes a
      return {
        prompt: `A ${c}-foot ladder leans against a vertical wall. The bottom of the ladder is ${a} feet from the base of the wall. If the bottom of the ladder slides away from the wall until it is ${b} feet from the base of the wall, how many feet does the top of the ladder slide down the wall?`,
        explanation: `At first the top is at √(${c}² − ${a}²) = ${b} feet. Afterward it is at √(${c}² − ${b}²) = ${a} feet. It slides down ${b} − ${a} = ${b - a} feet.`,
        ans: b - a, wrong: [b, a, c - b],
      };
    },
    (r) => {
      const s = r.int(2, 12) * 2;
      const A = s * s / 4;
      return {
        prompt: `An equilateral triangle has an area of ${A}√3 square centimeters. What is the perimeter of the triangle, in centimeters?`,
        explanation: `The area of an equilateral triangle with side s is (√3/4)s². So s²/4 = ${A}, s² = ${s * s}, and s = ${s}. Perimeter = 3 × ${s} = ${3 * s}.`,
        ans: 3 * s, wrong: [s, 3 * round4(Math.sqrt(A)), 2 * s],
      };
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// Geometry and Trigonometry: circles
// ---------------------------------------------------------------------------------------------
const CIRCLES = {
  e: [
    (r) => {
      const rr = r.int(2, 12), circ = r.next() < 0.5;
      return circ ? {
        prompt: `A circle has a diameter of ${2 * rr} meters. The circumference of the circle is kπ meters. What is the value of k?`,
        explanation: `C = πd = ${2 * rr}π, so k = ${2 * rr}.`,
        ans: 2 * rr, wrong: [rr, rr * rr, 4 * rr * rr],
      } : {
        prompt: `A circle has a radius of ${rr}. The area of the circle is aπ. What is the value of a?`,
        explanation: `Area = πr² = ${rr * rr}π, so a = ${rr * rr}.`,
        ans: rr * rr, wrong: [2 * rr, rr, 4 * rr],
      };
    },
    (r) => {
      const h = r.nonzero(-8, 8), k = r.nonzero(-8, 8), rr = r.int(2, 9);
      return {
        prompt: `The equation (x ${sgn(-h)})² + (y ${sgn(-k)})² = ${rr * rr} defines a circle in the xy-plane. What is the radius of the circle?`,
        explanation: `In (x − h)² + (y − k)² = r², the right side is r². r² = ${rr * rr}, so r = ${rr}.`,
        ans: rr, wrong: [rr * rr, 2 * rr, round4(rr * rr / 2)],
      };
    },
  ],
  m: [
    (r) => {
      const h = r.nonzero(-8, 8), k = r.nonzero(-8, 8), rr = r.int(2, 9);
      const f = (x, y) => `(${num(x)}, ${num(y)})`;
      return {
        prompt: `In the xy-plane, the graph of (x ${sgn(-h)})² + (y ${sgn(-k)})² = ${rr * rr} is a circle. What are the coordinates of the center of the circle?`,
        explanation: `The center of (x − h)² + (y − k)² = r² is (h, k). Watch the signs: x ${sgn(-h)} means h = ${num(h)}, and y ${sgn(-k)} means k = ${num(k)}. Center: ${f(h, k)}.`,
        ans: f(h, k), wrong: [f(-h, -k), f(k, h), f(-h, k)].filter((x) => x !== f(h, k)), mcq: true,
      };
    },
    (r) => {
      const rr = r.int(2, 12), deg = r.pick([30, 40, 45, 60, 72, 90, 120, 135, 150, 240, 270]);
      const sector = r.next() < 0.5;
      const ans = sector ? fracA(deg * rr * rr, 360) : fracA(deg * 2 * rr, 360);
      return {
        prompt: sector
          ? `A circle has a radius of ${rr} inches. A sector of the circle has a central angle of ${deg}°. The area of the sector is kπ square inches. What is the value of k?`
          : `A circle has a radius of ${rr} inches. An arc of the circle has a central angle of ${deg}°. The length of the arc is kπ inches. What is the value of k?`,
        explanation: sector
          ? `Sector area = (${deg}/360)πr² = (${fracD(deg, 360)})(${rr * rr})π = ${piF(deg * rr * rr, 360)}.`
          : `Arc length = (${deg}/360)(2πr) = (${fracD(deg, 360)})(${2 * rr})π = ${piF(deg * 2 * rr, 360)}.`,
        ans, wrong: sector ? [fracA(deg * 2 * rr, 360), fracA(deg * rr, 360), fracA(deg * rr * rr, 180)] : [fracA(deg * rr * rr, 360), fracA(deg * rr, 360), fracA(deg * 2 * rr, 180)],
      };
    },
    (r) => {
      const deg = r.pick([30, 45, 60, 120, 135, 150, 210, 225, 240, 300, 315, 330]);
      const toRad = r.next() < 0.5;
      return toRad ? {
        prompt: `An angle has a measure of ${deg}°. The measure of the angle in radians is kπ. What is the value of k?`,
        explanation: `Multiply by π/180: ${deg} × π/180 = ${piF(deg, 180)}.`,
        ans: fracA(deg, 180), wrong: [fracA(180, deg), fracA(deg, 360), fracA(deg, 90)],
      } : {
        prompt: `An angle has a measure of ${piF(deg, 180)} radians. What is the measure of the angle in degrees?`,
        explanation: `Multiply by 180/π: (${fracD(deg, 180)}) × 180 = ${deg}°.`,
        ans: deg, wrong: [deg / 2, round4(deg / 180 * 3.14), 360 - deg],
      };
    },
  ],
  h: [
    (r) => {
      const h = r.nonzero(-7, 7), k = r.nonzero(-7, 7), rr = r.int(2, 9);
      const D = -2 * h, E = -2 * k, F = h * h + k * k - rr * rr;
      return {
        prompt: `x² ${tm(D, 'x')} + y² ${tm(E, 'y')}${F === 0 ? '' : ` ${sgn(F)}`} = 0\n\nThe graph of the given equation in the xy-plane is a circle. What is the radius of the circle?`,
        explanation: `Complete the square: (x ${sgn(-h)})² − ${h * h} + (y ${sgn(-k)})² − ${k * k} ${F === 0 ? '' : sgn(F)} = 0, so (x ${sgn(-h)})² + (y ${sgn(-k)})² = ${rr * rr}. The radius is ${rr}.`,
        ans: rr, wrong: [rr * rr, Math.abs(F) || rr + 1, Math.abs(h) + Math.abs(k)],
      };
    },
    (r) => {
      const [a, b, c] = r.pick(TRIPLES.slice(0, 5)), h = r.int(-5, 5), k = r.int(-5, 5), sx = r.pick([1, -1]), sy = r.pick([1, -1]);
      const px = h + sx * a, py = k + sy * b;
      // radius slope = (sy b)/(sx a); tangent slope = -(sx a)/(sy b)
      const tN = -(sx * a), tD = sy * b;
      return {
        prompt: `A circle in the xy-plane has center (${num(h)}, ${num(k)}) and passes through the point P(${num(px)}, ${num(py)}). Line t is tangent to the circle at P. What is the slope of line t?`,
        explanation: `The radius to P has slope (${num(py)} − ${par(k)})/(${num(px)} − ${par(h)}) = ${fracD(sy * b, sx * a)}. A tangent line is perpendicular to the radius at the point of tangency, so its slope is the negative reciprocal: ${fracD(tN, tD)}.`,
        ans: fracA(tN, tD), wrong: [fracA(sy * b, sx * a), fracA(-tN, tD), fracA(tD, -tN)],
      };
    },
    (r) => {
      const rr = r.int(3, 10), s = r.pick([2, 3, 4, 5]) * rr / r.pick([1, 2]);
      if (!isInt(s * 2)) return null;
      return {
        prompt: `In a circle with radius ${rr} centimeters, a central angle intercepts an arc of length ${num(s)} centimeters. What is the measure of the central angle, in radians?`,
        explanation: `Arc length s = rθ when θ is in radians, so θ = s/r = ${num(s)}/${rr} = ${fracD(s * 2, rr * 2)}.`,
        ans: fracA(s * 2, rr * 2), wrong: [fracA(rr * 2, s * 2), fracA(s * 2, rr * 4), fracA(2 * s, rr)],
      };
    },
    (r) => {
      const h = r.int(-5, 5), k = r.int(-5, 5), [a, b, c] = r.pick(TRIPLES.slice(0, 4));
      const f = (x, y) => `(${num(x)}, ${num(y)})`;
      const on = f(h + a, k - b);
      return {
        prompt: `A circle in the xy-plane has center (${num(h)}, ${num(k)}) and radius ${c}. Which of the following points lies on the circle?`,
        explanation: `A point lies on the circle when its distance from the center equals ${c}. For ${on}: √(${a}² + ${b}²) = √${c * c} = ${c}. The others are at distances other than ${c}.`,
        ans: on, wrong: [f(h + c, k + c), f(h + a, k + a), f(h + b - 1, k - a)].filter((x) => x !== on), mcq: true,
      };
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// Geometry and Trigonometry: right-triangle trigonometry
// ---------------------------------------------------------------------------------------------
const TRIG = {
  e: [
    (r) => {
      const [a, b, c] = r.pick(TRIPLES), fn = r.pick(['sin', 'cos', 'tan']);
      const v = { sin: [a, c], cos: [b, c], tan: [a, b] }[fn];
      return {
        prompt: `In right triangle ABC, angle C is the right angle, BC = ${a}, AC = ${b}, and AB = ${c}. What is ${fn} A?`,
        explanation: `Relative to angle A, the opposite side is BC = ${a}, the adjacent side is AC = ${b}, and the hypotenuse is AB = ${c}. ${fn} A = ${fracD(v[0], v[1])}.`,
        ans: fracA(v[0], v[1]), wrong: [fracA(b, c), fracA(a, c), fracA(a, b), fracA(c, a), fracA(b, a)].filter((x) => x !== fracA(v[0], v[1])).slice(0, 3), mcq: true,
      };
    },
    (r) => {
      const [a, b, c] = r.pick(TRIPLES);
      return {
        prompt: `In right triangle ABC, angle C is the right angle and cos A = ${fracD(b, c)}. What is the value of sin B?`,
        explanation: `Angles A and B are complementary (A + B = 90°), so sin B = cos A = ${fracD(b, c)}.`,
        ans: fracA(b, c), wrong: [fracA(a, c), fracA(c, b), fracA(a, b)],
      };
    },
  ],
  m: [
    (r) => {
      const [a, b, c] = r.pick(TRIPLES), k = r.int(2, 4);
      return {
        prompt: `In right triangle PQR, angle R is the right angle, the hypotenuse PQ has length ${c * k}, and cos P = ${fracD(b, c)}. What is the length of side QR?`,
        explanation: `cos P = PR/PQ, so PR = ${fracD(b, c)} × ${c * k} = ${b * k}. Then QR = √(${c * k}² − ${b * k}²) = ${a * k}.`,
        ans: a * k, wrong: [b * k, c * k - b * k, a],
      };
    },
    (r) => {
      const [a, b, c] = r.pick(TRIPLES), k = r.pick([2, 3]);
      return {
        prompt: `Triangle ABC is similar to triangle DEF, where angle C corresponds to angle F and angles C and F are right angles. In triangle ABC, AB = ${c}, BC = ${a}, and AC = ${b}. The sides of triangle DEF are ${k} times as long as the corresponding sides of triangle ABC. What is the value of sin D?`,
        explanation: `Corresponding angles of similar triangles are equal, so sin D = sin A = BC/AB = ${fracD(a, c)}. Scaling the sides by ${k} does not change the ratio.`,
        ans: fracA(a, c), wrong: [fracA(a * k, c), fracA(b, c), fracA(a, c * k)],
      };
    },
  ],
  h: [
    (r) => {
      const [a, b, c] = r.pick(TRIPLES);
      return {
        prompt: `In right triangle PQR, angle R is the right angle and tan P = ${fracD(a, b)}. What is the value of cos P?`,
        explanation: `tan P = opposite/adjacent = ${a}/${b}. The hypotenuse is √(${a}² + ${b}²) = ${c}. cos P = adjacent/hypotenuse = ${fracD(b, c)}.`,
        ans: fracA(b, c), wrong: [fracA(a, c), fracA(b, a), fracA(c, b)],
      };
    },
    (r) => {
      const p = r.int(1, 5), q = r.int(1, 5), m = r.int(0, 20), n = r.int(-10, 20);
      const rem = 90 - m - n;
      if (rem % (p + q) !== 0) return null;
      const k = rem / (p + q);
      if (k <= 0 || p * k + m <= 0 || q * k + n <= 0) return null;
      return {
        prompt: `sin(${p === 1 ? '' : p}k${m ? ` ${sgn(m)}` : ''})° = cos(${q === 1 ? '' : q}k${n ? ` ${sgn(n)}` : ''})°\n\nIn the given equation, both angle measures are between 0° and 90°. What is the value of k?`,
        explanation: `sin x° = cos y° when x + y = 90. So (${p}k ${sgn(m)}) + (${q}k ${sgn(n)}) = 90, giving ${p + q}k = ${rem} and k = ${k}.`,
        ans: k, wrong: [round4((90 + m + n) / (p + q)), round4(90 / (p + q)), round4((180 - m - n) / (p + q))],
      };
    },
    (r) => {
      const s = r.int(3, 12) * 2, t = r.int(3, 12), ang = r.pick([30, 150]);
      return {
        prompt: `In triangle XYZ, XY = ${s}, XZ = ${t}, and the measure of angle X is ${ang}°. What is the area of triangle XYZ?`,
        explanation: `Draw the height from Z to line XY. It equals XZ · sin ${ang}° = ${t} · ½ = ${num(t / 2)}. Area = ½ × ${s} × ${num(t / 2)} = ${num(s * t / 4)}.`,
        ans: s * t / 4, wrong: [s * t / 2, s * t, round4(s * t * Math.sqrt(3) / 4 * 100) / 100],
      };
    },
    (r) => {
      const [a, b, c] = r.pick(TRIPLES), k = r.pick([2, 3, 5]);
      return {
        prompt: `In right triangle JKL, angle K is the right angle and sin J = ${fracD(a, c)}. If the length of leg KL is ${a * k}, what is the perimeter of triangle JKL?`,
        explanation: `sin J = KL/JL = ${a}/${c}, so the sides are a multiple of ${a}-${b}-${c}. KL = ${a * k} means the scale factor is ${k}: JK = ${b * k} and JL = ${c * k}. Perimeter = ${a * k} + ${b * k} + ${c * k} = ${(a + b + c) * k}.`,
        ans: (a + b + c) * k, wrong: [(a + c) * k, a + b + c, (a + b + c) * k + a],
      };
    },
  ],
};

const BASE_TEMPLATES = {
  'lin-eq': LIN_EQ, 'lin-fn': LIN_FN, systems: SYSTEMS, 'lin-ineq': LIN_INEQ,
  quadratic: QUADRATIC, exponential: EXPONENTIAL, equiv: EQUIV,
  percent: PERCENT, ratio: RATIO, stats: STATS, prob: PROB,
  area: AREA, triangles: TRIANGLES, circles: CIRCLES, trig: TRIG,
};
// Base templates + the additional SAT-level templates from math-extra.js. Extra templates come first in
// each pool so the more demanding items are well represented.
export const MATH_TEMPLATES = {};
for (const [skill, lv] of Object.entries(BASE_TEMPLATES)) {
  MATH_TEMPLATES[skill] = {};
  for (const l of ['e', 'm', 'h']) {
    const extra = (EXTRA[skill] && EXTRA[skill][l]) || [];
    const merged = [];
    const n = Math.max(extra.length, lv[l].length);
    for (let k = 0; k < n; k++) { if (extra[k]) merged.push(extra[k]); if (lv[l][k]) merged.push(lv[l][k]); }
    MATH_TEMPLATES[skill][l] = merged;
  }
}

// ---------------------------------------------------------------------------------------------
// Turning a template result into a question body
// ---------------------------------------------------------------------------------------------
const NUMERIC = /^-?\d+(\.\d+)?(\/\d+)?$/;
const display = (v) => (typeof v === 'number' ? num(v) : NUMERIC.test(v) ? v.replace('-', MINUS) : v);
const numericValue = (v) => {
  if (typeof v === 'number') return v;
  const m = String(v).match(/^(-?\d+)\/(\d+)$/);
  if (m) return Number(m[1]) / Number(m[2]);
  return NUMERIC.test(String(v)) ? Number(v) : NaN;
};

const decimals = (v) => { const s = String(round4(v)); return s.includes('.') ? s.split('.')[1].length : 0; };

function packChoices(rng, ans, wrong) {
  const correct = display(ans);
  const seenVal = new Set([numericValue(ans)].filter((x) => !Number.isNaN(x)));
  const seen = new Set([correct]);
  const out = [];
  for (const w of wrong) {
    if (w === undefined || w === null || (typeof w === 'number' && !Number.isFinite(w))) continue;
    const d = display(typeof w === 'number' ? round4(w) : w);
    const v = numericValue(typeof w === 'number' ? round4(w) : w);
    if (seen.has(d) || (!Number.isNaN(v) && seenVal.has(v))) continue;
    if (!Number.isNaN(v) && !Number.isNaN(numericValue(ans)) && decimals(v) > Math.max(decimals(numericValue(ans)), typeof ans === 'string' && ans.includes('/') ? 9 : 0)) continue; // implausible decimals
    seen.add(d); if (!Number.isNaN(v)) seenVal.add(v);
    out.push(d);
    if (out.length === 3) break;
  }
  // Fill any gap with near misses of the correct value.
  const base = numericValue(ans);
  for (let k = 1; out.length < 3 && k < 40 && !Number.isNaN(base); k++) {
    const fr = String(ans).match(/^(-?\d+)\/(\d+)$/);
    const cand = fr ? fracD(Number(fr[1]) + (k % 2 ? k : -k), Number(fr[2])) : num(base + (k % 2 ? 1 : -1) * Math.max(1, Math.round(Math.abs(base) * 0.1)) * Math.ceil(k / 2));
    const v = numericValue(cand.replace(MINUS, '-'));
    if (seen.has(cand) || seenVal.has(v)) continue;
    if (base > 0 && !(v > 0)) continue; // keep near-miss distractors on the same side of zero
    seen.add(cand); seenVal.add(v); out.push(cand);
  }
  if (out.length < 3) return null;
  const all = rng.shuffle([correct, ...out]);
  return { choices: all, answer: all.indexOf(correct) };
}

const sprAnswer = (ans) => {
  if (typeof ans === 'number') return String(round4(ans));
  return String(ans);
};

// Build one math question body for a skill at a level. `slot` picks the template and SPR/MCQ format.
export function buildMath(skill, level, slot, rng, region, expanded = false) {
  const basePool = MATH_TEMPLATES[skill][level];
  const pool = expanded ? basePool.concat(expansion[skill]?.[level] || []) : basePool;
  const ctx = {
    region,
    who: rng.pick(NAMES[region]).split(' ')[0],
    city: rng.pick(CITIES[region]),
    store: rng.pick(STORES[region]),
  };
  for (let attempt = 0; attempt < 60; attempt++) {
    const tpl = pool[(slot + Math.floor(attempt / 10)) % pool.length];
    const t = tpl(rng, ctx);
    if (!t) continue;
    // Every template may carry an independent check of its key; a failed check is a bug, never shipped.
    if (t.check !== undefined && !t.check) throw new Error(`Answer check failed in ${skill}/${level} template ${(slot + Math.floor(attempt / 10)) % pool.length}: ${t.prompt}`);
    const numeric = !Number.isNaN(numericValue(t.ans));
    if (numeric && !Number.isFinite(numericValue(t.ans))) throw new Error(`Non-finite answer in ${skill}/${level}`);
    // About a quarter of numeric items are student-produced responses (as on the digital SAT).
    const preferSpr = [1, 4].includes((Math.floor(slot / pool.length) + slot) % 7);
    const useSpr = numeric && !t.mcq && (t.spr || preferSpr);
    const base = { prompt: t.prompt, explanation: t.explanation };
    if (t.table) base.table = t.table;
    if (useSpr) {
      const a = sprAnswer(t.ans);
      if (a.replace('-', '').length > 6) continue; // must fit the answer grid
      return { ...base, type: 'spr', answer: a };
    }
    const packed = packChoices(rng, t.ans, t.wrong || []);
    if (!packed) continue;
    return { ...base, type: 'mcq', ...packed };
  }
  throw new Error(`No valid ${level} template for ${skill}`);
}

// Generator interface used by generate.js: (rng, i, region, lvl) -> question body.
const LEVEL_KEYS = ['e', 'm', 'h'];
export const MATH_GENERATORS = {};
for (const skill of Object.keys(BASE_TEMPLATES)) {
  // Generation is sequential and deterministic, so remembering what was already produced lets us avoid
  // shipping two identical items in one skill (small parameter ranges can collide).
  const seenKeys = new Set();
  const stems = new Set();
  MATH_GENERATORS[skill] = (rng, i, region, lvl) => {
    if (i === 0) { seenKeys.clear(); stems.clear(); }
    let q;
    for (let k = 0; k < 40; k++) {
      q = buildMath(skill, LEVEL_KEYS[lvl], Math.floor(i / 3) + Math.floor(k / 4), rng, region, i >= 120);
      const key = `${q.prompt}|${JSON.stringify(q.table || "")}|${(q.choices || []).slice().sort().join("|")}|${q.type === "spr" ? q.answer : ""}`;
      const stem = JSON.stringify([q.prompt, q.table]);
      if (!seenKeys.has(key) && (i < 120 || !stems.has(stem))) {
        stems.add(stem); seenKeys.add(key); return q;
      }
    }
    throw new Error(`Could not produce a unique ${skill} item for slot ${i}`);
  };
}
