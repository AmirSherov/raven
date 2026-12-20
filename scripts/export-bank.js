// Regenerates backend/seed/questions.json from the question generators.
// Usage: node scripts/export-bank.js
// Runs the ESM generators directly with Node (a tiny resolve hook adds the missing ".js" extensions), so no
// bundler or network access is needed.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = execFileSync(process.execPath, [
  '--no-warnings', '--import', './scripts/esm-register.mjs', './scripts/export-bank-entry.js',
], { cwd: root, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'inherit'] });
const data = JSON.parse(out);
fs.mkdirSync(path.join(root, 'backend', 'seed'), { recursive: true });
fs.writeFileSync(path.join(root, 'backend', 'seed', 'questions.json'), out);
console.log(`Exported ${data.questions.length} questions (version ${data.version}), ${data.domains.length} domains -> backend/seed/questions.json`);
