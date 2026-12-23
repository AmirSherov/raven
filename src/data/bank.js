// In-memory cache populated from authenticated pages and question batches.
const BY_ID = new Map();

export function setQuestions(list) {
  BY_ID.clear();
  cacheQuestions(list);
}

export function cacheQuestions(list) {
  for (const q of list) BY_ID.set(q.id, q);
}

export function getQuestion(id) { return BY_ID.get(id); }

export function answerLabel(q) {
  return q.type === 'spr' ? q.answer : String.fromCharCode(65 + q.answer);
}
