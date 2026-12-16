import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import app from '../dist/server/index.js';
const sql=new DatabaseSync(':memory:');
for(const f of ['0001_history_usage','0002_admin'])sql.exec(readFileSync('drizzle/'+f+'.sql','utf8'));
sql.exec("INSERT INTO daily_usage(day_utc,games_played) VALUES ('2026-12-16',8675309)");
const DB={batch:items=>items.map(i=>i.run()),prepare:q=>({all:()=>({results:sql.prepare(q).all()}),bind:(...a)=>({first:()=>sql.prepare(q).get(...a),run:()=>sql.prepare(q).run(...a)})})};
const key=randomBytes(32).toString('hex'),env={DB,ADMIN_KEY_HASH:createHash('sha256').update(key).digest('hex')};
const origin='https://example.com';
function request(path='',cookie='',password,source=origin){
 const body=password===undefined?undefined:new URLSearchParams({password}).toString();
 return app.fetch(new Request(origin+'/admin'+path,{method:body?'POST':'GET',body,headers:{cookie,origin:source,'content-length':String(body?.length||0),'content-type':'application/x-www-form-urlencoded'}}),env)
}
assert.equal((await app.fetch(new Request(origin+'/admin'),{DB})).status,503);
async function denied(res){assert.doesNotMatch(await res.text(),/8675309|daily_usage|Daily breakdown/)}
await denied(await request());
await denied(await request('','__Host-quizjive='+'a'.repeat(64)));
assert.equal((await request('/login','','bad')).status,401);
assert.equal((await request('/login','',key,'https://elsewhere.example')).status,403);
async function login(){
 const r=await request('/login','',key);
 assert.equal(r.status,303);
 const cookie=r.headers.get('set-cookie');
 assert.match(cookie,/Secure; HttpOnly; SameSite=Strict/);
 return cookie.split(';')[0];
}
const cookie=await login(),page=await request('',cookie),html=await page.text();
assert.match(html,/8675309/);
assert(!html.includes(key)&&!html.includes(env.ADMIN_KEY_HASH));
assert.match(page.headers.get('cache-control'),/no-store/);
new Function(html.split('<script nonce="')[1].split('">').slice(1).join('">').split('</script>')[0]);
assert.equal((await request('/logout',cookie,'x','https://elsewhere.example')).status,403);
assert.equal((await request('/logout',cookie,'x')).status,303);
await denied(await request('',cookie));
const second=await login();
sql.exec('UPDATE admin_sessions SET expires=0');
await denied(await request('',second));
console.log('PASS private analytics, failed and valid login, origin, no-store, cookie flags, logout and expiry.');
