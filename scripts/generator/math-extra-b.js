// Additional SAT-level math templates: Problem-Solving and Data Analysis, Geometry and Trigonometry.
import { MINUS, gcd, num, fracA, fracD, par, piF, money, comma, TRIPLES } from './math-util';

const eq = (a, b) => Math.abs(a - b) < 1e-9;
const fval = (s) => { const m = String(s).match(/^(-?\d+)\/(\d+)$/); return m ? Number(m[1]) / Number(m[2]) : Number(s); };
const r2 = (x) => Math.round(x * 100) / 100;
const triple = (r, maxK = 4) => { const t = r.pick(TRIPLES.slice(0, 4)); const k = r.int(1, maxK); return t.map((v) => v * k); };

// =============================================================================== percent
export const PERCENT_X = {
  e: [
    (r) => {
      const p = r.pick([12, 15, 18, 24, 35, 45, 60, 75, 85]), N = r.int(2, 30) * 20;
      return { prompt: `What is ${p}% of ${comma(N)}?`, explanation: `${p}% of ${comma(N)} = ${p / 100} × ${comma(N)} = ${num(p * N / 100)}.`, ans: p * N / 100, wrong: [N / p, p * N / 10, N - p * N / 100], check: eq(p * N / 100, (p / 100) * N) };
    },
    (r, c) => {
      const a = r.int(4, 40) * 5, pct = r.pick([10, 20, 25, 30, 40, 50, 60, 15]), b = a * (1 + pct / 100);
      if (!Number.isInteger(b)) return null;
      return { prompt: `The number of members in a hiking club in ${c.city} increased from ${a} to ${b}. By what percent did the number of members increase?`, explanation: `Percent increase = (${b} − ${a})/${a} × 100 = ${b - a}/${a} × 100 = ${pct}%.`, ans: pct, wrong: [r2(((b - a) / b) * 100), b - a, pct + 10], check: eq((b - a) / a * 100, pct) };
    },
    (r, c) => {
      const P = r.int(4, 40) * 5, d = r.pick([10, 15, 20, 25, 30, 40]), s = P * (1 - d / 100);
      return { prompt: `A jacket at ${c.store} regularly costs ${money(P)}. During a sale, the price is reduced by ${d}%. What is the sale price, in dollars?`, explanation: `The sale price is ${100 - d}% of the regular price: ${(100 - d) / 100} × ${P} = ${num(s)}.`, ans: s, wrong: [P * d / 100, P - d, P * (1 + d / 100)], check: eq(s, P - P * d / 100) };
    },
  ],
  m: [
    (r) => {
      const a = r.pick([10, 20, 25, 30, 40, 50]), b = r.pick([10, 20, 25, 30, 40, 50]), net = r2(((1 + a / 100) * (1 - b / 100) - 1) * 100);
      if (net === 0) return null;
      return { prompt: `The price of a bicycle was increased by ${a}% and then the new price was decreased by ${b}%. The final price is what percent ${net > 0 ? 'greater' : 'less'} than the original price?`, explanation: `Multiply the factors: (1 + ${a / 100})(1 − ${b / 100}) = ${r2((1 + a / 100) * (1 - b / 100) * 10000) / 10000}. This is ${Math.abs(net)}% ${net > 0 ? 'more' : 'less'} than 1, the original price. (Simply computing ${a} − ${b} = ${a - b} is a common error.)`, ans: Math.abs(net), wrong: [Math.abs(a - b) || 5, a + b, r2(Math.abs(net) + 5)], check: true };
    },
    (r, c) => {
      const orig = r.int(4, 60) * 10, pct = r.pick([8, 10, 12, 15, 20, 25]), P = orig * (1 + pct / 100);
      if (!Number.isInteger(P * 100)) return null;
      return { prompt: `After a ${pct}% increase, the monthly rent for an apartment in ${c.city} is ${money(P)}. What was the monthly rent, in dollars, before the increase?`, explanation: `If x is the original rent, then x(1 + ${pct / 100}) = ${P}, so x = ${P}/${1 + pct / 100} = ${orig}. (Taking ${pct}% off ${P} is a common error: it gives ${r2(P * (1 - pct / 100))}.)`, ans: orig, wrong: [r2(P * (1 - pct / 100)), r2(P - pct), r2(P / (pct / 100) / 10)], check: eq(orig * (1 + pct / 100), P) };
    },
    (r) => {
      const a = r.pick([20, 25, 30, 40, 50, 60]), b = r.pick([10, 20, 25, 40, 50, 75]), ans = a * b / 100;
      return { prompt: `At a high school, ${a}% of the students are seniors, and ${b}% of the seniors are on a sports team. What percent of all students at the school are seniors on a sports team?`, explanation: `${b}% of ${a}% is ${b / 100} × ${a}% = ${num(ans)}%.`, ans, wrong: [a + b, Math.abs(a - b), r2(b * 100 / a)], check: eq(ans, (a / 100) * (b / 100) * 100) };
    },
    (r, c) => {
      const B = r.int(4, 30) * 10, t = r.pick([5, 8, 10]), tip = r.pick([15, 18, 20]), tot = r2(B * (1 + t / 100) * (1 + tip / 100));
      return { prompt: `A meal costs ${money(B)} before tax. A sales tax of ${t}% is added, and then a tip of ${tip}% of the after-tax amount is added. What is the total amount paid, in dollars? (Round to the nearest cent.)`, explanation: `After tax: ${B} × ${1 + t / 100} = ${r2(B * (1 + t / 100))}. After tip: × ${1 + tip / 100} = ${tot}.`, ans: tot, wrong: [r2(B * (1 + (t + tip) / 100)), r2(B * (1 + tip / 100)), r2(B + t + tip)], mcq: true, check: true };
    },
  ],
  h: [
    (r) => {
      const p = r.pick([20, 25, 50, 60, 80]), q = r.pick([10, 20, 25, 40, 50]), ans = r2((1 + p / 100) * (1 - q / 100) * 100);
      return { prompt: `The number N is ${p}% greater than the number M, and M is ${q}% less than the positive number K. N is what percent of K?`, explanation: `N = ${1 + p / 100}M and M = ${1 - q / 100}K, so N = ${1 + p / 100} × ${1 - q / 100} × K = ${r2(ans / 100 * 10000) / 10000}K. So N is ${ans}% of K.`, ans, wrong: [100 + p - q, r2((1 + p / 100) * (1 + q / 100) * 100), r2((1 - p / 100 + 2) * (1 - q / 100) * 100 / 2)], check: true };
    },
    (r) => {
      const u = r.pick([10, 20, 30, 40, 50]), d = r.pick([10, 20, 30, 40, 50]), ch = r2(((1 + u / 100) * (1 - d / 100) - 1) * 100);
      if (ch === 0) return null;
      return { prompt: `The length of a rectangle is increased by ${u}%, and its width is decreased by ${d}%. By what percent does the area of the rectangle ${ch > 0 ? 'increase' : 'decrease'}?`, explanation: `New area = (${1 + u / 100}L)(${1 - d / 100}W) = ${r2((1 + u / 100) * (1 - d / 100) * 10000) / 10000}LW, a ${Math.abs(ch)}% ${ch > 0 ? 'increase' : 'decrease'}.`, ans: Math.abs(ch), wrong: [Math.abs(u - d) || 10, u + d, r2(Math.abs(ch) / 2)], check: true };
    },
    (r) => {
      const [d, u] = r.pick([[20, 25], [50, 100], [60, 150], [75, 300], [36, 56.25], [10, 100 / 9 > 0 ? 'x' : 0]].filter((x) => x[1] !== 'x'));
      return { prompt: `The value of a stock decreased by ${d}% during one month. By what percent must the new value increase during the next month to return to the original value?`, explanation: `After the decrease the value is ${(100 - d) / 100} of the original. To return to the original, multiply by 1/${(100 - d) / 100} = ${1 + u / 100}, which is a ${u}% increase. (The answer is not ${d}%, because the increase is applied to a smaller value.)`, ans: u, wrong: [d, 100 - d, r2(u / 2 + d / 2) === u ? d + 5 : r2(u / 2 + d / 2)], check: eq((1 - d / 100) * (1 + u / 100), 1) };
    },
    (r) => {
      const a = r.pick([120, 150, 125, 160, 175, 80]), b = r.pick([20, 40, 60, 25, 50, 80]), ans = a * b / 100;
      return { prompt: `The number p is ${a}% of q, and q is ${b}% of r. If p, q, and r are positive, p is what percent of r?`, explanation: `p = ${a / 100}q and q = ${b / 100}r, so p = ${a / 100} × ${b / 100}r = ${ans / 100}r, which is ${num(ans)}% of r.`, ans, wrong: [a + b, r2(a * 100 / b), r2(b * 100 / a)], check: true };
    },
  ],
};

