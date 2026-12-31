// Copies the static site into www/ for Capacitor. Excludes tests, posts, docs.
const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..'),out=path.join(root,'www');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
const keep=/\.(html|css|js|webp|png|jpg|webmanifest|xml|txt)$/;
for(const f of fs.readdirSync(root)){if(keep.test(f)&&!f.endsWith('.test.js'))fs.copyFileSync(path.join(root,f),path.join(out,f));}
fs.cpSync(path.join(root,'icons'),path.join(out,'icons'),{recursive:true});
// Astra's illustrated deck lives in a subdirectory; the native build needs it
// at the same relative path the web root serves (assets/deck/astra/...).
// Only the astra/ folder is copied — the _otzar-proof-*.webp reference images
// beside it are NOT deck assets and are never deployed.
fs.cpSync(path.join(root,'assets','deck','astra'),path.join(out,'assets','deck','astra'),{recursive:true});
// Topic-button emblems, referenced dynamically from funnel.js at
// assets/topics/topic-<id>.webp — the markup scan in www-assets.test.js
// cannot see JS-built paths, and the build dropped this whole directory
// (Astra's native-packaging regression report, Dec 30, 2026, 00:50 CST).
fs.cpSync(path.join(root,'assets','topics'),path.join(out,'assets','topics'),{recursive:true});
// Home-grid room engravings, referenced from index.html at the same path.
fs.cpSync(path.join(root,'assets','rooms','engravings'),path.join(out,'assets','rooms','engravings'),{recursive:true});
// Room paintings in webp form (e.g. the observatory banner over the birth
// chart), referenced from the pages at assets/rooms/<name>.webp.
const roomsOut=path.join(out,'assets','rooms');fs.mkdirSync(roomsOut,{recursive:true});
for(const f of fs.readdirSync(path.join(root,'assets','rooms'))){if(f.endsWith('.webp'))fs.copyFileSync(path.join(root,'assets','rooms',f),path.join(roomsOut,f));}
// Top-level images under assets/ (manuscript and journal photographs, the
// emblem) — pages reference them at assets/<name>.jpg; the build used to
// drop every one of them (Astra's audit, Dec 29, 2026).
for(const f of fs.readdirSync(path.join(root,'assets'))){const p=path.join(root,'assets',f);if(fs.statSync(p).isFile()&&/\.(jpg|png|webp)$/.test(f))fs.copyFileSync(p,path.join(out,'assets',f));}
console.log('www built:',fs.readdirSync(out).join(', '));
