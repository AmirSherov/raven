import { buildChoices } from './rng';
import { NAMES, CITIES, STORES } from './contexts';

const first = (rng, region) => rng.pick(NAMES[region]).split(' ')[0];
const fmt = (n) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const frac = (n, d) => {
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d) || 1;
  return d / g === 1 ? String(n / g) : `${n / g}/${d / g}`;
};
// Plausible extra distractors when the generated ones collide with the answer or each other.
function nearMiss(correct, k) {
  const s = String(correct);
  const fr = s.match(/^(-?\d+)\/(\d+)$/);
  if (fr) return `${fr[1]}/${Number(fr[2]) + k}`;
  if (/^-?\d+(\.\d+)?$/.test(s)) {
    const v = Number(s), step = Math.max(1, Math.round(Math.abs(v) * 0.1));
    return fmt(v + (k % 2 ? 1 : -1) * step * Math.ceil(k / 2));
  }
  const lin = s.match(/^(.*[x)t^])( [+−] )(\d+)$/);
  if (lin) return `${lin[1]}${lin[2]}${Number(lin[3]) + 2 * k}`;
  const coef = s.match(/^(-?\d+)(x.*)$/);
  if (coef) return `${Number(coef[1]) + k}${coef[2]}`;
  return `${s.replace(/\.$/, '')} (approximately)`;
}
const mcq = (rng, correct, distractors, extra = {}) => ({ ...buildChoices(rng, correct, distractors, (k) => (typeof correct === 'number' ? correct + k * 3 : nearMiss(correct, k))), ...extra });
const linExpr = (a, b) => (b === 0 ? `${a}x` : `${a}x ${sign(b)}`);
const spr = (answer, extra = {}) => ({ type: 'spr', answer: String(answer), ...extra });
const sign = (n) => (n < 0 ? `− ${Math.abs(n)}` : `+ ${n}`);

// ---------------- Algebra ----------------
export function linEq(rng, i, region, lvl) {
  const x = rng.int(-9, 12) || 3;
  if (lvl === 0) {
    const a = rng.int(2, 9), b = rng.int(-20, 20);
    const c = a * x + b;
    const q = { prompt: `If ${a}x ${sign(b)} = ${c}, what is the value of x?`, explanation: `Subtract ${b} from both sides: ${a}x = ${c - b}. Divide by ${a}: x = ${x}.` };
    return i % 2 ? spr(x, q) : { ...q, ...mcq(rng, x, [x + 1, -x, c - b]) };
  }
  if (lvl === 1) {
    const a = rng.int(3, 9), b = rng.int(1, 9), c = rng.int(1, a - 1);
    // a(x + b) = c x + d  -> solve so x integer
    const dd = a * (x + b) - c * x;
    const q = { prompt: `${a}(x + ${b}) = ${c}x ${sign(dd)}\n\nWhat value of x satisfies the equation above?`, explanation: `Distribute: ${a}x + ${a * b} = ${c}x ${sign(dd)}. Subtract ${c}x and ${a * b}: ${a - c}x = ${dd - a * b}, so x = ${x}.` };
    return i % 2 ? spr(x, q) : { ...q, ...mcq(rng, x, [x + b, -x || 1, x - 2]) };
  }
  const k = rng.int(2, 6), m = rng.int(2, 6);
  const q = { prompt: `In the equation ${k}(px − ${m}) = ${k * 3}x − ${k * m}, p is a constant. If the equation has infinitely many solutions, what is the value of p?`, explanation: `Distribute: ${k}px − ${k * m} = ${k * 3}x − ${k * m}. For infinitely many solutions, the x-coefficients must match: ${k}p = ${k * 3}, so p = 3.` };
  return i % 2 ? spr(3, q) : { ...q, ...mcq(rng, 3, [k, k * 3, m]) };
}