// =============================================================================== ratio
export const RATIO_X = {
  e: [
    (r) => {
      const a = r.int(1, 7), b = r.int(2, 9); if (gcd(a, b) !== 1 || a === b) return null;
      const k = r.int(3, 15), T = (a + b) * k;
      return { prompt: `A total of ${T} liters of paint is mixed from blue and white paint in the ratio ${a}:${b}. How many liters of ${a > b ? 'blue' : 'white'} paint are used?`, explanation: `The ratio has ${a + b} parts, each worth ${T}/${a + b} = ${k} liters. The larger part is ${Math.max(a, b)} × ${k} = ${Math.max(a, b) * k} liters.`, ans: Math.max(a, b) * k, wrong: [Math.min(a, b) * k, T / Math.max(a, b), k], check: a * k + b * k === T };
    },
    (r, c) => {
      const v = r.int(4, 15) * 5, t = r.int(2, 6), D = v * r.int(5, 12);
      return { prompt: `A train travels ${v * t} kilometers in ${t} hours at a constant speed. At this speed, how many hours will it take the train to travel ${D} kilometers?`, explanation: `Speed = ${v * t}/${t} = ${v} km/h. Time = ${D}/${v} = ${D / v} hours.`, ans: D / v, wrong: [D / t, D / (v * t) * 2, D / v + t], check: eq((D / v) * v, D) };
    },
    (r) => {
      const opts = [['feet', 'inches', 12], ['yards', 'feet', 3], ['meters', 'centimeters', 100], ['hours', 'minutes', 60], ['kilograms', 'grams', 1000], ['gallons', 'quarts', 4]];
      const [big, small, f] = r.pick(opts), n = r.int(2, 15) * (f >= 100 ? 1 : 2) + (f === 60 ? 0.5 : 0);
      return { prompt: `How many ${small} are in ${num(n)} ${big}? (1 ${big.replace(/s$/, '').replace('fee', 'foot')} = ${f} ${small})`, explanation: `Multiply by the conversion factor: ${num(n)} × ${f} = ${num(n * f)} ${small}.`, ans: n * f, wrong: [n / f, n + f, n * f / 10], check: true };
    },
  ],
  m: [
    (r) => {
      const k = r.pick([2, 5, 10, 25, 50]), d = r.int(3, 18) / 2;
      return { prompt: `On a map, 1 centimeter represents ${k} kilometers. Two towns are ${num(d)} centimeters apart on the map. What is the actual distance between the towns, in kilometers?`, explanation: `${num(d)} × ${k} = ${num(d * k)} kilometers.`, ans: d * k, wrong: [d / k, d + k, d * k * 10], check: true };
    },
    (r) => {
      const v = 18 * r.int(2, 8);
      return { prompt: `A car travels at a constant speed of ${v} kilometers per hour. What is this speed in meters per second? (1 kilometer = 1,000 meters)`, explanation: `${v} km/h × 1,000 m/km ÷ 3,600 s/h = ${v * 1000}/3,600 = ${v * 5 / 18} m/s.`, ans: v * 5 / 18, wrong: [v * 1000 / 60, r2(v / 60), r2(v * 3.6)], check: eq(v * 1000 / 3600, v * 5 / 18) };
    },
    (r) => {
      const a = r.int(2, 5), b = r.int(3, 8); if (gcd(a, b) !== 1) return null;
      const k = r.int(3, 12);
      return { prompt: `In a science club, the ratio of juniors to seniors is ${a} to ${b}. If there are ${a * k} juniors in the club, how many members does the club have in total?`, explanation: `${a}k = ${a * k}, so k = ${k}. There are ${b * k} seniors, so the total is ${a * k} + ${b * k} = ${(a + b) * k}.`, ans: (a + b) * k, wrong: [b * k, a * k + b, (a * k * b) / a + a], check: true };
    },
    (r) => {
      const s0 = r.pick([4, 6, 8]), s1 = s0 * r.pick([1.5, 2.5, 3, 0.5]), q = r.int(1, 4) * s0 / 2;
      const ans = q * s1 / s0;
      return { prompt: `A recipe that serves ${s0} people requires ${num(q)} cups of flour. How many cups of flour are needed to make the recipe for ${num(s1)} people, assuming the amount of flour is proportional to the number of servings?`, explanation: `Flour per person = ${num(q)}/${s0}. For ${num(s1)} people: ${num(s1)} × ${num(q)}/${s0} = ${num(ans)} cups.`, ans, wrong: [q + (s1 - s0), q * s0 / s1, ans * 2], check: true };
    },
  ],
  h: [
    (r, c) => {
      const [a, b, t] = r.pick([[3, 6, 2], [4, 12, 3], [6, 12, 4], [10, 15, 6], [12, 24, 8], [20, 30, 12], [6, 3, 2]]);
      return { prompt: `Working alone, pump A can fill a tank in ${a} hours, and pump B can fill the same tank in ${b} hours. How many hours will it take the two pumps, working together at these rates, to fill the tank?`, explanation: `Combined rate = 1/${a} + 1/${b} = ${fracD(a + b, a * b)} tank per hour. Time = ${fracD(a * b, a + b)} = ${t} hours. (Averaging the times, ${(a + b) / 2}, is a common error.)`, ans: t, wrong: [(a + b) / 2, a + b, Math.abs(b - a)], check: eq(1 / a + 1 / b, 1 / t) };
    },
    (r) => {
      const sq = r.next() < 0.5, n = r.int(2, 12) * (sq ? 9 : 27);
      return { prompt: `A storage room has a ${sq ? 'floor area' : 'volume'} of ${comma(n)} ${sq ? 'square' : 'cubic'} feet. What is the ${sq ? 'floor area' : 'volume'} of the room in ${sq ? 'square' : 'cubic'} yards? (1 yard = 3 feet)`, explanation: `1 ${sq ? 'square' : 'cubic'} yard = 3${sq ? '²' : '³'} = ${sq ? 9 : 27} ${sq ? 'square' : 'cubic'} feet. So ${comma(n)}/${sq ? 9 : 27} = ${n / (sq ? 9 : 27)}.`, ans: n / (sq ? 9 : 27), wrong: [n / 3, n / (sq ? 27 : 9), n * 3], check: true };
    },
    (r) => {
      const a = r.int(2, 5), b = r.int(a + 1, 9), cc = a + r.int(1, 3), k = r.int(2, 8), n = (cc - a) * k;
      if (gcd(a, b) !== 1 || gcd(cc, b) !== 1 || cc >= b + 3) return null;
      return { prompt: `A jar contains red and blue marbles in the ratio ${a}:${b}. After ${n} red marbles are added, the ratio of red to blue marbles becomes ${cc}:${b}. How many red marbles were in the jar originally?`, explanation: `Let the original numbers be ${a}k red and ${b}k blue. Then (${a}k + ${n})/(${b}k) = ${cc}/${b}, so ${a}k + ${n} = ${cc}k and k = ${k}. Originally there were ${a * k} red marbles.`, ans: a * k, wrong: [cc * k, b * k, n], check: (a * k + n) * b === cc * b * k };
    },
    (r) => {
      const [v1, v2, av] = r.pick([[30, 60, 40], [40, 60, 48], [20, 30, 24], [45, 90, 60], [60, 90, 72], [50, 75, 60]]);
      return { prompt: `A cyclist rides from home to a park at an average speed of ${v1} kilometers per hour and returns along the same route at an average speed of ${v2} kilometers per hour. What is the cyclist's average speed, in kilometers per hour, for the entire round trip?`, explanation: `If the one-way distance is d, total time = d/${v1} + d/${v2} and total distance = 2d. Average speed = 2d ÷ (d/${v1} + d/${v2}) = 2(${v1})(${v2})/(${v1} + ${v2}) = ${av}. (The simple average, ${(v1 + v2) / 2}, ignores that more time is spent at the slower speed.)`, ans: av, wrong: [(v1 + v2) / 2, v1 + v2, v2 - v1], check: eq(2 / (1 / v1 + 1 / v2), av) };
    },
  ],
};

