// Build embeds the engine, QR encoder and client documents above this handler.
const pack=data=>JSON.stringify(data,(_,v)=>v instanceof Map?{mapEntries:[...v]}:v instanceof Set?{setEntries:[...v]}:v);
const unpack=data=>JSON.parse(data,(_,v)=>v?.mapEntries?new Map(v.mapEntries):v?.setEntries?new Set(v.setEntries):v);
function reply(body,type='application/json',status=200,publicPage=false){
 return new Response(typeof body==='string'?body:JSON.stringify(body),{status,headers:{...(publicPage?{}:{'X-Robots-Tag':'noindex, nofollow'}),'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
}
const dayUTC=()=>new Date(Date.now()).toISOString().slice(0,10);
async function historyProfile(key){
 if(typeof key!=='string'||!(/^[a-f0-9]{32}$/).test(key))return null;
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
// D1 batches commit together. A losing room or history revision must not
// reserve questions or increment usage, even if another writer won that rev.
async function saveRoom(DB,code,rev,data,update,historyRev){
 const shared=!!(data.profile&&update.historyChanged);
 const track=Object.keys(update.usage).length>0;
 const guard=shared?' AND COALESCE((SELECT rev FROM host_history WHERE profile=?),0)=?':'';
 if(track||shared)data.commitId=secret();
 const steps=[DB.prepare('UPDATE rooms SET data=?,rev=rev+1 WHERE code=? AND rev=?'+guard)
   .bind(pack(data),code,rev,...(shared?[data.profile,historyRev]:[]))];
 if(!shared&&!track)return steps[0].run();
 const won=" WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND rev=? AND json_extract(data,'$.commitId')=?)";
 const check=[code,rev+1,data.commitId];
 if(shared)steps.push(DB.prepare('INSERT INTO host_history(profile,rev,queues) SELECT ?,?,?'+won+
   ' ON CONFLICT(profile) DO UPDATE SET rev=excluded.rev,queues=excluded.queues')
   .bind(data.profile,historyRev+1,pack(data.histories),...check));
 if(track){
   const {started=0,played=0,completed=0,joins=0,questions=0,answers=0}=update.usage;
   steps.push(DB.prepare('INSERT INTO daily_usage(day_utc,rounds_started,games_played,full_rounds,player_joins,questions_opened,answers) SELECT ?,?,?,?,?,?,?'+won+
    ' ON CONFLICT(day_utc) DO UPDATE SET rounds_started=rounds_started+excluded.rounds_started,games_played=games_played+excluded.games_played,'+
    'full_rounds=full_rounds+excluded.full_rounds,player_joins=player_joins+excluded.player_joins,questions_opened=questions_opened+excluded.questions_opened,answers=answers+excluded.answers')
    .bind(dayUTC(),started,played,completed,joins,questions,answers,...check));
 }
 return (await DB.batch(steps))[0];
}
const fail=(status,error)=>reply({error},undefined,status);
export default {async fetch(req,env){
 const {DB}=env;
 const {pathname:path,origin}=new URL(req.url);
 if(origin.startsWith('http://') && new URL(req.url).hostname.endsWith('.workers.dev')){
  return Response.redirect(req.url.replace(/^http:/,'https:'),308);
 }
 if(path==='/admin'||path.startsWith('/admin/'))return adminPage(req,env,path,origin);
 const root=origin+'/';
 if(req.method==='GET'||req.method==='HEAD'){
  const page=(text,type)=>reply(req.method==='HEAD'?'':text,type,200,true);
  if(path==='/')return page(home.replaceAll('__PUBLIC_ROOT__',root),'text/html');
  if(path==='/icon.svg'||path==='/favicon.ico')return page(icon,'image/svg+xml');
  if(path==='/robots.txt')return page('User-agent: *\nAllow: /\nSitemap: '+root+'sitemap.xml\n','text/plain');
  if(path==='/sitemap.xml')return page('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+root+'</loc></url></urlset>','application/xml');
 }
 const auth=(req.headers.get('Authorization')||'').replace(/^Bearer /,'');
 const post=req.method==='POST';
 if(!post&&req.method!=='GET')return fail(405,'Method unavailable.');
 if(!post){

  if(path==='/soundtrack.js')return reply(soundtrack,'application/javascript');
  if(path==='/music.json')return reply([]);
 }
 let body;
 if(post){
  if(req.headers.get('Origin')&&req.headers.get('Origin')!==origin)return fail(403,'Invalid origin.');
  if(!req.headers.get('Content-Type')?.startsWith('application/json'))return fail(415,'JSON required.');
  const limit=/^\/host\/[A-Z2-9]{8}$/.test(path)?196608:2048;
  if(Number(req.headers.get('Content-Length'))>limit)return fail(413,'Too large.');
  try{const text=await req.text();if(text.length>limit)throw Error();body=JSON.parse(text);if(!body||typeof body!=='object'||Array.isArray(body))throw Error()}catch{return fail(400,'Invalid request.')}
  if(path==='/rooms'){
   const key=secret(),alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
   const code=Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>alphabet[x%32]).join('');
   const data={hostKey:key,profile:await historyProfile(body.historyKey),theme:themes.some(t=>t.id===body.theme)?body.theme:"paper",players:new Map(),tokens:new Map(),histories:new Map(),serial:0};
   if(data.profile){
     const saved=await DB.prepare('SELECT queues FROM host_history WHERE profile=?').bind(data.profile).first();
     if(saved)data.histories=unpack(saved.queues);
   }
   run(data,origin,code,'/state',key);
   await DB.batch([DB.prepare('DELETE FROM rooms WHERE expires <= ?').bind(Date.now()),DB.prepare('INSERT INTO rooms VALUES(?,?,0,?)').bind(code,Date.now()+86400000,pack(data)),
     DB.prepare('INSERT INTO daily_usage(day_utc,rooms_created) VALUES(?,1) ON CONFLICT(day_utc) DO UPDATE SET rooms_created=rooms_created+1').bind(dayUTC())]);
   return reply({key,code});
  }
 }
 const match=path.match(/^\/(host|screen|p|state|qr\.svg|host-qr\.svg)\/([A-Z2-9]{8})(\/(?:join|avatar|vote|select|state))?$/);
 if(!match)return fail(404,'Unknown room.');
 const [,page,code,op]=match;
 if(!post&&!op&&['host','screen','p'].includes(page))return reply(html,'text/html');
 if(!post&&!op&&page==='qr.svg')return reply(qrSvg(origin+'/p/'+code),'image/svg+xml');
 if(post?!(page==='host'&&!op||page==='p'&&op&&op!=='/state'):!(page==='p'&&op==='/state'||!op&&['state','host-qr.svg'].includes(page)))return fail(404,'Unknown action.');
 for(let attempt=0;attempt<14;attempt++){
  const row=await DB.prepare('SELECT rev,data FROM rooms WHERE code=? AND expires>?').bind(code,Date.now()).first();
  if(!row)return fail(404,'Room unavailable.');
  const data=unpack(row.data);
  if((page==='host'||page==='host-qr.svg')&&data.hostKey!==auth)return fail(403,'Private host link required.');
  if(page==='host-qr.svg')return reply(qrSvg(origin+'/host/'+code+'#'+auth),'image/svg+xml');
  let historyRev=0;
  if(data.profile&&data.hostKey===auth){
   const history=await DB.prepare('SELECT rev,queues FROM host_history WHERE profile=?').bind(data.profile).first();
   if(history){data.histories=unpack(history.queues);historyRev=history.rev}
  }
  let update;
  try{update=run(data,origin,code,page==='host'?'/host':path,auth,body)}catch(e){return fail(400,e.message)}
  if(update.result.error)return fail(409,update.result.error);
  if(!update.write)return reply(update.result);
  const saved=await saveRoom(DB,code,row.rev,data,update,historyRev);
  if(saved.meta.changes)return reply(update.result);
  await new Promise(resolve=>setTimeout(resolve,Math.random()*Math.min(500,10*2**attempt)));
 }
 return fail(503,'Room busy. Please try again.');
}};
