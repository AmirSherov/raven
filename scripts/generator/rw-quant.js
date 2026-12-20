// Command of Evidence: Quantitative. Tables are generated from a seeded rng; every claim and every
// choice is checked against the numbers in code, so the key can never disagree with the table.
import { NAMES } from './contexts';

// noun: what each row is; unit: plural unit used in sentences ("" for none); one: singular unit
const CTX = [
  { who: 'ornithologist', intro: 'counted bird species at four wetland sites in 2012 and again in 2022', head: 'Wetland site', rows: ['Mill Creek', 'Heron Marsh', 'Cedar Fen', 'Long Pond'], cols: ['2012', '2022'], unit: 'species', noun: 'site', lo: 18, hi: 70 },
  { who: 'urban planner', intro: 'recorded the average number of weekday bicycle trips on four city streets in 2019, before new bike lanes were added, and in 2023, after they were added', head: 'Street', rows: ['Oak Avenue', 'Main Street', 'Harbor Road', 'Pine Street'], cols: ['2019', '2023'], unit: 'trips', noun: 'street', lo: 120, hi: 900 },
  { who: 'agricultural scientist', intro: 'measured yields of four rice varieties, in bushels per acre, in 2019 and 2023', head: 'Variety', rows: ['Jasmine 12', 'Delta Gold', 'Koshi Red', 'Basmati 7'], cols: ['2019', '2023'], unit: 'bushels per acre', noun: 'variety', lo: 90, hi: 220 },
  { who: 'museum director', intro: 'compiled the average number of daily visitors to four museum galleries in 2018 and 2023', head: 'Gallery', rows: ['Ancient Egypt', 'Modern Art', 'Natural History', 'Textiles'], cols: ['2018', '2023'], unit: 'visitors', noun: 'gallery', lo: 150, hi: 1400 },
  { who: 'marine ecologist', intro: 'estimated the number of sea otters along four stretches of coastline in 2005 and 2020', head: 'Coastline', rows: ['Point Arena', 'Big Sur', 'Monterey Bay', 'Morro Bay'], cols: ['2005', '2020'], unit: 'otters', noun: 'coastline', lo: 40, hi: 600 },
  { who: 'economist', intro: 'tracked the number of small businesses opened in four towns in 2015 and 2022', head: 'Town', rows: ['Ashford', 'Brookline', 'Carver', 'Dunmore'], cols: ['2015', '2022'], unit: 'new businesses', noun: 'town', lo: 12, hi: 160 },
  { who: 'librarian', intro: 'recorded the number of e-books borrowed per month in four genres in 2017 and 2024', head: 'Genre', rows: ['Mystery', 'Biography', 'Science fiction', 'Poetry'], cols: ['2017', '2024'], unit: 'loans', noun: 'genre', lo: 200, hi: 3000 },
  { who: 'wildlife biologist', intro: 'estimated the number of monarch butterflies, in thousands, at four overwintering groves in 2014 and 2023', head: 'Grove', rows: ['Pismo', 'Natural Bridges', 'Pacific Grove', 'Ellwood'], cols: ['2014', '2023'], unit: 'thousand butterflies', noun: 'grove', lo: 4, hi: 60 },
  { who: 'public health researcher', intro: 'surveyed the percentage of adults who exercised at least three times a week in four cities in 2010 and 2020', head: 'City', rows: ['Riverton', 'Lakeside', 'Granville', 'Fairview'], cols: ['2010', '2020'], unit: 'percent', noun: 'city', lo: 18, hi: 64 },
  { who: 'energy analyst', intro: 'compiled the share of electricity, in percent, generated from wind in four countries in 2012 and 2022', head: 'Country', rows: ['Denmark', 'Spain', 'Germany', 'Ireland'], cols: ['2012', '2022'], unit: 'percent', noun: 'country', lo: 4, hi: 55 },
  { who: 'education researcher', intro: 'recorded the number of students enrolled in four elective courses in 2016 and 2024', head: 'Course', rows: ['Robotics', 'Photography', 'Spanish', 'Statistics'], cols: ['2016', '2024'], unit: 'students', noun: 'course', lo: 20, hi: 240 },
  { who: 'forest ecologist', intro: 'counted seedlings per hectare of four tree species in a burned forest one year and five years after a wildfire', head: 'Species', rows: ['Ponderosa pine', 'Quaking aspen', 'Douglas fir', 'White fir'], cols: ['Year 1', 'Year 5'], unit: 'seedlings per hectare', noun: 'species', lo: 30, hi: 900 },
  { who: 'transit official', intro: 'recorded average weekday ridership on four bus routes in 2019 and 2024', head: 'Route', rows: ['Route 4', 'Route 9', 'Route 15', 'Route 22'], cols: ['2019', '2024'], unit: 'riders', noun: 'route', lo: 600, hi: 5200 },
  { who: 'astronomer', intro: 'tallied the number of confirmed exoplanets discovered by four observatories in two five-year periods', head: 'Observatory', rows: ['Kepler', 'HARPS', 'TESS', 'WASP'], cols: ['2010–2014', '2015–2019'], unit: 'planets', noun: 'observatory', lo: 10, hi: 400 },
  { who: 'sociologist', intro: 'surveyed the percentage of households in four regions that owned a car in 1990 and 2020', head: 'Region', rows: ['Northern', 'Coastal', 'Central', 'Highland'], cols: ['1990', '2020'], unit: 'percent', noun: 'region', lo: 20, hi: 92 },
  { who: 'hydrologist', intro: 'measured average spring water levels, in centimeters above a fixed marker, at four wells in 2000 and 2020', head: 'Well', rows: ['Well 1', 'Well 2', 'Well 3', 'Well 4'], cols: ['2000', '2020'], unit: 'centimeters', noun: 'well', lo: 30, hi: 310 },
  { who: 'music historian', intro: 'counted the number of concerts featuring four instruments as soloists in a city\'s concert halls in 1960 and 2020', head: 'Instrument', rows: ['Piano', 'Violin', 'Cello', 'Guitar'], cols: ['1960', '2020'], unit: 'concerts', noun: 'instrument', lo: 8, hi: 140 },
  { who: 'entomologist', intro: 'counted native bee species in four types of habitat in 2008 and 2023', head: 'Habitat', rows: ['Meadow', 'Orchard', 'Suburban garden', 'Roadside'], cols: ['2008', '2023'], unit: 'species', noun: 'habitat', lo: 6, hi: 75 },
  { who: 'tourism researcher', intro: 'recorded the number of international visitors, in thousands, to four national parks in 2013 and 2023', head: 'Park', rows: ['Torres del Paine', 'Banff', 'Kruger', 'Fiordland'], cols: ['2013', '2023'], unit: 'thousand visitors', noun: 'park', lo: 40, hi: 900 },
  { who: 'nutrition scientist', intro: 'measured the percentage of students at four schools who ate at least three servings of vegetables a day in 2021, before a school garden program began, and in 2023', head: 'School', rows: ['Hillcrest', 'Maplewood', 'Riverside', 'Sunnyvale'], cols: ['2021', '2023'], unit: 'percent', noun: 'school', lo: 8, hi: 60 },
  { who: 'archaeologist', intro: 'counted pottery fragments recovered from four excavation layers at two neighboring sites', head: 'Layer', rows: ['Layer I', 'Layer II', 'Layer III', 'Layer IV'], cols: ['Site North', 'Site South'], unit: 'fragments', noun: 'layer', lo: 30, hi: 480, compare: true, pre: ['At Site North', 'At Site South'] },
  { who: 'zoologist', intro: 'recorded the average number of minutes per day that four species of primates spent foraging in the dry season and in the wet season', head: 'Species', rows: ['Capuchin', 'Howler', 'Spider monkey', 'Squirrel monkey'], cols: ['Dry season', 'Wet season'], unit: 'minutes', noun: 'species', lo: 90, hi: 420, compare: true, pre: ['In the dry season', 'In the wet season'] },
  { who: 'linguist', intro: 'estimated the number of fluent speakers of four regional languages in 1980 and 2020', head: 'Language', rows: ['Arvan', 'Belic', 'Corran', 'Dosk'], cols: ['1980', '2020'], unit: 'speakers', noun: 'language', lo: 600, hi: 14000 },
  { who: 'climate scientist', intro: 'recorded the number of days per year with temperatures above 35°C in four cities in 1990 and 2020', head: 'City', rows: ['Phoenix', 'Seville', 'Jaipur', 'Alice Springs'], cols: ['1990', '2020'], unit: 'days', noun: 'city', lo: 20, hi: 140 },
  { who: 'materials engineer', intro: 'measured how many load cycles, in thousands, four bridge-cable designs withstood before failing at two temperatures', head: 'Design', rows: ['Design A', 'Design B', 'Design C', 'Design D'], cols: ['10°C', '40°C'], unit: 'thousand cycles', noun: 'design', lo: 40, hi: 400, compare: true, pre: ['At 10°C', 'At 40°C'] },
];