// =============================================================================== stats
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
export const STATS_X = {
  e: [
    (r) => {
      const n = r.int(5, 7), a = Array.from({ length: n }, () => r.int(10, 40)), s = a.reduce((x, y) => x + y, 0);
      if (s % n) return null;
      return { prompt: `What is the mean of the following data set?\n\n${a.join(', ')}`, explanation: `Sum = ${s}; there are ${n} values. Mean = ${s}/${n} = ${s / n}.`, ans: s / n, wrong: [median(a), s, (Math.max(...a) + Math.min(...a)) / 2], check: eq(mean(a), s / n) };
    },
    (r) => {
      const a = Array.from({ length: 6 }, () => r.int(2, 30));
      if (new Set(a).size < 6) return null;
      return { prompt: `What is the median of the following data set?\n\n${a.join(', ')}`, explanation: `In order: ${[...a].sort((x, y) => x - y).join(', ')}. With 6 values, the median is the mean of the 3rd and 4th values: ${num(median(a))}.`, ans: median(a), wrong: [a[2], r2(mean(a)), (a[2] + a[3]) / 2 === median(a) ? a[3] : (a[2] + a[3]) / 2], check: true };
    },
    (r) => {
      const a = Array.from({ length: 7 }, () => r.int(40, 99));
      return { prompt: `The test scores of seven students were ${a.join(', ')}. What is the range of the scores?`, explanation: `Range = maximum − minimum = ${Math.max(...a)} − ${Math.min(...a)} = ${Math.max(...a) - Math.min(...a)}.`, ans: Math.max(...a) - Math.min(...a), wrong: [Math.max(...a), a[6] - a[0] === Math.max(...a) - Math.min(...a) ? Math.min(...a) : Math.abs(a[6] - a[0]), median(a)], check: true };
    },
  ],
  m: [
    (r) => {
      const n = r.int(4, 9), m = r.int(60, 85), t = m + r.int(1, 4);
      const v = t * (n + 1) - m * n;
      return { prompt: `The mean score of ${n} students on a quiz was ${m}. After one more student took the quiz, the mean score of all ${n + 1} students was ${t}. What was the score of the last student?`, explanation: `The original total was ${n} × ${m} = ${n * m}. The new total is ${n + 1} × ${t} = ${(n + 1) * t}. The last score is ${(n + 1) * t} − ${n * m} = ${v}.`, ans: v, wrong: [t, t + (t - m), m + (t - m) * n], check: (m * n + v) / (n + 1) === t };
    },
    (r) => {
      const vals = [1, 2, 3, 4, 5], f = vals.map(() => r.int(1, 7)), N = f.reduce((s, x) => s + x, 0), data = vals.flatMap((v, k) => Array(f[k]).fill(v));
      return { prompt: `The table shows the number of books read last month by each student in a class. What is the median number of books read?`, table: { headers: ['Books read', 'Number of students'], rows: vals.map((v, k) => [String(v), String(f[k])]) }, explanation: `There are ${N} students. Listing the values in order, the median is ${N % 2 ? `the ${(N + 1) / 2}th value` : `the mean of the ${N / 2}th and ${N / 2 + 1}th values`}, which is ${num(median(data))}.`, ans: median(data), wrong: [3, r2(mean(data)), f[2]].map((x) => (x === median(data) ? median(data) + 1 : x)), check: true };
    },
    (r) => {
      const base = Array.from({ length: 6 }, () => r.int(20, 40)), out = r.int(90, 150), all = [...base, out];
      const dMean = mean(all) - mean(base), dMed = median(all) - median(base);
      return { prompt: `A data set consists of the values ${base.join(', ')}. A new value, ${out}, is added to the data set. Which statement best describes how the mean and the median change?`, explanation: `Original mean ${r2(mean(base))}, median ${num(median(base))}. New mean ${r2(mean(all))}, median ${num(median(all))}. The mean increases by about ${r2(dMean)}, while the median increases by only ${num(dMed)}: an outlier affects the mean much more than the median.`, ans: 'The mean increases more than the median does.', wrong: ['The median increases more than the mean does.', 'The mean and the median increase by the same amount.', 'The mean increases and the median decreases.'], mcq: true, check: dMean > dMed && dMed >= 0 };
    },
    (r) => {
      const n1 = r.int(10, 30), n2 = r.int(10, 30), m1 = r.int(60, 90), m2 = r.int(60, 90), tot = n1 * m1 + n2 * m2;
      if (tot % (n1 + n2) || m1 === m2) return null;
      return { prompt: `In one class, the ${n1} students had a mean test score of ${m1}. In a second class, the ${n2} students had a mean score of ${m2}. What was the mean score of all ${n1 + n2} students?`, explanation: `Total = ${n1}(${m1}) + ${n2}(${m2}) = ${tot}. Mean = ${tot}/${n1 + n2} = ${tot / (n1 + n2)}. (The simple average ${(m1 + m2) / 2} ignores the different class sizes.)`, ans: tot / (n1 + n2), wrong: [(m1 + m2) / 2, Math.max(m1, m2), r2((m1 + m2) / 2 + 1)], check: true };
    },
  ],
  h: [
    (r) => {
      const m = r.int(10, 20), A = [m - 2, m - 1, m, m + 1, m + 2], d = r.int(5, 9), B = [m - d, m - 1, m, m + 1, m + d];
      return { prompt: `Data set A: ${A.join(', ')}\nData set B: ${B.join(', ')}\n\nWhich statement correctly compares the two data sets?`, explanation: `Both have mean ${m} and median ${m}. Data set B's values are more spread out from the mean (${m - d} and ${m + d} are far from ${m}), so B has the larger standard deviation.`, ans: 'The data sets have the same mean, and data set B has the larger standard deviation.', wrong: ['The data sets have the same mean, and data set A has the larger standard deviation.', 'Data set B has a greater mean than data set A.', 'The data sets have the same mean and the same standard deviation.'], mcq: true, check: mean(A) === mean(B) && sd(B) > sd(A) };
    },
    (r) => {
      const n = r.pick([400, 500, 600, 800, 1000]), p = r.int(35, 70), moe = r.pick([3, 4, 5]);
      return { prompt: `A survey of ${n} randomly selected residents of a city found that ${p}% support building a new library. The margin of error for the estimate is ${moe} percentage points. Which conclusion is most appropriate?`, explanation: `With a margin of error of ${moe} points, a plausible range for the true percentage of all residents is ${p} − ${moe} = ${p - moe}% to ${p} + ${moe} = ${p + moe}%. The survey cannot establish an exact value.`, ans: `It is plausible that between ${p - moe}% and ${p + moe}% of all city residents support building a new library.`, wrong: [`Exactly ${p}% of all city residents support building a new library.`, `Between ${p - moe}% and ${p + moe}% of the ${n} surveyed residents support the library.`, `It is plausible that between ${p - 2 * moe}% and ${p}% of all residents support the library.`], mcq: true, check: true };
    },
    (r) => {
      const n = r.int(5, 9), m = r.int(8, 15), m2 = m - r.int(1, 2), big = m * n - m2 * (n - 1);
      return { prompt: `The mean of a list of ${n} numbers is ${m}. When the largest number is removed, the mean of the remaining numbers is ${m2}. What is the value of the number that was removed?`, explanation: `Original sum = ${n} × ${m} = ${n * m}. Remaining sum = ${n - 1} × ${m2} = ${(n - 1) * m2}. The removed number is ${n * m} − ${(n - 1) * m2} = ${big}.`, ans: big, wrong: [m - m2, m + (m - m2), n * (m - m2)], check: (n * m - big) / (n - 1) === m2 };
    },
    (r) => {
      const a = [r.int(2, 6), r.int(7, 10), r.int(11, 14), r.int(16, 20)], target = r.int(10, 16), x = target * 5 - a.reduce((s, v) => s + v, 0);
      if (x < 1 || x > 60) return null;
      return { prompt: `The list ${a.join(', ')}, x has a mean of ${target}. What is the value of x?`, explanation: `The sum of the five values must be 5 × ${target} = ${5 * target}. The given four values sum to ${a.reduce((s, v) => s + v, 0)}, so x = ${x}.`, ans: x, wrong: [target, 4 * target - a.reduce((s, v) => s + v, 0) + 1, x + 5], check: mean([...a, x]) === target };
    },
  ],
};

