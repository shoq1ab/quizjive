import assert from 'node:assert/strict';
const base=process.argv[2];
async function request(path,key,body){
 const res=await fetch(base+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},body:JSON.stringify(body)});
 assert.equal(res.status,200,path.split('/')[1]+' '+res.status);
 return res.headers.get('content-type').includes('json')?res.json():res.text();
}
assert.match(await request('/'),/Host a game/);
const {code,key}=await request('/rooms',null,{});
const p='/p/'+code,h='/host/'+code,s='/state/'+code;
for(const page of [p,h,'/screen/'+code])assert.match(await request(page),/QuizJive/);
const host=await request(s,key);
assert.equal(host.invite,base+p);
assert.match(await request('/qr.svg/'+code),/<svg/);
assert.match(await request('/host-qr.svg/'+code,key),/<svg/);
assert.equal((await request(s)).remoteHostUrl,undefined);
const users=await Promise.all(['Cyan','Blue'].map(name=>request(p+'/join',null,{name})));
const start=await request(h,key,{action:'start',turn:host.boardTurn});
const q=await request(h,key,{action:'select',value:0,turn:start.boardTurn});
const turn=q.active.turn;
await request(h,key,{action:'open',turn});
await Promise.all(users.map(({token},value)=>request(p+'/vote',token,{turn,value})));
assert.equal((await request(s)).active.voteCount,2);
await new Promise(r=>setTimeout(r,8400));
assert.equal((await request(s)).active.phase,'revealed');
console.log('PASS homepage, host, projector, QR, two players, voting and reveal');
