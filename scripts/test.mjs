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
const firstAnswer=s.active.correct===1;
await act('next',null,turn);assert(s.chooser);
// The changed vote should count just once. A second clue includes a skip.
await act('select',1);
const second=s.active.turn;
await act('open',null,second);
const solution=JSON.parse(sql.prepare('SELECT data FROM rooms WHERE code=?').get(c).data).game.active.correct;
const late=await hit(p+'/join','',{name:'Late'});
for(const value of [(solution+1)%4,solution,solution])await hit(p+'/vote',tokens[0],{turn:second,value});
await hit(p+'/vote',tokens[1],{turn:second,value:(solution+1)%4});
assert.equal((await hit(p+'/state',tokens[0])).me.results,undefined);
Date.now=()=>now+75000;
await hit(state,k);
await act('next',null,second);
await act('finish');
assert(!JSON.stringify(s).includes('"skipped"'));
assert(!JSON.stringify(await hit(state)).includes('"skipped"'));
const mine=async token=>(await hit(p+'/state',token)).me;
const winner=await mine(tokens[0]);
assert.deepEqual(winner.results,{rank:1,field:33,right:firstAnswer?2:1,wrong:firstAnswer?0:1,skipped:0});
assert.equal(winner.score,firstAnswer?300:200);
assert.equal((await mine(tokens[1])).results.wrong,firstAnswer?1:2);
assert.equal((await mine(tokens[2])).results.skipped,1);
const lateResults=(await mine(late.token)).results;
assert(lateResults.rank>3);
assert.equal(lateResults.right+lateResults.wrong+lateResults.skipped,0);
await act('reset',s.board);
assert.equal((await mine(tokens[0])).results,undefined);
await act('start');await act('finish');
assert.deepEqual((await mine(tokens[0])).results,{rank:1,field:33,right:0,wrong:0,skipped:0});
console.log('PASS private personal results for changed votes, skipped questions, late arrivals and a fresh round.');
// Seed scores to exercise the end-of-round rankings independent of shuffled questions.
async function ranked(scores){
 const {code,key}=await hit('/rooms','',{});
 const player='/p/'+code,host='/host/'+code;
 const users=[];
 for(const i of scores.keys())users.push((await hit(player+'/join','',{name:'Player '+i})).token);
 const act=(action,turn)=>hit(host,key,{action,turn});
 const read=()=>JSON.parse(sql.prepare('SELECT data FROM rooms WHERE code=?').get(code).data);
 await act('start',(await hit('/state/'+code,key)).boardTurn);
 const data=read();
 data.players.mapEntries.forEach(([,p],i)=>p.score=scores[i]);
 sql.prepare('UPDATE rooms SET data=? WHERE code=?').run(JSON.stringify(data),code);
 const result=await act('finish');
 assert.deepEqual(result.podium,(await hit('/state/'+code)).podium);
 if(users.length)assert.deepEqual(result.podium,(await hit(player+'/state',users[0])).podium);
 return {result,act,users,player,read};
}
for(const [scores,sizes] of [[[],[]],[[300],[1]],[[600,100],[1,1]],[[200,400,300,100],[1,1,1]],[[300,200,100,100],[1,1,2]],[[400,200,200,100],[1,2]]]){
 const {result}=await ranked(scores);
 assert.deepEqual(result.podium.map(g=>g.players.length),sizes);
 assert.deepEqual(result.podium.map(g=>g.players[0].score),[...new Set(scores.sort((a,b)=>b-a).slice(0,3))]);
 assert(result.podium.every(g=>g.players.every(p=>!p.id&&!p.token)));
}
const tied=await ranked([800,800,200,100]);
assert(tied.result.canTie);
const tieTurn=(await tied.act('tie')).active.turn;
await tied.act('open',tieTurn);
const answer=tied.read().game.active.correct;
await hit(tied.player+'/vote',tied.users[0],{turn:tieTurn,value:(answer+1)%4});
await hit(tied.player+'/vote',tied.users[1],{turn:tieTurn,value:answer});
Date.now=()=>now+86000;
const resolved=await tied.act('next',tieTurn);
assert.deepEqual(resolved.podium.map(g=>g.players[0].name),['Player 1','Player 0','Player 2']);
assert.equal(resolved.standings[0].name,'Player 1');
assert(resolved.podiumAt>tied.result.podiumAt);
for(const [i,rank] of [2,1,3,4].entries()){
 const me=(await hit(tied.player+'/state',tied.users[i])).me;
 assert.deepEqual(me.results,{rank,field:4,right:Number(i===1),wrong:Number(i===0),skipped:0});
}
console.log('PASS podium sizes, shared medals, tie-break ordering and identical public results.');
Date.now=()=>now+86401000;await hit(state,k,undefined,404);
console.log('PASS two rooms, protected host, QR, 32 simultaneous joins and votes, four boards, edits, scores, picker and expiry.');

