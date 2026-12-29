const assert=require('assert');
const fs=require('fs');
const p=require('./peer.js');
assert.strictEqual(p.MASTERS.length,14,'6 astrologers + 8 tarot masters');
assert.strictEqual(p.MASTERS.filter(m=>m.art==='astrology').length,6);
assert.strictEqual(p.MASTERS.filter(m=>m.art==='tarot').length,8);
for(const m of p.MASTERS){assert.ok(m.doctrine&&m.checks.length===3&&m.lesson&&m.lessonTitle,m.id);}
assert.deepStrictEqual(p.RUBRIC.map(r=>r.id),['doctrine','evidence','method','comparison','clarity','ethics']);
for(const r of p.RUBRIC) assert.ok(r.help&&r.drill,r.id);
assert.ok(p.GUIDELINES.length>=5);
assert.ok(p.GUIDELINES.join(' ').includes("That's-me"));
// Validation
assert.ok(p.validateSubmission({master:'ptolemy',kind:'chart',subject:'Venus in Capricorn 7th',interpretation:'x'.repeat(50)}).length===0);
assert.ok(p.validateSubmission({master:'nope',kind:'x',subject:'',interpretation:'short'}).length>=3);
const scores={doctrine:2,evidence:3,method:3,comparison:2,clarity:4,ethics:5};
assert.ok(p.validateReview({submissionId:'a',scores,fix:'Name the ruler and rewrite.'}).length===0);
assert.ok(p.validateReview({submissionId:'a',scores:{doctrine:9},fix:''}).length>=2);
assert.strictEqual(p.reviewAverage({scores}),3.2);
// Learning loop: strengths/weaknesses, dimensions, resonance, recommendation
const store={submissions:[
  {id:'a',author:'Mosaic',kind:'chart',master:'lilly',subject:'Venus 7th',interpretation:'x'.repeat(60)},
  {id:'b',author:'Mosaic',kind:'card',master:'smith',subject:'The Moon',interpretation:'y'.repeat(60)},
  {id:'c',author:'Peer',kind:'card',master:'smith',subject:'The Star',interpretation:'z'.repeat(60)}],
 reviews:[
  {id:'r1',submissionId:'a',reviewer:'Peer',scores,fix:'Show significators.'},
  {id:'r2',submissionId:'b',reviewer:'Peer',scores:{doctrine:5,evidence:5,method:4,comparison:4,clarity:5,ethics:5},fix:'Keep going, add comparison.'},
  {id:'r3',submissionId:'c',reviewer:'Mosaic',scores,fix:'Cite the scene.'}],
 reactions:[
  {id:'x1',submissionId:'b',value:'me'},{id:'x2',submissionId:'b',value:'me'},
  {id:'x3',submissionId:'a',value:'not-me'}]};
const prof=p.learningProfile(store,'Mosaic');
assert.strictEqual(prof.submissions,2);
assert.strictEqual(prof.reviewsReceived,2);
assert.strictEqual(prof.reviewsGiven,1);
assert.ok(prof.strengths.includes('Pamela Colman Smith'),'strength tracked');
assert.ok(prof.weaknesses.includes('William Lilly'),'weakness tracked');
assert.strictEqual(prof.weakestMaster.name,'William Lilly');
assert.strictEqual(prof.weakestDimension.id,'comparison');
const smith=prof.masters.find(m=>m.master==='smith');
assert.strictEqual(smith.resonance,100); assert.strictEqual(smith.thatsMe,2);
const rec=p.recommendNext(prof);
assert.ok(rec.drill&&rec.reason.includes('Comparison'),'next drill from weakest dimension: '+rec.reason);
const blank=p.recommendNext(p.learningProfile(p.emptyStore(),null));
assert.ok(blank.reason.includes('No peer reviews yet'),'honest blank slate');
// Import merge dedupes, no fake users seeded
const merged=p.mergeImport(JSON.parse(JSON.stringify(store)),store);
assert.strictEqual(merged.submissions.length,3);
assert.deepStrictEqual(p.emptyStore(),{submissions:[],reviews:[],reactions:[]});
// Wiring + honesty copy + emoji-free
const html=fs.readFileSync(__dirname+'/school.html','utf8');
const idx=fs.readFileSync(__dirname+'/index.html','utf8');
const js=fs.readFileSync(__dirname+'/peer.js','utf8');
assert.ok(html.includes('data-tab="peer"')&&html.includes('id="peer-app"')&&html.includes('peer.js')&&html.includes('peer.css'));
assert.ok(idx.includes('school.html#peer'),'index links peer review');
assert.ok(js.includes('no fake users')&&js.includes('localStorage')&&js.includes('Resonance is not accuracy'));
assert.ok(!/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(js+fs.readFileSync(__dirname+'/peer.css','utf8')),'emoji-free');
console.log('peer.test.js OK: 14 masters, 6-dimension rubric, learning loop + recommendation');