// =============================================================================== prob
function table2(r, rowsLab, colsLab, lo = 8, hi = 60) {
  const cells = rowsLab.map(() => colsLab.map(() => r.int(lo, hi)));
  const rowT = cells.map((c) => c.reduce((s, x) => s + x, 0));
  const colT = colsLab.map((_, j) => cells.reduce((s, c) => s + c[j], 0));
  const T = rowT.reduce((s, x) => s + x, 0);
  return { cells, rowT, colT, T, table: { headers: ['', ...colsLab, 'Total'], rows: [...rowsLab.map((l, i) => [l, ...cells[i].map(String), String(rowT[i])]), ['Total', ...colT.map(String), String(T)]] } };
}
const PCTX = [
  { rows: ['Grade 10', 'Grade 11'], cols: ['Soccer', 'Basketball', 'Swimming'], what: 'students surveyed about their favorite sport' },
  { rows: ['Morning', 'Evening'], cols: ['Coffee', 'Tea', 'Juice'], what: 'customers at a café, by visit time and drink ordered' },
  { rows: ['Under 30', '30 or older'], cols: ['Bus', 'Car', 'Bicycle'], what: 'commuters, by age and usual way of commuting' },
  { rows: ['Treatment', 'Control'], cols: ['Improved', 'No change', 'Worsened'], what: 'participants in a clinical study' },
];
export const PROB_X = {
  e: [
    (r) => {
      const R = r.int(2, 9), B = r.int(2, 9), G = r.int(2, 9), T = R + B + G;
      return { prompt: `A bag contains ${R} red, ${B} blue, and ${G} green marbles. If one marble is chosen at random, what is the probability that it is blue?`, explanation: `There are ${T} marbles, ${B} of them blue. P(blue) = ${B}/${T}${gcd(B, T) > 1 ? ` = ${fracD(B, T)}` : ''}.`, ans: fracA(B, T), wrong: [fracA(B, R + G), fracA(R + G, T), fracA(B + 1, T)], check: eq(fval(fracA(B, T)), B / T) };
    },
    (r) => {
      const C = r.pick(PCTX), t = table2(r, C.rows, C.cols), j = r.int(0, 2);
      return { prompt: `The table summarizes data on ${C.what}. If one person from the table is selected at random, what is the probability that the person is in the "${C.cols[j]}" category?`, table: t.table, explanation: `${t.colT[j]} of the ${t.T} people are in the "${C.cols[j]}" category, so the probability is ${fracD(t.colT[j], t.T)}.`, ans: fracA(t.colT[j], t.T), wrong: [fracA(t.cells[0][j], t.T), fracA(t.colT[j], t.rowT[0]), fracA(t.T - t.colT[j], t.T)], check: true };
    },
  ],
  m: [
    (r) => {
      const C = r.pick(PCTX), t = table2(r, C.rows, C.cols), i = r.int(0, 1), j = r.int(0, 2);
      return { prompt: `The table summarizes data on ${C.what}. If a person in the "${C.rows[i]}" group is selected at random, what is the probability that the person is in the "${C.cols[j]}" category?`, table: t.table, explanation: `Restrict to the "${C.rows[i]}" row, which has ${t.rowT[i]} people; ${t.cells[i][j]} of them are in "${C.cols[j]}." The probability is ${fracD(t.cells[i][j], t.rowT[i])}.`, ans: fracA(t.cells[i][j], t.rowT[i]), wrong: [fracA(t.cells[i][j], t.T), fracA(t.cells[i][j], t.colT[j]), fracA(t.colT[j], t.T)], check: true };
    },
    (r) => {
      const n = r.int(20, 60), k = r.int(3, n - 3);
      return { prompt: `A raffle has ${n} tickets, and ${k} of them are winning tickets. If one ticket is drawn at random, what is the probability that it is NOT a winning ticket?`, explanation: `${n - k} of the ${n} tickets are not winners. P(not winning) = 1 − ${k}/${n} = ${fracD(n - k, n)}.`, ans: fracA(n - k, n), wrong: [fracA(k, n), fracA(n - k, k), fracA(1, k)], check: true };
    },
    (r) => {
      const s = r.pick([6, 8, 10]), a = r.int(1, s - 1), pc = r.pick([2, 4]);
      return { prompt: `A fair ${s}-sided number cube with faces numbered 1 through ${s} is rolled, and a fair coin is flipped ${pc === 2 ? 'once' : 'twice'}. What is the probability that the number rolled is greater than ${a} and the coin ${pc === 2 ? 'lands heads' : 'lands heads both times'}?`, explanation: `P(roll > ${a}) = ${s - a}/${s}. P(${pc === 2 ? 'heads' : 'two heads'}) = 1/${pc}. The events are independent, so multiply: ${fracD(s - a, s * pc)}.`, ans: fracA(s - a, s * pc), wrong: [fracA(s - a, s), fracA(s - a + 1, s * pc), fracA(s - a, s + pc)], check: true };
    },
  ],
  h: [
    (r) => {
      const C = r.pick(PCTX), t = table2(r, C.rows, C.cols), j = r.int(0, 2), i = r.int(0, 1);
      return { prompt: `The table summarizes data on ${C.what}. A person is selected at random from those in the "${C.cols[j]}" category. What is the probability that the person is in the "${C.rows[i]}" group?`, table: t.table, explanation: `The condition restricts attention to the "${C.cols[j]}" column, which has ${t.colT[j]} people. Of these, ${t.cells[i][j]} are in "${C.rows[i]}." The probability is ${fracD(t.cells[i][j], t.colT[j])}. (Dividing by the row total answers a different question.)`, ans: fracA(t.cells[i][j], t.colT[j]), wrong: [fracA(t.cells[i][j], t.rowT[i]), fracA(t.cells[i][j], t.T), fracA(t.rowT[i], t.T)], check: true };
    },
    (r) => {
      const R = r.int(3, 8), B = r.int(3, 8), T = R + B;
      return { prompt: `A box contains ${R} red pens and ${B} blue pens. Two pens are selected at random, one after the other, without replacement. What is the probability that both pens are red?`, explanation: `P(first red) = ${R}/${T}. After removing one red pen, P(second red) = ${R - 1}/${T - 1}. Multiply: ${R * (R - 1)}/${T * (T - 1)} = ${fracD(R * (R - 1), T * (T - 1))}. (Using ${R}/${T} twice assumes replacement.)`, ans: fracA(R * (R - 1), T * (T - 1)), wrong: [fracA(R * R, T * T), fracA(R, T), fracA(R - 1, T - 1)], check: true };
    },
    (r) => {
      const n = r.pick([200, 250, 400, 500]), k = r.int(10, 40) * (n / 100), N = r.pick([3000, 5000, 8000, 12000]);
      const ans = k * N / n;
      if (!Number.isInteger(ans)) return null;
      return { prompt: `A random sample of ${n} adults in a town found that ${k} of them own an electric bicycle. Based on this sample, about how many of the town's ${comma(N)} adults would be expected to own an electric bicycle?`, explanation: `The sample proportion is ${k}/${n} = ${k / n}. Applied to ${comma(N)} adults: ${k / n} × ${comma(N)} = ${comma(ans)}.`, ans, wrong: [k * N / 1000, N - ans, k * 10], check: true };
    },
  ],
};

