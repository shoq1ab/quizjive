// Shared validation. Rebuild only the allowed fields before storing a game.
const difficulties=['easy','medium','hard','mixed'];
function validateGame(value,catalog,requireFresh=false){
 const clean=(v,n,label,optional=false)=>{
  if(typeof v!=='string'||v.trim().length>n||(!optional&&!v.trim()))throw Error(label+' needs '+(optional?'0':'1')+'–'+n+' characters.');
  return v.trim();
 };
 const title=clean(value?.title,42,'Game title');
 const seconds=value.seconds;
 const difficulty=value.difficulty??'mixed';
 if(!difficulties.includes(difficulty))throw Error('Choose a difficulty.');
 if(![15,30,45,60].includes(seconds))throw Error('Select a voting time.');
 if(!Array.isArray(value.topics)||!value.topics.length||value.topics.length>8)throw Error('Add up to 8 categories.');
 const names=new Set(),prompts=new Set();
 const topics=value.topics.map((t,i)=>{
  const bank=t?.id!==undefined?catalog.find(c=>c.id===t.id):null;
  if(t?.id!==undefined&&(!bank||requireFresh&&!(bank.levels?.[difficulty]??bank.left)))throw Error('Choose another difficulty, replace used topics or reset question history.');
  const name=bank?.name??clean(t?.name,30,'Category '+(i+1));
  const key=name.toLowerCase();
  if(names.has(key))throw Error('Use different category names.');
  names.add(key);
  if(bank)return {id:bank.id};
  if(!Array.isArray(t.questions)||!t.questions.length||t.questions.length>4)throw Error('Add 1–4 questions to '+name+'.');
  return {name,questions:t.questions.map((q,j)=>{
   const label=name+' · Question '+(j+1);
   const prompt=clean(q?.prompt,180,label);
   if(prompts.has(prompt.toLowerCase()))throw Error(label+' repeats another question.');
   prompts.add(prompt.toLowerCase());
   if(!Array.isArray(q.answers)||q.answers.length!==4)throw Error(label+' needs four answers.');
   const answers=q.answers.map(a=>clean(a,72,label+' answers'));
   if(new Set(answers.map(x=>x.toLowerCase())).size!==4)throw Error(label+' needs four different answers.');
   if(!Number.isInteger(q.correct)||q.correct<0||q.correct>3)throw Error('Mark the correct answer for '+label+'.');
   const urdu=Array.from({length:5},(_,k)=>clean(q.urdu?.[k]??'',k?72:180,label+' Urdu',true));
   return {prompt,answers,correct:q.correct,urdu};
  })};
 });
 return {title,seconds,topics,difficulty};
}
