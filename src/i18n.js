import { useStore } from './store';
import RU_STUDY from './i18n.study.ru';
import RU_TUTOR from './i18n.tutor.ru';
import RU_BASE from './i18n.ru';
import RU_CLASSES from './i18n.classes.ru';
import RU_FEATURES from './i18n.features.ru';
import RU_PLAN from './i18n.plan.ru';
import RU_HOMEWORK from './i18n.homework.ru';

import RU_EXAM, { examEnglish } from './i18n.exam.ru';
const RU = { ...RU_EXAM, ...RU_HOMEWORK, ...RU_BASE, ...RU_CLASSES, ...RU_FEATURES, ...RU_PLAN, ...RU_TUTOR, ...RU_STUDY };

// English strings are the keys; Russian translations live in i18n.ru.js.
// Missing translations fall back to English (and are logged once in development).
const missing = new Set();

function format(str, vars) {
  return vars ? str.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`)) : str;
}

// Russian plural forms: one (1, 21), few (2-4, 22-24), many (0, 5-20, 25...)
function ruForm(n) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return 'many';
  if (b === 1) return 'one';
  if (b >= 2 && b <= 4) return 'few';
  return 'many';
}

const PLURALS = {
  day: { en: ['day', 'days'], ru: ['день', 'дня', 'дней'] },
  question: { en: ['question', 'questions'], ru: ['вопрос', 'вопроса', 'вопросов'] },
  mistake: { en: ['mistake', 'mistakes'], ru: ['ошибка', 'ошибки', 'ошибок'] },
  test: { en: ['test', 'tests'], ru: ['тест', 'теста', 'тестов'] },
  skill: { en: ['skill', 'skills'], ru: ['навык', 'навыка', 'навыков'] },
  student: { en: ['student', 'students'], ru: ['ученик', 'ученика', 'учеников'] },
  min: { en: ['min', 'min'], ru: ['мин', 'мин', 'мин'] },
};

export function makeT(lang) {
  const t = (s, vars) => {
    if (lang !== 'ru' || !s) return format(Object.hasOwn(examEnglish, s) ? examEnglish[s] : s, vars);
    const tr = RU[s];
    if (tr == null && process.env.NODE_ENV !== 'production' && !missing.has(s)) { missing.add(s); console.debug('[i18n] missing ru:', s); }
    return format(tr ?? s, vars);
  };
  // t.n(5, 'day') -> "days" / "дней"
  t.n = (n, word) => {
    const p = PLURALS[word]; if (!p) return word;
    if (lang === 'ru') return p.ru[{ one: 0, few: 1, many: 2 }[ruForm(n)]];
    return n === 1 ? p.en[0] : p.en[1];
  };
  t.lang = lang;
  t.locale = lang === 'ru' ? 'ru-RU' : 'en-US';
  t.date = (d, opts) => new Date(d).toLocaleDateString(t.locale, opts);
  t.dateTime = (d) => new Date(d).toLocaleString(t.locale);
  return t;
}

const cache = {};
export function useT() {
  const lang = useStore((s) => s.profile.lang || 'en');
  return (cache[lang] ||= makeT(lang));
}
