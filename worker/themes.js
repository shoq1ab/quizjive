const themePicker=(()=>{
  const dialog=document.getElementById('themes'),key='quizjive-theme';
  let active='paper',draft,saving=false;
  const art={
    orbit:'<circle cx="32" cy="32" r="20" fill="#a197ff"/><path d="M15 22q22 15 36 6M14 34q16 13 34 9" stroke="#e1d6ff" stroke-width="5" fill="none"/><ellipse cx="32" cy="32" rx="30" ry="8" transform="rotate(-28 32 32)" fill="none" stroke="#ffdc84" stroke-width="4"/>',
    bloom:Array.from({length:5},(_,i)=>'<path transform="rotate('+72*i+' 32 32)" d="M32 34Q10 12 27 3L32 8L37 3Q54 12 32 34" fill="#ff8fa9" stroke="#c94068" stroke-width="1.5"/>').join('')+'<circle cx="32" cy="32" r="6" fill="#ffdf75"/>',
    reef:'<path fill="#ff9855" d="M20 31 2 16Q8 32 2 48L20 36Q39 56 62 32Q40 7 20 31"/><path d="M30 23Q25 32 30 42M40 22Q35 32 40 43" fill="none" stroke="#fff6d4" stroke-width="5"/><circle cx="51" cy="30" r="3" fill="#122b40"/>',
    lantern:'<path d="M32 2v10m0 39v12" stroke="#ffcd64" stroke-width="3"/><path d="M14 20 32 7l18 13-5 28-13 8-13-8z" fill="#ff9756" stroke="#ffdc74" stroke-width="3"/><path d="M26 22h12l-1 22H27z" fill="#fff7ac"/><path d="M12 20h40M16 47h32" stroke="#ffe585" stroke-width="4"/>',
    frost:Array.from({length:6},(_,i)=>'<path d="M32 32V3M22 11l10 9 10-9" transform="rotate('+60*i+' 32 32)" stroke="#459fc7" stroke-linecap="round" stroke-width="4" fill="none"/>').join(''),
    volt:'<path d="M36 3 8 36h18l-5 25 34-37H36L44 3Z" stroke="#a2ffcf" fill="#e9ff70" stroke-width="3" stroke-linejoin="round"/>'
  };
  const emblem=id=>art[id]?'<svg aria-hidden="true" viewBox="0 0 64 64">'+art[id]+'</svg>':'';
  const scenes=['.sky','.opening'].map(s=>document.querySelector(s)).filter(Boolean);
  if(!scenes.length)scenes.push(document.body);
  const layers=scenes.map(scene=>{
    const layer=document.createElement('div');
    layer.className='theme-scenery';layer.setAttribute('aria-hidden','true');
    scene.prepend(layer);
    return layer;
  });
  function paint(id){
    if(document.documentElement.dataset.theme===id&&layers[0].dataset.painted===id)return;
    document.documentElement.dataset.theme=id;
    const mark=emblem(id);
    const sprites=mark?Array.from({length:14},(_,i)=>{
      const x=(i*37+5)%99,y=(i*29+7)%97;
      return '<i style="--x:'+x+'%;--y:'+y+'%;--scale:'+(0.38+i%4*.18)+';--period:'+(15+i%5*3)+'s;--offset:-'+(i*7.7%21)+'s">'+mark+'</i>';
    }).join(''):'';
    for(const layer of layers){layer.dataset.painted=id;layer.innerHTML=sprites}
  }
  function sync(id){
    active=themes.some(t=>t.id===id)?id:'paper';
    if(!dialog.open)paint(active);
  }
  function init(save){
    if(!save)document.documentElement.classList.toggle('motion-paused',localStorage.getItem('brain-no-motion')==='yes');
    if(!save){try{sync(localStorage.getItem(key))}catch{sync('paper')}}
    const cards=themes.map(({id,name,mark})=>
      '<button type="button" data-choice="'+id+'" data-theme="'+id+'">'+
      '<span class="mini" aria-hidden="true"><em>'+(emblem(id)||mark)+'</em><b>100</b><b>200</b><b>300</b></span>'+
      '<strong>'+name+'</strong></button>').join('');
    dialog.innerHTML='<h2 id="theme-title">Choose a theme</h2><p>'+
      (save?'Preview here, then apply to all players and the big screen.':'Choose a look for this page and the rooms you host.')+
      '</p><div class="swatches">'+cards+'</div><div role="alert"></div>'+
      '<div class="theme-actions"><button class="motion-switch" type="button"></button><button class="quiet">Cancel</button><button id="theme-apply">'+(save?'Apply to room':'Use theme')+'</button></div>';
    const choices=[...dialog.querySelectorAll('[data-choice]')],alert=dialog.querySelector('[role=alert]');
    const motion=dialog.querySelector('.motion-switch');
    function refreshMotion(){
      motion.hidden=matchMedia('(prefers-reduced-motion: reduce)').matches;
      motion.textContent=document.documentElement.classList.contains('motion-paused')?'Resume motion':'Pause motion';
    }
    motion.onclick=()=>{
      if(save)toggleMotion();
      else{
        const paused=document.documentElement.classList.toggle('motion-paused');
        localStorage.setItem('brain-no-motion',paused?'yes':'no');
      }
      refreshMotion();
    };
    function preview(id){
      draft=id;
      alert.textContent='';
      paint(id);
      for(const card of choices)card.setAttribute('aria-pressed',String(card.dataset.choice===id));
    }
    document.addEventListener('click',e=>{
      if(!e.target.closest('[data-themes]'))return;
      refreshMotion();
      preview(active);
      dialog.showModal();
      const selected=choices.find(c=>c.dataset.choice===active);
      selected.focus({preventScroll:true});
      const grid=dialog.querySelector('.swatches');
      grid.scrollTop=0;
      if(selected.getBoundingClientRect().bottom>grid.getBoundingClientRect().bottom)
        selected.scrollIntoView({block:'nearest'});
    });
    for(const card of choices)card.onclick=()=>preview(card.dataset.choice);
    dialog.oncancel=e=>{if(saving)e.preventDefault()};
    dialog.onclose=()=>paint(active);
    dialog.querySelector('.quiet').onclick=()=>dialog.close();
    dialog.querySelector('#theme-apply').onclick=async()=>{
      saving=true;
      const lock=flag=>dialog.querySelectorAll('button').forEach(b=>b.disabled=flag);
      lock(true);
      try{
        if(save)await save(draft);
        active=draft;
        try{localStorage.setItem(key,active)}catch{}
        dialog.close();
      }catch(e){alert.textContent=e.message}
      finally{saving=false;lock(false)}
    };
  }
  return {init,sync,current:()=>active,emblem:()=>emblem(active)};
})();
