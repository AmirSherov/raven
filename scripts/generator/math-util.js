// Shared formatting helpers for math templates.
const MINUS = '−';
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const lcm = (a, b) => Math.abs(a * b) / gcd(a, b);
const round4 = (n) => Math.round(n * 10000) / 10000;
const num = (n) => { const r = round4(n); return r < 0 ? MINUS + String(-r) : String(r); };
const fracA = (n, d) => {
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d) || 1;
  return d / g === 1 ? String(n / g) : `${n / g}/${d / g}`;
};
const fracD = (n, d) => fracA(n, d).replace('-', MINUS);
const sgn = (n) => (n < 0 ? `${MINUS} ${num(-n)}` : `+ ${num(n)}`);
const par = (n) => (n < 0 ? `(${num(n)})` : num(n));
const SUP = { 2: '²', 3: '³' };
// Signed term for the middle of an expression: tm(-1, 'y') -> "− y", tm(3, 'x') -> "+ 3x".
const tm = (c, v) => `${c < 0 ? MINUS : '+'} ${Math.abs(c) === 1 ? '' : num(Math.abs(c))}${v}`;
// Polynomial from coefficients, highest power first: poly([2, -3, 1]) -> "2x² − 3x + 1".
function poly(coefs, v = 'x') {
  const deg = coefs.length - 1;
  let s = '';
  coefs.forEach((c, k) => {
    const p = deg - k;
    if (c === 0) return;
    const abs = Math.abs(c);
    const body = p === 0 ? num(abs) : `${abs === 1 ? '' : num(abs)}${v}${p > 1 ? SUP[p] || `^${p}` : ''}`;
    if (!s) s = (c < 0 ? MINUS : '') + body;
    else s += c < 0 ? ` ${MINUS} ${body}` : ` + ${body}`;
  });
  return s || '0';
}
const piF = (n, d) => { const f = fracD(n, d); return f.includes('/') ? `(${f})π` : `${f}π`; };
const isInt = (n) => Number.isInteger(round4(n));
const money = (n) => `$${Number.isInteger(n) ? n.toLocaleString('en-US') : n.toFixed(2)}`;
const comma = (n) => n.toLocaleString('en-US');
const TRIPLES = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29], [9, 40, 41], [12, 35, 37]];

export { MINUS, gcd, lcm, round4, num, fracA, fracD, sgn, par, SUP, tm, poly, piF, isInt, money, comma, TRIPLES };