// =============================================================================== area
export const AREA_X = {
  e: [
    (r) => {
      const w = r.int(3, 15), l = w + r.int(1, 12), P = 2 * (l + w);
      return { prompt: `A rectangle has a perimeter of ${P} centimeters and a width of ${w} centimeters. What is the area of the rectangle, in square centimeters?`, explanation: `2(l + ${w}) = ${P}, so l = ${l}. Area = ${l} × ${w} = ${l * w}.`, ans: l * w, wrong: [P * w, (P - w) * w, l + w], check: 2 * (l + w) === P };
    },
    (r) => {
      const a = r.int(2, 12), b = r.int(2, 12), c = r.int(2, 12);
      return { prompt: `A rectangular box has length ${a} inches, width ${b} inches, and height ${c} inches. What is the volume of the box, in cubic inches?`, explanation: `Volume = ${a} × ${b} × ${c} = ${a * b * c}.`, ans: a * b * c, wrong: [2 * (a * b + b * c + a * c), a + b + c, a * b], check: true };
    },
    (r) => {
      const b = r.int(3, 20) * 2, h = r.int(3, 20);
      return { prompt: `A triangle has a base of ${b} meters and a height of ${h} meters. What is the area of the triangle, in square meters?`, explanation: `Area = (1/2)(base)(height) = (1/2)(${b})(${h}) = ${b * h / 2}.`, ans: b * h / 2, wrong: [b * h, b + h, b * h / 4], check: true };
    },
  ],
  m: [
    (r) => {
      const rr = r.int(2, 9), h = r.int(2, 12);
      return { prompt: `A right circular cylinder has a radius of ${rr} centimeters and a height of ${h} centimeters. What is the volume of the cylinder, in cubic centimeters?`, explanation: `V = πr²h = π(${rr})²(${h}) = ${rr * rr * h}π.`, ans: piF(rr * rr * h, 1), wrong: [piF(2 * rr * h, 1), piF(rr * h, 1), piF(rr * rr * h, 3)], mcq: true, check: true };
    },
    (r) => {
      const L = r.int(10, 20), W = r.int(6, 12), s = r.int(2, Math.min(L, W) - 2);
      return { prompt: `A rectangular garden is ${L} meters long and ${W} meters wide. A square patio with sides of ${s} meters is built in one corner of the garden. What is the area, in square meters, of the part of the garden not covered by the patio?`, explanation: `Garden area = ${L} × ${W} = ${L * W}. Patio area = ${s}² = ${s * s}. Remaining area = ${L * W - s * s}.`, ans: L * W - s * s, wrong: [L * W - 4 * s, (L - s) * (W - s), L * W], check: true };
    },
    (r) => {
      const k = r.pick([2, 3, 4]), V = r.int(2, 15) * 5;
      return { prompt: `Two cubes are similar, and each edge of the larger cube is ${k} times as long as each edge of the smaller cube. The volume of the smaller cube is ${V} cubic inches. What is the volume of the larger cube, in cubic inches?`, explanation: `When lengths are multiplied by ${k}, volume is multiplied by ${k}³ = ${k ** 3}. So the volume is ${V} × ${k ** 3} = ${V * k ** 3}.`, ans: V * k ** 3, wrong: [V * k, V * k * k, V + k ** 3], check: true };
    },
    (r) => {
      const a = r.int(2, 10), b = r.int(2, 10), c = r.int(2, 10);
      return { prompt: `What is the total surface area, in square feet, of a closed rectangular box with dimensions ${a} feet by ${b} feet by ${c} feet?`, explanation: `SA = 2(lw + lh + wh) = 2(${a * b} + ${a * c} + ${b * c}) = ${2 * (a * b + a * c + b * c)}.`, ans: 2 * (a * b + a * c + b * c), wrong: [a * b * c, a * b + a * c + b * c, 6 * a * b], check: true };
    },
  ],
  h: [
    (r) => {
      const rr = r.int(2, 6);
      return { prompt: `A sphere has radius r, and a right circular cylinder has the same radius r and a height of 2r. What is the ratio of the volume of the cylinder to the volume of the sphere?`, explanation: `Cylinder: πr²(2r) = 2πr³. Sphere: (4/3)πr³. Ratio = 2 ÷ (4/3) = 3/2. (For example, with r = ${rr}: ${2 * rr ** 3}π ÷ ${fracD(4 * rr ** 3, 3)}π = 3/2.)`, ans: '3/2', wrong: ['2/3', '4/3', '2'], check: eq(2 / (4 / 3), 1.5) };
    },
    (r) => {
      const [p, h, c] = triple(r, 3), top = r.int(2, 10), bottom = top + 2 * p;
      return { prompt: `An isosceles trapezoid has parallel sides of lengths ${top} and ${bottom}, and each of its nonparallel sides has length ${c}. What is the area of the trapezoid?`, explanation: `Dropping heights from the shorter base creates two right triangles, each with base (${bottom} − ${top})/2 = ${p} and hypotenuse ${c}. The height is √(${c}² − ${p}²) = ${h}. Area = (1/2)(${top} + ${bottom})(${h}) = ${(top + bottom) * h / 2}.`, ans: (top + bottom) * h / 2, wrong: [(top + bottom) * c / 2, top * h, bottom * h], check: p * p + h * h === c * c };
    },
    (r) => {
      const a = r.pick([2, 3, 4]), b = r.pick([2, 3]), ans = fracA(a * a, b);
      return { prompt: `The radius of a right circular cylinder is multiplied by ${a}, and its height is divided by ${b}. The volume of the new cylinder is how many times the volume of the original cylinder?`, explanation: `V = πr²h. The new volume is π(${a}r)²(h/${b}) = (${a * a}/${b})πr²h, so it is ${fracD(a * a, b)} times the original.`, ans, wrong: [fracA(a, b), fracA(a * a * b, 1), fracA(2 * a, b)], check: true };
    },
    (r) => {
      const l = r.int(3, 8) * 10, w = r.int(2, 6) * 10, rise = r.int(1, 5), V = l * w * rise;
      return { prompt: `A rectangular tank with a base measuring ${l} centimeters by ${w} centimeters contains water. A solid stone is placed in the tank and is completely submerged, causing the water level to rise by ${rise} centimeters. What is the volume of the stone, in cubic centimeters?`, explanation: `The stone displaces water equal to its volume: ${l} × ${w} × ${rise} = ${comma(V)} cubic centimeters.`, ans: V, wrong: [l * w, l * w * rise / 2, (l + w) * rise], check: true };
    },
  ],
};

