// Shared validation. Rebuild only the allowed fields before storing a game.
// These are views of the same question IDs. History follows a clue across collections.
const collections=[
 {label:'General',title:'General trivia'},
 {label:'Pakistan',title:'Pakistan'},
 {label:'World Tour',title:'World Tour',ids:[4,12,13,15,50,51,52,53]},
 {label:'Science Lab',title:'Science Lab',ids:[0,3,14,15,42,60,61,62,63]},
 {label:'Game Night',title:'Game Night',ids:[1,2,10,11,16,17,43,70,71,72,73]},
 {label:'Pop Culture',title:'Pop Culture',ids:[2,10,11,16,17,18,19,73]}
];
function inCollection(id,group){
 return collections[group]?.ids?.includes(id)??(group===Number(id>=20&&id<40));
}
function collectionFor(ids,preferred){
 if(Number.isInteger(preferred)&&collections[preferred]&&ids.every(id=>inCollection(id,preferred)))return preferred;
 return Number(ids.length>0&&ids.every(id=>inCollection(id,1)));
}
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
 return {title,seconds,topics,difficulty,group:collectionFor(topics.flatMap(t=>t.id===undefined?[]:[t.id]),value.group)};
}
