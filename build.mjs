import fs from 'node:fs';
import path from 'node:path';

// Build the complete public static site for Cloudflare Pages, excluding
// Netlify functions and other server-only files.
const output = 'dist';
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
const publicFiles = [
  'index.html', 'style.css', 'app.js', 'enhancements.js', 'academy-expansion.js',
  'manifest.webmanifest', 'sw.js', 'icon.svg', 'icon-192.png', 'icon-512.png',
  'robots.txt', 'sitemap.xml', '_headers'
];
for (const file of publicFiles) {
  if (fs.existsSync(file) && fs.statSync(file).isFile()) {
    fs.copyFileSync(file, path.join(output, file));
  }
}
for (const directory of ['data', 'public']) {
  if (fs.existsSync(directory) && fs.statSync(directory).isDirectory()) {
    fs.cpSync(directory, path.join(output, directory), { recursive: true });
  }
}
if (!fs.existsSync(path.join(output, 'index.html'))) {
  throw new Error('Missing website entry point');
}
console.log('Prepared the UmmahLight static site in dist/');