const fmt = (n) => n.toLocaleString('en-US');
const U = (c, n) => (c.unit === 'percent' ? `${n}%` : `${fmt(n)} ${c.unit}`);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// "In 2022" / "At 40°C" / "In the dry season"
const IN = (c, k) => (c.pre ? c.pre[k] : `In ${c.cols[k]}`);
const inL = (c, k) => IN(c, k).charAt(0).toLowerCase() + IN(c, k).slice(1);
const L = (k) => String.fromCharCode(65 + k);

function arrange(rng, correct, ds) {
  const items = [correct, ...ds].map((t, slot) => ({ t, slot }));
  const order = rng.shuffle(items);
  return { choices: order.map((o) => o.t), answer: order.findIndex((o) => o.slot === 0), letterOf: (s) => L(order.findIndex((o) => o.slot === s)) };
}
const argmax = (a) => a.indexOf(Math.max(...a));
const argmin = (a) => a.indexOf(Math.min(...a));
const unique = (a, v) => a.filter((x) => x === v).length === 1;
function assert(c, msg) { if (!c) throw new Error(`coe-quant check failed: ${msg}`); }

// Draw a column of 4 distinct integers in [lo, hi].
function col(rng, lo, hi) {
  for (;;) {
    const v = [0, 1, 2, 3].map(() => rng.int(lo, hi));
    if (new Set(v).size === 4 && Math.max(...v) - Math.min(...v) > (hi - lo) / 4) return v;
  }
}

