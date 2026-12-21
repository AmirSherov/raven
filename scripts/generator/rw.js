// Reading and Writing item generators. Content lives in the rw-*.js files; this module turns it into
// questions. Everything here is deterministic given the seeded rng.
import { NAMES } from './contexts';
import { STUDIES_A } from './rw-studies-a';
import { STUDIES_B } from './rw-studies-b';
import { LIT } from './rw-lit';
import { CROSS } from './rw-cross';
import { WIC } from './rw-wic';
import { TRANSITIONS } from './rw-transitions';
import { SYNTH } from './rw-synthesis';
import { coeQuant } from './rw-quant';
import { boundaries, fss } from './rw-conventions';

export const STUDIES = [...STUDIES_A, ...STUDIES_B];
const LV = ['e', 'm', 'h'];
const L = (k) => String.fromCharCode(65 + k);
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const sent = (clause) => `${cap(clause)}.`;
export const an = (w) => (/^[aeiou]/i.test(w) ? 'an' : 'a');

// Shuffle [correct, ...distractors]; return choices, answer index and a letter lookup by original slot.
export function arrange(rng, correct, distractors) {
  const items = [correct, ...distractors].map((text, slot) => ({ text, slot }));
  const order = rng.shuffle(items);
  const letterOf = (slot) => L(order.findIndex((o) => o.slot === slot));
  return { choices: order.map((o) => o.text), answer: order.findIndex((o) => o.slot === 0), letterOf };
}

// Hand-authored item: { lvl, passage, prompt, a, d: [3], why, no: [3], html? }.
export function authored(rng, it) {
  const { choices, answer, letterOf } = arrange(rng, it.a, it.d);
  const parts = [`Choice ${letterOf(0)} is the best answer. ${it.why}`];
  (it.no || []).forEach((reason, k) => { if (reason) parts.push(`Choice ${letterOf(k + 1)} is incorrect because ${reason}`); });
  const q = { passage: it.passage, prompt: it.prompt, choices, answer, explanation: parts.join(' ') };
  if (it.investigation) q.investigation = it.investigation;
  if (it.html) q.passageHtml = true;
  if (it.table) q.table = it.table;
  return q;
}

// ---------------------------------------------------------------------------------------------
// Allocation: each skill draws its 40 items per level from hand-authored items of that level first,
// then from (record, variant) pairs spread so that no pair is used twice within the skill.
// ---------------------------------------------------------------------------------------------
function pick(lvl, slot, authoredPool, nVariants) {
  const own = authoredPool.filter((x) => x.lvl === LV[lvl]);
  if (slot < own.length) return { item: own[slot] };
  const counts = LV.map((l) => authoredPool.filter((x) => x.lvl === l).length);
  let k = slot - own.length; // k-th record item at this level
  // Interleave levels over the pair list: pair index = sum of record items used by earlier "rows".
  const need = counts.map((c) => 40 - c);
  let idx = 0;
  for (let row = 0; ; row++) {
    for (let l = 0; l < 3; l++) {
      if (row < need[l]) {
        if (l === lvl && row === k) {
          const total = STUDIES.length * nVariants;
          if (idx >= total) throw new Error('Not enough study records');
          return { rec: STUDIES[idx % STUDIES.length], variant: Math.floor(idx / STUDIES.length), recIndex: idx % STUDIES.length };
        }
        idx++;
      }
    }
    if (row > 40) throw new Error('allocation overflow');
  }
}

function person(rng, region) {
  const full = rng.pick(NAMES[region]);
  return { full, last: full.split(' ').slice(-1)[0] };
}

const DIST_NOTES = {
  over: 'it overstates the result; the study supports only a limited conclusion, not this sweeping claim.',
  rev: 'it contradicts the finding reported in the text.',
  nar: 'although the text mentions this detail, it is only a supporting detail rather than the main idea.',
  irr: 'the text never discusses this; it is on the same general topic but is not the point of the text.',
  fx: 'it misstates what the study found.',
};

