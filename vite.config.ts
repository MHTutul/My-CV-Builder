import { createHash } from 'node:crypto';
import { createReadStream, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Text recognition (OCR) runs fully inside the app: its engine and the English and Bangla
 * language data ship with the app instead of being downloaded from a public CDN at first use.
 */
const OCR_FILES: Record<string, string> = {
  'ocr/worker.min.js': 'node_modules/tesseract.js/dist/worker.min.js',
  'ocr/tesseract-core-lstm.wasm.js': 'node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js',
  'ocr/tesseract-core-simd-lstm.wasm.js': 'node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  'ocr/lang/eng.traineddata.gz': 'node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
  'ocr/lang/ben.traineddata.gz': 'node_modules/@tesseract.js-data/ben/4.0.0_best_int/ben.traineddata.gz',
};

function filesIn(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

/**
 * Makes the installed app work offline: ships the OCR files, then writes the exact list of
 * built files into the service worker, which stores them all on the device when it installs.
 */
function offlineApp(): Plugin {
  let outDir = 'dist';
  return {
    name: 'cv-studio-offline',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      // During development the OCR files are served straight from node_modules.
      server.middlewares.use((request, response, next) => {
        const path = (request.url || '').split('?')[0].replace(/^.*?\/(ocr\/)/, '$1');
        const source = OCR_FILES[path];
        if (!source) return next();
        response.setHeader(
          'Content-Type',
          path.endsWith('.js') ? 'text/javascript' : 'application/octet-stream',
        );
        createReadStream(source).pipe(response);
      });
    },
    generateBundle() {
      for (const [fileName, source] of Object.entries(OCR_FILES))
        this.emitFile({ type: 'asset', fileName, source: readFileSync(source) });
    },
    closeBundle() {
      const files = filesIn(outDir)
        .map((path) => relative(outDir, path).split(sep).join('/'))
        .filter((path) => path !== 'sw.js' && !path.endsWith('.map'));
      // Sign-in code is loaded only when university sign-in is configured; otherwise it is never
      // requested, so devices need not store it.
      const signInOff = !process.env.VITE_FIREBASE_API_KEY;
      const isFirebase = (path: string) =>
        path.endsWith('.js') && /@firebase\//.test(readFileSync(join(outDir, path), 'utf8'));
      const app = files.filter((path) => !path.startsWith('ocr/') && !(signInOff && isFirebase(path)));
      const ocr = files.filter((path) => path.startsWith('ocr/'));
      // The version changes whenever any shipped file changes, so devices pick up updates.
      const hash = createHash('sha256');
      for (const path of files.sort()) hash.update(path).update(readFileSync(join(outDir, path)));
      const swPath = join(outDir, 'sw.js');
      const sw = readFileSync(swPath, 'utf8')
        .replace("const VERSION = 'dev';", `const VERSION = '${hash.digest('hex').slice(0, 12)}';`)
        .replace('const APP_FILES = [];', `const APP_FILES = ${JSON.stringify(['./', ...app])};`)
        .replace('const OCR_FILES = [];', `const OCR_FILES = ${JSON.stringify(ocr)};`);
      if (!sw.includes('const APP_FILES = ["./"')) throw new Error('sw.js placeholders were not found.');
      writeFileSync(swPath, sw);
    },
  };
}

export default defineConfig({
  plugins: [react(), offlineApp()],
  base: './',
});