// =============================================================================== triangles
export const TRIANGLES_X = {
  e: [
    (r) => { const [a, b, c] = triple(r); return { prompt: `A right triangle has legs of lengths ${a} and ${b}. What is the length of the hypotenuse?`, explanation: `c = √(${a}² + ${b}²) = √${a * a + b * b} = ${c}.`, ans: c, wrong: [a + b, a * a + b * b, Math.abs(b - a) + Math.min(a, b)], check: a * a + b * b === c * c }; },
    (r) => { const [a, b, c] = triple(r); return { prompt: `The hypotenuse of a right triangle has length ${c}, and one leg has length ${a}. What is the length of the other leg?`, explanation: `b = √(${c}² − ${a}²) = √${c * c - a * a} = ${b}.`, ans: b, wrong: [c - a, c + a, c * c - a * a], check: a * a + b * b === c * c }; },
    (r) => { const x = r.int(20, 80), y = r.int(20, 160 - x); return { prompt: `In triangle ABC, the measure of angle A is ${x}° and the measure of angle B is ${y}°. What is the measure, in degrees, of angle C?`, explanation: `The angles of a triangle sum to 180°: 180 − ${x} − ${y} = ${180 - x - y}.`, ans: 180 - x - y, wrong: [360 - x - y, x + y, 90 - Math.abs(x - y) || 45], check: true }; },
  ],
  m: [
    (r) => { const s = r.int(2, 12), hyp = r.next() < 0.5; return { prompt: `In a 30°-60°-90° triangle, the side opposite the 30° angle has length ${s}. What is the length of the ${hyp ? 'hypotenuse' : 'side opposite the 60° angle'}?`, explanation: `The sides of a 30°-60°-90° triangle are in the ratio 1 : √3 : 2. With the short leg ${s}, the long leg is ${s}√3 and the hypotenuse is ${2 * s}.`, ans: hyp ? String(2 * s) : `${s}√3`, wrong: hyp ? [`${s}√3`, `${s}√2`, String(3 * s)] : [String(2 * s), `${s}√2`, `${2 * s}√3`], mcq: true, check: true }; },
    (r) => { const s = r.int(2, 15); return { prompt: `An isosceles right triangle has legs of length ${s}. What is the length of its hypotenuse?`, explanation: `In a 45°-45°-90° triangle, the hypotenuse is √2 times a leg: ${s}√2.`, ans: `${s}√2`, wrong: [String(2 * s), `${s}√3`, `${2 * s}√2`], mcq: true, check: true }; },
    (r) => { const k = r.int(2, 5), a = r.int(3, 9), b = r.int(3, 9); return { prompt: `Triangle PQR is similar to triangle STU, with P, Q, and R corresponding to S, T, and U, respectively. PQ = ${a}, QR = ${b}, and ST = ${a * k}. What is the length of TU?`, explanation: `The scale factor is ST/PQ = ${a * k}/${a} = ${k}. So TU = ${k} × QR = ${b * k}.`, ans: b * k, wrong: [b + (a * k - a), a * k, b * a], check: true }; },
    (r) => { const [a, b, c] = triple(r, 3), x1 = r.int(-6, 4), y1 = r.int(-6, 4); return { prompt: `What is the distance between the points (${num(x1)}, ${num(y1)}) and (${num(x1 + a)}, ${num(y1 + b)}) in the xy-plane?`, explanation: `d = √(${a}² + ${b}²) = √${a * a + b * b} = ${c}.`, ans: c, wrong: [a + b, a * a + b * b, Math.abs(a - b) || 1], check: a * a + b * b === c * c }; },
  ],
  h: [
    (r) => { const [a, b, c] = triple(r, 2); return { prompt: `In right triangle ABC, the legs have lengths ${a} and ${b}, and the hypotenuse has length ${c}. What is the length of the altitude from the right angle to the hypotenuse?`, explanation: `The area can be computed two ways: (1/2)(${a})(${b}) = (1/2)(${c})(h). So h = ${a * b}/${c} = ${fracD(a * b, c)}.`, ans: fracA(a * b, c), wrong: [fracA(a * b, 2), fracA(a + b, 2), fracA(c, 2)], check: eq(fval(fracA(a * b, c)) * c, a * b) }; },
    (r) => { const [p, h, c] = triple(r, 3); return { prompt: `An isosceles triangle has two sides of length ${c} and a base of length ${2 * p}. What is the area of the triangle?`, explanation: `The altitude to the base bisects it into segments of ${p}. Height = √(${c}² − ${p}²) = ${h}. Area = (1/2)(${2 * p})(${h}) = ${p * h}.`, ans: p * h, wrong: [p * c, 2 * p * h, c * c / 2], check: p * p + h * h === c * c }; },
    (r) => { const k = r.int(1, 3), L = 25 * k; return { prompt: `A ${L}-foot ladder leans against a vertical wall with its base ${7 * k} feet from the wall. The top of the ladder slides down the wall until it is ${20 * k} feet above the ground. How many feet farther from the wall is the base of the ladder now?`, explanation: `Initially the top is √(${L}² − ${7 * k}²) = ${24 * k} feet high. After sliding, the base is √(${L}² − ${20 * k}²) = ${15 * k} feet from the wall. It moved ${15 * k} − ${7 * k} = ${8 * k} feet. (The top dropped only ${4 * k} feet, so the base does not move the same distance.)`, ans: 8 * k, wrong: [4 * k, 15 * k, 13 * k], check: (7 * k) ** 2 + (24 * k) ** 2 === L * L && (15 * k) ** 2 + (20 * k) ** 2 === L * L }; },
    (r) => { const a = r.int(25, 70), b = r.int(25, 70); return { prompt: `In triangle ABC, the measure of angle A is ${a}° and the measure of angle B is ${b}°. Side BC is extended past C to point D. What is the measure, in degrees, of angle ACD?`, explanation: `An exterior angle of a triangle equals the sum of the two remote interior angles: ${a} + ${b} = ${a + b}°. (Angle ACB is ${180 - a - b}°, and ACD is its supplement.)`, ans: a + b, wrong: [180 - a - b, 180 - a, Math.abs(a - b) + 90], check: 180 - (180 - a - b) === a + b }; },
  ],
};