// --- Central Ideas and Details -------------------------------------------------------------
function central(rng, i, region, lvl) {
  const p = pick(lvl, Math.floor(i / 3), LIT.central, 2);
  if (p.item) return authored(rng, p.item);
  const r = p.rec, who = person(rng, region);
  if (p.variant === 0) {
    const passage = `${r.bg} To investigate, ${who.full}, ${an(r.who)} ${r.who}, and colleagues ${r.m}. They found that ${r.f}. According to the researchers, this result suggests that ${r.i}.`;
    const keys = [['rev', 'nar', 'irr'], ['over', 'rev', 'nar'], ['over', 'nar', 'fx']][lvl];
    const text = (k) => sent(k === 'fx' ? r.fx[0] : r[k]);
    const { choices, answer, letterOf } = arrange(rng, sent(r.main), keys.map(text));
    const expl = [`Choice ${letterOf(0)} is the best answer. The text describes a question about ${r.t}, reports that ${r.f}, and draws the cautious conclusion that ${r.i}. Choice ${letterOf(0)} captures that overall point.`];
    keys.forEach((k, n) => expl.push(`Choice ${letterOf(n + 1)} is incorrect because ${DIST_NOTES[k]}`));
    return { passage, prompt: 'Which choice best states the main idea of the text?', choices, answer, explanation: expl.join(' ') };
  }
  const passage = `${r.bg} ${who.full}, ${an(r.who)} ${r.who}, hypothesized that ${r.hyp}. To test this idea, ${who.last} and colleagues ${r.m}. They found that ${r.f}.`;
  const prompt = lvl === 2 ? `Based on the text, which statement accurately describes a result of ${who.last} and colleagues' study?` : `According to the text, what did ${who.last} and colleagues find?`;
  const { choices, answer, letterOf } = arrange(rng, sent(r.fp), r.fx.map(sent));
  const expl = `Choice ${letterOf(0)} is the best answer. The text states that ${r.f}; choice ${letterOf(0)} restates this result. Choices ${letterOf(1)}, ${letterOf(2)}, and ${letterOf(3)} are incorrect because each misstates the result: the text does not say that ${r.fx[0]}, that ${r.fx[1]}, or that ${r.fx[2]}.`;
  return { passage, prompt, choices, answer, explanation: expl };
}

// --- Command of Evidence: Textual ----------------------------------------------------------
function coeText(rng, i, region, lvl) {
  const p = pick(lvl, Math.floor(i / 3), LIT['coe-text'], 2);
  if (p.item) return authored(rng, p.item);
  const r = p.rec, who = person(rng, region);
  const weaken = p.variant === 1;
  const passage = weaken
    ? `${r.bg} According to ${who.full}, ${an(r.who)} ${r.who}, ${r.hyp}. To test this claim, ${who.last} and colleagues ${r.m}, and they found that ${r.f}.`
    : `${r.bg} ${who.full}, ${an(r.who)} ${r.who}, hypothesizes that ${r.hyp}.`;
  const prompt = weaken
    ? `Which finding, if true, would most directly weaken ${who.last}'s claim?`
    : `Which finding, if true, would most directly support ${who.last}'s hypothesis?`;
  const correct = weaken ? r.wk : r.sup;
  const others = weaken ? [r.sup, r.irr, r.part] : [r.wk, r.irr, r.part];
  const { choices, answer, letterOf } = arrange(rng, sent(correct), others.map(sent));
  const claim = weaken ? 'claim' : 'hypothesis';
  const expl = [
    `Choice ${letterOf(0)} is the best answer. ${who.last}'s ${claim} is that ${r.hyp}. If ${correct}, that would ${weaken ? 'be difficult to reconcile with' : 'be exactly what the'} ${weaken ? `the ${claim}` : `${claim} predicts`}${weaken ? ', so it weakens it' : ', because it tests the proposed explanation directly'}.`,
    `Choice ${letterOf(1)} is incorrect because it would ${weaken ? 'support' : 'weaken'} the ${claim} rather than ${weaken ? 'weaken' : 'support'} it.`,
    `Choice ${letterOf(2)} is incorrect because it concerns a different aspect of ${r.t} and has no bearing on the ${claim}.`,
    `Choice ${letterOf(3)} is incorrect because, while it relates to the topic, it does not address the specific explanation that ${r.hyp}.`,
  ];
  return { passage, prompt, choices, answer, explanation: expl.join(' ') };
}

