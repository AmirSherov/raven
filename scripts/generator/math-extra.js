// Registry of the additional math templates, keyed by skill and level (e/m/h).
import { LIN_EQ_X, LIN_FN_X, SYSTEMS_X, LIN_INEQ_X, QUADRATIC_X, EXPONENTIAL_X, EQUIV_X } from './math-extra-a';
import { PERCENT_X, RATIO_X, STATS_X, PROB_X, AREA_X, TRIANGLES_X, CIRCLES_X, TRIG_X } from './math-extra-b';

export const EXTRA = {
  'lin-eq': LIN_EQ_X, 'lin-fn': LIN_FN_X, systems: SYSTEMS_X, 'lin-ineq': LIN_INEQ_X,
  quadratic: QUADRATIC_X, exponential: EXPONENTIAL_X, equiv: EQUIV_X,
  percent: PERCENT_X, ratio: RATIO_X, stats: STATS_X, prob: PROB_X,
  area: AREA_X, triangles: TRIANGLES_X, circles: CIRCLES_X, trig: TRIG_X,
};
