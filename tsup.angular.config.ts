import { defineConfig } from 'tsup';

// Bundles what ngc emitted (see scripts/build-angular.mjs).
export default defineConfig({
  entry: { index: '.angular-build/angular/index.js' },
  outDir: 'dist/angular',
  format: ['esm', 'cjs'],
  target: 'es2022',
  dts: false,
  splitting: false,
  sourcemap: true,
  clean: false,
  treeshake: true,
  external: ['@angular/core', '@angular/forms'],
  outExtension({ format }) {
    return { js: format === 'cjs' ? '.cjs' : '.js' };
  }
});