// --- Inferences ----------------------------------------------------------------------------
function inference(rng, i, region, lvl) {
  const p = pick(lvl, Math.floor(i / 3), LIT.inference, 2);
  if (p.item) return authored(rng, p.item);
  const r = p.rec, who = person(rng, region);
  const prompt = 'Which choice most logically completes the text?';
  if (p.variant === 0) {
    if (lvl === 2) {
      const passage = `${r.bg} ${who.full}, ${an(r.who)} ${r.who}, has proposed that ${r.hyp}. If ${who.last}'s explanation is correct, it would be reasonable to expect that ______`;
      const { choices, answer, letterOf } = arrange(rng, `${r.sup}.`, [r.wk, r.irr, r.part].map((x) => `${x}.`));
      return {
        passage, prompt, choices, answer,
        explanation: `Choice ${letterOf(0)} is the best answer. If ${r.hyp}, then the outcome described in choice ${letterOf(0)} follows directly from that explanation. Choice ${letterOf(1)} is incorrect because it describes the opposite of what the explanation predicts. Choice ${letterOf(2)} is incorrect because it is unrelated to the proposed explanation. Choice ${letterOf(3)} is incorrect because it could be true whether or not the explanation is correct, so it is not something the explanation leads us to expect.`,
      };
    }
    const passage = `${r.bg} ${who.full}, ${an(r.who)} ${r.who}, and colleagues ${r.m}. They found that ${r.f}. This finding suggests that ______`;
    const keys = lvl === 0 ? ['rev', 'irr', 'over'] : ['over', 'rev', 'irr'];
    const { choices, answer, letterOf } = arrange(rng, `${r.i}.`, keys.map((k) => `${r[k]}.`));
    const expl = [`Choice ${letterOf(0)} is the best answer. The finding that ${r.f} reasonably supports the limited conclusion that ${r.i}.`];
    keys.forEach((k, n) => expl.push(`Choice ${letterOf(n + 1)} is incorrect because ${{ over: 'it goes far beyond what a single finding can establish.', rev: 'it contradicts the finding described in the text.', irr: 'nothing in the text addresses this point, so it does not follow from the finding.' }[k]}`));
    return { passage, prompt, choices, answer, explanation: expl.join(' ') };
  }
  const passage = `${r.bg} ${who.full}, ${an(r.who)} ${r.who}, and colleagues ${r.m} and found that ${r.f}. ${r.ls}, so ______`;
  const keys = [['rev', 'irr', 'over'], ['i', 'rev', 'irr'], ['i', 'over', 'part']][lvl];
  const { choices, answer, letterOf } = arrange(rng, `${r.l}.`, keys.map((k) => `${r[k]}.`));
  const why = {
    i: 'it simply repeats the conclusion the study seems to support, ignoring the "However" sentence, which raises a problem for that conclusion.',
    rev: 'it contradicts the study\'s result.',
    irr: 'it has nothing to do with the limitation the text describes.',
    over: 'it makes a sweeping claim that the text does not support, and it ignores the limitation.',
    part: 'it introduces a different situation that the limitation does not address.',
  };
  const expl = [`Choice ${letterOf(0)} is the best answer. The text first reports that ${r.f}, but then notes a complication: ${r.ls.replace(/^However, /, '')}. That complication logically means that ${r.l}.`];
  keys.forEach((k, n) => expl.push(`Choice ${letterOf(n + 1)} is incorrect because ${why[k]}`));
  return { passage, prompt, choices, answer, explanation: expl.join(' ') };
}

