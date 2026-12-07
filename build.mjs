import fs from 'node:fs';
fs.rmSync('dist',{recursive:true,force:true});
fs.mkdirSync('dist');
for(const file of ['index.html','style.css','app.js','sw.js','manifest.webmanifest','icon-192.png','icon-512.png','icon.svg','data','public']) {
  if(fs.existsSync(file)) fs.cpSync(file,'dist/'+file,{recursive:true});
}