function tableOf(c, a, b) {
  return { headers: [c.head, ...c.cols], rows: c.rows.map((r, k) => [r, c.unit === 'percent' ? `${a[k]}%` : fmt(a[k]), c.unit === 'percent' ? `${b[k]}%` : fmt(b[k])]) };
}

// ---- Templates. Each returns { claim, correct, ds:[3], why, no:[3] } or null to retry.
// E1: highest value in the second column.
function tMax(rng, c, a, b) {
  const k = argmax(b);
  if (!unique(b, b[k]) || argmax(a) === k) return null;
  const o = [0, 1, 2, 3].filter((x) => x !== k);
  const [p, q] = rng.sample(o, 2);
  assert(b[p] < b[k] && b[q] < b[k], 'max');
  return {
    claim: `${inL(c, 1)}, ${c.rows[k]} had the highest value of any ${c.noun}`,
    correct: `${IN(c, 1)}, ${c.rows[k]} had ${U(c, b[k])}, more than any other ${c.noun}.`,
    ds: [
      `${IN(c, 0)}, ${c.rows[k]} had ${U(c, a[k])}.`,
      `${IN(c, 1)}, ${c.rows[p]} had ${U(c, b[p])}.`,
      `${IN(c, 0)}, ${c.rows[argmax(a)]} had ${U(c, a[argmax(a)])}, more than any other ${c.noun}.`,
    ],
    why: `The claim concerns ${c.cols[1]} values, and ${c.rows[k]}'s ${U(c, b[k])} is the largest in that column.`,
    no: [`it gives a ${c.cols[0]} value, which says nothing about ${c.cols[1]}.`, `it describes a different ${c.noun} and makes no comparison.`, `it concerns the ${c.cols[0]} column, not ${c.cols[1]}.`],
  };
}
// E2: one row exceeds another in column 2 (simple comparison).
function tCompare(rng, c, a, b) {
  const [k, j] = rng.sample([0, 1, 2, 3], 2);
  if (b[k] <= b[j] || a[k] >= a[j]) return null; // k overtook j: makes the col-1 statement a real trap
  return {
    claim: `${c.rows[k]} had a higher value than ${c.rows[j]} ${inL(c, 1)}`,
    correct: `${IN(c, 1)}, ${c.rows[k]} had ${U(c, b[k])}, whereas ${c.rows[j]} had ${U(c, b[j])}.`,
    ds: [
      `${IN(c, 0)}, ${c.rows[k]} had ${U(c, a[k])}, whereas ${c.rows[j]} had ${U(c, a[j])}.`,
      `${c.rows[j]} had ${U(c, a[j])} ${inL(c, 0)} and ${U(c, b[j])} ${inL(c, 1)}.`,
      `${IN(c, 1)}, ${c.rows[j]} had ${U(c, b[j])}, whereas ${c.rows[k]} had ${U(c, a[k])}.`,
    ],
    why: `It compares the two ${c.noun}s' ${c.cols[1]} values and shows ${c.rows[k]}'s is higher.`,
    no: [`it compares ${c.cols[0]} values, where ${c.rows[k]} was actually lower.`, `it gives values only for ${c.rows[j]}, so no comparison is made.`, `it misreports ${c.rows[k]}'s ${c.cols[1]} value (${U(c, a[k])} is its ${c.cols[0]} value).`],
  };
}
// M1: largest increase, where the leader in column 2 is a different row (trap).
function tIncrease(rng, c, a, b) {
  const d = b.map((x, k) => x - a[k]);
  const k = argmax(d);
  const top = argmax(b);
  if (!unique(d, d[k]) || d[k] <= 0 || top === k) return null;
  const o = [0, 1, 2, 3].filter((x) => x !== k && x !== top);
  const p = rng.pick(o);
  return {
    claim: `${c.rows[k]} showed the greatest increase of any ${c.noun} from ${c.cols[0]} to ${c.cols[1]}`,
    correct: `${c.rows[k]} rose from ${U(c, a[k])} to ${U(c, b[k])}, an increase of ${fmt(d[k])}, which is larger than the change for any other ${c.noun}.`,
    ds: [
      `${IN(c, 1)}, ${c.rows[top]} had ${U(c, b[top])}, the highest value of any ${c.noun}.`,
      `${c.rows[p]} went from ${U(c, a[p])} ${inL(c, 0)} to ${U(c, b[p])} ${inL(c, 1)}.`,
      `${IN(c, 0)}, ${c.rows[k]} had ${U(c, a[k])}, compared with ${U(c, a[top])} for ${c.rows[top]}.`,
    ],
    why: `The claim is about change over time. ${c.rows[k]} increased by ${fmt(d[k])}, more than any other ${c.noun}.`,
    no: [`having the highest ${c.cols[1]} value is not the same as having the greatest increase.`, `it describes a different ${c.noun}.`, `it compares only ${c.cols[0]} values, so it says nothing about change.`],
  };
}
// M2: only row that decreased.
function tOnlyDecrease(rng, c, a, b) {
  const dec = [0, 1, 2, 3].filter((k) => b[k] < a[k]);
  if (dec.length !== 1) return null;
  const k = dec[0];
  const low = argmin(b);
  if (low === k) return null;
  const o = [0, 1, 2, 3].filter((x) => x !== k);
  const p = rng.pick(o);
  return {
    claim: `${c.rows[k]} was the only ${c.noun} whose value fell between ${c.cols[0]} and ${c.cols[1]}`,
    correct: `${c.rows[k]} fell from ${U(c, a[k])} to ${U(c, b[k])}, while each of the other ${c.noun === 'species' ? 'species' : c.noun + 's'} increased.`,
    ds: [
      `${c.rows[k]} fell from ${U(c, a[k])} to ${U(c, b[k])}.`,
      `${IN(c, 1)}, ${c.rows[low]} had ${U(c, b[low])}, the lowest value of any ${c.noun}.`,
      `${c.rows[p]} rose from ${U(c, a[p])} to ${U(c, b[p])}.`,
    ],
    why: `The claim has two parts: ${c.rows[k]} decreased, and no other ${c.noun} did. Only this choice establishes both.`,
    no: [`it shows that ${c.rows[k]} fell but not that it was the only ${c.noun} to do so.`, `having the lowest ${c.cols[1]} value is not the same as decreasing.`, `it describes only one other ${c.noun}.`],
  };
}
// H1: lowest in column 1 but highest in column 2.
function tReversal(rng, c, a, b) {
  const k = argmin(a);
  if (argmax(b) !== k || !unique(a, a[k]) || !unique(b, b[k])) return null;
  const o = [0, 1, 2, 3].filter((x) => x !== k);
  const p = rng.pick(o);
  const sec = o.reduce((m, x) => (b[x] > b[m] ? x : m), o[0]);
  return {
    claim: `${c.rows[k]}, which had the lowest value of any ${c.noun} ${inL(c, 0)}, had the highest value ${inL(c, 1)}`,
    correct: `${c.rows[k]} had the lowest value ${inL(c, 0)} (${U(c, a[k])}) and the highest value ${inL(c, 1)} (${U(c, b[k])}).`,
    ds: [
      `${c.rows[k]} had the highest value of any ${c.noun} ${inL(c, 1)}: ${U(c, b[k])}.`,
      `${IN(c, 0)}, ${c.rows[k]} had ${U(c, a[k])}, compared with ${U(c, a[p])} for ${c.rows[p]}.`,
      `${c.rows[sec]} had ${U(c, b[sec])} ${inL(c, 1)}, the second-highest value that year.`,
    ],
    why: `The claim has two parts—lowest ${inL(c, 0)} and highest ${inL(c, 1)}—and only this choice supports both.`,
    no: [`it supports only the second half of the claim.`, `it compares ${c.rows[k]} with just one other ${c.noun} ${inL(c, 0)}, so it does not show that ${c.rows[k]} was the lowest.`, `it concerns a different ${c.noun}.`],
  };
}
// H2: largest percentage increase differs from largest absolute increase.
function tPercent(rng, c, a, b) {
  const d = b.map((x, k) => x - a[k]);
  const pct = b.map((x, k) => (x - a[k]) / a[k]);
  const k = argmax(pct), big = argmax(d);
  if (k === big || !unique(pct, pct[k]) || !unique(d, d[big]) || d[k] <= 0) return null;
  const pk = Math.round(pct[k] * 100);
  const o = [0, 1, 2, 3].filter((x) => x !== k && x !== big);
  const p = rng.pick(o);
  const pp = Math.round(pct[p] * 100);
  if (pk === Math.round(pct[big] * 100) || pk === pp) return null;
  return {
    claim: `relative to its starting value, ${c.rows[k]} grew more than any other ${c.noun} between ${c.cols[0]} and ${c.cols[1]}`,
    correct: `${c.rows[k]} rose from ${U(c, a[k])} to ${U(c, b[k])}, an increase of about ${pk}%, the largest percentage increase of any ${c.noun}.`,
    ds: [
      `${c.rows[big]} rose from ${U(c, a[big])} to ${U(c, b[big])}, an increase of ${fmt(d[big])}, the largest increase in absolute terms.`,
      `${IN(c, 0)}, ${c.rows[k]} had ${U(c, a[k])}, less than ${c.rows[big]}'s ${U(c, a[big])}.`,
      `${c.rows[p]} rose from ${U(c, a[p])} to ${U(c, b[p])}, ${pp >= 0 ? `an increase of about ${pp}%` : `a decrease of about ${-pp}%`}.`,
    ],
    why: `"Relative to its starting value" refers to percentage change. ${c.rows[k]} increased by about ${pk}%, the most of any ${c.noun}.`,
    no: [`it describes the largest absolute increase, which belongs to a different ${c.noun}; the claim concerns growth relative to starting value.`, `it compares starting values only and says nothing about growth.`, `it describes a different ${c.noun}.`],
  };
}
// For "compare" contexts (two conditions rather than two years): largest difference between conditions.
function tGap(rng, c, a, b) {
  const g = b.map((x, k) => Math.abs(x - a[k]));
  const k = argmax(g);
  if (!unique(g, g[k]) || argmax(b) === k || argmax(a) === k) return null;
  const top = argmax(b);
  const o = [0, 1, 2, 3].filter((x) => x !== k && x !== top);
  const p = rng.pick(o);
  return {
    claim: `the difference between a ${c.noun}'s value ${inL(c, 0)} and its value ${inL(c, 1)} was greatest for ${c.rows[k]}`,
    correct: `${c.rows[k]} had ${U(c, a[k])} ${inL(c, 0)} and ${U(c, b[k])} ${inL(c, 1)}, a difference of ${fmt(g[k])}—larger than for any other ${c.noun}.`,
    ds: [
      `${c.rows[top]} had the highest value ${inL(c, 1)}: ${U(c, b[top])}.`,
      `${c.rows[p]} had ${U(c, a[p])} ${inL(c, 0)} and ${U(c, b[p])} ${inL(c, 1)}.`,
      `${IN(c, 0)}, ${c.rows[k]} had ${U(c, a[k])}, compared with ${U(c, a[top])} for ${c.rows[top]}.`,
    ],
    why: `It reports ${c.rows[k]}'s two values and shows that its difference (${fmt(g[k])}) is the largest.`,
    no: [`having the highest value in one column does not show the largest difference between columns.`, `it describes a different ${c.noun}.`, `it compares values in only one column.`],
  };
}

