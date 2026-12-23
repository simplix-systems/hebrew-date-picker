// Checks the built package the way an app consumes it: every file named in
// package.json "exports" exists, and every entry can be imported in plain Node
// (which is also what server-side rendering does).
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { name, exports } = require('../package.json');
const problems = [];

for (const [entry, target] of Object.entries(exports)) {
  for (const file of typeof target === 'string' ? [target] : Object.values(target)) {
    if (!existsSync(resolve(root, file))) problems.push(`${entry}: missing ${file}`);
  }
}
if (!existsSync(resolve(root, 'dist/hebrew-datepicker.global.js'))) problems.push('missing the <script> build');

await import('@angular/compiler'); // lets Node link the partially compiled component
for (const [entry, needs] of [
  ['', 'DatePicker'],
  ['/vue', 'HebrewDatePicker'],
  ['/react', 'HebrewDatePicker'],
  ['/angular', 'HebrewDatePickerComponent'],
  ['/webcomponent', 'HebrewDatePickerElement']
]) {
  for (const [how, load] of [['import', (id) => import(id)], ['require', async (id) => require(id)]]) {
    if (how === 'require' && entry === '/angular') continue; // Angular itself is ESM-only
    try {
      const mod = await load(name + entry);
      if (!mod[needs]) problems.push(`${how} ${name + entry}: no ${needs}`);
    } catch (e) {
      problems.push(`${how} ${name + entry}: ${e.message.split('\n')[0]}`);
    }
  }
}

if (problems.length) {
  console.error('✗ dist is not usable:\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log(`✓ dist: ${Object.keys(exports).length} entries present, all importable`);
