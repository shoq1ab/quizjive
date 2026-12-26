// Keep the original bank IDs stable for saved games and shared history.
const topicPool=(s,group)=>s.catalog.filter(c=>inCollection(c.id,group));
function availableGames(s,group,size,difficulty){
 const counts=topicPool(s,group).map(c=>c.levels[difficulty]);
 return completeBoards(counts,size);
}
function completeBoards(counts,size){
 if(!size)return 0;
 let n=0;
 while(counts.sort((a,b)=>b-a)[size-1]>0){
  for(let i=0;i<size;i++)counts[i]--;
  n++;
 }
 return n;
}
function randomTopics(s,group,size,exclude=[]){
 const pool=topicPool(s,group).filter(c=>c.left&&!exclude.includes(c.id));
 if(pool.length<size)throw Error('Not enough fresh categories. Choose a smaller board, switch difficulty or theme or reset history.');
 // Spread picks across the fullest categories so Quick play can finish more boards.
 for(let i=pool.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];
 }
 // Prefer a random mix if it preserves the maximum number of future boards.
 const capacity=completeBoards(pool.map(c=>c.left),size);
 const remaining=completeBoards(pool.map((c,i)=>c.left-Number(i<size)),size);
 if(remaining<capacity-1)pool.sort((a,b)=>b.left-a.left);
 return pool.slice(0,size).map(c=>c.id);
}
function atLevel(s,difficulty){
 return {...s,catalog:s.catalog.map(c=>({...c,left:c.levels[difficulty]}))};
}
function difficultyPicker(mode,difficulty){
 return '<div class="difficulty"><strong>Difficulty</strong><div role="group" aria-label="Question difficulty">'+
 difficulties.map((d,i)=>'<button type="button" data-'+mode+'="difficulty" data-idx="'+i+'" data-value="'+i+'" aria-pressed="'+(d===difficulty)+'">'+d[0].toUpperCase()+d.slice(1)+'</button>').join('')+
 '</div><small>'+(difficulty==='mixed'?'Easy to hard in every category':'All built-in tiles at one level')+'</small></div>';
}
function optionsPanel(group,size,mode,difficulty=state.difficulty){
 function choice(label,cmd,n,on){
  return '<button type="button" data-'+mode+'="'+cmd+'" data-idx="'+n+'" data-value="'+n+'" aria-pressed="'+on+'">'+label+'</button>';
 }
 return '<div class="board-options"><div class="collection"><strong>Question theme</strong><div role="group" aria-label="Question theme">'+
 collections.map(({label},i)=>choice(label,'bank-mode',i,i===group)).join('')+
 '</div><small>'+count(availableGames(state,group,size,difficulty),'full game')+' left with rotating topics</small></div>'+
 '<div><strong>Categories</strong><div role="group" aria-label="Category count">'+
 [4,5,6,7,8].map(n=>choice(n,'size',n,n===size)).join('')+'</div><small>'+size*4+' built-in questions · 4 per category</small></div>'+difficultyPicker(mode,difficulty)+'</div>';
}
async function changeBoard(name,n){
 if(busy||state.active||state.spec)return;
 const group=name==='bank-mode'?n:state.group;
 const size=name==='size'?n:Math.max(4,state.categories.length);
 const difficulty=name==='difficulty'?difficulties[n]:state.difficulty;
 if(name==='difficulty'&&difficulty===state.difficulty)return;
 const available=atLevel(state,difficulty);
 if(state.prepared&&!confirm('Change this board? Reserved questions will stay used.'))return;
 try{
  const kept=name!=='bank-mode'?(state.custom?.ids||[]).filter(id=>available.catalog.some(c=>c.id===id&&c.left)).slice(0,size):[];
  if(name==='difficulty'&&kept.length<size&&!confirm('Some categories lack fresh questions at this level. Replace them with available topics?'))return;
  const ids=kept.concat(randomTopics(available,group,size-kept.length,kept));
  await action('configure',{ids,seconds:state.seconds,difficulty,group});
 }catch(e){error=e.message;render()}
}
function showGuide(){
 const steps=[
  ['Build your board','Choose a question theme, 4–8 categories and a difficulty. Mixed includes all three levels in each built-in category. Quick play fills your board. Choose topics lets you pick each one. Use Themes to change the colors.','<div class="demo-tiles"><b>4 × 4</b><b>6 × 4</b><b>8 × 4</b></div>'],
  ['Invite your players','Keep the host page private. Open projector on the shared screen. Players scan its QR code or enter the room code at is.gd/quizjive. Check the player count, then select Start round.','<div class="demo-tiles"><b>Host</b><b>Projector</b><b>Phones</b></div>'],
  ['Try picking a tile','You pick first. Tap a practice tile below. In Mixed, higher values bring harder clues. Single levels keep the same difficulty. Tie-breakers use a separate pool. This demo does not use any questions or change scores.','<strong>Practice · World Tour</strong><div class="demo-tiles">'+[100,200,300,400].map(n=>'<button data-demo="'+n+'">'+n+'</button>').join('')+'</div><output>Pick a value to practice.</output>'],
  ['Run the round','Voting opens after 10 seconds. Players can change their vote until it closes. Correct answers earn points. The board returns after 30 seconds and the next picker rotates fairly. Use Scores for standings or End round to finish early.','<div class="demo-tiles"><b>Read</b><b>Vote</b><b>Results</b></div>']
 ];
 const dialog=document.createElement('dialog');
 dialog.id='host-guide';dialog.setAttribute('aria-labelledby','guide-title');
 document.body.append(dialog);
 let i=0;
 function display(){
  const [title,copy,art]=steps[i];
  dialog.innerHTML='<div class="line"><strong>Host tour · '+(i+1)+' of 4</strong><button class="quiet" data-dismiss>Close</button></div>'+
   '<progress max="4" value="'+(i+1)+'"></progress><h2 id="guide-title" tabindex="-1">'+title+'</h2><div class="guide-art">'+art+'</div><p>'+copy+'</p>'+
   '<div class="line">'+(i?'<button class="quiet" data-prev>Back</button>':'<span></span>')+'<button data-next>'+(i===3?'Done':'Next →')+'</button></div>';
  dialog.querySelector('h2').focus();
 }
 dialog.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-dismiss')||b.hasAttribute('data-next')&&i===3)return dialog.close();
  if(b.dataset.demo){
   dialog.querySelector('output').textContent='Each correct player earns '+b.dataset.demo+' points.';
   for(const tile of dialog.querySelectorAll('[data-demo]'))tile.setAttribute('aria-pressed',tile===b);
   return;
  }
  i+=b.hasAttribute('data-prev')?-1:1;display();
 };
 dialog.onclose=()=>dialog.remove();
 display();dialog.showModal();
}
