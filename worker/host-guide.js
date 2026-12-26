// Keep the original bank IDs stable for saved games and shared history.
const topicGroup=c=>Number(c.b===2||c.b===3);
const topicPool=(s,group)=>s.catalog.filter(c=>topicGroup(c)===group);
function randomTopics(s,group,size,exclude=[]){
 const pool=topicPool(s,group).filter(c=>c.left&&!exclude.includes(c.id));
 if(pool.length<size)throw Error('Not enough fresh categories. Choose a smaller board, change the question theme or reset history.');
 return Array.from({length:size},()=>pool.splice(Math.floor(Math.random()*pool.length),1)[0].id);
}
function optionsPanel(group,size,mode){
 function choice(label,cmd,n,on){
  return '<button type="button" data-'+mode+'="'+cmd+'" data-idx="'+n+'" data-value="'+n+'" aria-pressed="'+on+'">'+label+'</button>';
 }
 return '<div class="board-options"><div><strong>Question theme</strong><div role="group" aria-label="Question theme">'+
 ['General','Pakistan'].map((label,i)=>choice(label,'bank-mode',i,i===group)).join('')+
 '</div><small>'+(group?'Pakistan trivia and dramas':'All general topics')+'</small></div>'+
 '<div><strong>Categories</strong><div role="group" aria-label="Category count">'+
 [4,5,6,7,8].map(n=>choice(n,'size',n,n===size)).join('')+'</div><small>'+size*4+' built-in questions · 4 per category</small></div></div>';
}
async function changeBoard(name,n){
 if(busy||state.active||state.spec)return;
 const group=name==='bank-mode'?n:Number(state.title==='Pakistan');
 const size=name==='size'?n:Math.max(4,state.categories.length);
 if(state.prepared&&!confirm('Change this board? Reserved questions will stay used.'))return;
 try{
  const kept=name==='size'?(state.custom?.ids||[]).filter(id=>topicPool(state,group).some(c=>c.id===id&&c.left)).slice(0,size):[];
  const ids=kept.concat(randomTopics(state,group,size-kept.length,kept));
  await action('configure',{ids,seconds:state.seconds});
 }catch(e){error=e.message;render()}
}
function showGuide(){
 const steps=[
  ['Build your board','Choose General or Pakistan and 4–8 categories. Quick play fills your board. Choose topics lets you pick each one. Use Themes to change the colors.','<div class="demo-tiles"><b>4 × 4</b><b>6 × 4</b><b>8 × 4</b></div>'],
  ['Invite your players','Keep the host page private. Open projector on the shared screen. Players scan its QR code or enter the room code at is.gd/quizjive. Check the player count, then select Start round.','<div class="demo-tiles"><b>Host</b><b>Projector</b><b>Phones</b></div>'],
  ['Try picking a tile','You pick first. Tap a practice tile below. Higher values mean harder questions. This demo does not use any questions or change scores.','<strong>Practice · World Tour</strong><div class="demo-tiles">'+[100,200,300,400].map(n=>'<button data-demo="'+n+'">'+n+'</button>').join('')+'</div><output>Pick a value to practice.</output>'],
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
