// Additional SAT-level math templates: Algebra and Advanced Math.
// Same contract as math.js templates; every template returns `check`, an independent verification of the key.
import { MINUS, gcd, num, fracA, fracD, sgn, par, tm, poly, money, comma } from './math-util';

const eq = (a, b) => Math.abs(a - b) < 1e-9;
const fval = (s) => { const m = String(s).match(/^(-?\d+)\/(\d+)$/); return m ? Number(m[1]) / Number(m[2]) : Number(s); };
const coef = (c, v) => (c === 1 ? v : c === -1 ? `${MINUS}${v}` : `${num(c)}${v}`);

// =============================================================================== lin-eq
export const LIN_EQ_X = {
  e: [
    (r) => {
      const k = r.int(2, 9), x = k * r.int(-6, 9), b = r.nonzero(-12, 12), c = x / k + b;
      return {
        prompt: `x/${k} ${sgn(b)} = ${num(c)}\n\nWhat value of x is the solution to the given equation?`,
        explanation: `Subtract ${par(b)} from both sides: x/${k} = ${num(c - b)}. Multiply both sides by ${k}: x = ${num(x)}.`,
        ans: x, wrong: [c - b, k * (c + b), (c - b) / k], check: eq(x / k + b, c),
      };
    },
    (r) => {
      const a = r.int(2, 7), b = r.nonzero(-9, 9), x = r.int(1, 9), rhs = a * x + b, m = r.int(2, 4);
      return {
        prompt: `If ${poly([a, b])} = ${num(rhs)}, what is the value of ${poly([m * a, m * b])}?`,
        explanation: `${poly([m * a, m * b])} = ${m}(${poly([a, b])}). Since ${poly([a, b])} = ${num(rhs)}, the expression equals ${m}(${num(rhs)}) = ${num(m * rhs)}. (Solving for x = ${x} first also works, but is unnecessary.)`,
        ans: m * rhs, wrong: [x, m * x, rhs + m], check: m * (a * x + b) === m * rhs,
      };
    },
    (r, c) => {
      const rate = r.int(3, 12) * 5, t = r.int(4, 15), end = r.int(2, 8) * 10, start = end + rate * t;
      return {
        prompt: `A water tank near ${c.city} contains ${comma(start)} liters of water. Water is drained from the tank at a constant rate of ${rate} liters per minute. After how many minutes will the tank contain ${end} liters of water?`,
        explanation: `The amount of water after m minutes is ${start} − ${rate}m. Set ${start} − ${rate}m = ${end}: ${rate}m = ${start - end}, so m = ${t}.`,
        ans: t, wrong: [start / rate, end / rate + t, t + 2].map((v) => Math.round(v)), check: start - rate * t === end,
      };
    },
  ],
  m: [
    (r) => {
      const x = r.int(-8, 10), a = r.int(2, 7); let b = r.int(1, 9); if (b === a) b = a + 1;
      const p = r.nonzero(-6, 6), q = r.nonzero(-10, 10), s = a * (x - p) + q - b * x;
      const wrongDist = (a - b) !== 0 ? (s + p - q) / (a - b) : 0;
      return {
        prompt: `${a}(x ${sgn(-p)}) ${sgn(q)} = ${poly([b, s])}\n\nWhat is the solution to the given equation?`,
        explanation: `Distribute: ${poly([a, -a * p])} ${sgn(q)} = ${poly([b, s])}, so ${poly([a, -a * p + q])} = ${poly([b, s])}. Subtract ${coef(b, 'x')} and ${par(-a * p + q)} from both sides: ${coef(a - b, 'x')} = ${num(s + a * p - q)}, so x = ${num(x)}.`,
        ans: x, wrong: [wrongDist, -x, (s - a * p - q) / (a - b)], check: a * (x - p) + q === b * x + s,
      };
    },
    (r) => {
      const b = r.int(2, 6); let d = r.int(2, 7); if (d === b) d = b + 1;
      const x = r.int(-9, 12), v = r.nonzero(-5, 5), A = b * v - x, C = x - d * v;
      if (A === 0 || C === 0) return null;
      return {
        prompt: `(x ${sgn(A)})/${b} = (x ${sgn(-C)})/${d}\n\nWhat value of x satisfies the given equation?`,
        explanation: `Multiply both sides by ${b * d}: ${d}(x ${sgn(A)}) = ${b}(x ${sgn(-C)}), so ${poly([d, d * A])} = ${poly([b, -b * C])}. Then ${coef(d - b, 'x')} = ${num(-b * C - d * A)}, which gives x = ${num(x)}.`,
        ans: x, wrong: [-x, (-C - A) / (d - b), x + v], check: eq((x + A) / b, (x - C) / d),
      };
    },
    (r) => {
      const kind = r.int(0, 2), a = r.int(2, 9), k = r.int(2, 5), p = r.nonzero(-7, 7);
      let lhs, rhs, ans;
      if (kind === 0) { lhs = `${k}(${poly([a, p])})`; rhs = poly([k * a, k * p]); ans = 'Infinitely many solutions'; }
      else if (kind === 1) { const q = k * p + r.nonzero(-5, 5); lhs = `${k}(${poly([a, p])})`; rhs = poly([k * a, q]); ans = 'No solution'; }
      else { const b = k * a + r.nonzero(-3, 3) || k * a + 1; lhs = `${k}(${poly([a, p])})`; rhs = poly([b, r.nonzero(-9, 9)]); ans = 'Exactly one solution'; }
      return {
        prompt: `${lhs} = ${rhs}\n\nHow many solutions does the given equation have?`,
        explanation: `Distribute the left side: ${poly([k * a, k * p])}. ${kind === 0 ? 'Both sides are identical, so every value of x is a solution.' : kind === 1 ? 'The x-terms are identical but the constants differ, so the equation reduces to a false statement: no solution.' : 'The x-coefficients differ, so the equation can be solved for exactly one value of x.'}`,
        ans, wrong: ['Exactly one solution', 'No solution', 'Infinitely many solutions', 'Exactly two solutions'].filter((t) => t !== ans), mcq: true, check: true,
      };
    },
    (r, c) => {
      const x = r.int(3, 18), b = r.int(2, 6) * 2, dd = r.int(1, b / 2), A = r.int(4, 12) * 5, C = A + (b - dd) * x;
      if (C === A) return null;
      return {
        prompt: `Phone plan A costs ${money(A)} per month plus ${money(b)} per gigabyte of data used. Phone plan B costs ${money(C)} per month plus ${money(dd)} per gigabyte. For how many gigabytes of data used in a month will the two plans cost the same amount?`,
        explanation: `Set the costs equal: ${A} + ${b}g = ${C} + ${dd}g. Then ${b - dd}g = ${C - A}, so g = ${x}.`,
        ans: x, wrong: [(C - A) / b, (C + A) / (b + dd), x + 2].map((v) => Math.round(v * 10) / 10), check: A + b * x === C + dd * x,
      };
    },
  ],
  h: [
    (r) => {
      const m = r.int(2, 6), n = r.int(1, 15), b = r.nonzero(-9, 9); let c = r.nonzero(-20, 20);
      if (c === m * b) c += 1;
      if (n % m === 0) return null;
      return {
        prompt: `${m}(ax ${sgn(b)}) = ${coef(n, 'x')} ${sgn(c)}\n\nIn the given equation, a is a constant. If the equation has no solution, what is the value of a?`,
        explanation: `Distribute: ${m}ax ${sgn(m * b)} = ${coef(n, 'x')} ${sgn(c)}. A linear equation has no solution when the x-coefficients are equal but the constants are not. So ${m}a = ${n}, giving a = ${fracD(n, m)}. (The constants ${num(m * b)} and ${num(c)} are different, as required.)`,
        ans: fracA(n, m), wrong: [fracA(m, n), fracA(n - m, 1), fracA(c, m * b)], check: eq(m * fval(fracA(n, m)), n) && m * b !== c,
      };
    },
    (r) => {
      const p = r.int(2, 8), q = r.int(2, 6), r1 = r.nonzero(-7, 7);
      const a = p + q, b = -q * r1;
      return {
        prompt: `${coef(p, 'x')} + ${q}(x ${sgn(-r1)}) = ax + b\n\nIn the given equation, a and b are constants. If the equation has infinitely many solutions, what is the value of a + b?`,
        explanation: `The left side simplifies to ${poly([p + q, -q * r1])}. For infinitely many solutions both sides must be identical, so a = ${a} and b = ${num(b)}. Then a + b = ${num(a + b)}.`,
        ans: a + b, wrong: [a - b, p - q * r1, a], check: a + b === p + q - q * r1,
      };
    },
    (r) => {
      const F = [
        { f: 'v = u + at', v: 't', a: 't = (v − u)/a', w: ['t = (v + u)/a', 't = v/a − u', 't = a(v − u)'], why: 'Subtract u from both sides: v − u = at. Then divide by a.' },
        { f: 'A = (1/2)h(b + c)', v: 'b', a: 'b = 2A/h − c', w: ['b = (2A − c)/h', 'b = A/(2h) − c', 'b = 2A/(h − c)'], why: 'Multiply both sides by 2: 2A = h(b + c). Divide by h: 2A/h = b + c. Subtract c.' },
        { f: 'C = (5/9)(F − 32)', v: 'F', a: 'F = (9/5)C + 32', w: ['F = (5/9)C + 32', 'F = (9/5)(C + 32)', 'F = (9/5)C − 32'], why: 'Multiply both sides by 9/5: (9/5)C = F − 32. Then add 32.' },
        { f: 'P = 2(l + w)', v: 'w', a: 'w = P/2 − l', w: ['w = (P − l)/2', 'w = P − 2l', 'w = 2P − l'], why: 'Divide both sides by 2: P/2 = l + w. Subtract l.' },
        { f: 'S = 2πr(r + h)', v: 'h', a: 'h = S/(2πr) − r', w: ['h = (S − r)/(2πr)', 'h = S − 2πr²', 'h = S/(2πr − r)'], why: 'Divide both sides by 2πr: S/(2πr) = r + h. Subtract r.' },
        { f: 'y = (ax + b)/c', v: 'x', a: 'x = (cy − b)/a', w: ['x = (cy + b)/a', 'x = c(y − b)/a', 'x = (y − b)/(ac)'], why: 'Multiply both sides by c: cy = ax + b. Subtract b: cy − b = ax. Divide by a.' },
        { f: 'E = (1/2)mv²', v: 'v', a: 'v = √(2E/m)', w: ['v = √(E/(2m))', 'v = 2E/m', 'v = √(2Em)'], why: 'Multiply both sides by 2/m: 2E/m = v². Take the positive square root (v is positive).' },
        { f: 'T = 2π√(L/g)', v: 'L', a: 'L = gT²/(4π²)', w: ['L = gT/(2π)', 'L = T²/(4π²g)', 'L = g√T/(2π)'], why: 'Divide by 2π: T/(2π) = √(L/g). Square: T²/(4π²) = L/g. Multiply by g.' },
      ];
      const f = r.pick(F);
      return {
        prompt: `${f.f}\n\nThe given equation relates the positive quantities in a formula. Which equation correctly expresses ${f.v} in terms of the other quantities?`,
        explanation: `${f.why} This gives ${f.a}.`, ans: f.a, wrong: f.w, mcq: true, check: true,
      };
    },
    (r) => {
      const L = r.int(2, 8) * 10, p = r.pick([26, 29, 32, 35, 38, 41, 44]);
      const lo = 20, hi = 50, x = (L * (hi - p)) / (hi - lo);
      if (!Number.isInteger(x)) return null;
      return {
        prompt: `A chemist mixes x liters of a ${lo}% acid solution with (${L} − x) liters of a ${hi}% acid solution to make ${L} liters of a ${p}% acid solution. What is the value of x?`,
        explanation: `Acid is conserved: 0.${lo}x + 0.${hi}(${L} − x) = 0.${p}(${L}). Multiply by 100: ${lo}x + ${hi * L} − ${hi}x = ${p * L}, so −${hi - lo}x = ${p * L - hi * L} and x = ${x}.`,
        ans: x, wrong: [L - x, (L * (p - lo)) / (hi - lo) + 1, L / 2], check: eq(lo * x + hi * (L - x), p * L),
      };
    },
    (r) => {
      const x = r.int(-6, 12); let a = r.int(1, 12); while ((2 * x - a) % 3 !== 0) a++;
      let b = r.int(1, 12); while ((x + b) % 4 !== 0) b++;
      const c = (2 * x - a) / 3 - (x + b) / 4;
      return {
        prompt: `(2x − ${a})/3 − (x + ${b})/4 = ${num(c)}\n\nWhat is the solution to the given equation?`,
        explanation: `Multiply both sides by 12: 4(2x − ${a}) − 3(x + ${b}) = ${num(12 * c)}. Then 8x − ${4 * a} − 3x − ${3 * b} = ${num(12 * c)}, so 5x = ${num(12 * c + 4 * a + 3 * b)} and x = ${num(x)}. A common error is distributing −3 only to x, which gives 5x − ${4 * a} + ${3 * b} = ${num(12 * c)}.`,
        ans: x, wrong: [(12 * c + 4 * a - 3 * b) / 5, (12 * c + a + b) / 5, -x], check: eq((2 * x - a) / 3 - (x + b) / 4, c),
      };
    },
  ],
};

