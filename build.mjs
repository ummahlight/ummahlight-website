import fs from 'node:fs';
const required = ['index.html','style.css','app.js','sw.js','manifest.webmanifest'];
for (const file of required) {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile() || fs.statSync(file).size === 0) throw new Error(`Missing or empty required build input: ${file}`);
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
const releaseBranch = process.env.CF_PAGES_BRANCH || '';
fs.writeFileSync('dist/release.json', JSON.stringify({commit: /^[a-f0-9]{40}$/i.test(releaseSha) ? releaseSha : null, branch: releaseBranch || null}) + '\n');
fs.appendFileSync('dist/_headers', '/release.json\n  Cache-Control: no-store\n');

// Isolate each deployed shell so a failed install cannot overwrite the active release cache.
if (/^[a-f0-9]{40}$/i.test(releaseSha)) {
  const worker = fs.readFileSync('dist/sw.js', 'utf8');
  const marker = "const CACHE='ummahlight-shell-v5';";
  if (!worker.includes(marker)) throw new Error('Missing service worker cache version marker');
  fs.writeFileSync('dist/sw.js', worker.replace(marker, `const CACHE='ummahlight-shell-${releaseSha.toLowerCase()}';`));
}
