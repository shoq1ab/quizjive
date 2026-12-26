// A private library on this browser, separate from the temporary live room.
const libraryKey='brain-games-library-v1',draftKey='brain-draft-'+code,visitedKey='brain-studio-'+code;
let editor=null;
const blankQuestion=()=>({prompt:'',answers:['','','',''],correct:-1,urdu:['','','','','']});
const newGame=()=>({title:'',seconds:45,topics:[{name:'',questions:[blankQuestion()]}]});
const loadGames=()=>JSON.parse(localStorage.getItem(libraryKey)||'[]');
const catName=t=>t.name??state.catalog.find(c=>c.id===t.id)?.name??'Unknown category';
const sumQuestions=g=>g.topics.reduce((sum,t)=>sum+(t.questions?.length??4),0);
const control=(cmd,label,i='',style='',disabled=false)=>'<button type="button" data-edit="'+cmd+'" data-idx="'+esc(i)+'" class="'+style+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>';
function field(label,key,value,max,placeholder=''){
 return '<label class="field">'+esc(label)+'<input dir="auto" autocomplete="off" data-field="'+key+'" maxlength="'+max+'" value="'+esc(value)+'" placeholder="'+esc(placeholder)+'"></label>';
}
function beginStudio(mode){
 sessionStorage.setItem(visitedKey,'1');
 const game=mode==='edit'?structuredClone(state.spec||{title:state.title,group:state.group,difficulty:state.difficulty,seconds:state.seconds,topics:state.categories.map(name=>({id:state.catalog.find(c=>c.name===name).id}))}):null;
 editor={difficulty:state.difficulty,step:game?1:0,game,id:null,turn:state.boardTurn,cat:0,q:0,group:state.group,size:Math.max(4,state.categories.length)};
 drawStudio();
}
function checkStudio(){
 if(editor&&(editor.turn!==state.boardTurn||state.active||state.started&&!state.finished)){
   editor=null;last='';error='The room changed. Your draft is saved on this device.';
 }
 if(!editor&&!state.started&&!state.prepared&&!sessionStorage.getItem(visitedKey))beginStudio();
 return !!editor;
}
function keepDraft(){
 if(!editor?.game)return;
 const {game,id}=editor;
 try{localStorage.setItem(draftKey,JSON.stringify({game,id}))}
 catch{warnStudio('Storage full. Export your game to keep a copy.')}
}
function warnStudio(message){
 const box=document.getElementById('studio-alert');
 if(box){box.textContent=message;box.scrollIntoView({block:'nearest'})}
}
function exitStudio(){
 editor=null;last='';render();
}
function openDraft(game,id=null,step=1){
 const bank=game.topics.find(t=>t.id!==undefined);
 Object.assign(editor,{difficulty:game.difficulty??'mixed',game:structuredClone(game),id,step,cat:0,q:0});
 if(bank||game.group!==undefined)editor.group=collectionFor(game.topics.filter(t=>t.id!==undefined).map(t=>t.id),game.group);
 if(game.topics.length>=4)editor.size=game.topics.length;
 keepDraft();drawStudio();
}
function saveGame(copy=false){
 const game=validateGame(editor.game,state.catalog);
 if(copy){game.title=game.title.slice(0,35)+' (copy)';editor.game.title=game.title}
 const list=loadGames(),id=(!copy&&editor.id)||crypto.randomUUID();
 const item={id,game};
 localStorage.setItem(libraryKey,JSON.stringify([item,...list.filter(g=>g.id!==id)]));
 editor.id=id;keepDraft();
}
function startPanel(){
 const list=loadGames();
 return '<h1 tabindex="-1">Set up your game</h1><p>Choose a theme, board size and difficulty. Quick play chooses the categories for you.</p>'+optionsPanel(editor.group,editor.size,'edit',editor.difficulty)+
 '<div class="intro-guide">'+btn('Take the host tour','guide','','secondary')+'<small>Learn the controls in four steps.</small></div>'+
 '<div class="paths">'+control('new','Write my own','','make')+control('bank','Choose topics','','pick')+control('quick','Quick play','','fast')+'</div>'+
 historyPanel(state)+
 (localStorage.getItem(draftKey)?control('resume','Continue draft','','quiet'):'')+
 '<div class="line shelf"><h2>My games ('+list.length+')</h2>'+control('import','Import game','','quiet')+'</div>'+
 '<p>Saved in this browser. Export to move a game to another device. Files include the answer key.</p>'+
 '<input type="file" accept="application/json,.json" hidden id="game-file">'+
 (list.length?list.map(({game},i)=>'<div class="saved"><div><strong>'+esc(game.title)+'</strong><small>'+count(game.topics.length,'category').replace('categorys','categories')+' · '+count(sumQuestions(game),'question')+'</small></div><div>'+
 control('play','Play',i)+control('edit','Edit',i,'quiet')+control('export','Export',i,'quiet')+control('delete','Delete',i,'quiet')+'</div></div>').join(''):'<div class="empty">Your saved games will appear here.</div>');
}
function wSize(){return editor.size||4}
function topicPanel(g){
 const full=g.topics.length>=8;
 return '<h1 tabindex="-1">Build your board</h1><p>Select 4–8 categories. You can combine your own questions with the topic bank.</p>'+
 '<div class="board-options">'+difficultyPicker('edit',editor.difficulty)+'</div>'+
 field('Game title','title',g.title,42,'Friday trivia night')+
 '<div class="editor-cols"><div><div class="line"><h2>Categories · '+g.topics.length+'/8</h2>'+control('add','+ Create','','quiet',full)+'</div>'+
 g.topics.map((t,i)=>'<div class="cat-row"><span class="num">'+(i+1)+'</span>'+(t.questions?field('Category '+(i+1),'name'+i,t.name,30,'Your category'):'<strong>'+esc(catName(t))+'</strong>')+control('remove','Remove',i,'quiet')+'</div>').join('')+
 (!g.topics.length?'<div class="empty">Create your first category or pick a topic.</div>':'')+'</div>'+
 '<div><h2>Topic bank</h2>'+control('fill','Fill to '+wSize()+' categories','','quiet',g.topics.length>=wSize())+'<select aria-label="Topic collection" data-field="group">'+state.boards.map((b,i)=>'<option value="'+i+'" '+(i===editor.group?'selected':'')+'>'+esc(b.label)+'</option>').join('')+'</select>'+
 '<div class="bank-list">'+topicPool(atLevel(state,editor.difficulty),editor.group).map(c=>{
 const chosen=g.topics.some(t=>t.id===c.id);
 return control('stock',(chosen?(c.left?'✓ ':'Replace · '):!c.left?'Used · ':'+ ')+c.name,c.id,chosen?'chosen':'quiet',!chosen&&(full||!c.left));
 }).join('')+'</div></div></div>';
}
function questionPanel(g){
 const {cat,q}=editor,t=g.topics[cat],a=t.questions[q];
 return '<h1 tabindex="-1">Write your questions</h1><p>Add up to four questions per category. Mark the correct answer with the circle.</p>'+
 '<div class="edit-questions"><aside><h2>Your categories</h2>'+g.topics.map((c,i)=>control('category',catName(c)+(c.questions?'':' · Ready'),i,cat===i?'chosen':'quiet',!c.questions)).join('')+'</aside>'+
 '<div class="q-editor"><div class="line q-tabs"><div>'+t.questions.map((_,i)=>control('tab',(i+1)*100+'',i,i===q?'chosen':'quiet')).join('')+'</div>'+control('more','+ Question','','quiet',t.questions.length===4)+'</div>'+
 field('Question for '+(q+1)*100+' points','prompt',a.prompt,180,'Ask something…')+
 '<div class="answers">'+a.answers.map((v,i)=>'<div class="answer-field '+(a.correct===i?'right':'')+'"><input aria-label="Mark '+letter(i)+' correct" type="radio" name="right" value="'+i+'" '+(a.correct===i?'checked':'')+'>'+field('Answer '+letter(i),'answer'+i,v,72)+'</div>').join('')+'</div>'+
 '<details><summary>Urdu translation (optional)</summary>'+a.urdu.map((v,i)=>field(i?'Answer '+letter(i-1):'Question','urdu'+i,v,i?72:180)).join('')+'</details>'+
 (t.questions.length>1?control('cut','Remove this question','','quiet'):'')+'</div></div>';
}
function reviewPanel(g){
 return '<h1 tabindex="-1">'+esc(g.title)+'</h1><p>'+count(sumQuestions(g),'question')+' · '+g.topics.length+' '+(g.topics.length===1?'category':'categories')+' · 100 points per level</p>'+
 (g.topics.some(t=>t.id!==undefined)?'<div class="board-options">'+difficultyPicker('edit',editor.difficulty)+'</div>':'')+
 '<div class="review">'+g.topics.map((t,i)=>'<section><h2>'+esc(catName(t))+'</h2>'+(t.questions?t.questions.map((q,k)=>'<p><b>'+(k+1)*100+'</b> '+esc(q.prompt)+'<small>✓ '+esc(q.answers[q.correct])+'</small></p>').join('')+control('change','Edit questions',i,'quiet'):'<p>Four questions drawn from the bank when you open the lobby.</p>')+'</section>').join('')+'</div>'+
 '<div class="line timer-set"><h2>Voting time</h2><div>'+[15,30,45,60].map(n=>control('time',n+'s',n,n===g.seconds?'chosen':'quiet')).join('')+'</div></div>'+
 '<p>Save for later or open the lobby to invite players. You control when the round starts.</p>';
}
function drawStudio(){
 const {step,game:g,id}=editor;
 const hasOwn=g?.topics.some(t=>t.questions);
 app.innerHTML='<div class="walk"><div class="line walk-top"><b><img alt="" width="38" height="38" src="/icon.svg"> QuizJive</b><!-- THEMES -->'+control('exit',state.finished?'Back to scores':'Go to lobby','','quiet')+'</div>'+
 '<nav aria-label="Game setup">'+['Choose','Categories','Questions','Review'].map((n,i)=>'<span class="'+(step===i?'here':step>i?'done-step':'')+'" '+(step===i?'aria-current="step"':'')+'><b>'+(i<step?'✓':i+1)+'</b>'+n+'</span>').join('')+'</nav>'+
 '<section class="paper">'+(step===0?startPanel():step===1?topicPanel(g):step===2?questionPanel(g):reviewPanel(g))+
 '<div id="studio-alert" role="status"></div></section>'+
 (step?'<footer>'+control('back','Back','','quiet')+'<div>'+(step===3?(id?control('duplicate','Save a copy','','quiet'):'')+control('save',id?'Save changes':'Save game','','quiet')+control('launch','Open lobby'):control('next',step===1&&hasOwn?'Write questions':step===2&&g.topics.some((t,i)=>t.questions&&i>editor.cat)?'Next category':'Review game'))+'</div></footer>':'')+'</div>';
}
function moveStep(n){editor.step=n;drawStudio();app.querySelector('h1')?.focus({preventScroll:true});window.scrollTo(0,0)}
function verifyTopics(g){
 if(!g.title.trim())throw Error('Give your game a title.');
 if(g.topics.length<4&&!editor.id)throw Error('Choose at least four categories.');
 if(g.topics.some(t=>!catName(t).trim()))throw Error('Name each category.');
 if(new Set(g.topics.map(t=>catName(t).trim().toLowerCase())).size!==g.topics.length)throw Error('Give each category a different name.');
}
function checkQuestions(g,only){
 for(const [i,t] of g.topics.entries()){
  if(!t.questions||only!==undefined&&i!==only)continue;
  for(const [j,q] of t.questions.entries()){
   try{validateGame({...g,topics:[{name:t.name,questions:[q]}]},state.catalog)}
   catch(e){editor.cat=i;editor.q=j;drawStudio();throw Error(e.message.replace('Question 1','Question '+(j+1)))}
  }
 }
}
app.addEventListener('input',e=>{
 const k=e.target.dataset.field,v=e.target.value;
 if(!editor||!k)return;
 const g=editor.game;
 if(k==='group'){
   const next=Number(v);
   if(next===editor.group)return;
   const own=g.topics.filter(t=>t.questions);
   if(own.length<g.topics.length&&!confirm('Switch question themes? Selected bank topics will be removed. Your own questions stay.')){e.target.value=editor.group;return}
   if(collections.some(c=>c.title===g.title))g.title=collections[next].title;g.group=next;
   g.topics=own;editor.group=next;keepDraft();drawStudio();return;
 }
 if(k==='title')g.title=v;
 else if(k.startsWith('name'))g.topics[+k.at(-1)].name=v;
 else{
  const q=g.topics[editor.cat].questions[editor.q];
  if(k==='prompt')q.prompt=v;
  else if(k.startsWith('answer'))q.answers[+k.at(-1)]=v;
  else if(k.startsWith('urdu'))q.urdu[+k.at(-1)]=v;
 }
 keepDraft();
});
app.addEventListener('change',async e=>{
 if(!editor)return;
 if(e.target.name==='right'){
   editor.game.topics[editor.cat].questions[editor.q].correct=Number(e.target.value);
   app.querySelectorAll('.answer-field').forEach(el=>el.classList.toggle('right',el.contains(e.target)));keepDraft();
 }
 if(e.target.id==='game-file'&&e.target.files[0]){
   try{
    const file=e.target.files[0];if(file.size>196608)throw Error('File too large.');
    const game=validateGame(JSON.parse(await file.text()),state.catalog);
    openDraft(game,null,3);warnStudio('Imported. Select Save game to keep this copy.');
   }catch(err){warnStudio('Cannot import game. '+err.message)}
 }
});
app.addEventListener('click',async e=>{
 const b=e.target.closest('[data-edit]');
 if(!b||busy||!editor)return;
 const cmd=b.dataset.edit,i=Number(b.dataset.idx),w=editor,g=w.game,t=g?.topics[w.cat];
 try{
  if(cmd==='difficulty'){
    w.difficulty=difficulties[i];
    if(g&&w.step){g.difficulty=w.difficulty;keepDraft()}
    drawStudio();return;
  }
  if(cmd==='bank-mode'||cmd==='size'){w[cmd==='size'?'size':'group']=i;drawStudio();return}
  if(cmd==='quick'||cmd==='exit'&&w.step===0&&!state.finished&&!state.spec&&!state.prepared&&(w.difficulty!==state.difficulty||w.size!==state.categories.length||w.group!==state.group)){
    if(state.prepared||state.finished){if(!confirm('Replace this round? Scores reset and reserved questions stay used.'))return}
    const ids=randomTopics(atLevel(state,w.difficulty),w.group,w.size);
    busy=true;generation++;
    try{update(await request('/host/'+code,{action:'configure',turn:w.turn,value:{ids,group:w.group,seconds:45,difficulty:w.difficulty}}));error='';exitStudio()}
    finally{busy=false}
    return;
  }
  if(cmd==='exit'){exitStudio();return}
  if(cmd==='import'){document.getElementById('game-file').click();return}
  if(cmd==='resume'){const d=JSON.parse(localStorage.getItem(draftKey));openDraft(d.game,d.id);return}
  if(cmd==='new'||cmd==='bank'){const next=newGame();next.difficulty=w.difficulty;next.group=w.group;if(cmd==='bank'){
     next.topics=[];next.title=collections[w.group].title;
   }else next.topics=Array.from({length:w.size},()=>({name:'',questions:[blankQuestion()]}));
   openDraft(next);return}
  if(['play','edit','export','delete'].includes(cmd)){
   const list=loadGames(),item=list[i];
   if(cmd==='delete'){if(confirm('Delete “'+item.game.title+'” from this browser?')){list.splice(i,1);localStorage.setItem(libraryKey,JSON.stringify(list));if(JSON.parse(localStorage.getItem(draftKey)||'null')?.id===item.id)localStorage.removeItem(draftKey);drawStudio()}return}
   if(cmd==='export'){
    const a=document.createElement('a');a.download=item.game.title.replace(/[^a-z0-9 -]/gi,'_')+'.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(item.game,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return
   }
   openDraft(item.game,item.id,cmd==='play'?3:1);return;
  }
  if(cmd==='back'){
    const prev=g.topics.findLastIndex((c,index)=>c.questions&&index<w.cat);
    if(w.step===2&&prev>=0){w.cat=prev;w.q=0;moveStep(2);return}
    if(w.step===3){w.cat=g.topics.findLastIndex(c=>c.questions);w.q=0;moveStep(w.cat<0?1:2);return}
    moveStep(w.step-1);return;
  }
  if(cmd==='next'){
    verifyTopics(g);
    if(w.step===2)checkQuestions(g,w.cat);
    const next=g.topics.findIndex((c,index)=>c.questions&&(w.step===1||index>w.cat));
    if(next>=0){w.cat=next;w.q=0;moveStep(2);return}
    checkQuestions(g);validateGame(g,state.catalog);moveStep(3);return;
  }
  if(cmd==='fill'){
    const ids=randomTopics(atLevel(state,w.difficulty),w.group,w.size-g.topics.length,g.topics.map(c=>c.id));
    g.topics.push(...ids.map(id=>({id})));
  }
  if(cmd==='add'&&g.topics.length<8)g.topics.push({name:'',questions:[blankQuestion()]});
  if(cmd==='remove'){if(g.topics[i].questions&&!confirm('Remove this category and its questions?'))return;g.topics.splice(i,1)}
  if(cmd==='stock'){if(g.topics.some(c=>c.id===i))g.topics=g.topics.filter(c=>c.id!==i);else if(g.topics.length<8)g.topics.push({id:i})}
  if(cmd==='time')g.seconds=i;
  if(cmd==='more'&&t.questions.length<4){t.questions.push(blankQuestion());w.q=t.questions.length-1}
  if(cmd==='cut'&&confirm('Remove this question?')){t.questions.splice(w.q,1);w.q=Math.max(0,w.q-1)}
  if(cmd==='change'||cmd==='category'){w.cat=i;w.q=0;moveStep(2);return}
  if(cmd==='tab')w.q=i;
  if(cmd==='save'||cmd==='duplicate'){saveGame(cmd==='duplicate');drawStudio();warnStudio('Saved to My games in this browser.');return}
  if(cmd==='launch'){
   const game=validateGame(g,state.catalog,true);
   if((state.prepared||state.finished)&&!confirm('Replace the round and reset scores? Reserved questions will remain used.'))return;
   busy=true;generation++;b.disabled=true;b.textContent='Opening…';
   try{update(await request('/host/'+code,{action:'publishGame',turn:w.turn,value:game}));error='';exitStudio()}
   finally{busy=false;b.disabled=false;b.textContent='Open lobby'}
   return;
  }
  keepDraft();drawStudio();
 }catch(err){warnStudio(err.message)}
});