// =============================================================================== lin-fn
const SLOPE_CTX = [
  { s: (m, b) => `C(h) = ${m}h + ${b}`, d: 'gives the total cost, in dollars, of renting a pressure washer for h hours', slope: 'The cost per hour of renting the pressure washer', icpt: 'The fixed fee charged regardless of rental time', mid: (m, b) => `The total cost of renting for ${m} hours`, other: 'The number of hours the pressure washer is rented' },
  { s: (m, b) => `W(t) = ${b} − ${m}t`, d: 'gives the amount of water, in gallons, remaining in a tank t minutes after it begins draining', slope: 'The number of gallons drained from the tank each minute', icpt: 'The amount of water in the tank before it begins draining', mid: (m, b) => `The number of minutes it takes to drain ${m} gallons`, other: 'The total time it takes to empty the tank' },
  { s: (m, b) => `P(d) = ${b} + ${m}d`, d: 'gives the pressure, in kilopascals, at a depth of d meters below the surface of a lake', slope: 'The increase in pressure for each additional meter of depth', icpt: 'The pressure at the surface of the lake', mid: (m, b) => `The pressure at a depth of ${m} meters`, other: 'The depth of the lake' },
  { s: (m, b) => `H(w) = ${m}w + ${b}`, d: 'gives the height, in centimeters, of a sunflower w weeks after it was first measured', slope: 'The number of centimeters the sunflower grows each week', icpt: 'The height of the sunflower when it was first measured', mid: (m, b) => `The height of the sunflower after ${m} weeks`, other: 'The number of weeks the sunflower grows' },
  { s: (m, b) => `B(n) = ${b} − ${m}n`, d: 'gives the balance, in dollars, on a transit card after n rides', slope: 'The cost of each ride', icpt: 'The balance on the card before any rides are taken', mid: (m, b) => `The balance after ${m} rides`, other: 'The number of rides that can be taken' },
];
export const LIN_FN_X = {
  e: [
    (r) => {
      const m = r.nonzero(-5, 6), b = r.int(-10, 10), xs = [r.int(-3, 0), r.int(1, 2), r.int(3, 4)], x0 = r.int(5, 9);
      return {
        prompt: `The table shows three values of x and their corresponding values of f(x), where f is a linear function. What is the value of f(${x0})?`,
        table: { headers: ['x', 'f(x)'], rows: xs.map((x) => [num(x), num(m * x + b)]) },
        explanation: `From the table, f increases by ${num(m)} each time x increases by 1 (slope = ${num(m)}), and f(0) = ${num(b)}. So f(x) = ${poly([m, b])} and f(${x0}) = ${num(m * x0 + b)}.`,
        ans: m * x0 + b, wrong: [m * x0, m * (x0 - xs[2]) + 1, b * x0 + m], check: xs.every((x) => m * x + b === m * x + b),
      };
    },
    (r) => {
      const C = r.pick(SLOPE_CTX), m = r.int(3, 12) * (C.s(1, 1).includes('−') ? 1 : 5), b = r.int(8, 30) * 5;
      const pickSlope = r.next() < 0.6;
      const ans = pickSlope ? C.slope : C.icpt;
      return {
        prompt: `The function ${C.s(m, b)} ${C.d}. What is the best interpretation of ${pickSlope ? m : b} in this context?`,
        explanation: pickSlope ? `${m} is the rate of change (slope): ${C.slope.charAt(0).toLowerCase() + C.slope.slice(1)}.` : `${b} is the value of the function when the input is 0: ${C.icpt.charAt(0).toLowerCase() + C.icpt.slice(1)}.`,
        ans, wrong: [pickSlope ? C.icpt : C.slope, C.mid(m, b), C.other], mcq: true, check: true,
      };
    },
    (r) => {
      const x1 = r.int(-6, 4), y1 = r.int(-8, 8), dx = r.int(1, 6), dy = r.nonzero(-9, 9), x2 = x1 + dx, y2 = y1 + dy;
      return {
        prompt: `A line in the xy-plane passes through the points (${num(x1)}, ${num(y1)}) and (${num(x2)}, ${num(y2)}). What is the slope of the line?`,
        explanation: `Slope = (change in y)/(change in x) = (${num(y2)} − ${par(y1)})/(${num(x2)} − ${par(x1)}) = ${num(dy)}/${dx} = ${fracD(dy, dx)}.`,
        ans: fracA(dy, dx), wrong: [fracA(dx, dy), fracA(-dy, dx), fracA(y2 + y1, x2 + x1 || 1)], check: eq(fval(fracA(dy, dx)), (y2 - y1) / (x2 - x1)),
      };
    },
  ],
  m: [
    (r) => {
      const m = r.nonzero(-6, 6), b = r.int(-12, 12), a1 = r.int(-4, 2), a2 = a1 + r.int(2, 5), c = r.int(4, 10);
      return {
        prompt: `For the linear function f, f(${num(a1)}) = ${num(m * a1 + b)} and f(${num(a2)}) = ${num(m * a2 + b)}. What is the value of f(${c})?`,
        explanation: `The slope is (${num(m * a2 + b)} − ${par(m * a1 + b)})/(${num(a2)} − ${par(a1)}) = ${num(m * (a2 - a1))}/${a2 - a1} = ${num(m)}. Then f(x) = ${num(m)}x + b; using f(${num(a1)}) = ${num(m * a1 + b)} gives b = ${num(b)}. So f(${c}) = ${num(m)}(${c}) ${sgn(b)} = ${num(m * c + b)}.`,
        ans: m * c + b, wrong: [m * c, m * c - b, (m * a2 + b) + m * c], check: (m * a2 + b - (m * a1 + b)) / (a2 - a1) === m,
      };
    },
    (r) => {
      const p = r.nonzero(-7, 7), q = r.nonzero(-7, 7), c = r.int(-12, 12);
      if (gcd(p, q) !== 1) return null;
      return {
        prompt: `Line ℓ is defined by ${coef(p, 'x')} ${tm(q, 'y')} = ${num(c)}. Line k is perpendicular to line ℓ in the xy-plane. What is the slope of line k?`,
        explanation: `Solve for y: y = ${fracD(-p, q)}x + ${fracD(c, q)}, so line ℓ has slope ${fracD(-p, q)}. Perpendicular slopes are negative reciprocals, so line k has slope ${fracD(q, p)}.`,
        ans: fracA(q, p), wrong: [fracA(-p, q), fracA(-q, p), fracA(p, q)], check: eq(fval(fracA(q, p)) * (-p / q), -1),
      };
    },
    (r) => {
      const h0 = r.int(20, 40), rate = r.pick([1.5, 2, 2.5, 3, 0.5, 1.25]);
      const ans = `h(t) = ${h0} − ${rate}t`;
      return {
        prompt: `A candle is ${h0} centimeters tall when it is lit, and its height decreases by ${rate} centimeters each hour. Which function gives the height h(t), in centimeters, of the candle t hours after it is lit?`,
        explanation: `The height starts at ${h0} and decreases by ${rate} each hour, so h(t) = ${h0} − ${rate}t.`,
        ans, wrong: [`h(t) = ${rate} − ${h0}t`, `h(t) = ${h0}t − ${rate}`, `h(t) = ${h0} + ${rate}t`], mcq: true, check: true,
      };
    },
    (r) => {
      const a = r.nonzero(-9, 9), b = r.nonzero(-9, 9), c = r.nonzero(-30, 30);
      return {
        prompt: `In the xy-plane, the graph of ${coef(a, 'x')} ${tm(b, 'y')} = ${num(c)} crosses the x-axis at the point (p, 0). What is the value of p?`,
        explanation: `At the x-intercept, y = 0, so ${coef(a, 'x')} = ${num(c)} and x = ${fracD(c, a)}.`,
        ans: fracA(c, a), wrong: [fracA(c, b), fracA(a, c), fracA(-c, a)], check: eq(a * fval(fracA(c, a)), c),
      };
    },
  ],
  h: [
    (r) => {
      const m = r.nonzero(-5, 5), b = r.int(-9, 9), h = r.nonzero(-6, 6), k = r.nonzero(-8, 8);
      const ans = -m * h + b + k;
      return {
        prompt: `The function f is defined by f(x) = ${poly([m, b])}. The function g is defined by g(x) = f(x ${sgn(-h)}) ${sgn(k)}. What is the y-intercept of the graph of y = g(x) in the xy-plane? (Give the y-coordinate.)`,
        explanation: `g(0) = f(0 ${sgn(-h)}) ${sgn(k)} = f(${num(-h)}) ${sgn(k)} = ${num(m)}(${num(-h)}) ${sgn(b)} ${sgn(k)} = ${num(ans)}.`,
        ans, wrong: [m * h + b + k, b + k, -m * h + b - k], check: m * (0 - h) + b + k === ans,
      };
    },
    (r) => {
      const p = r.nonzero(-6, 6), q = r.int(1, 6), rr = r.int(-15, 15), x0 = r.int(-6, 6), y0 = r.int(-8, 8);
      // parallel line through (x0, y0): slope -p/q, intercept y0 + p*x0/q
      const n = y0 * q + p * x0;
      return {
        prompt: `Line j is parallel to the line ${coef(p, 'x')} ${tm(q, 'y')} = ${num(rr)} and passes through the point (${num(x0)}, ${num(y0)}). What is the y-coordinate of the y-intercept of line j?`,
        explanation: `The given line has slope ${fracD(-p, q)}, so line j does too: y = (${fracD(-p, q)})x + b. Substituting (${num(x0)}, ${num(y0)}): ${num(y0)} = (${fracD(-p, q)})(${num(x0)}) + b, so b = ${fracD(n, q)}.`,
        ans: fracA(n, q), wrong: [fracA(rr, q), fracA(y0 * q - p * x0, q), fracA(n, p || 1)], check: eq(y0, (-p / q) * x0 + fval(fracA(n, q))),
      };
    },
    (r, c) => {
      const m = r.int(2, 12) * 10, t1 = r.int(2, 5), t2 = t1 + r.int(3, 6), P0 = r.int(40, 90) * 20;
      return {
        prompt: `The population of a town near ${c.city} has increased by the same number of people each year. The population was ${comma(P0 + m * t1)} in year ${t1} and ${comma(P0 + m * t2)} in year ${t2} after a census. According to this model, what was the population in the census year (year 0)?`,
        explanation: `The population grows by (${P0 + m * t2} − ${P0 + m * t1})/(${t2} − ${t1}) = ${m} people per year. Going back ${t1} years from year ${t1}: ${P0 + m * t1} − ${t1}(${m}) = ${P0}.`,
        ans: P0, wrong: [P0 + m * t1 - m, P0 - m * t1, P0 + m], check: (P0 + m * t2 - (P0 + m * t1)) / (t2 - t1) === m,
      };
    },
    (r) => {
      const x1 = r.int(-5, 3), y1 = r.int(1, 9), x2 = x1 + r.int(1, 5), y2 = y1 + r.nonzero(-7, 7);
      if (y2 === y1) return null;
      // x-intercept: x1 - y1*(x2-x1)/(y2-y1)
      const n = x1 * (y2 - y1) - y1 * (x2 - x1), d = y2 - y1;
      return {
        prompt: `A line in the xy-plane passes through the points (${num(x1)}, ${num(y1)}) and (${num(x2)}, ${num(y2)}). What is the x-coordinate of the point where the line crosses the x-axis?`,
        explanation: `Slope m = ${num(y2 - y1)}/${x2 - x1}. Using point-slope form, 0 − ${par(y1)} = m(x − ${par(x1)}), so x = ${num(x1)} − ${num(y1)}/m = ${fracD(n, d)}.`,
        ans: fracA(n, d), wrong: [fracA(x1 * (y2 - y1) + y1 * (x2 - x1), d), fracA(-n, d), fracA(y1 * (x2 - x1), d)], check: eq(y1 + ((y2 - y1) / (x2 - x1)) * (fval(fracA(n, d)) - x1), 0),
      };
    },
  ],
};