export function linFn(rng, i, region, lvl) {
  const m = rng.nonzero(-6, 8), b = rng.int(-10, 15);
  if (lvl === 0) {
    const k = rng.int(-5, 9);
    const v = m * k + b;
    const q = { prompt: `The function f is defined by f(x) = ${m}x ${sign(b)}. What is the value of f(${k})?`, explanation: `Substitute x = ${k}: f(${k}) = ${m}(${k}) ${sign(b)} = ${v}.` };
    return i % 2 ? spr(v, q) : { ...q, ...mcq(rng, v, [m * k - b, m + k + b, m * (k + b)]) };
  }
  if (lvl === 1) {
    const x1 = rng.int(-3, 3), x2 = x1 + rng.int(1, 5);
    const y1 = m * x1 + b, y2 = m * x2 + b;
    const q = { prompt: `For the linear function f, f(${x1}) = ${y1} and f(${x2}) = ${y2}. What is the slope of the graph of y = f(x) in the xy-plane?`, explanation: `Slope = (${y2} − ${y1 < 0 ? `(${y1})` : y1}) / (${x2} − ${x1 < 0 ? `(${x1})` : x1}) = ${y2 - y1}/${x2 - x1} = ${m}.` };
    return i % 2 ? spr(m, q) : { ...q, ...mcq(rng, m, [-m, b, y2 - y1]) };
  }
  const who = first(rng, region);
  const fee = rng.int(20, 60), rate = rng.int(5, 25);
  const q = { prompt: `${who}'s phone plan charges a fixed monthly fee plus a cost per gigabyte of data. The total monthly cost, in dollars, is modeled by C(g) = ${rate}g + ${fee}, where g is the number of gigabytes used. What is the best interpretation of ${rate} in this context?`, explanation: `In a linear model C(g) = mg + b, m is the rate of change: each additional gigabyte adds $${rate} to the monthly cost. ${fee} is the fixed fee.` };
  return { ...q, ...mcq(rng, `Each additional gigabyte increases the monthly cost by $${rate}.`, [`The fixed monthly fee is $${rate}.`, `${who} uses ${rate} gigabytes each month.`, `The maximum monthly cost is $${rate + fee}.`]) };
}

export function systems(rng, i, region, lvl) {
  const x = rng.int(-6, 9), y = rng.int(-6, 9);
  if (lvl < 2) {
    const a = rng.int(1, 5), b = rng.nonzero(-4, 4), c = rng.int(1, 5), e = rng.nonzero(-4, 4);
    if (a * e - b * c === 0) return systems(rng, i, region, lvl);
    const r1 = a * x + b * y, r2 = c * x + e * y;
    const askSum = lvl === 1;
    const ans = askSum ? x + y : x;
    const q = { prompt: `${a}x ${sign(b)}y = ${r1}\n${c}x ${sign(e)}y = ${r2}\n\nThe solution to the system of equations above is (x, y). What is the value of ${askSum ? 'x + y' : 'x'}?`, explanation: `Solve by elimination or substitution to get x = ${x} and y = ${y}${askSum ? `, so x + y = ${x + y}` : ''}.` };
    return i % 2 ? spr(ans, q) : { ...q, ...mcq(rng, ans, [y, x - y, x + y + 2]) };
  }
  const who = first(rng, region);
  const pA = rng.int(3, 8), pB = pA + rng.int(2, 6), nA = rng.int(4, 15), nB = rng.int(3, 12);
  const total = nA + nB, cost = nA * pA + nB * pB;
  const q = { prompt: `${who} bought ${total} notebooks for a total of $${cost}. Small notebooks cost $${pA} each and large notebooks cost $${pB} each. How many large notebooks did ${who} buy?`, explanation: `Let s + l = ${total} and ${pA}s + ${pB}l = ${cost}. Substituting s = ${total} − l gives ${pA * total} + ${pB - pA}l = ${cost}, so l = ${nB}.` };
  return i % 2 ? spr(nB, q) : { ...q, ...mcq(rng, nB, [nA, total - nB + 1, nB + 2]) };
}

