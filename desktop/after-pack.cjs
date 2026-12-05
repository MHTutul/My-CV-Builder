// Removes parts of the bundled browser engine that CV Builder never uses, to keep the installer small.
// dxcompiler/dxil only compile shaders for WebGPU, which the app does not use (WebGPU is turned off
// in main.cjs). Interface languages other than English and Bangla are dropped by "electronLanguages".
const { rmSync } = require('node:fs');
const { join } = require('node:path');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;
  for (const file of ['dxcompiler.dll', 'dxil.dll']) rmSync(join(context.appOutDir, file), { force: true });
};