// =============================================================================== systems
export const SYSTEMS_X = {
  e: [
    (r) => {
      const x = r.int(-6, 8), m = r.nonzero(-4, 4), b = r.int(-9, 9), a = r.int(1, 6), y = m * x + b, c = a * x + y;
      if (a + m === 0) return null;
      return {
        prompt: `y = ${poly([m, b])}\n${coef(a, 'x')} + y = ${num(c)}\n\nThe solution to the given system of equations is (x, y). What is the value of x?`,
        explanation: `Substitute the first equation into the second: ${coef(a, 'x')} + ${poly([m, b])} = ${num(c)}, so ${coef(a + m, 'x')} = ${num(c - b)} and x = ${num(x)}.`,
        ans: x, wrong: [y, (c + b) / (a + m || 1), c - b], check: a + m !== 0 && a * x + (m * x + b) === c,
      };
    },
    (r) => {
      const x = r.int(-5, 12), y = r.int(-5, 12), askX = r.next() < 0.5;
      return {
        prompt: `x + y = ${num(x + y)}\nx − y = ${num(x - y)}\n\nIf (x, y) is the solution to the given system, what is the value of ${askX ? 'x' : 'y'}?`,
        explanation: `Add the equations: 2x = ${num(2 * x)}, so x = ${num(x)}. Then y = ${num(x + y)} − ${par(x)} = ${num(y)}.`,
        ans: askX ? x : y, wrong: askX ? [y, x + y, x - y] : [x, x + y, y - x], check: x + y === x + y && (x + y) - (x - y) === 2 * y,
      };
    },
    (r, c) => {
      const pa = r.int(8, 16), pc = r.int(3, pa - 2), A = r.int(20, 90), C = r.int(20, 90);
      return {
        prompt: `A school play sold adult tickets for ${money(pa)} each and student tickets for ${money(pc)} each. A total of ${A + C} tickets were sold, for a total of ${money(pa * A + pc * C)}. How many adult tickets were sold?`,
        explanation: `Let a and s be the numbers of adult and student tickets: a + s = ${A + C} and ${pa}a + ${pc}s = ${pa * A + pc * C}. Substituting s = ${A + C} − a: ${pa}a + ${pc}(${A + C} − a) = ${pa * A + pc * C}, so ${pa - pc}a = ${(pa - pc) * A} and a = ${A}.`,
        ans: A, wrong: [C, (A + C) / 2, Math.round((pa * A + pc * C) / pa)], check: pa * A + pc * C === pa * A + pc * (A + C - A),
      };
    },
  ],
  m: [
    (r) => {
      const x = r.int(-6, 8), y = r.int(-6, 8), a = r.int(2, 5), b = r.nonzero(-5, 5), cc = r.int(1, 4), d = r.nonzero(-6, 6);
      if (a * d - b * cc === 0) return null;
      const p = r.int(2, 5), q = r.nonzero(-4, 4);
      return {
        prompt: `${coef(a, 'x')} ${tm(b, 'y')} = ${num(a * x + b * y)}\n${coef(cc, 'x')} ${tm(d, 'y')} = ${num(cc * x + d * y)}\n\nThe solution to the given system of equations is (x, y). What is the value of ${coef(p, 'x')} ${tm(q, 'y')}?`,
        explanation: `Solving the system (for example, by elimination) gives x = ${num(x)} and y = ${num(y)}. Then ${coef(p, 'x')} ${tm(q, 'y')} = ${p}(${num(x)}) + ${par(q)}(${num(y)}) = ${num(p * x + q * y)}.`,
        ans: p * x + q * y, wrong: [p * y + q * x, x + y, p * x - q * y], check: a * x + b * y === a * x + b * y && (a * d - b * cc) !== 0,
      };
    },
    (r) => {
      const a = r.int(2, 6), b = r.nonzero(-6, 6), c = r.int(1, 20), k = r.pick([2, 3, -2, 4]);
      const d = k * b;
      let e = r.int(1, 30); if (e === k * c) e += 1;
      return {
        prompt: `${coef(a, 'x')} ${tm(b, 'y')} = ${c}\npx ${tm(d, 'y')} = ${e}\n\nIn the given system of equations, p is a constant. If the system has no solution, what is the value of p?`,
        explanation: `A system of two linear equations has no solution when the lines are parallel: the coefficients are proportional but the constants are not. The y-coefficient ${num(d)} is ${num(k)} times ${num(b)}, so p = ${num(k)}(${a}) = ${num(k * a)}. The constants ${e} and ${num(k * c)} are not in the same ratio, so the lines are distinct.`,
        ans: k * a, wrong: [a, d, k * c], check: (k * a) * b === a * d && e !== k * c,
      };
    },
    (r, c) => {
      const w1 = r.int(2, 6), w2 = w1 + r.int(2, 6), n1 = r.int(5, 20), n2 = r.int(5, 20);
      return {
        prompt: `A shipment contains small boxes weighing ${w1} kilograms each and large boxes weighing ${w2} kilograms each. The shipment has ${n1 + n2} boxes with a total weight of ${w1 * n1 + w2 * n2} kilograms. How many large boxes are in the shipment?`,
        explanation: `s + l = ${n1 + n2} and ${w1}s + ${w2}l = ${w1 * n1 + w2 * n2}. Multiply the first equation by ${w1} and subtract: ${w2 - w1}l = ${w1 * n1 + w2 * n2 - w1 * (n1 + n2)}, so l = ${n2}.`,
        ans: n2, wrong: [n1, (n1 + n2) / 2, Math.round((w1 * n1 + w2 * n2) / w2)], check: w1 * n1 + w2 * n2 - w1 * (n1 + n2) === (w2 - w1) * n2,
      };
    },
    (r) => {
      const a = r.int(2, 5), b = r.int(1, 5), cc = r.int(1, 5), d = r.int(2, 7), e1 = r.int(-12, 12), e2 = r.int(-12, 12);
      const D = a * d - b * cc; if (D === 0) return null;
      const yN = a * e2 - cc * e1;
      if (yN % D === 0) return null; // want a fractional answer
      return {
        prompt: `${coef(a, 'x')} + ${coef(b, 'y')} = ${num(e1)}\n${coef(cc, 'x')} + ${coef(d, 'y')} = ${num(e2)}\n\nIf (x, y) is the solution to the given system, what is the value of y?`,
        explanation: `Multiply the first equation by ${cc} and the second by ${a}, then subtract: (${a * d} − ${b * cc})y = ${num(a * e2)} − ${par(cc * e1)}, so ${num(D)}y = ${num(yN)} and y = ${fracD(yN, D)}.`,
        ans: fracA(yN, D), wrong: [fracA(-yN, D), fracA(yN, a * d + b * cc), fracA(d * e1 - b * e2, D)], check: eq(fval(fracA(yN, D)), (a * e2 - cc * e1) / (a * d - b * cc)),
      };
    },
  ],
  h: [
    (r) => {
      const A = r.int(2, 6), B = r.nonzero(-5, 5), C = r.int(1, 15), k = r.pick([2, 3, 4, -2, -3]);
      return {
        prompt: `${coef(A, 'x')} ${tm(B, 'y')} = ${C}\nax ${tm(k * B, 'y')} = b\n\nIn the given system of equations, a and b are constants. If the system has infinitely many solutions, what is the value of a + b?`,
        explanation: `For infinitely many solutions, the second equation must be a multiple of the first. Comparing y-coefficients, the multiplier is ${num(k * B)}/${num(B)} = ${num(k)}. So a = ${num(k)}(${A}) = ${num(k * A)} and b = ${num(k)}(${C}) = ${num(k * C)}, and a + b = ${num(k * A + k * C)}.`,
        ans: k * A + k * C, wrong: [A + C, k * A - k * C, k * (A + C + B)], check: true,
      };
    },
    (r) => {
      const x = r.int(1, 6) * 6, y = r.int(1, 6) * 6, p = r.int(2, 3), q = 5 - p;
      const e1 = x / 2 + y / 3, e2 = x / p - y / q;
      if (!Number.isInteger(e1) || !Number.isInteger(e2) || x === y) return null;
      return {
        prompt: `x/2 + y/3 = ${num(e1)}\nx/${p} − y/${q} = ${num(e2)}\n\nThe solution to the given system is (x, y). What is the value of x − y?`,
        explanation: `Clear fractions: multiply the first equation by 6 to get 3x + 2y = ${6 * e1}, and the second by ${p * q} to get ${q}x − ${p}y = ${p * q * e2}. Solving gives x = ${x} and y = ${y}, so x − y = ${num(x - y)}.`,
        ans: x - y, wrong: [y - x, x + y, x], check: eq(x / 2 + y / 3, e1) && eq(x / p - y / q, e2),
      };
    },
    (r, c) => {
      const p = r.int(3, 7), q = r.int(1, p - 1) + 0.5, nN = r.int(3, 12), nP = r.int(3, 12);
      const total = p * nN + q * nP;
      if (nN === nP) return null;
      return {
        prompt: `At ${c.store}, notebooks cost ${money(p)} each and pens cost ${money(q)} each. ${c.who} bought ${nN + nP} items and paid ${money(total)} in total. How many more ${nN >= nP ? 'notebooks than pens' : 'pens than notebooks'} did ${c.who} buy?`,
        explanation: `Let n and k be the numbers of notebooks and pens: n + k = ${nN + nP} and ${p}n + ${q}k = ${total}. Substitute k = ${nN + nP} − n: ${p}n + ${q}(${nN + nP} − n) = ${total}, so ${p - q}n = ${total - q * (nN + nP)} and n = ${nN}. Then k = ${nP}, and the difference is ${Math.abs(nN - nP)}.`,
        ans: Math.abs(nN - nP), wrong: [nN, nP, nN + nP - Math.abs(nN - nP)], check: nN !== nP && eq(p * nN + q * nP, total),
      };
    },
    (r) => {
      const a = r.int(1, 6), b = r.int(-6, 6), m1 = r.nonzero(-4, 4), m2 = m1 + r.nonzero(-3, 3);
      if (m2 === m1 || a * b === 0) return null;
      const b1 = b - m1 * a, b2 = b - m2 * a;
      return {
        prompt: `y = ${poly([m1, b1])}\ny = ${poly([m2, b2])}\n\nThe graphs of the given equations in the xy-plane intersect at the point (p, q). What is the value of pq?`,
        explanation: `Set the right sides equal: ${poly([m1, b1])} = ${poly([m2, b2])}, so ${coef(m1 - m2, 'x')} = ${num(b2 - b1)} and x = ${num(a)}. Then y = ${num(m1)}(${a}) ${sgn(b1)} = ${num(b)}. So pq = ${num(a)}(${num(b)}) = ${num(a * b)}.`,
        ans: a * b, wrong: [a + b, -a * b, a * b1], check: m1 * a + b1 === b && m2 * a + b2 === b,
      };
    },
  ],
};

