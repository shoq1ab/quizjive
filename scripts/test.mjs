import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import app from '../dist/server/index.js';
const sql=new DatabaseSync(':memory:');
sql.exec(readFileSync('drizzle/0000_rooms.sql','utf8'));
sql.exec(readFileSync('drizzle/0001_history_usage.sql','utf8'));
const DB={batch:items=>items.map(i=>i.run()),prepare:q=>({bind:(...args)=>({first:()=>sql.prepare(q).get(...args),run:()=>({meta:sql.prepare(q).run(...args)})})})};
const origin='https://quizjive.example';
async function hit(path,auth='',body,status=200){
const res=await app.fetch(new Request(origin+path,{headers:{Authorization:'Bearer '+auth,'Content-Type':'application/json'},method:body?'POST':'GET',body:JSON.stringify(body)}),{DB});
const t=await res.text();assert.equal(res.status,status,path+' '+t.slice(0,100));return res.headers.get('Content-Type').includes('json')?JSON.parse(t):t}
const {code:c,key:k}=await hit('/rooms','',{}),other=await hit('/rooms','',{});
const host='/host/'+c,state='/state/'+c,p='/p/'+c;
for(const url of ['/',host,p,'/screen/'+c,'/soundtrack.js'])assert.doesNotMatch(await hit(url),/\bashar\b/i);
await hit(host,other.key,{action:'start'},403);
assert.equal((await hit(state)).theme,'paper');
await hit(host,other.key,{action:'theme',value:'pixel'},403);
await hit(host,k,{action:'theme',value:'unknown'},400);
for(const {id} of JSON.parse(readFileSync('worker/themes.json','utf8'))){
 assert.equal((await hit(host,k,{action:'theme',value:id})).theme,id);
 assert.equal((await hit(state)).theme,id);
}
await hit('/host-qr.svg/'+c,'',undefined,403);
for(const path of ['/host-qr.svg/','/qr.svg/'])assert.match(await hit(path+c,k),/<svg/);
assert.equal((await hit(state)).remoteHostUrl,undefined);
const tokens=await Promise.all(Array.from({length:32},async(_,i)=>(await hit(p+'/join','',{name:'guest'+i})).token));
assert.equal((await hit('/state/'+other.code)).playerCount,0);
let s=await hit(state,k);assert.equal(s.playerCount,32);assert.equal(s.invite,origin+p);
const act=async(action,value,turn=s.boardTurn)=>s=await hit(host,k,{action,value,turn});
for(let i=0;i<4;i++){await act('switch',i);assert.equal(s.categories.length,4)}
await act('switch',0);await act('start');await act('select',0);
const turn=s.active.turn;await act('open',null,turn);assert.equal(s.active.correct,undefined);
const vote=(t,value)=>hit(p+'/vote',t,{turn,value});
await Promise.all(tokens.map((t,i)=>vote(t,i%4)));await vote(tokens[0],1);
s=await hit(state,k);assert.equal(s.active.voteCount,32);assert(s.active.allAnswered);
const now=Date.now();Date.now=()=>now+9000;
s=await hit(state,k);assert.equal(s.active.phase,'revealed');assert.deepEqual(s.active.results.map(x=>x.count),[7,9,8,8]);assert.equal(s.standings.filter(x=>x.score>0).length,s.active.earned);
await act('next',null,turn);assert(s.chooser);
Date.now=()=>now+86401000;await hit(state,k,undefined,404);
console.log('PASS two rooms, protected host, QR, 32 simultaneous joins and votes, four boards, edits, scores, picker and expiry.');