export function linIneq(rng, i, region, lvl) {
  const who = first(rng, region);
  if (lvl === 0) {
    const a = rng.int(2, 7), b = rng.int(1, 20), c = b + a * rng.int(2, 9);
    const ans = (c - b) / a;
    const q = { prompt: `What is the greatest integer value of x that satisfies ${a}x + ${b} ≤ ${c}?`, explanation: `${a}x ≤ ${c - b}, so x ≤ ${ans}. The greatest integer is ${ans}.` };
    return i % 2 ? spr(ans, q) : { ...q, ...mcq(rng, ans, [ans + 1, ans - 1, c - b]) };
  }
  const budget = rng.int(80, 300), fixed = rng.int(10, 40), per = rng.int(4, 15);
  const ans = Math.floor((budget - fixed) / per);
  const q = {
    prompt: `${who} has $${budget} to spend at ${rng.pick(STORES[region])}. ${who} must pay a $${fixed} membership fee and then $${per} for each item. What is the maximum number of items ${who} can buy?`,
    explanation: `${fixed} + ${per}n ≤ ${budget} gives n ≤ ${fmt((budget - fixed) / per)}. Since n must be a whole number, the maximum is ${ans}.`,
  };
  if (lvl === 2) q.prompt += ' (Assume no tax.)';
  return i % 2 ? spr(ans, q) : { ...q, ...mcq(rng, ans, [ans + 1, Math.floor(budget / per), ans - 1]) };
}

// ---------------- Advanced Math ----------------
export function quadratic(rng, i, region, lvl) {
  const r1 = rng.int(-8, 8), r2 = rng.int(-8, 8);
  const b = -(r1 + r2), c = r1 * r2;
  const poly = `x² ${b === 0 ? '' : sign(b) + 'x '}${c === 0 ? '' : sign(c)}`.replace(/\s+$/, '');
  if (lvl === 0) {
    const big = Math.max(r1, r2);
    const q = { prompt: `What is the greater solution to the equation ${poly} = 0?`, explanation: `Factor: (x ${sign(-r1)})(x ${sign(-r2)}) = 0, so x = ${r1} or x = ${r2}. The greater solution is ${big}.` };
    return i % 2 ? spr(big, q) : { ...q, ...mcq(rng, big, [-big, Math.min(r1, r2), c]) };
  }
  if (lvl === 1) {
    const q = { prompt: `What is the sum of the solutions to ${poly} = 0?`, explanation: `For x² + bx + c = 0, the sum of solutions is −b = ${r1 + r2} (check: ${r1} + ${r2} = ${r1 + r2}).` };
    return i % 2 ? spr(r1 + r2, q) : { ...q, ...mcq(rng, r1 + r2, [b, c, r1 * r2 + 1]) };
  }
  const k = rng.int(2, 9);
  const disc = k * k; // x^2 + 2kx + c has one solution when c = k^2
  const q = { prompt: `In the equation x² + ${2 * k}x + c = 0, c is a constant. If the equation has exactly one real solution, what is the value of c?`, explanation: `Exactly one solution means the discriminant is 0: (${2 * k})² − 4c = 0, so c = ${4 * k * k}/4 = ${disc}.` };
  return i % 2 ? spr(disc, q) : { ...q, ...mcq(rng, disc, [2 * k, 4 * k * k, k]) };
}

export function exponential(rng, i, region, lvl) {
  const city = rng.pick(CITIES[region]);
  const p0 = rng.int(2, 9) * 1000;
  if (lvl === 0) {
    const n = rng.int(2, 4);
    const v = p0 * 2 ** n;
    const q = { prompt: `A population of bacteria starts at ${p0} and doubles every hour. What is the population after ${n} hours?`, explanation: `P = ${p0} · 2^${n} = ${p0} · ${2 ** n} = ${v}.` };
    return i % 2 ? spr(v, q) : { ...q, ...mcq(rng, v, [p0 * 2 * n, p0 + 2 * n, p0 * 2 ** (n + 1)]) };
  }
  if (lvl === 1) {
    const r = rng.pick([2, 3, 4, 5, 6, 8, 10]);
    const q = { prompt: `The population of ${city} can be modeled by P(t) = ${p0}(1.0${r})^t, where t is the number of years since 2020. Which statement best describes the model?`, explanation: `A growth factor of 1.0${r} means the population is multiplied by 1.0${r} each year, i.e., it increases by ${r}% per year.` };
    return { ...q, ...mcq(rng, `The population increases by ${r}% each year.`, [`The population increases by ${p0 * r / 100} people each year.`, `The population increases by 1.0${r}% each year.`, `The population decreases by ${r}% each year.`]) };
  }
  const pct = rng.pick([10, 20, 25, 50]);
  const f = 1 - pct / 100;
  const q = { prompt: `A car's value is ${p0 * 5} dollars and decreases by ${pct}% each year. Which function gives the value V, in dollars, after t years?`, explanation: `Losing ${pct}% each year leaves ${100 - pct}% of the value, so the decay factor is ${f}: V(t) = ${p0 * 5}(${f})^t.` };
  return { ...q, ...mcq(rng, `V(t) = ${p0 * 5}(${f})^t`, [`V(t) = ${p0 * 5}(${fmt(1 + pct / 100)})^t`, `V(t) = ${p0 * 5}(${pct})^t`, `V(t) = ${p0 * 5} − ${pct}t`]) };
}