// =============================================================================== circles
export const CIRCLES_X = {
  e: [
    (r) => { const rr = r.int(2, 15); return { prompt: `A circle has a radius of ${rr} inches. What is the circumference of the circle, in inches?`, explanation: `C = 2πr = 2π(${rr}) = ${2 * rr}π.`, ans: piF(2 * rr, 1), wrong: [piF(rr * rr, 1), piF(rr, 1), piF(4 * rr, 1)], mcq: true, check: true }; },
    (r) => { const d = r.int(2, 12) * 2; return { prompt: `A circle has a diameter of ${d} meters. What is the area of the circle, in square meters?`, explanation: `The radius is ${d / 2}, so A = π(${d / 2})² = ${(d / 2) ** 2}π.`, ans: piF((d / 2) ** 2, 1), wrong: [piF(d * d, 1), piF(d, 1), piF(d * d / 2, 1)], mcq: true, check: true }; },
    (r) => { const h = r.int(-8, 8), k = r.int(-8, 8), rr = r.int(2, 10); const t = (v, s) => (v === 0 ? `${s}²` : `(${s} ${v > 0 ? '−' : '+'} ${Math.abs(v)})²`); return { prompt: `${t(h, 'x')} + ${t(k, 'y')} = ${rr * rr}\n\nThe graph of the given equation in the xy-plane is a circle. What is the radius of the circle?`, explanation: `In (x − h)² + (y − k)² = r², r² = ${rr * rr}, so r = ${rr}.`, ans: rr, wrong: [rr * rr, rr * rr / 2, 2 * rr], check: true }; },
  ],
  m: [
    (r) => { const rr = r.int(2, 12), th = r.pick([30, 45, 60, 90, 120, 135, 150, 240, 270]); return { prompt: `A circle has a radius of ${rr}. What is the length of an arc of the circle intercepted by a central angle of ${th}°?`, explanation: `Arc length = (${th}/360)(2π)(${rr}) = ${fracD(th * 2 * rr, 360)}π.`, ans: piF(th * 2 * rr, 360), wrong: [piF(th * rr * rr, 360), piF(th * rr, 360), piF(2 * rr, 1)], mcq: true, check: true }; },
    (r) => { const rr = r.int(2, 12), th = r.pick([30, 45, 60, 90, 120, 135, 150, 240]); return { prompt: `A sector of a circle with radius ${rr} has a central angle of ${th}°. What is the area of the sector?`, explanation: `Sector area = (${th}/360)π(${rr})² = ${fracD(th * rr * rr, 360)}π.`, ans: piF(th * rr * rr, 360), wrong: [piF(th * 2 * rr, 360), piF(rr * rr, 1), piF(th * rr * rr, 180)], mcq: true, check: true }; },
    (r) => { const h = r.nonzero(-9, 9), k = r.nonzero(-9, 9), rr = r.int(2, 9); const askX = r.next() < 0.5; return { prompt: `(x ${h > 0 ? '−' : '+'} ${Math.abs(h)})² + (y ${k > 0 ? '−' : '+'} ${Math.abs(k)})² = ${rr * rr}\n\nThe center of the circle defined by the given equation is (h, k). What is the value of ${askX ? 'h' : 'k'}?`, explanation: `The center of (x − h)² + (y − k)² = r² is (h, k) = (${num(h)}, ${num(k)}).`, ans: askX ? h : k, wrong: askX ? [-h, k, rr] : [-k, h, rr], check: true }; },
    (r) => { const [a, b, c] = triple(r, 2), h = r.int(-5, 5), k = r.int(-5, 5); return { prompt: `A circle in the xy-plane has center (${num(h)}, ${num(k)}) and radius ${c}. The point (${num(h + a)}, p) lies on the circle, and p > ${num(k)}. What is the value of p?`, explanation: `(${num(a)})² + (p − ${par(k)})² = ${c}², so (p − ${par(k)})² = ${b * b} and p − ${par(k)} = ${b} (since p > ${num(k)}). So p = ${num(k + b)}.`, ans: k + b, wrong: [k - b, b, k + c], check: a * a + b * b === c * c }; },
  ],
  h: [
    (r) => { const h = r.nonzero(-8, 8), k = r.nonzero(-8, 8), rr = r.int(2, 9), D = -2 * h, E = -2 * k, F = h * h + k * k - rr * rr; const sg = (v, s) => (v === 0 ? '' : ` ${v > 0 ? '+' : '−'} ${Math.abs(v)}${s}`); return { prompt: `x² + y²${sg(D, 'x')}${sg(E, 'y')}${sg(F, '')} = 0\n\nThe graph of the given equation in the xy-plane is a circle. What is the radius of the circle?`, explanation: `Complete the square: (x ${h > 0 ? '−' : '+'} ${Math.abs(h)})² + (y ${k > 0 ? '−' : '+'} ${Math.abs(k)})² = ${num(-F)} + ${h * h} + ${k * k} = ${rr * rr}. So r = ${rr}.`, ans: rr, wrong: [rr * rr, Math.abs(F) || rr + 1, Math.round(Math.sqrt(Math.abs(F))) === rr ? rr + 2 : Math.round(Math.sqrt(Math.abs(F)))], check: (h * h + k * k - F) === rr * rr }; },
    (r) => { const d = r.pick([30, 45, 60, 120, 135, 150, 210, 225, 240, 300, 315, 330]), g = gcd(d, 180); return { prompt: `What is the measure of an angle of ${d}° in radians?`, explanation: `Multiply by π/180: ${d} × π/180 = ${fracD(d, 180)}π.`, ans: piF(d, 180), wrong: [piF(180, d), piF(d, 360), piF(d, 90)], mcq: true, check: g > 0 }; },
    (r) => { const c = r.int(20, 160); return { prompt: `Points A, B, and C lie on a circle with center O. Central angle AOB measures ${c}°. Point C is on the major arc AB. What is the measure, in degrees, of inscribed angle ACB?`, explanation: `An inscribed angle measures half the central angle that intercepts the same arc: ${c}/2 = ${c / 2}°.`, ans: c / 2, wrong: [c, 2 * c, 180 - c], check: true }; },
    (r) => { const [a, b, c] = triple(r, 3); return { prompt: `A circle has center O and radius ${a}. Point P is outside the circle, and OP = ${c}. A line through P is tangent to the circle at point T. What is the length of PT?`, explanation: `A tangent is perpendicular to the radius at the point of tangency, so triangle OTP is a right triangle with hypotenuse OP: PT = √(${c}² − ${a}²) = ${b}.`, ans: b, wrong: [c - a, c + a, Math.round(Math.sqrt(c * c + a * a))], check: a * a + b * b === c * c }; },
    (r) => { const [d, h, rr] = triple(r, 3); return { prompt: `In a circle with radius ${rr}, a chord is ${d} units from the center of the circle. What is the length of the chord?`, explanation: `The perpendicular from the center bisects the chord. Half the chord is √(${rr}² − ${d}²) = ${h}, so the chord has length ${2 * h}.`, ans: 2 * h, wrong: [h, 2 * (rr - d), rr + d], check: d * d + h * h === rr * rr }; },
  ],
};