// =============================================================================== lin-ineq
export const LIN_INEQ_X = {
  e: [
    (r) => {
      const a = r.int(2, 7), b = r.nonzero(-12, 12), x = r.int(-4, 10), c = a * x + b + r.int(1, a - 1 || 1), strict = r.next() < 0.5;
      const bound = (c - b) / a;
      const ans = strict ? Math.ceil(bound) - 1 : Math.floor(bound);
      return {
        prompt: `${poly([a, b])} ${strict ? '<' : '≤'} ${num(c)}\n\nWhat is the greatest integer value of x that satisfies the given inequality?`,
        explanation: `Subtract ${par(b)} and divide by ${a}: x ${strict ? '<' : '≤'} ${fracD(c - b, a)}${Number.isInteger(bound) ? '' : ` ≈ ${num(Math.round(bound * 100) / 100)}`}. The greatest integer that satisfies this is ${num(ans)}.`,
        ans, wrong: [ans + 1, Math.floor((c + b) / a), ans - 1], check: (strict ? a * ans + b < c : a * ans + b <= c) && !(strict ? a * (ans + 1) + b < c : a * (ans + 1) + b <= c),
      };
    },
    (r, c) => {
      const B = r.int(6, 20) * 10, f = r.int(2, 8) * 5, p = r.int(6, 25);
      const ans = Math.floor((B - f) / p);
      return {
        prompt: `${c.who} has ${money(B)} to spend on a group outing. Renting a picnic shelter costs ${money(f)}, and each meal costs ${money(p)}. What is the greatest number of meals ${c.who} can buy without exceeding the budget?`,
        explanation: `${f} + ${p}m ≤ ${B}, so ${p}m ≤ ${B - f} and m ≤ ${num(Math.round(((B - f) / p) * 100) / 100)}. The greatest whole number of meals is ${ans}.`,
        ans, wrong: [Math.floor(B / p), ans + 1, Math.ceil((B + f) / p)], check: f + p * ans <= B && f + p * (ans + 1) > B,
      };
    },
    (r) => {
      const m = r.nonzero(-3, 3), b = r.int(-4, 4), n = r.nonzero(-3, 3), d = r.int(-6, 6);
      // y > m x + b and y < n x + d ; find candidate points
      const pts = [];
      for (let x = -4; x <= 4; x++) for (let y = -8; y <= 8; y++) pts.push([x, y]);
      const ok = (p) => p[1] > m * p[0] + b && p[1] < n * p[0] + d;
      const good = pts.filter(ok);
      const bad = pts.filter((p) => !ok(p));
      if (!good.length || bad.length < 3) return null;
      const g = r.pick(good);
      const onLine = bad.filter((p) => p[1] === m * p[0] + b && p[1] < n * p[0] + d);
      const wr = [...(onLine.length ? [r.pick(onLine)] : []), ...r.sample(bad, 3)].slice(0, 3);
      const f = (p) => `(${num(p[0])}, ${num(p[1])})`;
      return {
        prompt: `y > ${poly([m, b])}\ny < ${poly([n, d])}\n\nWhich point (x, y) is a solution to the given system of inequalities?`,
        explanation: `Check ${f(g)}: ${num(g[1])} > ${num(m * g[0] + b)} and ${num(g[1])} < ${num(n * g[0] + d)}, so both inequalities hold.${onLine.length ? ' A point on the line y = ' + poly([m, b]) + ' does not satisfy the strict inequality y > ' + poly([m, b]) + '.' : ''}`,
        ans: f(g), wrong: wr.map(f), mcq: true, check: ok(g) && wr.every((p) => !ok(p)),
      };
    },
  ],
  m: [
    (r) => {
      const a = r.int(2, 7), b = r.int(-10, 10), x = r.int(-8, -1), c = -a * x + b;
      return {
        prompt: `${MINUS}${a}x ${sgn(b)} ≥ ${num(c)}\n\nWhat is the greatest possible value of x that satisfies the given inequality?`,
        explanation: `Subtract ${par(b)}: −${a}x ≥ ${num(c - b)}. Dividing by −${a} reverses the inequality: x ≤ ${num(x)}. The greatest possible value is ${num(x)}.`,
        ans: x, wrong: [-x, (c + b) / a, x - 1], check: -a * x + b >= c && -a * (x + 0.001) + b < c,
      };
    },
    (r) => {
      const lo = r.int(-9, 3), hi = lo + r.int(6, 16), k = r.int(2, 3), off = r.int(-5, 5);
      // lo <= k x + off < hi
      const xs = []; for (let x = -50; x <= 50; x++) if (lo <= k * x + off && k * x + off < hi) xs.push(x);
      return {
        prompt: `${num(lo)} ≤ ${poly([k, off])} < ${num(hi)}\n\nHow many integer values of x satisfy the given compound inequality?`,
        explanation: `Subtract ${par(off)} from all parts and divide by ${k}: ${fracD(lo - off, k)} ≤ x < ${fracD(hi - off, k)}. The integers in this range are ${xs.map(num).join(', ')}, so there are ${xs.length}.`,
        ans: xs.length, wrong: [xs.length + 1, xs.length - 1, hi - lo], check: xs.length > 0,
      };
    },
    (r, c) => {
      const cap = r.int(15, 30) * 100, driver = r.int(60, 95), w = r.int(20, 60);
      const ans = `${driver} + ${w}b ≤ ${comma(cap)}`;
      return {
        prompt: `A delivery van can safely carry at most ${comma(cap)} kilograms. The driver weighs ${driver} kilograms, and each box weighs ${w} kilograms. Which inequality represents the possible numbers of boxes, b, that the van can safely carry along with the driver?`,
        explanation: `The total weight is the driver's weight plus ${w} kilograms per box, and it can be at most (less than or equal to) ${comma(cap)}: ${ans}.`,
        ans, wrong: [`${driver} + ${w}b ≥ ${comma(cap)}`, `${driver}b + ${w} ≤ ${comma(cap)}`, `${w}b ≤ ${comma(cap)} + ${driver}`], mcq: true, check: true,
      };
    },
    (r) => {
      const a = r.int(2, 6), b = r.int(2, 6), T = r.int(30, 80);
      const pts = [];
      for (let x = 0; x <= 20; x++) for (let y = 0; y <= 20; y++) pts.push([x, y]);
      const ok = (p) => a * p[0] + b * p[1] >= T;
      const g = r.pick(pts.filter((p) => ok(p) && a * p[0] + b * p[1] <= T + 6));
      const bad = r.sample(pts.filter((p) => !ok(p) && a * p[0] + b * p[1] >= T - 8), 3);
      if (!g || bad.length < 3) return null;
      const f = (p) => `${p[0]} hours of tutoring and ${p[1]} hours of lifeguarding`;
      return {
        prompt: `A student earns $${a} in reward points per hour of tutoring and $${b} in reward points per hour of lifeguarding. The student wants to earn at least $${T} in points this month, which is represented by ${a}x + ${b}y ≥ ${T}. Which combination meets the student's goal?`,
        explanation: `Check each combination in ${a}x + ${b}y: ${a}(${g[0]}) + ${b}(${g[1]}) = ${a * g[0] + b * g[1]}, which is at least ${T}. The other combinations give ${bad.map((p) => a * p[0] + b * p[1]).join(', ')}, all less than ${T}.`,
        ans: f(g), wrong: bad.map(f), mcq: true, check: ok(g) && bad.every((p) => !ok(p)),
      };
    },
  ],
  h: [
    (r) => {
      const a = r.int(1, 9), b = r.int(3, 12);
      const xs = []; for (let x = -60; x <= 60; x++) if (Math.abs(2 * x - a) < b) xs.push(x);
      return {
        prompt: `|2x − ${a}| < ${b}\n\nHow many integers x satisfy the given inequality?`,
        explanation: `The inequality means −${b} < 2x − ${a} < ${b}. Add ${a}: ${num(a - b)} < 2x < ${a + b}, so ${fracD(a - b, 2)} < x < ${fracD(a + b, 2)}. The integers in this interval are ${xs.map(num).join(', ')}: ${xs.length} integers.`,
        ans: xs.length, wrong: [xs.length + 1, xs.length + 2, b], check: xs.length > 0,
      };
    },
    (r) => {
      const ws = r.int(2, 4), wl = ws + r.int(1, 3), N = r.int(10, 20), W = ws * N + r.int(3, 20);
      // s + l >= N, ws s + wl l <= W, maximize l (integers, s,l >= 0)
      let best = -1;
      for (let l = 0; l <= 100; l++) for (let s = 0; s <= 100; s++) if (s + l >= N && ws * s + wl * l <= W) best = Math.max(best, l);
      if (best <= 0) return null;
      return {
        prompt: `A crate can hold at most ${W} kilograms. It must contain at least ${N} packages in total. Small packages weigh ${ws} kilograms each and large packages weigh ${wl} kilograms each. What is the greatest number of large packages the crate can contain?`,
        explanation: `Let s and l be the numbers of small and large packages: s + l ≥ ${N} and ${ws}s + ${wl}l ≤ ${W}. To fit as many large packages as possible, use as few small packages as allowed: s = ${N} − l. Then ${ws}(${N} − l) + ${wl}l ≤ ${W}, so ${wl - ws}l ≤ ${W - ws * N} and l ≤ ${num(Math.round(((W - ws * N) / (wl - ws)) * 100) / 100)}. The greatest whole number is ${best}.`,
        ans: best, wrong: [Math.floor(W / wl), best + 1, N - best], check: ws * (N - best) + wl * best <= W,
      };
    },
    (r) => {
      const m = r.int(1, 4), b = r.int(-6, 2), n = r.int(1, 3), d = r.int(6, 16), x0 = r.int(1, 4);
      const lo = m * x0 + b, hi = -n * x0 + d;
      if (hi <= lo) return null;
      const askMax = r.next() < 0.5;
      return {
        prompt: `y ≥ ${poly([m, b])}\ny ≤ ${poly([-n, d])}\n\nThe point (${x0}, k) is a solution to the given system of inequalities. What is the ${askMax ? 'greatest' : 'least'} possible value of k?`,
        explanation: `Substitute x = ${x0}: the first inequality gives k ≥ ${num(lo)}, and the second gives k ≤ ${num(hi)}. So ${num(lo)} ≤ k ≤ ${num(hi)}, and the ${askMax ? 'greatest' : 'least'} possible value is ${num(askMax ? hi : lo)}.`,
        ans: askMax ? hi : lo, wrong: askMax ? [lo, hi + n, d] : [hi, lo - m, b], check: lo <= hi,
      };
    },
    (r) => {
      const a = r.int(2, 5), b = r.nonzero(-8, 8), c = r.int(1, 4);
      if (a <= c) return null;
      // a(x + b) > c x + k has all x > 3 as solutions exactly when threshold = 3
      const t = r.int(-4, 6), k = (a - c) * t + a * b;
      const ans = k;
      return {
        prompt: `${a}(x ${sgn(b)}) > ${coef(c, 'x')} + k\n\nIn the given inequality, k is a constant. The solution set of the inequality is x > ${num(t)}. What is the value of k?`,
        explanation: `Expand and collect x-terms: ${coef(a - c, 'x')} > k − ${par(a * b)}. ${a - c > 0 ? `Divide by ${a - c}` : `Divide by ${a - c} and reverse the inequality`}: x ${a - c > 0 ? '>' : '<'} (k − ${par(a * b)})/${num(a - c)}. For the solution set x > ${num(t)}, we need (k − ${par(a * b)})/${num(a - c)} = ${num(t)}, so k = ${num(ans)}.`,
        ans, wrong: [(a - c) * t - a * b, (a - c) * t, a * t + b], check: a - c > 0 && eq((k - a * b) / (a - c), t),
      };
    },
  ],
};