// --- Text Structure and Purpose ------------------------------------------------------------
const FN = {
  hyp: 'It presents an explanation that the study described later in the text is designed to test.',
  m: 'It describes how the researchers investigated the explanation presented earlier in the text.',
  f: 'It reports a result that is consistent with the explanation presented earlier in the text.',
  i: 'It states the conclusion that the researchers draw from the result described in the previous sentence.',
  ls: 'It introduces a consideration that complicates the conclusion presented in the previous sentence.',
};
const FN_FALSE = [
  'It presents evidence that disproves the explanation offered earlier in the text.',
  'It describes a practical application of the research discussed in the text.',
  'It offers a personal anecdote that illustrates the puzzle described at the beginning of the text.',
  'It summarizes a criticism that other researchers have made of the study\'s method.',
];
const NEAR = { hyp: 'i', m: 'f', f: 'i', i: 'f', ls: 'FALSE0' };

function structure(rng, i, region, lvl) {
  const p = pick(lvl, Math.floor(i / 3), LIT.structure, 2);
  if (p.item) return authored(rng, p.item);
  const r = p.rec, who = person(rng, region);
  const S = {
    bg: r.bg,
    hyp: `${who.full}, ${an(r.who)} ${r.who}, hypothesized that ${r.hyp}.`,
    m: `To test this idea, ${who.last} and colleagues ${r.m}.`,
    f: `They found that ${r.f}.`,
    m2: `To investigate, ${who.full}, ${an(r.who)} ${r.who}, and colleagues ${r.m}.`,
    i: `According to ${who.last}, this result suggests that ${r.i}.`,
    ls: `${r.ls}.`,
  };
  const formB = (p.recIndex + p.variant) % 2 === 1;
  const order = formB ? ['bg', 'm2', 'f', 'i', 'ls'] : ['bg', 'hyp', 'm', 'f'];
  if (p.variant === 0) {
    const passage = order.map((k) => S[k]).join(' ');
    const A = `It introduces a question about ${r.t}, presents a researcher's proposed answer to it, and then describes a study whose results support that answer.`;
    const B = `It introduces a question about ${r.t}, describes a study and the conclusion drawn from it, and then points out a reason to be cautious about that conclusion.`;
    const pool = [
      `It presents a widely accepted explanation of ${r.t} and then describes a study that disproves it.`,
      `It compares two competing studies of ${r.t} and argues that the more recent one is more convincing.`,
      `It describes a study of ${r.t} and then explains how its findings have been put to practical use.`,
      `It introduces a hypothesis about ${r.t}, reports evidence against it, and proposes an alternative hypothesis.`,
    ];
    const correct = formB ? B : A;
    const near = formB
      ? `It introduces a question about ${r.t}, describes a study and the conclusion drawn from it, and then presents further research that confirms that conclusion.`
      : B;
    const ds = lvl === 2 ? [near, ...rng.sample(pool, 2)] : rng.sample(pool, 3);
    const { choices, answer, letterOf } = arrange(rng, correct, ds);
    const expl = formB
      ? `Choice ${letterOf(0)} is the best answer. The text opens with a question about ${r.t}, describes what ${who.last} and colleagues did and found, states their conclusion that ${r.i}, and ends with a "However" sentence noting that ${r.ls.replace(/^However, /, '')}—a reason for caution. The other choices describe moves the text does not make: it does not disprove an accepted explanation, compare two studies, describe an application, or propose an alternative hypothesis${lvl === 2 ? ', and the final sentence complicates rather than confirms the conclusion' : ''}.`
      : `Choice ${letterOf(0)} is the best answer. The text opens with a question about ${r.t}, presents ${who.last}'s hypothesis that ${r.hyp}, and then describes a study whose result (${r.f}) is consistent with that hypothesis. The other choices describe moves the text does not make${lvl === 2 ? '; in particular, the text never raises a reason for caution about the conclusion' : ''}: it does not disprove an accepted explanation, compare competing studies, describe an application, or report evidence against the hypothesis.`;
    return { passage, prompt: 'Which choice best describes the overall structure of the text?', choices, answer, explanation: expl };
  }
  const targets = formB ? ['m2', 'i', 'ls'] : ['hyp', 'm', 'f'];
  const target = targets[(p.recIndex + lvl) % 3];
  const key = target === 'm2' ? 'm' : target;
  const passage = order.map((k) => (k === target ? `<u>${S[k]}</u>` : S[k])).join(' ');
  const otherFns = Object.keys(FN).filter((k) => k !== key && !(formB ? ['hyp'] : ['i', 'ls']).includes(k)).map((k) => FN[k]);
  let ds;
  if (lvl === 2) {
    const nearKey = NEAR[key];
    const nearText = nearKey === 'FALSE0' ? FN_FALSE[0] : FN[nearKey];
    ds = [nearText, ...rng.sample([...otherFns, ...FN_FALSE].filter((x) => x !== nearText), 2)];
  } else {
    ds = rng.sample([...otherFns.slice(0, 1), ...FN_FALSE], 3);
  }
  const fnCorrect = key === 'm' && formB ? 'It describes how the researchers investigated the question raised at the beginning of the text.' : FN[key];
  const ds2 = ds.map((d) => (d === fnCorrect ? FN_FALSE[3] : d));
  const { choices, answer, letterOf } = arrange(rng, fnCorrect, ds2);
  const role = {
    hyp: `it states ${who.last}'s hypothesis, which the following sentences describe testing`,
    m: 'it explains what the researchers did to investigate the question',
    f: `it reports the result of the study, which fits the hypothesis that ${r.hyp}`,
    i: `it gives the researchers' interpretation of the result: that ${r.i}`,
    ls: `it raises a problem for the conclusion: ${r.ls.replace(/^However, /, '')}`,
  }[key];
  return {
    passage, passageHtml: true,
    prompt: 'Which choice best describes the function of the underlined sentence in the text as a whole?',
    choices, answer,
    explanation: `Choice ${letterOf(0)} is the best answer because ${role}. The other choices misdescribe the sentence's role${lvl === 2 ? `; for example, choice ${letterOf(1)} describes a different sentence's function or overstates what the sentence does` : ''}.`,
  };
}

