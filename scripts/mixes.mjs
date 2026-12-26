import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import app from '../dist/server/index.js';
const bank=JSON.parse(readFileSync('worker/clues.json','utf8'));
const urdu=JSON.parse(readFileSync('worker/urdu.json','utf8'));
const questions=bank.flatMap(b=>[...b.categories.flatMap(c=>c.tiers.flat()),...b.tie]);
assert.equal(questions.length,476);
const byPrompt=new Map(questions.map(row=>[row[0],row]));
const seen=[new Set(),new Set()];
for(const row of questions){
 [row,urdu[row[0]]].forEach((entries,i)=>{
   assert.equal(entries.length,5);
   assert(entries.every(s=>s.trim()));
   assert.equal(new Set(entries.slice(1)).size,4);
   const normalized=entries[0].toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
   assert(!seen[i].has(normalized),entries[0]);
   seen[i].add(normalized);
 });
}
console.log('PASS 476 distinct prompts and four choices each in English and Urdu.');
const sql=new DatabaseSync(':memory:');
sql.exec(readFileSync('drizzle/0000_rooms.sql','utf8'));
sql.exec(readFileSync('drizzle/0001_history_usage.sql','utf8'));
const DB={batch:items=>items.map(i=>i.run()),prepare:q=>({bind:(...args)=>({first:()=>sql.prepare(q).get(...args),run:()=>({meta:sql.prepare(q).run(...args)})})})};
let now=Date.now();Date.now=()=>now;
const url=process.argv[2]||'https://example.workers.dev';
async function req(path,key='',data,expected=200){
 const request=new Request(url+path,{headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},method:data?'POST':'GET',body:JSON.stringify(data)});
 const r=process.argv[2]?await fetch(request):await app.fetch(request,{DB});
 assert.equal(r.status,expected,path.split('/')[1]+' '+r.status);
 return r.json();
}
const {code,key}=await req('/rooms','',{});
const host='/host/'+code,player='/p/'+code;
let s=await req('/state/'+code,key);
assert.equal(s.catalog.length,38);
const act=async(action,value,turn=s.boardTurn)=>s=await req(host,key,{action,value,turn});
const configure=(ids,seconds)=>act('configure',{ids,seconds});
const prompts=new Set();
const deny=(ids,seconds,turn=s.boardTurn)=>req(host,key,{action:'configure',value:{ids,seconds},turn},400);
for(const [ids,t] of [[[1],30],[[1,2,3],15],[[0,1,2,3,4,5,10,11,12],15],[[1,1],30],[[1,99],45],[[1,2],33]])await deny(ids,t);
const user=await req(player+'/join','',{name:'Pilot'});
await req(host,user.token,{action:'configure',value:{ids:[1,2],seconds:30},turn:s.boardTurn},403);
async function play(){
 const n=s.total;
 await act('start');
 await deny([1,2],15);
 await req(host,key,{action:'select',value:n,turn:s.boardTurn},400);
 for(let i=0;i<n;i++){
  await act('select',i);
  const {category,turn,clue}=s.active;
  assert.equal(s.active.clueUr,urdu[clue][0]);
  assert.deepEqual(s.active.choicesUr,s.active.choices.map(choice=>urdu[clue][byPrompt.get(clue).indexOf(choice)]));
  assert.equal(category,s.categories[Math.floor(i/4)]);
  assert(!prompts.has(clue),clue);prompts.add(clue);
  await act('open',null,turn);
  assert.equal(s.active.phaseDuration,s.seconds*1000);
  const mobile=await req(player+'/state',user.token);
  assert.equal(mobile.total,n);assert.equal(mobile.catalog,undefined);
  assert.equal(mobile.active.correct,undefined);
  await req(player+'/vote',user.token,{turn,value:i%4});
  if(process.argv[2]){await new Promise(r=>setTimeout(r,8400));assert.equal((await req('/state/'+code)).active.phase,'revealed');return}
  now+=8100;
  await act('next',null,turn);
  assert.equal(s.finished,i===n-1);
 }
}
for(const [ids,seconds] of [[[0,14,10,11],15],[[0,21,30,31],30],[[0,11,23,33],60]]){
 const old=s.boardTurn;
 await configure(ids,seconds);
 assert.equal(s.total,ids.length*4);
 await deny(ids,seconds,old);
 assert.deepEqual(s.categories,ids.map(id=>s.catalog.find(c=>c.id===id).name));
 assert.equal((await req('/state/'+code,key)).seconds,seconds);
 await play();
 if(process.argv[2]){console.log('Live custom setup, timer, host protection, player and reveal passed.');process.exit(0)}
}
await act('switch',0);
assert.equal(s.seconds,45);
while(s.remainingSets||s.prepared){await play();if(s.remainingSets)await act('reset',0)}
await deny([0,14,10,11],15);
await act('recycle',0);
assert.equal(s.remainingSets,5);
for(const i of [1,2,3,4,5,6,7]){
 await act('switch',i);
 if(i>=4)assert.equal(s.remainingSets,2);
 while(s.remainingSets||s.prepared){await play();if(s.remainingSets)await act('reset',i)}
}
assert.equal(prompts.size,432);
for(const count of [4,5,6,7,8]){
 const fresh=await req('/rooms','',{});
 const path='/host/'+fresh.code,st='/state/'+fresh.code;
 let r=await req(st,fresh.key);
 assert.equal(r.title,'General trivia');
 assert.equal(r.categories.length,4);
 assert(r.custom.ids.every(id=>id<20||id>=40));
 assert.deepEqual(r.boards.map(b=>b.label),['General','Pakistan']);
 const ids=[20,30,21,31,22,32,23,33].slice(0,count);
 const call=async(action,value)=>r=await req(path,fresh.key,{action,value,turn:r.active?.turn??r.boardTurn});
 await call('configure',{ids,seconds:15});
 assert.equal(r.title,'Pakistan');
 assert.equal(r.total,count*4);
 await call('start');
 const last=count*4-1;
 await call('select',last);
 assert.equal(r.active.category,r.categories[count-1]);
 assert.equal(r.active.points,400);
 assert.equal((await req(st)).active.id,last);
}
console.log('PASS 4–8 categories, general pool, Pakistan theme, projector and final 400-point tile.');
console.log('PASS custom rounds, timer settings, stale edit rejection, score flow, presets and '+prompts.size+' distinct prompts.');

