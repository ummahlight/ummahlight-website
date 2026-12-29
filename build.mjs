import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const required = ['index.html','style.css','app.js','sw.js','manifest.webmanifest','icon.svg'];
for (const file of required) {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile() || fs.statSync(file).size === 0) throw new Error(`Missing or empty required build input: ${file}`);
}
// Reject malformed JavaScript before replacing the deployable output.
for (const file of ['app.js', 'sw.js']) {
  const check = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (check.error) throw check.error;
  if (check.status !== 0) throw new Error(`Syntax check failed for ${file}: ${check.stderr || check.signal || 'unknown error'}`);
}
fs.rmSync('dist',{recursive:true,force:true});
fs.mkdirSync('dist');
for(const file of [...required,'icon-192.png','icon-512.png','icon.svg','data','public']) {
  if(fs.existsSync(file)) fs.cpSync(file,'dist/'+file,{recursive:true});
}

// Cloudflare Pages must revalidate the app shell and service worker on every visit.
fs.writeFileSync('dist/_headers', [ '/', '  Cache-Control: no-cache', '/index.html', '  Cache-Control: no-cache', '/sw.js', '  Cache-Control: no-cache', '/app.js', '  Cache-Control: no-cache', '/style.css', '  Cache-Control: no-cache', '/manifest.webmanifest', '  Cache-Control: no-cache', '' ].join('\n'));

// Public deployment provenance; never expose arbitrary environment variables.
const releaseSha = process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA || '';
const releaseBranch = process.env.CF_PAGES_BRANCH || process.env.GITHUB_REF_NAME || '';
fs.writeFileSync('dist/release.json', JSON.stringify({commit: /^[a-f0-9]{40}$/i.test(releaseSha) ? releaseSha : null, branch: releaseBranch || null}) + '\n');
fs.appendFileSync('dist/_headers', '/release.json\n  Cache-Control: no-store\n');

// Isolate each deployed shell so a failed install cannot overwrite the active release cache.
const hash = createHash('sha256');
function hashTree(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes:true}).sort((a,b)=>a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
    const path = dir + '/' + entry.name;
    if (entry.isDirectory()) hashTree(path);
    else if (entry.isFile()) {
      hash.update(JSON.stringify([path, fs.statSync(path).size]));
      hash.update(fs.readFileSync(path));
    }
  }
}
hashTree('dist');
const cacheVersion = hash.digest('hex');
{
  const worker = fs.readFileSync('dist/sw.js', 'utf8');
  const marker = "const CACHE='ummahlight-shell-v5';";
  if (!worker.includes(marker)) throw new Error('Missing service worker cache version marker');
  fs.writeFileSync('dist/sw.js', worker.replace(marker, `const CACHE='ummahlight-shell-${cacheVersion}';`));
}