// --- Cross-Text Connections ----------------------------------------------------------------
const REL = {
  challenge: 'Text 2 presents evidence that calls into question the explanation offered in Text 1.',
  qualify: 'Text 2 accepts the main finding described in Text 1 but argues that it holds only under certain conditions.',
  alternative: 'Text 2 offers a different explanation for the phenomenon that Text 1 discusses.',
  extend: 'Text 2 describes research that builds on the idea in Text 1 by applying it to a new situation.',
  support: 'Text 2 provides additional evidence for the conclusion reached in Text 1.',
};
const REL_CONFLICT = { challenge: ['alternative', 'qualify'], alternative: ['challenge'], qualify: ['challenge'], extend: ['support'], support: ['extend'] };
const REL_GENERIC = [
  'Text 2 summarizes the historical background of the debate described in Text 1.',
  'Text 2 restates the argument of Text 1 without adding new evidence.',
  'Text 2 dismisses the topic of Text 1 as unworthy of further study.',
];
function cross(rng, i, region, lvl) {
  const k = Math.floor(i / 3) * 3 + lvl; // 0..119
  const rec = CROSS[k % CROSS.length];
  const q = Math.floor(k / CROSS.length) % 3;
  const passage = `Text 1\n${rec.t1}\n\nText 2\n${rec.t2}`;
  if (q < 2) {
    const it = q === 0 ? rec.q1 : rec.q2;
    return authored(rng, { passage, prompt: it.p, a: it.a, d: it.d, why: it.why, no: it.no });
  }
  const bad = [...Object.keys(REL).filter((x) => x !== rec.rel && !REL_CONFLICT[rec.rel].includes(x)).map((x) => REL[x]), ...REL_GENERIC];
  const ds = rng.sample(bad, 3);
  const { choices, answer, letterOf } = arrange(rng, REL[rec.rel], ds);
  return {
    passage, prompt: 'Which choice best describes how Text 2 relates to Text 1?', choices, answer,
    explanation: `Choice ${letterOf(0)} is the best answer. ${rec.s1} ${rec.s2} The other choices misdescribe the relationship between the texts.`,
  };
}

