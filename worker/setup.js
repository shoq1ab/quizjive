// Host-only setup and editor. Draft edits stay on this device until Apply.
let mix;
const badges=['a-rocket','a-planet','a-star','a-astronaut'];
function lobby(s){
 const ready=!!s.questionSet||s.prepared||s.remainingSets>0;
 return header(s)+notice()+'<div class="studio"><section class="desk"><div class="line"><h2>Game setup</h2>'+
 '<div class="studio-actions">'+btn('My games','wizard','','secondary')+btn('Edit game','wizard','edit','edit')+btn('Host tour','guide','','secondary')+'</div>'+'</div>'+(s.spec?'':optionsPanel(s.title==='Pakistan'?1:0,Math.max(4,s.categories.length),'action'))+
 '<div class="line details"><strong>'+esc(s.title)+(s.spec?.topics.some(t=>t.id!==undefined)?' · '+esc(s.difficulty):'')+'</strong><span>'+count(s.total,'question')+' · '+s.seconds+'s voting</span></div>'+
 '<div class="topics">'+s.categories.map((name,i)=>'<button data-action="'+(s.spec?'wizard':'build')+'" data-value="'+(s.spec?'edit':i)+'" class="topic tone'+(i%4)+'" aria-label="Change '+esc(name)+'">'+'<b class="topic-index">'+(i+1)+'</b>'+'<span>'+esc(name)+'</span></button>').join('')+'</div>'+
 '<div class="line launch-row"><div><strong>'+(s.prepared?'Questions ready':ready?'Ready to play':'No full sets left')+'</strong><small>'+questionStatus(s)+'</small></div>'+
 '<div class="launch-buttons">'+(!s.spec?btn('Choose topics','build','','secondary'):'')+(s.remainingSets?btn('New questions','reset',s.board,'secondary'):'')+
 (ready?btn('Start round','start','','go'):s.custom?btn('Edit mix','build'):btn('Replay sets','recycle',s.board))+'</div></div></section>'+
 '<aside class="guest"><div class="line"><span class="live">is.gd/quizjive</span><strong>'+code+'</strong></div>'+
 '<img src="/qr.svg/'+code+'" alt="Scan to join">'+btn('Copy player link','copy-invite','','secondary')+
 '<a target="_blank" rel="noopener" href="'+esc(s.projectorUrl)+'">Open projector</a><div class="line"><strong>'+count(s.playerCount,'player')+'</strong>'+btn('View all','tools','scores','text-btn')+'</div><div class="preview">'+scoreList(s,0,3)+'</div></aside></div>';
}
function openMix(slot){
 const s=state;
 const ids=s.categories.map(n=>s.catalog.find(c=>c.name===n)).filter(c=>c?.left).map(c=>c.id);
 const target=slot!==''?s.catalog.find(c=>c.name===s.categories[Number(slot)]):null;
 mix={ids,difficulty:s.difficulty,group:target?topicGroup(target):Number(s.title==='Pakistan'),seconds:s.seconds,turn:s.boardTurn,slot:target?ids.indexOf(target.id):-1,goal:Math.max(4,s.categories.length)};
 toolPage='mix';toolTrigger='build';renderTools();tools.showModal();
}
function mixView(s){
 s=atLevel(s,mix.difficulty);
 const {ids,group,seconds,slot}=mix;
 const selected=ids.map(id=>s.catalog.find(c=>c.id===id));
 const valid=ids.length>=4&&selected.every(c=>c?.left)&&s.boardTurn===mix.turn;
 const saved=localStorage.getItem('brain-favorite');
 return '<div class="mix"><div class="line"><strong>Categories · '+esc(mix.difficulty)+' · '+ids.length+'/8</strong><div>'+btn('Clear','empty','','text-btn')+btn('Shuffle','shuffle','','text-btn')+'</div></div>'+
 '<div class="slots">'+Array.from({length:Math.max(4,ids.length)},(_,i)=>selected[i]?'<button class="slot tone'+(i%4)+'" data-action="drop" data-value="'+i+'" aria-pressed="'+(slot===i)+'" aria-label="Remove '+esc(selected[i].name)+'">'+esc(selected[i].name)+' ×</button>':'<span>+ Add</span>').join('')+'</div>'+
 '<div class="hint" role="status">'+esc(s.boardTurn!==mix.turn?'Room changed. Close and reopen the builder.':mix.note||(slot>=0?'Choose a replacement for '+selected[slot].name+'.':ids.length===8?'Remove a category above to make space.':'Pick 4–8 categories in the order you want them on the board.'))+'</div>'+
 '<div class="board-tabs">'+s.boards.map(({label},i)=>'<button data-action="group" data-value="'+i+'" aria-pressed="'+(group===i)+'">'+esc(label)+'</button>').join('')+'</div>'+
 '<div class="library">'+topicPool(s,group).map(c=>'<button data-action="topic" data-value="'+c.id+'" aria-pressed="'+ids.includes(c.id)+'" '+(!c.left||ids.length===8&&!ids.includes(c.id)&&slot<0?'disabled':'')+'><span>'+esc(c.name)+'</span><small>'+(ids.includes(c.id)?'✓ Selected':c.left?count(c.left,'set')+' left':'Used up')+'</small></button>').join('')+'</div>'+
 '<div class="line timing"><strong>Voting time</strong><div>'+[15,30,45,60].map(t=>'<button data-action="seconds" data-value="'+t+'" aria-pressed="'+(seconds===t)+'">'+t+'s</button>').join('')+'</div></div>'+
 '<div class="line apply"><div>'+btn('Save favorite','save-mix','','text-btn')+(saved?btn('Load favorite','load-mix','','text-btn'):'')+'</div><button data-action="apply-mix" '+(!valid||busy?'disabled':'')+'>Apply · '+ids.length*4+' questions</button></div>'+notice()+'</div>';
}
async function mixAction(name,v){
 if(name==='build'){openMix(v);return}
 const n=Number(v),m=mix;
 m.note='';
 if(name==='group'&&m.group!==n){m.group=n;m.ids=[];m.slot=-1;m.note='Pick categories or shuffle this theme.'}
 if(name==='seconds')m.seconds=n;
 if(name==='empty'){m.ids=[];m.slot=-1}
 if(name==='drop'){m.ids.splice(n,1);m.slot=-1}
 if(name==='topic'){
   if(m.ids.includes(n))m.ids=m.ids.filter(id=>id!==n);
   else if(m.slot>=0)m.ids[m.slot]=n;
   else if(m.ids.length<8)m.ids.push(n);
   m.slot=-1;
 }
 if(name==='shuffle'){
   const pool=topicPool(atLevel(state,m.difficulty),m.group).filter(c=>c.left);const target=m.ids.length>=4?m.ids.length:m.goal;
   m.ids=[];
   while(m.ids.length<target&&pool.length)m.ids.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0].id);
   m.slot=-1;
 }
 if(name==='save-mix'){
   if(m.ids.length<4)m.note='Select at least four categories first.';
   else{localStorage.setItem('brain-favorite',JSON.stringify({ids:m.ids,seconds:m.seconds,difficulty:m.difficulty}));m.note='Favorite saved on this device.'}
 }
 if(name==='load-mix'){
   const f=JSON.parse(localStorage.getItem('brain-favorite'));
   m.difficulty=difficulties.includes(f.difficulty)?f.difficulty:'mixed';
   const available=atLevel(state,m.difficulty);
   m.ids=f.ids.filter(id=>available.catalog.some(c=>c.id===id&&c.left));
   m.group=Number(m.ids.length>0&&m.ids.every(id=>id>=20&&id<40));m.seconds=f.seconds;m.slot=-1;
   m.note=m.ids.length===f.ids.length?'Favorite loaded.':'Used categories were left out. Pick replacements.';
 }
 if(name==='apply-mix'){
   if(m.turn!==state.boardTurn||busy)return;
   if((state.finished||state.prepared)&&!confirm('Replace this round? Scores will reset and reserved questions will stay used.'))return;
   await action('configure',{ids:m.ids,seconds:m.seconds,difficulty:m.difficulty});
   if(!error)tools.close();
 }
 renderTools();
}
