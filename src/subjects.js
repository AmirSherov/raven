import { DOMAINS } from './data/taxonomy';

export const subjects = [
  { id: 'reading', name: 'Reading', domains: ['info', 'craft'], icon: 'book' },
  { id: 'writing', name: 'Writing', domains: ['expression', 'conventions'], icon: 'pen' },
  { id: 'math', name: 'Math', domains: DOMAINS.filter((d) => d.section === 'math').map((d) => d.id), icon: 'calc' },
];

export function subjectStats(subject, stats) {
  const skills = DOMAINS.filter((d) => subject.domains.includes(d.id)).flatMap((d) => d.skills);
  const attempted = skills.reduce((n, s) => n + (stats[s.id]?.attempted || 0), 0);
  const correct = skills.reduce((n, s) => n + (stats[s.id]?.correct || 0), 0);
  return { skills, attempted, pct: attempted ? Math.round(100 * correct / attempted) : null };
}

// Available before a model responds, including when the gateway is offline.
export const strategies = {
  central: 'Summarize the whole passage in one sentence. Cross out answers that cover only one example.',
  'coe-text': 'Underline the exact claim. Check that the evidence supports every part of it.',
  'coe-quant': 'Check the units and column headings before you compare the values in the claim.',
  inference: 'Look for the smallest conclusion the evidence supports. Watch for absolute words like “always”.',
  wic: 'Cover the options and predict the missing word. Then compare meaning and tone.',
  structure: 'Ask what the sentence does for the argument. Does it introduce, support or challenge a claim?',
  cross: 'Write down each author’s claim separately, then find the point they would disagree on.',
  synthesis: 'Read the writing goal first. Keep only the notes that help you achieve it.',
  transitions: 'Decide whether the second idea adds, contrasts or follows from the first before reading the choices.',
  boundaries: 'Check whether each side can stand alone as a sentence before choosing punctuation.',
  fss: 'Find the main subject and verb. Ignore intervening phrases when checking agreement.',
  'lin-eq': 'Undo addition or subtraction first, then divide both sides by the coefficient.',
  'lin-fn': 'Identify the starting value and the change per unit. Match them to the intercept and slope.',
  systems: 'Look for opposite coefficients. Add the equations to eliminate one variable.',
  'lin-ineq': 'Solve like an equation. Reverse the inequality when dividing or multiplying by a negative.',
  quadratic: 'Move all terms to one side. Check for a common factor before using the quadratic formula.',
  exponential: 'Separate the starting amount from the factor that repeats each time interval.',
  equiv: 'Distribute negative signs carefully and group terms that have the same exponent.',
  percent: 'Identify the original amount. Divide the change by that original amount to find the percent change.',
  ratio: 'Write the units next to every number. Arrange conversion factors so unwanted units cancel.',
  stats: 'Sort values before finding the median. For the mean, use total = mean × count.',
  prob: 'For “given that” questions, restrict the denominator to the group in the condition.',
  area: 'Sketch and label the dimensions. Check whether the question needs square or cubic units.',
  triangles: 'Mark the side opposite the right angle as the hypotenuse before applying the Pythagorean theorem.',
  circles: 'Find the center and radius. If you have a diameter, halve it before using the area formula.',
  trig: 'Label the opposite and adjacent sides relative to the given angle, then choose the ratio.',
};