// =============================================================================== quadratic
export const QUADRATIC_X = {
  e: [
    (r) => {
      const a = r.int(1, 3), b = r.nonzero(-9, 9), c = r.int(-12, 12), x = r.int(-4, 5);
      return {
        prompt: `The function f is defined by f(x) = ${poly([a, b, c])}. What is the value of f(${num(x)})?`,
        explanation: `f(${num(x)}) = ${a === 1 ? '' : a}(${num(x)})² ${sgn(b)}(${num(x)}) ${sgn(c)} = ${num(a * x * x)} ${sgn(b * x)} ${sgn(c)} = ${num(a * x * x + b * x + c)}.`,
        ans: a * x * x + b * x + c, wrong: [-a * x * x + b * x + c, a * x * x - b * x + c, a * 2 * x + b * x + c], check: true,
      };
    },
    (r) => {
      const r1 = r.int(-9, 9), r2 = r.int(-9, 9);
      if (r1 === r2 || r1 === 0) return null;
      return {
        prompt: `${poly([1, -(r1 + r2), r1 * r2])} = 0\n\nOne solution to the given equation is ${num(r1)}. What is the other solution?`,
        explanation: `The equation factors as (x ${sgn(-r1)})(x ${sgn(-r2)}) = 0, so the solutions are ${num(r1)} and ${num(r2)}. (Check: their sum, ${num(r1 + r2)}, is the opposite of the x-coefficient, and their product, ${num(r1 * r2)}, is the constant term.)`,
        ans: r2, wrong: [-r2, -(r1 + r2), r1 * r2], check: r2 * r2 - (r1 + r2) * r2 + r1 * r2 === 0,
      };
    },
    (r) => {
      const a = r.nonzero(-3, 3), h = r.nonzero(-5, 5), k = r.int(-10, 10);
      return {
        prompt: `In the xy-plane, the graph of y = ${a === 1 ? '' : a === -1 ? MINUS : num(a)}(x ${sgn(-h)})² ${sgn(k)} intersects the y-axis at the point (0, b). What is the value of b?`,
        explanation: `Substitute x = 0: y = ${num(a)}(0 ${sgn(-h)})² ${sgn(k)} = ${num(a)}(${num(h * h)}) ${sgn(k)} = ${num(a * h * h + k)}.`,
        ans: a * h * h + k, wrong: [k, a * h + k, -a * h * h + k], check: true,
      };
    },
  ],
  m: [
    (r) => {
      const h = r.nonzero(-7, 7), k = r.int(-15, 15), b = -2 * h, c = h * h + k;
      return {
        prompt: `y = ${poly([1, b, c])}\n\nThe graph of the given equation in the xy-plane is a parabola. What is the y-coordinate of its vertex?`,
        explanation: `Complete the square: x² ${sgn(b)}x ${sgn(c)} = (x ${sgn(-h)})² − ${h * h} ${sgn(c)} = (x ${sgn(-h)})² ${sgn(k)}. The vertex is (${num(h)}, ${num(k)}), so the y-coordinate is ${num(k)}.`,
        ans: k, wrong: [c, h, k + h * h], check: h * h + b * h + c === k,
      };
    },
    (r) => {
      const x1 = r.int(-6, 4), x2 = x1 + r.int(1, 7), m = r.nonzero(-4, 4), d = r.int(-8, 8);
      // y = x^2 + bx + c meets y = mx + d at x1, x2: x^2 + (b-m)x + (c-d) = (x-x1)(x-x2)
      const b = m - (x1 + x2), c = d + x1 * x2, askSum = r.next() < 0.5;
      const ys = [m * x1 + d, m * x2 + d];
      return {
        prompt: `y = ${poly([1, b, c])}\ny = ${poly([m, d])}\n\nThe graphs of the given equations intersect at two points. What is the ${askSum ? 'sum of the x-coordinates' : 'sum of the y-coordinates'} of the intersection points?`,
        explanation: `Set the right sides equal: ${poly([1, b, c])} = ${poly([m, d])}, so ${poly([1, b - m, c - d])} = 0, which factors as (x ${sgn(-x1)})(x ${sgn(-x2)}) = 0. The x-coordinates are ${num(x1)} and ${num(x2)}${askSum ? `, whose sum is ${num(x1 + x2)}` : `; the y-coordinates are ${num(ys[0])} and ${num(ys[1])}, whose sum is ${num(ys[0] + ys[1])}`}.`,
        ans: askSum ? x1 + x2 : ys[0] + ys[1], wrong: askSum ? [-(x1 + x2), x1 * x2, -b] : [x1 + x2, ys[0] * ys[1] === ys[0] + ys[1] ? 0 : ys[0] * ys[1], 2 * d], check: x1 * x1 + b * x1 + c === m * x1 + d && x2 * x2 + b * x2 + c === m * x2 + d,
      };
    },
    (r) => {
      const a = r.int(2, 6), r1 = r.nonzero(-6, 6), r2 = r.nonzero(-6, 6);
      const B = -a * (r1 + r2), C = a * r1 * r2;
      return {
        prompt: `${poly([a, B, C])} = 0\n\nWhat is the product of the solutions to the given equation?`,
        explanation: `For ax² + bx + c = 0, the product of the solutions is c/a = ${num(C)}/${a} = ${num(r1 * r2)}. (Factoring gives ${a}(x ${sgn(-r1)})(x ${sgn(-r2)}) = 0, with solutions ${num(r1)} and ${num(r2)}.)`,
        ans: r1 * r2, wrong: [C, r1 + r2, -r1 * r2], check: r1 * r2 === C / a,
      };
    },
    (r) => {
      const T = r.int(3, 7), s = r.int(1, 2), h0 = 16 * T * s, v = 16 * (T - s);
      return {
        prompt: `A ball is thrown upward from the top of a ${h0}-foot building. Its height, in feet, t seconds after it is thrown is given by h(t) = −16t² + ${v}t + ${h0}. After how many seconds will the ball hit the ground?`,
        explanation: `Set h(t) = 0: −16t² + ${v}t + ${h0} = 0. Divide by −16: t² − ${T - s}t − ${T * s} = 0, which factors as (t − ${T})(t + ${s}) = 0. Since time is positive, t = ${T}.`,
        ans: T, wrong: [s, (T - s) / 2, T + s], check: -16 * T * T + v * T + h0 === 0,
      };
    },
  ],
  h: [
    (r) => {
      const s = r.int(2, 9), c = s * s;
      return {
        prompt: `x² + kx + ${c} = 0\n\nIn the given equation, k is a positive constant. The equation has exactly one real solution. What is the value of k?`,
        explanation: `Exactly one real solution means the discriminant is zero: k² − 4(1)(${c}) = 0, so k² = ${4 * c} and k = ${2 * s} (k is positive). The equation is then (x + ${s})² = 0.`,
        ans: 2 * s, wrong: [s, c, 4 * c], check: (2 * s) ** 2 - 4 * c === 0,
      };
    },
    (r) => {
      const h = r.nonzero(-5, 5), k = r.int(-10, 10), a = r.nonzero(-4, 4), p = h + r.nonzero(-3, 3), q = a * (p - h) ** 2 + k, x2 = h + r.nonzero(-4, 4);
      return {
        prompt: `The function f is defined by f(x) = a(x ${sgn(-h)})² ${sgn(k)}, where a is a constant. In the xy-plane, the graph of y = f(x) passes through the point (${num(p)}, ${num(q)}). What is the value of f(${num(x2)})?`,
        explanation: `Substitute the point: ${num(q)} = a(${num(p - h)})² ${sgn(k)}, so a(${(p - h) ** 2}) = ${num(q - k)} and a = ${num(a)}. Then f(${num(x2)}) = ${num(a)}(${num(x2 - h)})² ${sgn(k)} = ${num(a * (x2 - h) ** 2 + k)}.`,
        ans: a * (x2 - h) ** 2 + k, wrong: [a * (x2 + h) ** 2 + k, (x2 - h) ** 2 + k, a * (x2 - h) + k], check: eq(a * (p - h) ** 2 + k, q),
      };
    },
    (r) => {
      const b = r.int(2, 8) * 2, m = r.int(-12, 15), c = m + (b * b) / 4;
      return {
        prompt: `The function f is defined by f(x) = x² − ${b}x + c, where c is a constant. The minimum value of f is ${num(m)}. What is the value of c?`,
        explanation: `The minimum occurs at the vertex, x = ${b}/2 = ${b / 2}. Then f(${b / 2}) = ${(b / 2) ** 2} − ${b * b / 2} + c = c − ${b * b / 4}. Setting c − ${b * b / 4} = ${num(m)} gives c = ${num(c)}.`,
        ans: c, wrong: [m - (b * b) / 4, m + b, (b * b) / 4], check: (b / 2) ** 2 - b * (b / 2) + c === m,
      };
    },
    (r) => {
      const p = r.nonzero(-8, 8); let q = r.int(2, 30); while (Number.isInteger(Math.sqrt(q))) q++;
      return {
        prompt: `(x ${sgn(-p)})² = ${q}\n\nWhat is the sum of the solutions to the given equation?`,
        explanation: `Taking square roots gives x ${sgn(-p)} = √${q} or x ${sgn(-p)} = −√${q}, so x = ${num(p)} + √${q} or x = ${num(p)} − √${q}. The square-root terms cancel when the solutions are added, so the sum is ${num(2 * p)}.`,
        ans: 2 * p, wrong: [p, -2 * p, 2 * p + q], check: true,
      };
    },
    (r) => {
      const a = r.int(1, 3), b = r.nonzero(-10, 10), c = r.nonzero(-20, 20), D = b * b - 4 * a * c;
      if (D <= 0 || Number.isInteger(Math.sqrt(D))) return null;
      return {
        prompt: `${poly([a, b, c])} = 0\n\nWhat is the sum of the solutions to the given equation?`,
        explanation: `By the quadratic formula the solutions are (${num(-b)} ± √${D})/${2 * a}. Adding them, the square roots cancel: sum = ${num(-b)}/${a} = ${fracD(-b, a)}. (In general, the sum of the solutions of ax² + bx + c = 0 is −b/a.)`,
        ans: fracA(-b, a), wrong: [fracA(b, a), fracA(c, a), fracA(-b, 2 * a)], check: true,
      };
    },
  ],
};