export function equiv(rng, i, region, lvl) {
  const a = rng.int(2, 7), b = rng.nonzero(-9, 9), c = rng.int(2, 6), e = rng.nonzero(-9, 9);
  if (lvl === 0) {
    const q = { prompt: `Which expression is equivalent to ${a}(x ${sign(b)}) + ${c}(x ${sign(e)})?`, explanation: `Distribute and combine like terms: ${a}x ${sign(a * b)} + ${c}x ${sign(c * e)} = ${a + c}x ${sign(a * b + c * e)}.` };
    return { ...q, ...mcq(rng, linExpr(a + c, a * b + c * e), [linExpr(a + c, b + e), linExpr(a * c, a * b + c * e), linExpr(a + c, a * b - c * e)]) };
  }
  if (lvl === 1) {
    // (ax + b)(cx + e)
    const A = a * c, B = a * e + b * c, C = b * e;
    const q = { prompt: `The expression (${a}x ${sign(b)})(${c}x ${sign(e)}) can be written as Ax² + Bx + C, where A, B, and C are constants. What is the value of B?`, explanation: `Expand: ${A}x² + (${a}·${e} + ${b}·${c})x + ${C}. So B = ${a * e} + ${b * c} = ${B}.` };
    return i % 2 ? spr(B, q) : { ...q, ...mcq(rng, B, [A, C, a * e - b * c]) };
  }
  const k = rng.int(2, 9);
  const q = { prompt: `If x > 0, which expression is equivalent to (x^${k + 2} · x^${k}) / x^${k - 1}?`, explanation: `Add exponents when multiplying and subtract when dividing: ${k + 2} + ${k} − ${k - 1} = ${k + 3}.` };
  return { ...q, ...mcq(rng, `x^${k + 3}`, [`x^${2 * k + 2}`, `x^${(k + 2) * k - (k - 1)}`, `x^${k + 1}`]) };
}

// ---------------- Problem-Solving & Data Analysis ----------------
export function percent(rng, i, region, lvl) {
  const who = first(rng, region);
  if (lvl === 0) {
    const p = rng.pick([10, 15, 20, 25, 30, 40, 60, 75]), n = rng.int(2, 20) * 20;
    const v = (p * n) / 100;
    const q = { prompt: `What is ${p}% of ${n}?`, explanation: `${p}% of ${n} = ${p / 100} × ${n} = ${fmt(v)}.` };
    return i % 2 ? spr(fmt(v), q) : { ...q, ...mcq(rng, fmt(v), [fmt(n / p), fmt(v * 10), fmt(n - v)]) };
  }
  if (lvl === 1) {
    const price = rng.int(4, 30) * 10, p = rng.pick([10, 20, 25, 30, 40]);
    const v = price * (1 - p / 100);
    const q = { prompt: `A jacket originally priced at $${price} is on sale for ${p}% off. ${who} buys the jacket at the sale price. How much does ${who} pay, in dollars?`, explanation: `${p}% off means paying ${100 - p}%: ${price} × ${(100 - p) / 100} = ${fmt(v)}.` };
    return i % 2 ? spr(fmt(v), q) : { ...q, ...mcq(rng, fmt(v), [fmt(price * p / 100), fmt(price - p), fmt(price * (1 + p / 100))]) };
  }
  const p1 = rng.pick([10, 20, 25, 50]), p2 = rng.pick([10, 20, 25, 50]);
  const net = Math.round(((1 + p1 / 100) * (1 - p2 / 100) - 1) * 10000) / 100;
  const q = { prompt: `The price of a stock increased by ${p1}% on Monday and then decreased by ${p2}% on Tuesday. By what percent did the price change overall from the start of Monday to the end of Tuesday? (Use a negative number for a decrease.)`, explanation: `Multiply factors: (1 + ${p1 / 100})(1 − ${p2 / 100}) = ${fmt((1 + p1 / 100) * (1 - p2 / 100))}. That is a change of ${fmt(net)}%.` };
  return i % 2 ? spr(fmt(net), q) : { ...q, ...mcq(rng, fmt(net), [fmt(p1 - p2), fmt(p1 + p2), fmt(-net)]) };
}

