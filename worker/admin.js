// Only a digest of the random owner key is configured in the Worker.
const adminCookie='__Host-quizjive';
const adminTTL=12*60*60;
async function adminDigest(value){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
async function adminPage(req,{DB,ADMIN_KEY_HASH},path,origin){
 const nonce=secret();
 const headers={
  'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store',
  'X-Robots-Tag':'noindex, nofollow','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'same-origin',
  'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-"+nonce+"'; img-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
 };
 const send=(body,status=200)=>new Response(body,{status,headers});
 if(!['/admin','/admin/','/admin/login','/admin/logout'].includes(path))return send('Not found',404);
 if(!/^[a-f0-9]{64}$/.test(ADMIN_KEY_HASH||''))return send('Dashboard unavailable',503);
 const page=(body,status)=>send(adminLayout.replace('<!-- CONTENT -->',()=>body).replaceAll('__NONCE__',nonce),status);
 const login=(error='',status=200)=>page(adminLogin.replace('<!-- ERROR -->',error),status);
 const redirect=(value,age)=>new Response(null,{status:303,headers:{...headers,Location:'/admin',
   'Set-Cookie':adminCookie+'='+value+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Strict'}});
 const session=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(adminCookie+'='))?.slice(adminCookie.length+1);
 const digest=async token=>adminDigest('session:'+ADMIN_KEY_HASH+':'+token);
 const id=/^[a-f0-9]{64}$/.test(session||'')?await digest(session):null;
 if(req.method==='POST'){
   if(req.headers.get('origin')!==origin)return send('Forbidden',403);
   if(path==='/admin/logout'){
     if(id)await DB.prepare('DELETE FROM admin_sessions WHERE digest=?').bind(id).run();
     return redirect('',0);
   }
   if(path!=='/admin/login'||req.headers.get('content-type')?.split(';')[0]!=='application/x-www-form-urlencoded')return send('Invalid request',400);
   const size=Number(req.headers.get('content-length'));
   if(!size||size>1024)return send('Invalid request',400);
   const key=new URLSearchParams(await req.text()).get('password')?.trim()||'';
   const input=await adminDigest(key);
   let diff=0;
   for(let i=0;i<64;i++)diff|=input.charCodeAt(i)^ADMIN_KEY_HASH.charCodeAt(i);
   if(diff||key.length<32)return login('That key did not match. Try again.',401);
   const token=secret()+secret();
   await DB.batch([
     DB.prepare('DELETE FROM admin_sessions WHERE expires<=? OR digest=?').bind(Date.now(),id||''),
     DB.prepare('INSERT INTO admin_sessions VALUES(?,?)').bind(await digest(token),Date.now()+adminTTL*1000)
   ]);
   return redirect(token,adminTTL);
 }
 if(req.method!=='GET'||!['/admin','/admin/'].includes(path))return send('Method unavailable',405);
 if(!id||!await DB.prepare('SELECT 1 FROM admin_sessions WHERE digest=? AND expires>?').bind(id,Date.now()).first())return login();
 const {results}=await DB.prepare('SELECT day_utc,rooms_created,rounds_started,games_played,full_rounds,player_joins,questions_opened,answers FROM daily_usage ORDER BY day_utc').all();
 return page(adminView.replace('/* DATA */',()=>JSON.stringify({days:results,now:Date.now()}).replaceAll('<','\\u003c')));
}