const BY_LEVEL = [[tMax, tCompare], [tIncrease, tOnlyDecrease], [tReversal, tPercent]];

export function coeQuant(rng, i, region, lvl) {
  const c = CTX[(Math.floor(i / 3) * 7 + lvl * 3) % CTX.length];
  const full = rng.pick(NAMES[region]);
  const last = full.split(' ').slice(-1)[0];
  const fns = c.compare && lvl > 0 ? [tGap] : BY_LEVEL[lvl];
  let fn = fns[Math.floor(i / 3) % fns.length];
  if (fn === tPercent && c.unit === 'percent') fn = tReversal; // a percent change of a percentage reads ambiguously
  for (let t = 0; t < 4000; t++) {
    const a = col(rng, c.lo, c.hi), b = col(rng, c.lo, c.hi);
    const r = fn(rng, c, a, b);
    if (!r) continue;
    const all = [r.correct, ...r.ds];
    if (new Set(all).size !== 4) continue;
    const { choices, answer, letterOf } = arrange(rng, r.correct, r.ds);
    const passage = `${full}, ${/^[aeiou]/i.test(c.who) ? 'an' : 'a'} ${c.who}, ${c.intro}. ${last} claims that ${r.claim}.`;
    return {
      passage, table: tableOf(c, a, b),
      prompt: `Which choice most effectively uses data from the table to support ${last}'s claim?`,
      choices, answer,
      explanation: `Choice ${letterOf(0)} is the best answer. ${r.why} ${r.no.map((n, k) => `Choice ${letterOf(k + 1)} is incorrect because ${n}`).join(' ')}`,
    };
  }
  throw new Error(`coe-quant: could not build item ${i}`);
}
export const _test = { CTX, cap };