// --- Words in Context / Transitions --------------------------------------------------------
function bySlot(pool, i, lvl) {
  const own = pool.filter((x) => x.lvl === LV[lvl]);
  const it = own[Math.floor(i / 3) % own.length];
  if (!it) throw new Error('empty pool');
  return it;
}
function wic(rng, i, region, lvl) {
  const it = bySlot(WIC, i, lvl);
  const gloss = (w) => (w[1] ? `"${w[0]}" (${w[1]})` : `"${w[0]}"`);
  const { choices, answer, letterOf } = arrange(rng, it.a[0], it.d.map((d) => d[0]));
  const expl = `Choice ${letterOf(0)} is the best answer. ${it.why} ${it.d.map((d, n) => `Choice ${letterOf(n + 1)}, ${gloss(d)}, ${d[2] || 'does not fit the context'}.`).join(' ')}`;
  return {
    passage: it.text,
    prompt: it.text.includes('______') ? 'Which choice completes the text with the most logical and precise word or phrase?' : it.prompt,
    choices, answer, explanation: expl,
  };
}
function transitions(rng, i, region, lvl) {
  const it = bySlot(TRANSITIONS, i, lvl);
  const { choices, answer, letterOf } = arrange(rng, it.a, it.d);
  return {
    passage: it.text,
    prompt: 'Which choice completes the text with the most logical transition?',
    choices, answer,
    explanation: `Choice ${letterOf(0)} is the best answer. ${it.why} ${it.d.map((d, n) => `Choice ${letterOf(n + 1)}, "${d}", ${it.no && it.no[n] ? it.no[n] : 'signals a relationship that does not match the one between these sentences.'}`).join(' ')}`,
  };
}

// --- Rhetorical Synthesis ------------------------------------------------------------------
function synthesis(rng, i, region, lvl) {
  const k = Math.floor(i / 3) * 3 + lvl;
  const rec = SYNTH[k % SYNTH.length];
  const g = Math.floor(k / SYNTH.length) % rec.goals.length;
  const goal = rec.goals[g];
  const others = rec.goals.filter((_, n) => n !== g);
  const { choices, answer, letterOf } = arrange(rng, goal.s, others.map((o) => o.s));
  const passage = `While researching a topic, a student has taken the following notes:\n\n${rec.notes.map((n) => `• ${n}`).join('\n')}`;
  const lc = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  const expl = [`Choice ${letterOf(0)} is the best answer. The student wants to ${goal.g}, and this sentence does so: ${lc(goal.why)}`];
  others.forEach((o, n) => expl.push(`Choice ${letterOf(n + 1)} is accurate to the notes, but it would better serve a different goal (to ${o.g}); it does not ${goal.g}.`));
  return {
    passage,
    prompt: `The student wants to ${goal.g}. Which choice most effectively uses relevant information from the notes to accomplish this goal?`,
    choices, answer, explanation: expl.join(' '),
  };
}

export const RW_GENERATORS = {
  central, 'coe-text': coeText, 'coe-quant': coeQuant, inference,
  wic, structure, cross, synthesis, transitions, boundaries, fss,
};
