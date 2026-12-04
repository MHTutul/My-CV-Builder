// Copies the built web app (../dist) and the icon into this folder for packaging.
const { cpSync, existsSync, mkdirSync, rmSync } = require('node:fs');
const { join } = require('node:path');

const dist = join(__dirname, '..', 'dist');
if (!existsSync(join(dist, 'index.html'))) {
  console.error('Build the web app first: run "npm run build" in the project folder.');
  process.exit(1);
}
const app = join(__dirname, 'app');
rmSync(app, { recursive: true, force: true });
// The service worker is for the web version only; the Windows app has every file already.
cpSync(dist, app, {
  recursive: true,
  filter: (source) => !/[\\/]sw\.js$/.test(source) && !source.endsWith('.map'),
});
mkdirSync(join(__dirname, 'build'), { recursive: true });
cpSync(join(__dirname, '..', 'public', 'icon-512.png'), join(__dirname, 'build', 'icon.png'));
// The Windows app reports the same version as the web app (releases also set it while packaging).
const { readFileSync, writeFileSync } = require('node:fs');
const own = join(__dirname, 'package.json');
const version = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf8')).version;
const desktop = JSON.parse(readFileSync(own, 'utf8'));
if (desktop.version !== version) {
  desktop.version = version;
  writeFileSync(own, `${JSON.stringify(desktop, null, 2)}\n`);
}
console.log('Web app copied into desktop/app.');
