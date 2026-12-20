// Dev helper: node --no-warnings --import ./scripts/esm-register.mjs scripts/sample-skill.mjs <skill> [count]
import { generateAll } from './generator/generate.js';
const [skill, n = '3'] = process.argv.slice(2);
const all = generateAll().filter((q) => !skill || q.skill === skill);
const step = Math.max(1, Math.floor(all.length / Number(n)));
for (let k = 0; k < all.length && k / step < Number(n); k += step) {
  const q = all[k];
  console.log(`\n=== ${q.id} [${q.difficulty}] ${q.type}`);
  if (q.passage) console.log(q.passage);
  if (q.table) console.log(JSON.stringify(q.table));
  console.log('Q:', q.prompt);
  (q.choices || []).forEach((c, i) => console.log(`${i === q.answer ? '*' : ' '} ${String.fromCharCode(65 + i)}) ${c}`));
  if (q.type === 'spr') console.log('ANSWER:', q.answer);
  console.log('EXPL:', q.explanation);
}
