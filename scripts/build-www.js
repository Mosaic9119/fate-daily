// Copies the static site into www/ for Capacitor. Excludes tests, posts, docs.
const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..'),out=path.join(root,'www');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
const keep=/\.(html|css|js|webp|png|jpg|webmanifest)$/;
for(const f of fs.readdirSync(root)){if(keep.test(f)&&!f.endsWith('.test.js'))fs.copyFileSync(path.join(root,f),path.join(out,f));}
fs.cpSync(path.join(root,'icons'),path.join(out,'icons'),{recursive:true});
fs.cpSync(path.join(root,"assets","rooms"),path.join(out,"assets","rooms"),{recursive:true});
console.log('www built:',fs.readdirSync(out).join(', '));
