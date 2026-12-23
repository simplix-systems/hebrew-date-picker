// Builds dist/angular/ with Angular's own compiler.
//
// An Angular library must ship "partially compiled" components: the decorators
// are turned into declarations that the app's own Angular version links at build
// time. A plain TypeScript / esbuild build leaves decorators Angular can't use —
// importing it throws "Standard Angular field decorators are not supported".
//
//   1. ngc    → .angular-build/   (partial-Ivy ES modules + typed .d.ts)
//   2. tsup   → dist/angular/index.{js,cjs}   (one file each, Angular external)
//   3. copy the .d.ts tree → dist/angular/types/
import { execFileSync } from 'node:child_process';
import { cpSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const tmp = resolve(root, '.angular-build');
const out = resolve(root, 'dist/angular');

const run = (pkg, bin, args) =>
  execFileSync(process.execPath, [resolve(dirname(require.resolve(`${pkg}/package.json`)), bin), ...args], {
    cwd: root,
    stdio: 'inherit'
  });

rmSync(tmp, { recursive: true, force: true });
rmSync(out, { recursive: true, force: true });
run('@angular/compiler-cli', 'bundles/src/bin/ngc.js', ['-p', 'tsconfig.angular.json']);
run('tsup', 'dist/cli-default.js', ['--config', 'tsup.angular.config.ts']);
cpSync(tmp, resolve(out, 'types'), { recursive: true, filter: (src) => !/\.js$/.test(src) });
writeFileSync(resolve(out, 'index.d.ts'), "export * from './types/angular/index';\n");
rmSync(tmp, { recursive: true, force: true });
console.log('✓ built dist/angular (partial Ivy)');
