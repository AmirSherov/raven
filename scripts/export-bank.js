// Regenerates backend/seed/questions.json from the frontend question generators.
// Usage: node scripts/export-bank.js
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const root = path.join(__dirname, '..');
const bundle = path.join(os.tmpdir(), 'raven-export-bank.cjs');
const esbuild = process.platform === 'win32' ? 'npx.cmd' : 'npx';
execFileSync(esbuild, ['--yes', 'esbuild@0.24.2', path.join(__dirname, 'export-bank-entry.js'), '--bundle', '--platform=node', '--format=cjs', `--outfile=${bundle}`, '--log-level=warning'], { stdio: 'inherit', cwd: root, shell: process.platform === 'win32' });
const out = execFileSync(process.execPath, [bundle], { maxBuffer: 1 << 28 });
fs.mkdirSync(path.join(root, 'backend', 'seed'), { recursive: true });
fs.writeFileSync(path.join(root, 'backend', 'seed', 'questions.json'), out);
const data = JSON.parse(out);
console.log(`Exported ${data.questions.length} questions, ${data.domains.length} domains → backend/seed/questions.json`);
