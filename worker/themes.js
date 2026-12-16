const themePicker=(()=>{
  const dialog=document.getElementById('themes'),key='quizjive-theme';
  let active='paper',draft,saving=false;
  const paint=id=>document.documentElement.dataset.theme=id;
  function sync(id){
    active=themes.some(t=>t.id===id)?id:'paper';
    if(!dialog.open)paint(active);
  }
  function init(save){
    if(!save){try{sync(localStorage.getItem(key))}catch{sync('paper')}}
    const cards=themes.map(({id,name,mark})=>
      '<button type="button" data-choice="'+id+'" data-theme="'+id+'">'+
      '<span class="mini" aria-hidden="true"><em>'+mark+'</em><b>100</b><b>200</b><b>300</b></span>'+
      '<strong>'+name+'</strong></button>').join('');
    dialog.innerHTML='<h2 id="theme-title">Choose a theme</h2><p>'+
      (save?'Preview here, then apply to all players and the big screen.':'Choose a look for this page and the rooms you host.')+
      '</p><div class="swatches">'+cards+'</div><div role="alert"></div>'+
      '<div class="theme-actions"><button class="quiet">Cancel</button><button id="theme-apply">'+(save?'Apply to room':'Use theme')+'</button></div>';
    const choices=[...dialog.querySelectorAll('[data-choice]')],alert=dialog.querySelector('[role=alert]');
    function preview(id){
      draft=id;
      alert.textContent='';
      paint(id);
      for(const card of choices)card.setAttribute('aria-pressed',String(card.dataset.choice===id));
    }
    document.addEventListener('click',e=>{
      if(!e.target.closest('[data-themes]'))return;
      preview(active);
      dialog.showModal();
      choices.find(c=>c.dataset.choice===active).focus();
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
  return {init,sync,current:()=>active};
})();
