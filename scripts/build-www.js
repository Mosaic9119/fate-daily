// Copies the static site into www/ for Capacitor. Excludes tests, posts, docs.
const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..'),out=path.join(root,'www');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
const keep=/\.(html|css|js|webp|png|webmanifest)$/;
for(const f of fs.readdirSync(root)){if(keep.test(f)&&!f.endsWith('.test.js'))fs.copyFileSync(path.join(root,f),path.join(out,f));}
fs.cpSync(path.join(root,'icons'),path.join(out,'icons'),{recursive:true});
// Astra's illustrated deck lives in a subdirectory; the native build needs it
// at the same relative path the web root serves (assets/deck/astra/...).
// Only the astra/ folder is copied — the _otzar-proof-*.webp reference images
// beside it are NOT deck assets and are never deployed.
fs.cpSync(path.join(root,'assets','deck','astra'),path.join(out,'assets','deck','astra'),{recursive:true});
// Home-grid room engravings, referenced from index.html at the same path.
fs.cpSync(path.join(root,'assets','rooms','engravings'),path.join(out,'assets','rooms','engravings'),{recursive:true});
console.log('www built:',fs.readdirSync(out).join(', '));
