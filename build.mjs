import fs from 'node:fs';
fs.rmSync('dist',{recursive:true,force:true});
fs.mkdirSync('dist');
for(const file of ['index.html','style.css','app.js','sw.js','manifest.webmanifest','icon-192.png','icon-512.png','icon.svg','data','public']) {
  if(fs.existsSync(file)) fs.cpSync(file,'dist/'+file,{recursive:true});
}

// Cloudflare Pages must revalidate the app shell and service worker on every visit.
fs.writeFileSync('dist/_headers', [ '/', '  Cache-Control: no-cache', '/index.html', '  Cache-Control: no-cache', '/sw.js', '  Cache-Control: no-cache', '/app.js', '  Cache-Control: no-cache', '/style.css', '  Cache-Control: no-cache', '/manifest.webmanifest', '  Cache-Control: no-cache', '' ].join('\n'));
