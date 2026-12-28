import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import app from '../dist/server/index.js';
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
assert.equal(s.catalog.length,42);
const act=async(action,value,turn=s.boardTurn)=>s=await req(host,key,{action,value,turn});
const example={title:'Food and colors',seconds:30,topics:[
 {name:'Food',questions:[{prompt:'Which fruit makes guacamole?',answers:['Mango','Avocado','Banana','Kiwi'],correct:1,urdu:['کون سا پھل؟','آم','ایواکاڈو','کیلا','کیوی']}]},
 {name:'Colors',questions:[{prompt:'What color is the sky on a clear day?',answers:['Red','Green','Blue','Black'],correct:2}]}
]};
const user=await req(player+'/join','',{name:'Guest'});
const submit=(value,status)=>req(host,key,{action:'publishGame',turn:s.boardTurn,value},status);
const wrong=structuredClone(example);
wrong.topics[0].questions[0].correct=-1;
await submit(wrong,400);
wrong.topics[0].questions[0].correct=0;
wrong.topics[0].questions[0].answers[1]='Mango';
await submit(wrong,400);
await req(host,user.token,{action:'publishGame',turn:s.boardTurn,value:example},403);
s=await submit(example,200);
assert.deepEqual(s.sizes,[1,1]);
assert.equal(s.total,2);
assert.equal(s.spec.topics[0].questions[0].correct,1);
for(const st of [await req('/state/'+code),await req(player+'/state',user.token)]){
 assert.equal(st.spec,undefined);
 assert(!JSON.stringify(st).includes('Avocado'));
}
await act('start');
await submit(example,400);
await req(host,key,{action:'select',turn:s.boardTurn,value:1},400);
for(const [id,correct] of [[0,'Avocado'],[4,'Blue']]){
 await act('select',id);
 const turn=s.active.turn;
 await act('open',null,turn);
 const during=await req(player+'/state',user.token);
 assert.equal(during.active.correct,undefined);
 assert(!JSON.stringify(during).includes('correct'));
 const value=during.active.choices.indexOf(correct);
 assert(value>=0);
 if(!id)assert.equal(during.active.choicesUr[value],'ایواکاڈو');
 await req(player+'/vote',user.token,{turn,value});
 if(process.argv[2])await new Promise(r=>setTimeout(r,8450));else now+=9000;
 const after=await req(player+'/state',user.token);
 assert.equal(after.active.correct,value);
 assert.equal(after.me.score,id?200:100);
 await act('next',null,turn);
}
assert.equal(s.finished,true);
assert.deepEqual(s.leaders,['Guest']);
assert.deepEqual((await req(player+'/state',user.token)).me.results,{rank:1,field:1,right:2,wrong:0,skipped:0});
s=await submit({...example,topics:[...example.topics,{id:0}]},200);
assert.equal(s.total,6);
assert.equal(s.standings[0].score,0);
await act('start');await act('select',11);
assert.equal(s.active.category,'Animal Parade');
assert.equal(s.active.points,400);
if(!process.argv[2]){
 const fresh=await req('/rooms','',{});
 const key=fresh.key,h='/host/'+fresh.code;
 const initial=await req('/state/'+fresh.code,key);
 const topics=Array.from({length:8},(_,i)=>({name:'Topic '+i,questions:Array.from({length:4},(_,j)=>({...example.topics[0].questions[0],prompt:'Question '+i+' '+j}))}));
 const publish={action:'publishGame',turn:initial.boardTurn,value:{...example,topics}};
 await req(h,key,{...publish,value:{...example,topics:[...topics,{id:1}]}},400);
 const big=await req(h,key,publish);
 assert.equal(big.total,32);
 const live=await req(h,key,{action:'start',turn:big.boardTurn});
 const final=await req(h,key,{action:'select',turn:live.boardTurn,value:31});
 assert.equal(final.active.clue,'Question 7 3');
}
console.log('PASS custom games, host-only answer key, invalid edits, bilingual answer shuffle, scoring, standings and mixed board.');