export function ratio(rng, i, region, lvl) {
  const who = first(rng, region);
  if (lvl === 0) {
    const a = rng.int(2, 7), b = rng.int(2, 9), k = rng.int(2, 9);
    const q = { prompt: `In a recipe, the ratio of flour to sugar is ${a} to ${b}. If ${a * k} cups of flour are used, how many cups of sugar are needed?`, explanation: `Scale factor = ${a * k} / ${a} = ${k}. Sugar = ${b} × ${k} = ${b * k}.` };
    return i % 2 ? spr(b * k, q) : { ...q, ...mcq(rng, b * k, [a * k, b + k, a * b]) };
  }
  if (lvl === 1) {
    const speed = rng.int(40, 90), hrs = rng.int(2, 6);
    const q = { prompt: `${who} drives at a constant speed of ${speed} kilometers per hour. How many kilometers does ${who} travel in ${hrs} hours and 30 minutes?`, explanation: `Distance = rate × time = ${speed} × ${hrs}.5 = ${fmt(speed * (hrs + 0.5))}.` };
    return i % 2 ? spr(fmt(speed * (hrs + 0.5)), q) : { ...q, ...mcq(rng, fmt(speed * (hrs + 0.5)), [speed * hrs, fmt(speed * (hrs + 0.3)), speed * (hrs + 1)]) };
  }
  const mps = rng.int(2, 15);
  const kmh = fmt(mps * 3.6);
  const q = { prompt: `A cyclist travels at ${mps} meters per second. What is this speed in kilometers per hour? (1 kilometer = 1,000 meters)`, explanation: `${mps} m/s × 3,600 s/h ÷ 1,000 m/km = ${kmh} km/h.` };
  return i % 2 ? spr(kmh, q) : { ...q, ...mcq(rng, kmh, [mps * 60, fmt(mps / 3.6), mps * 36]) };
}

export function stats(rng, i, region, lvl) {
  const n = lvl === 0 ? 5 : 6;
  const vals = Array.from({ length: n }, () => rng.int(2, 30));
  const sum = vals.reduce((a, b) => a + b, 0);
  if (lvl === 0 || (lvl === 1 && i % 2)) {
    // make mean an integer
    vals[n - 1] += (n - (sum % n)) % n;
    const s = vals.reduce((a, b) => a + b, 0);
    const mean = s / n;
    const q = { prompt: `What is the mean of the data set: ${vals.join(', ')}?`, explanation: `Sum = ${s}; there are ${n} values. Mean = ${s} / ${n} = ${mean}.` };
    return i % 2 ? spr(mean, q) : { ...q, ...mcq(rng, mean, [s, mean + 1, [...vals].sort((a, b) => a - b)[Math.floor(n / 2)]]) };
  }
  if (lvl === 1) {
    const sorted = [...vals].sort((a, b) => a - b);
    const med = (sorted[2] + sorted[3]) / 2;
    const q = { prompt: `What is the median of the data set: ${vals.join(', ')}?`, explanation: `Order the values: ${sorted.join(', ')}. With 6 values, the median is the average of the 3rd and 4th: (${sorted[2]} + ${sorted[3]}) / 2 = ${fmt(med)}.` };
    return { ...q, ...mcq(rng, fmt(med), [sorted[2], sorted[3] + 1, fmt(sum / 6)]) };
  }
  const k = rng.int(5, 12), mean = rng.int(60, 90), newScore = rng.int(70, 100);
  const newMean = (k * mean + newScore) / (k + 1);
  const q = { prompt: `The mean score of ${k} students on a test was ${mean}. When one more student's score was added, the mean became ${fmt(newMean)}. What was the new student's score?`, explanation: `Original total = ${k} × ${mean} = ${k * mean}. New total = ${k + 1} × ${fmt(newMean)} = ${fmt(newMean * (k + 1))}. New score = ${newScore}.` };
  return i % 2 ? spr(newScore, q) : { ...q, ...mcq(rng, newScore, [mean, Math.round(newMean), newScore + k]) };
}

