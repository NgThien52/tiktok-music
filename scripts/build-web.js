const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const rootDir = path.resolve(__dirname, '..');
const wwwDir = path.join(rootDir, 'www');

fs.mkdirSync(wwwDir, { recursive: true });

for (const file of ['index.html', 'manifest.json', 'sw.js']) {
  const srcPath = path.join(rootDir, file);
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, path.join(wwwDir, file));
  }
}

esbuild.buildSync({
  entryPoints: [path.join(rootDir, 'src', 'ota.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  outfile: path.join(wwwDir, 'ota.js'),
});

console.log('Built web assets into www/');
