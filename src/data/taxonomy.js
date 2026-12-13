// Official digital SAT content domains and skills.
export const SECTIONS = {
  rw: 'Reading and Writing',
  math: 'Math',
};

export const DOMAINS = [
  {
    id: 'info', section: 'rw', name: 'Information and Ideas',
    skills: [
      { id: 'central', name: 'Central Ideas and Details' },
      { id: 'coe-text', name: 'Command of Evidence: Textual' },
      { id: 'coe-quant', name: 'Command of Evidence: Quantitative' },
      { id: 'inference', name: 'Inferences' },
    ],
  },
  {
    id: 'craft', section: 'rw', name: 'Craft and Structure',
    skills: [
      { id: 'wic', name: 'Words in Context' },
      { id: 'structure', name: 'Text Structure and Purpose' },
      { id: 'cross', name: 'Cross-Text Connections' },
    ],
  },
  {
    id: 'expression', section: 'rw', name: 'Expression of Ideas',
    skills: [
      { id: 'synthesis', name: 'Rhetorical Synthesis' },
      { id: 'transitions', name: 'Transitions' },
    ],
  },
  {
    id: 'conventions', section: 'rw', name: 'Standard English Conventions',
    skills: [
      { id: 'boundaries', name: 'Boundaries' },
      { id: 'fss', name: 'Form, Structure, and Sense' },
    ],
  },
  {
    id: 'algebra', section: 'math', name: 'Algebra',
    skills: [
      { id: 'lin-eq', name: 'Linear equations in one variable' },
      { id: 'lin-fn', name: 'Linear functions' },
      { id: 'systems', name: 'Systems of two linear equations' },
      { id: 'lin-ineq', name: 'Linear inequalities' },
    ],
  },
  {
    id: 'advanced', section: 'math', name: 'Advanced Math',
    skills: [
      { id: 'quadratic', name: 'Nonlinear equations and quadratics' },
      { id: 'exponential', name: 'Nonlinear functions: exponential' },
      { id: 'equiv', name: 'Equivalent expressions' },
    ],
  },
  {
    id: 'psda', section: 'math', name: 'Problem-Solving and Data Analysis',
    skills: [
      { id: 'percent', name: 'Percentages' },
      { id: 'ratio', name: 'Ratios, rates, and units' },
      { id: 'stats', name: 'One-variable data: mean and median' },
      { id: 'prob', name: 'Probability and conditional probability' },
    ],
  },
  {
    id: 'geo', section: 'math', name: 'Geometry and Trigonometry',
    skills: [
      { id: 'area', name: 'Area and volume' },
      { id: 'triangles', name: 'Right triangles and Pythagorean theorem' },
      { id: 'circles', name: 'Circles' },
      { id: 'trig', name: 'Right-triangle trigonometry' },
    ],
  },
];

export const SOURCES = [
  { id: 'toptier', name: 'Top Tier-style' },
  { id: 'dsat', name: 'DSAT-style' },
  { id: 'bluebook', name: 'Bluebook-style' },
  { id: 'imported', name: 'Imported' },
];

export const REGIONS = [
  { id: 'US', name: 'US form' },
  { id: 'Asia', name: 'Asian form' },
];

export const DIFFICULTIES = [
  { id: 'easy', name: 'Easy' },
  { id: 'medium', name: 'Medium' },
  { id: 'hard', name: 'Hard' },
];

export const skillIndex = {};
export const domainIndex = {};
for (const d of DOMAINS) {
  domainIndex[d.id] = d;
  for (const s of d.skills) skillIndex[s.id] = { ...s, domain: d.id, section: d.section };
}

export const QUESTIONS_PER_SKILL = 120;