export function prob(rng, i, region, lvl) {
  const a = rng.int(5, 30), b = rng.int(5, 30), c = rng.int(5, 30), e = rng.int(5, 30);
  const table = { headers: ['', 'Prefers science', 'Prefers arts', 'Total'], rows: [['Grade 10', a, b, a + b], ['Grade 11', c, e, c + e], ['Total', a + c, b + e, a + b + c + e]] };
  const total = a + b + c + e;
  if (lvl === 0) {
    const ans = frac(a + c, total);
    const q = { table, prompt: 'The table summarizes a survey of students. If one student is selected at random, what is the probability that the student prefers science?', explanation: `Students who prefer science: ${a + c}. Total: ${total}. Probability = ${a + c}/${total} = ${ans}.` };
    return { ...q, ...mcq(rng, ans, [frac(a, total), frac(a + c, b + e), frac(b + e, total)]) };
  }
  if (lvl === 1) {
    const ans = frac(c, c + e);
    const q = { table, prompt: 'The table summarizes a survey of students. If a Grade 11 student is selected at random, what is the probability that the student prefers science?', explanation: `Restrict to Grade 11: ${c + e} students, of whom ${c} prefer science. Probability = ${c}/${c + e} = ${ans}.` };
    return { ...q, ...mcq(rng, ans, [frac(c, total), frac(c, a + c), frac(e, c + e)]) };
  }
  const ans = frac(b, b + e);
  const q = { table, prompt: 'The table summarizes a survey of students. Given that a randomly selected student prefers arts, what is the probability that the student is in Grade 10?', explanation: `Restrict to students who prefer arts: ${b + e}. Of those, ${b} are in Grade 10. Probability = ${b}/${b + e} = ${ans}.` };
  return { ...q, ...mcq(rng, ans, [frac(b, a + b), frac(b, total), frac(e, b + e)]) };
}

// ---------------- Geometry & Trigonometry ----------------
export function area(rng, i, region, lvl) {
  if (lvl === 0) {
    const l = rng.int(3, 20), w = rng.int(2, 15);
    const q = { prompt: `A rectangle has a length of ${l} centimeters and a width of ${w} centimeters. What is the area of the rectangle, in square centimeters?`, explanation: `Area = length × width = ${l} × ${w} = ${l * w}.` };
    return i % 2 ? spr(l * w, q) : { ...q, ...mcq(rng, l * w, [2 * (l + w), l + w, l * w * 2]) };
  }
  if (lvl === 1) {
    const s = rng.int(2, 9);
    const q = { prompt: `A cube has a surface area of ${6 * s * s} square inches. What is the volume of the cube, in cubic inches?`, explanation: `Each face has area ${6 * s * s}/6 = ${s * s}, so each edge is ${s}. Volume = ${s}³ = ${s ** 3}.` };
    return i % 2 ? spr(s ** 3, q) : { ...q, ...mcq(rng, s ** 3, [s * s, 6 * s * s, s * 3]) };
  }
  const r = rng.int(2, 6), h = rng.int(3, 12);
  const q = { prompt: `A right circular cylinder has a radius of ${r} and a height of ${h}. Its volume is kπ. What is the value of k?`, explanation: `V = πr²h = π(${r})²(${h}) = ${r * r * h}π, so k = ${r * r * h}.` };
  return i % 2 ? spr(r * r * h, q) : { ...q, ...mcq(rng, r * r * h, [2 * r * h, r * h, r * r * h * 2]) };
}

