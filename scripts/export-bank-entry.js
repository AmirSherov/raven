// Dumps the generated question bank + taxonomy to JSON on stdout. Run through scripts/export-bank.js.
import { generateAll } from './generator/generate';
import { DOMAINS, SOURCES } from '../src/data/taxonomy';

// Bump whenever the generated content changes; the backend uses it to re-sync existing databases.
export const BANK_VERSION = '2026-12-v2';

const COLUMNS = ['id', 'number', 'skill', 'domain', 'section', 'difficulty', 'region', 'source', 'type', 'passage', 'prompt', 'choices', 'answer', 'explanation'];

const questions = generateAll().map((q) => {
  const row = {}; const extra = {};
  for (const [k, v] of Object.entries(q)) (COLUMNS.includes(k) ? row : extra)[k] = v;
  row.answer = String(row.answer);
  if (Object.keys(extra).length) row.extra = extra;
  return row;
});
process.stdout.write(JSON.stringify({ version: BANK_VERSION, domains: DOMAINS, sources: SOURCES, questions }));