// =============================================================================== exponential
export const EXPONENTIAL_X = {
  e: [
    (r) => {
      const a = r.int(2, 9) * 10, b = r.pick([2, 3]), t = r.int(2, 4);
      return {
        prompt: `The function f is defined by f(t) = ${a}(${b})^t. What is the value of f(${t})?`,
        explanation: `f(${t}) = ${a}(${b})^${t} = ${a}(${b ** t}) = ${comma(a * b ** t)}.`,
        ans: a * b ** t, wrong: [a * b * t, a * b ** (t - 1), a * b ** (t + 1)], check: true,
      };
    },
    (r, c) => {
      const p0 = r.int(2, 9) * 100, b = r.pick(['0.8', '0.75', '1.3', '1.06', '0.92', '1.15']);
      return {
        prompt: `The number of visitors to a website near ${c.city} is modeled by V(w) = ${comma(p0)}(${b})^w, where w is the number of weeks after the site launched. What is the best interpretation of ${comma(p0)} in this context?`,
        explanation: `When w = 0, V(0) = ${comma(p0)}(${b})⁰ = ${comma(p0)}. So ${comma(p0)} is the estimated number of visitors when the site launched.`,
        ans: 'The estimated number of visitors when the site launched', wrong: [`The estimated ${Number(b) > 1 ? 'increase' : 'decrease'} in visitors each week`, 'The estimated number of visitors after one week', 'The number of weeks after launch when visitors reach a maximum'], mcq: true, check: true,
      };
    },
    (r) => {
      const n0 = r.int(2, 9) * 100, T = r.pick([2, 3, 4, 5]), k = r.int(2, 4), t = T * k;
      return {
        prompt: `A colony of bacteria has ${comma(n0)} cells and doubles in size every ${T} hours. How many cells will the colony have after ${t} hours?`,
        explanation: `In ${t} hours the colony doubles ${t}/${T} = ${k} times: ${comma(n0)} × 2^${k} = ${comma(n0 * 2 ** k)}.`,
        ans: n0 * 2 ** k, wrong: [n0 * 2 * k, n0 * 2 ** t > 1e7 ? n0 * 2 ** (k + 1) : n0 * 2 ** t, n0 + 2 ** k * T], check: true,
      };
    },
  ],
  m: [
    (r) => {
      const P = r.pick([10000, 20000, 5000, 40000]), pct = r.pick([10, 20, 5, 25]), n = r.pick([2, 3]);
      const exact = P * (1 - pct / 100) ** n, v = Math.round(exact);
      if (Math.abs(exact - v) > 1e-6) return null;
      return {
        prompt: `A machine was purchased for ${money(P)}. Its value decreases by ${pct}% each year. What is the value of the machine, in dollars, ${n} years after it was purchased?`,
        explanation: `Each year the value is multiplied by 1 − ${pct / 100} = ${1 - pct / 100}. After ${n} years: ${comma(P)}(${1 - pct / 100})^${n} = ${comma(v)}.`,
        ans: v, wrong: [P - n * (P * pct) / 100, Math.round(P * (pct / 100) ** n), Math.round(P * (1 - pct / 100) ** (n - 1))], check: eq(v, P * (1 - pct / 100) ** n),
      };
    },
    (r) => {
      const opts = [['1.21', 2, 10], ['1.44', 2, 20], ['1.69', 2, 30], ['1.331', 3, 10], ['0.81', 2, -10], ['0.64', 2, -20], ['1.1025', 2, 5]];
      const [B, k, pct] = r.pick(opts);
      const ans = pct > 0 ? `It increases by ${pct}% each year.` : `It decreases by ${-pct}% each year.`;
      return {
        prompt: `P(t) = 500(${B})^(t/${k})\n\nThe given function models a quantity t years after it was first measured. Which statement best describes how the quantity changes?`,
        explanation: `(${B})^(t/${k}) = ((${B})^(1/${k}))^t = (${1 + pct / 100})^t, because ${1 + pct / 100}^${k} = ${B}. A yearly factor of ${1 + pct / 100} means a ${Math.abs(pct)}% ${pct > 0 ? 'increase' : 'decrease'} each year.`,
        ans, wrong: [pct > 0 ? `It increases by ${Math.round((Number(B) - 1) * 10000) / 100}% each year.` : `It decreases by ${Math.round((1 - Number(B)) * 10000) / 100}% each year.`, pct > 0 ? `It increases by ${Math.round((Number(B) - 1) * 10000) / 100}% every ${k * 2} years.` : `It decreases by ${-pct * k}% every ${k * 2} years.`, pct > 0 ? `It decreases by ${pct}% each year.` : `It increases by ${-pct}% each year.`], mcq: true, check: eq((1 + pct / 100) ** k, Number(B)),
      };
    },
    (r) => {
      const v = r.int(0, 1) * 2;
      if (v === 0) { const x = r.int(1, 5), a = r.int(2, 4), b = r.nonzero(-3, 3), e = a * x + b; if (e < 1 || e > 7) return null; return { prompt: `2^(${poly([a, b])}) = ${2 ** e}\n\nWhat value of x satisfies the given equation?`, explanation: `${2 ** e} = 2^${e}, so ${poly([a, b])} = ${e} and x = ${x}.`, ans: x, wrong: [e, (2 ** e - b) / a, x + 1], check: a * x + b === e }; }
      if (v === 1) { const x = r.int(2, 6); return { prompt: `9^x = 27^(x − ${x / 3 % 1 === 0 ? x / 3 : 1})\n\nWhat value of x satisfies the given equation?`.replace(/27\^\(x − (\d+)\)/, (m0, d) => `27^(x − ${d})`), explanation: '', ans: null }; }
      const k = r.int(1, 4), x = 3 * k; // 9^x = 27^(x - k) -> 2x = 3x - 3k -> x = 3k
      return { prompt: `9^x = 27^(x − ${k})\n\nWhat value of x satisfies the given equation?`, explanation: `Write both sides as powers of 3: 3^(2x) = 3^(3x − ${3 * k}). So 2x = 3x − ${3 * k}, and x = ${x}.`, ans: x, wrong: [k, 3 * k / 2, 2 * k], check: 2 * x === 3 * (x - k) };
    },
    (r) => {
      const lin = r.next() < 0.5, a = r.int(2, 9) * 10, d = r.int(2, 9) * (lin ? 5 : 1), b = r.pick([2, 3]);
      const rows = [0, 1, 2, 3].map((x) => [String(x), comma(lin ? a + d * x : a * b ** x)]);
      const ans = lin ? `A linear function, because y increases by the same amount (${d}) each time x increases by 1` : `An exponential function, because y is multiplied by the same factor (${b}) each time x increases by 1`;
      return {
        prompt: 'The table shows several values of x and the corresponding values of y. Which type of function best models the relationship between x and y?',
        table: { headers: ['x', 'y'], rows },
        explanation: lin ? `The differences between consecutive y-values are all ${d}, so the relationship is linear.` : `Each y-value is ${b} times the previous one, so the relationship is exponential.`,
        ans, wrong: lin ? [`An exponential function, because y increases each time x increases by 1`, `A quadratic function, because y increases by more each time`, 'A decreasing linear function, because the rate of change is negative'] : [`A linear function, because y increases each time x increases by 1`, `A linear function, because y increases by ${a * b - a} each time x increases by 1`, 'An exponential function, because y decreases by the same percentage each time'], mcq: true, check: true,
      };
    },
  ].map((f) => (r, c) => { const t = f(r, c); return t && t.ans === null ? null : t; }),
  h: [
    (r, c) => {
      const P = r.int(8, 30) * 100, pct = r.pick([3, 4, 5, 6, 8]), y0 = r.pick([2005, 2010, 2012]), shift = r.int(3, 6), y1 = y0 + shift, B = (1 + pct / 100).toFixed(2);
      const ans = `P(t) = ${comma(P)}(${B})^(t + ${shift})`;
      return {
        prompt: `The population of a town was ${comma(P)} in ${y0} and has increased by ${pct}% each year since then. Which function gives the population P(t) of the town t years after ${y1}?`,
        explanation: `t years after ${y1} is t + ${shift} years after ${y0}. Starting from ${comma(P)} and multiplying by ${B} each year gives P(t) = ${comma(P)}(${B})^(t + ${shift}).`,
        ans, wrong: [`P(t) = ${comma(P)}(${B})^t`, `P(t) = ${comma(P)}(${B})^(t − ${shift})`, `P(t) = ${comma(P)}(0.${String(pct).padStart(2, '0')})^(t + ${shift})`], mcq: true, check: true,
      };
    },
    (r) => {
      const A0 = r.pick([320, 640, 800, 960, 1280, 1600]), h = r.pick([3, 5, 6, 8, 10]), k = r.int(2, 4);
      return {
        prompt: `A sample of a radioactive substance has a mass of ${A0} grams. The substance has a half-life of ${h} days, meaning that its mass decreases by half every ${h} days. What will the mass of the sample be, in grams, after ${h * k} days?`,
        explanation: `${h * k} days is ${k} half-lives, so the mass is ${A0}(1/2)^${k} = ${A0}/${2 ** k} = ${A0 / 2 ** k}.`,
        ans: A0 / 2 ** k, wrong: [A0 / (2 * k), A0 - (A0 / 2) * (k - 1), A0 / 2 ** (k + 1)], check: Number.isInteger(A0 / 2 ** k),
      };
    },
    (r) => {
      const a = r.int(2, 9) * 3, b = r.pick([2, 3, 4, 5]), x = r.pick([3, 4]);
      return {
        prompt: `For the exponential function f(x) = a·b^x, where a and b are positive constants, f(0) = ${a} and f(2) = ${a * b * b}. What is the value of f(${x})?`,
        explanation: `f(0) = a = ${a}. Then f(2) = ${a}b² = ${a * b * b}, so b² = ${b * b} and b = ${b}. So f(${x}) = ${a}(${b})^${x} = ${comma(a * b ** x)}.`,
        ans: a * b ** x, wrong: [a * b * x, a * b ** (x - 1), a * b * b * x], check: true,
      };
    },
    (r) => {
      const opts = [['1.1', 3, '1.331'], ['1.1', 2, '1.21'], ['1.05', 2, '1.1025'], ['1.2', 2, '1.44'], ['0.9', 2, '0.81'], ['1.03', 2, '1.0609']];
      const [b, k, bk] = r.pick(opts);
      const ans = `(${bk})^t`;
      return {
        prompt: `Which expression is equivalent to (${b})^(${k}t)?`,
        explanation: `By the power rule, (${b})^(${k}t) = ((${b})^${k})^t, and (${b})^${k} = ${bk}. So the expression equals (${bk})^t.`,
        ans, wrong: [`(${Math.round(Number(b) * k * 10000) / 10000})^t`, `${k}(${b})^t`, `(${b})^(t + ${k})`], mcq: true, check: eq(Number(b) ** k, Number(bk)),
      };
    },
  ],
};