const TRIPLES = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [6, 8, 10], [9, 12, 15], [20, 21, 29]];
export function triangles(rng, i, region, lvl) {
  const [a, b, c] = rng.pick(TRIPLES);
  if (lvl < 2) {
    const askHyp = lvl === 0;
    const q = askHyp
      ? { prompt: `A right triangle has legs of length ${a} and ${b}. What is the length of the hypotenuse?`, explanation: `c² = ${a}² + ${b}² = ${a * a + b * b}, so c = ${c}.` }
      : { prompt: `A right triangle has a hypotenuse of length ${c} and one leg of length ${a}. What is the length of the other leg?`, explanation: `b² = ${c}² − ${a}² = ${c * c - a * a}, so b = ${b}.` };
    const ans = askHyp ? c : b;
    return i % 2 ? spr(ans, q) : { ...q, ...mcq(rng, ans, [a + b, askHyp ? c + 1 : c - a, askHyp ? a * b : b + 1]) };
  }
  const s = rng.int(2, 12);
  const q = { prompt: `In a 45°-45°-90° triangle, each leg has length ${s}. The hypotenuse has length k√2. What is the value of k?`, explanation: `In a 45-45-90 triangle, hypotenuse = leg × √2 = ${s}√2, so k = ${s}.` };
  return i % 2 ? spr(s, q) : { ...q, ...mcq(rng, s, [s * 2, s / 2, s * s]) };
}

export function circles(rng, i, region, lvl) {
  const h = rng.int(-8, 8), k = rng.int(-8, 8), r = rng.int(2, 9);
  if (lvl === 0) {
    const q = { prompt: `A circle has a radius of ${r}. Its area is aπ. What is the value of a?`, explanation: `Area = πr² = ${r * r}π, so a = ${r * r}.` };
    return i % 2 ? spr(r * r, q) : { ...q, ...mcq(rng, r * r, [2 * r, r, 4 * r]) };
  }
  if (lvl === 1) {
    const eq = `(x ${sign(-h)})² + (y ${sign(-k)})² = ${r * r}`;
    const q = { prompt: `In the xy-plane, the graph of ${eq} is a circle. What is the radius of the circle?`, explanation: `The standard form is (x − h)² + (y − k)² = r². Here r² = ${r * r}, so r = ${r}.` };
    return i % 2 ? spr(r, q) : { ...q, ...mcq(rng, r, [r * r, 2 * r, Math.abs(h) + 1]) };
  }
  const deg = rng.pick([30, 45, 60, 90, 120, 135, 150, 180, 240, 270]);
  const ans = frac(deg * 2 * r, 360);
  const q = { prompt: `A circle has a radius of ${r}. An arc of the circle has a central angle of ${deg}°. The length of the arc is kπ. What is the value of k?`, explanation: `Arc length = (${deg}/360) × 2π(${r}) = ${ans}π, so k = ${ans}.` };
  return { ...q, ...mcq(rng, ans, [frac(deg * r * r, 360), frac(deg * r, 360), frac(deg * 2 * r, 180)]) };
}

export function trig(rng, i, region, lvl) {
  const [a, b, c] = rng.pick(TRIPLES);
  if (lvl === 0) {
    const q = { prompt: `In right triangle ABC, angle C is the right angle, BC = ${a}, AC = ${b}, and AB = ${c}. What is sin A?`, explanation: `sin A = opposite / hypotenuse = BC / AB = ${a}/${c}.` };
    return { ...q, ...mcq(rng, frac(a, c), [frac(b, c), frac(a, b), frac(c, a)]) };
  }
  if (lvl === 1) {
    const q = { prompt: `In right triangle ABC, angle C is the right angle and cos A = ${frac(b, c)}. What is sin B?`, explanation: `Angles A and B are complementary, so sin B = cos A = ${frac(b, c)}.` };
    return { ...q, ...mcq(rng, frac(b, c), [frac(a, c), frac(c, b), frac(a, b)]) };
  }
  const q = { prompt: `In right triangle PQR, angle R is the right angle and tan P = ${frac(a, b)}. What is cos P?`, explanation: `tan P = ${a}/${b} = opposite/adjacent. The hypotenuse is √(${a}² + ${b}²) = ${c}. cos P = adjacent/hypotenuse = ${frac(b, c)}.` };
  return { ...q, ...mcq(rng, frac(b, c), [frac(a, c), frac(b, a), frac(c, b)]) };
}

export const MATH_GENERATORS = {
  'lin-eq': linEq, 'lin-fn': linFn, systems, 'lin-ineq': linIneq,
  quadratic, exponential, equiv,
  percent, ratio, stats, prob,
  area, triangles, circles, trig,
};