// =============================================================================== trig
export const TRIG_X = {
  e: [
    (r) => { const [a, b, c] = triple(r, 1), f = r.pick(['sine', 'cosine', 'tangent']); const v = f === 'sine' ? [a, c] : f === 'cosine' ? [b, c] : [a, b]; return { prompt: `In right triangle ABC, angle C is a right angle, BC = ${a}, AC = ${b}, and AB = ${c}. What is the ${f} of angle A?`, explanation: `For angle A, the opposite side is BC = ${a}, the adjacent side is AC = ${b}, and the hypotenuse is AB = ${c}. ${f === 'sine' ? 'Sine = opposite/hypotenuse' : f === 'cosine' ? 'Cosine = adjacent/hypotenuse' : 'Tangent = opposite/adjacent'} = ${v[0]}/${v[1]}.`, ans: fracA(v[0], v[1]), wrong: [fracA(v[1], v[0]), f === 'sine' ? fracA(b, c) : fracA(a, c), f === 'tangent' ? fracA(b, a) : fracA(a, b)], check: true }; },
    (r) => { const x = r.int(10, 80), v = r.pick(['0.6', '0.8', '0.28', '0.96', '0.45', '0.31']); return { prompt: `For an acute angle measuring x°, sin(x°) = ${v}. What is the value of cos((90 − x)°)?`, explanation: `The sine of an angle equals the cosine of its complement: cos((90 − x)°) = sin(x°) = ${v}.`, ans: v, wrong: [String(Math.round((1 - Number(v)) * 100) / 100), String(Math.round(Math.sqrt(1 - Number(v) ** 2) * 100) / 100), String(Math.round((1 / Number(v)) * 100) / 100)], mcq: true, check: x > 0 }; },
  ],
  m: [
    (r) => { const [a, b, c] = triple(r, 1); return { prompt: `In a right triangle, angle A is acute and sin A = ${a}/${c}. What is the value of cos A?`, explanation: `Let the side opposite A be ${a} and the hypotenuse be ${c}. The adjacent side is √(${c}² − ${a}²) = ${b}, so cos A = ${b}/${c}.`, ans: fracA(b, c), wrong: [fracA(a, b), fracA(c, b), fracA(c - a, c)], check: a * a + b * b === c * c }; },
    (r) => { const [a, b] = triple(r, 1), k = r.int(2, 6); return { prompt: `In right triangle PQR, angle R is a right angle and tan P = ${a}/${b}. If QR = ${a * k}, what is the length of PR?`, explanation: `tan P = QR/PR = ${a}/${b}. With QR = ${a * k}, PR = ${a * k} × ${b}/${a} = ${b * k}.`, ans: b * k, wrong: [a * k * a / b, a * k + b, b], check: true }; },
    (r) => { const k = r.int(5, 20), a = r.int(2, 4), b = r.int(2, 4), p = r.int(-10, 10), q = 90 - (a + b) * k - p; return { prompt: `sin((${a}k ${p >= 0 ? '+' : '−'} ${Math.abs(p)})°) = cos((${b}k ${q >= 0 ? '+' : '−'} ${Math.abs(q)})°)\n\nIn the given equation, the two angles are acute. What is the value of k?`, explanation: `sin(x°) = cos(y°) for acute angles exactly when x + y = 90. So (${a}k ${p >= 0 ? '+' : '−'} ${Math.abs(p)}) + (${b}k ${q >= 0 ? '+' : '−'} ${Math.abs(q)}) = 90, giving ${a + b}k + ${num(p + q)} = 90 and k = ${k}.`, ans: k, wrong: [90 / (a + b), (90 + p + q) / (a + b), k + 5], check: a * k + p + b * k + q === 90 && a * k + p > 0 && b * k + q > 0 }; },
  ],
  h: [
    (r) => { const [a, b, c] = triple(r, 1), k = r.int(2, 6); return { prompt: `In triangle ABC, angle C is a right angle, sin A = ${a}/${c}, and AB = ${c * k}. What is the length of AC?`, explanation: `sin A = BC/AB, so BC = ${c * k} × ${a}/${c} = ${a * k}. Then AC = √(${c * k}² − ${a * k}²) = ${b * k}.`, ans: b * k, wrong: [a * k, c * k - a * k, b], check: (a * k) ** 2 + (b * k) ** 2 === (c * k) ** 2 }; },
    (r) => { const opts = [['sin(7π/6)', '−1/2', ['1/2', '−√3/2', '√3/2']], ['cos(2π/3)', '−1/2', ['1/2', '−√3/2', '√3/2']], ['sin(5π/3)', '−√3/2', ['√3/2', '−1/2', '1/2']], ['cos(7π/4)', '√2/2', ['−√2/2', '1/2', '−1/2']], ['tan(3π/4)', '−1', ['1', '√3', '−√3']], ['cos(5π/6)', '−√3/2', ['√3/2', '−1/2', '1/2']]]; const [e, a, w] = r.pick(opts); return { prompt: `What is the value of ${e}?`, explanation: `Locate the angle on the unit circle and use its reference angle and quadrant: ${e} = ${a}.`, ans: a, wrong: w, mcq: true, check: true }; },
    (r) => { const [p, h, c] = triple(r, 2); return { prompt: `Isosceles triangle ABC has AB = AC = ${c} and BC = ${2 * p}. What is the value of tan B?`, explanation: `The altitude from A bisects BC, forming a right triangle with legs ${p} (half the base) and height √(${c}² − ${p}²) = ${h}. tan B = height/half-base = ${h}/${p}${gcd(h, p) > 1 ? ` = ${fracD(h, p)}` : ''}.`, ans: fracA(h, p), wrong: [fracA(p, h), fracA(h, c), fracA(p, c)], check: p * p + h * h === c * c }; },
    (r) => { const [a, b, c] = triple(r, 1); return { prompt: `In right triangle ABC, angle C is a right angle and cos B = ${a}/${c}. What is the value of tan A?`, explanation: `cos B = BC/AB = ${a}/${c}, so BC = ${a}, AB = ${c}, and AC = ${b}. For angle A, the opposite side is BC = ${a} and the adjacent side is AC = ${b}, so tan A = ${a}/${b}.`, ans: fracA(a, b), wrong: [fracA(b, a), fracA(a, c), fracA(b, c)], check: a * a + b * b === c * c }; },
  ],
};