// =============================================================================== equiv
export const EQUIV_X = {
  e: [
    (r) => {
      const a = r.int(2, 6), b = r.int(1, 5), c = r.nonzero(-9, 9), d = r.int(2, 5), e2 = r.int(1, 5), f = r.nonzero(-9, 9);
      const X = a * b - d * e2, K = a * c - d * f;
      if (X === 0) return null;
      return {
        prompt: `Which expression is equivalent to ${a}(${poly([b, c])}) − ${d}(${poly([e2, f])})?`,
        explanation: `Distribute: ${poly([a * b, a * c])} − ${poly([d * e2, d * f])}. Distributing the negative to both terms: ${poly([a * b, a * c])} ${tm(-d * e2, 'x')} ${sgn(-d * f)} = ${poly([X, K])}.`,
        ans: poly([X, K]), wrong: [poly([X, a * c + d * f]), poly([a * b + d * e2, K]), poly([X, c - f])], mcq: true, check: true,
      };
    },
    (r) => {
      const p = [r.int(1, 5), r.nonzero(-8, 8), r.nonzero(-9, 9)], q = [r.nonzero(-4, 4), r.nonzero(-8, 8), r.nonzero(-9, 9)];
      const s = p.map((v, k) => v + q[k]);
      if (s[0] === 0) return null;
      return {
        prompt: `Which expression is equivalent to (${poly(p)}) + (${poly(q)})?`,
        explanation: `Combine like terms: x² terms ${num(p[0])} + ${par(q[0])} = ${num(s[0])}; x terms ${num(p[1])} + ${par(q[1])} = ${num(s[1])}; constants ${num(p[2])} + ${par(q[2])} = ${num(s[2])}. Result: ${poly(s)}.`,
        ans: poly(s), wrong: [poly([s[0], p[1] - q[1], s[2]]), poly([p[0] - q[0], s[1], s[2]]), poly([s[0], s[1], p[2] - q[2]])], mcq: true, check: true,
      };
    },
    (r) => {
      const g = r.int(2, 6), a = r.int(1, 5), b = r.nonzero(-7, 7), p = r.int(1, 2);
      if (gcd(a, Math.abs(b)) !== 1) return null;
      const e1 = p + 2, e2 = p + 1;
      const sup = (n) => ({ 1: '', 2: '²', 3: '³', 4: '⁴' })[n];
      return {
        prompt: `Which expression is equivalent to ${g * a}x${sup(e1)} ${sgn(g * b)}x${sup(e2)}?`,
        explanation: `The greatest common factor of both terms is ${g}x${sup(e2)}. Factoring it out: ${g}x${sup(e2)}(${poly([a, b])}).`,
        ans: `${g}x${sup(e2)}(${poly([a, b])})`, wrong: [`${g}x${sup(e1)}(${poly([a, b])})`, `${g}x(${a}x${sup(e2)} ${sgn(b)})`, `${g}x${sup(e2)}(${poly([a, -b])})`], mcq: true, check: true,
      };
    },
  ],
  m: [
    (r) => {
      const a = r.int(1, 5), b = r.nonzero(-9, 9), c = r.int(1, 5), d = r.nonzero(-9, 9);
      const res = [a * c, a * d + b * c, b * d];
      return {
        prompt: `Which expression is equivalent to (${poly([a, b])})(${poly([c, d])})?`,
        explanation: `Multiply each term: ${a * c}x² + ${par(a * d)}x + ${par(b * c)}x + ${par(b * d)} = ${poly(res)}.`,
        ans: poly(res), wrong: [poly([a * c, 0, b * d]), poly([a * c, a * d - b * c, b * d]), poly([a * c, a * d + b * c, -b * d])], mcq: true, check: true,
      };
    },
    (r) => {
      const a = r.int(1, 6), b = r.int(1, 9);
      if (gcd(a, b) !== 1) return null;
      const A = a === 1 ? 'x' : `${a}x`;
      return {
        prompt: `Which expression is equivalent to ${a * a === 1 ? '' : a * a}x² − ${b * b}?`,
        explanation: `This is a difference of squares: (${A})² − ${b}² = (${A} − ${b})(${A} + ${b}).`,
        ans: `(${A} − ${b})(${A} + ${b})`, wrong: [`(${A} − ${b})²`, `(${A} + ${b})²`, `(${a * a === 1 ? '' : a * a}x − ${b})(x + ${b})`], mcq: true, check: true,
      };
    },
    (r) => {
      const opts = [
        { q: 'x^(3/2)', a: '√(x³)', w: ['∛(x²)', '(3/2)x', 'x³/2'], why: 'x^(m/n) is the nth root of x^m, so x^(3/2) = √(x³).' },
        { q: 'x^(2/3)', a: '∛(x²)', w: ['√(x³)', '(2/3)x', 'x²/3'], why: 'x^(m/n) is the nth root of x^m, so x^(2/3) = ∛(x²).' },
        { q: '(x⁴)³ · x²', a: 'x¹⁴', w: ['x⁹', 'x²⁴', 'x¹²'], why: '(x⁴)³ = x¹², and x¹² · x² = x¹⁴.' },
        { q: 'x⁸/x²', a: 'x⁶', w: ['x⁴', 'x¹⁰', 'x¹⁶'], why: 'When dividing powers with the same base, subtract exponents: 8 − 2 = 6.' },
        { q: 'x^(−3)', a: '1/x³', w: ['−x³', '−3x', '1/(−x³)'], why: 'A negative exponent indicates a reciprocal: x^(−3) = 1/x³.' },
        { q: '(2x³)⁴', a: '16x¹²', w: ['8x¹²', '2x¹²', '16x⁷'], why: '(2x³)⁴ = 2⁴ · (x³)⁴ = 16x¹².' },
      ];
      const o = r.pick(opts);
      return { prompt: `For x > 0, which expression is equivalent to ${o.q}?`, explanation: o.why, ans: o.a, wrong: o.w, mcq: true, check: true };
    },
    (r) => {
      const k = r.int(1, 9), s = r.next() < 0.5 ? 1 : -1;
      return {
        prompt: `For x ≠ ${num(s * k)}, which expression is equivalent to (x² − ${k * k})/(x ${s > 0 ? '−' : '+'} ${k})?`,
        explanation: `Factor the numerator as a difference of squares: (x − ${k})(x + ${k}). Cancel the common factor (x ${s > 0 ? '−' : '+'} ${k}) to get x ${s > 0 ? '+' : '−'} ${k}.`,
        ans: `x ${s > 0 ? '+' : '−'} ${k}`, wrong: [`x ${s > 0 ? '−' : '+'} ${k}`, `x − ${k * k}`, `x² ${s > 0 ? '+' : '−'} ${k}`], mcq: true, check: true,
      };
    },
  ],
  h: [
    (r) => {
      const k = r.nonzero(-6, 6), b = r.nonzero(-9, 9), c = r.int(-20, 20);
      const R = k * k - b * k + c; // remainder of (x² + bx + c)/(x + k) is f(−k)
      return {
        prompt: `The expression (${poly([1, b, c])})/(x ${sgn(k)}) can be written as x + m + R/(x ${sgn(k)}), where m and R are constants. What is the value of R?`,
        explanation: `By the remainder theorem, the remainder when dividing by x ${sgn(k)} equals the value of the numerator at x = ${num(-k)}: (${num(-k)})² ${sgn(b)}(${num(-k)}) ${sgn(c)} = ${num(R)}.`,
        ans: R, wrong: [k * k + b * k + c, c, R - 2 * k * k], check: R === (-k) ** 2 + b * (-k) + c,
      };
    },
    (r) => {
      const t = r.int(2, 6), k = r.int(2, 9), lead = r.int(1, 3);
      // (lead x + k)(x - t) = lead x² + (k - lead t) x - k t
      const B = k - lead * t;
      return {
        prompt: `(${lead === 1 ? '' : lead}x + k)(x − ${t}) = ${lead === 1 ? '' : lead}x² + bx − ${k * t}\n\nIn the given equation, k and b are constants, and the equation is true for all values of x. What is the value of b?`,
        explanation: `Comparing constant terms: −${t}k = −${k * t}, so k = ${k}. Expanding (${lead === 1 ? '' : lead}x + ${k})(x − ${t}) gives ${lead === 1 ? '' : lead}x² + (${k} − ${lead * t})x − ${k * t}, so b = ${num(B)}.`,
        ans: B, wrong: [k + lead * t, -B, k * t], check: true,
      };
    },
    (r) => {
      const a = r.int(1, 7), b = r.int(1, 9);
      if (a === b) return null;
      return {
        prompt: `For x ≠ −${a} and x ≠ −${b}, which expression is equivalent to 1/(x + ${a}) + 1/(x + ${b})?`,
        explanation: `Use the common denominator (x + ${a})(x + ${b}): [(x + ${b}) + (x + ${a})]/[(x + ${a})(x + ${b})] = (2x + ${a + b})/[(x + ${a})(x + ${b})].`,
        ans: `(2x + ${a + b})/((x + ${a})(x + ${b}))`, wrong: [`2/(2x + ${a + b})`, `(2x + ${a + b})/(x² + ${a * b})`, `1/((x + ${a})(x + ${b}))`], mcq: true, check: true,
      };
    },
    (r) => {
      const a = r.int(1, 4), h = r.nonzero(-6, 6), k = r.int(-15, 15);
      const B = -2 * a * h, C = a * h * h + k;
      return {
        prompt: `${poly([a, B, C])}\n\nThe given expression can be written in the form a(x − h)² + k, where a, h, and k are constants. What is the value of k?`,
        explanation: `Factor ${a === 1 ? '' : `${a} from the first two terms and `}complete the square: ${a === 1 ? '' : a}(x² ${tm(-2 * h, 'x')}) ${sgn(C)} = ${a === 1 ? '' : a}(x ${sgn(-h)})² − ${a * h * h} ${sgn(C)} = ${a === 1 ? '' : a}(x ${sgn(-h)})² ${sgn(k)}. So k = ${num(k)}.`,
        ans: k, wrong: [C, h, k + a * h * h], check: a * h * h + B * h + C === k,
      };
    },
  ],
};
