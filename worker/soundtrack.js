function createSoundtrack() {
  // Four eight-bar variations. Notes index the current voicing, rests are -1.
  const chords=[
    [50,57,61,66,69,73,76],[49,57,64,69,71,76,81],
    [47,54,62,66,69,74,78],[43,50,59,62,66,69,74],
    [42,49,57,61,64,69,73],[47,54,62,66,69,74,78],
    [40,47,55,62,66,71,74],[45,52,59,61,64,71,76]
  ];
  const tracks={
    lobby:{level:.94,phrases:[
      [3,-1,4,5,-1,4,-1,2],[-1,3,4,-1,5,-1,3,-1],
      [5,-1,-1,4,3,-1,2,3],[4,-1,3,-1,-1,2,-1,-1],
      [-1,4,5,6,-1,5,4,-1],[3,4,-1,5,-1,6,-1,-1],
      [5,-1,4,3,-1,2,3,-1],[4,-1,-1,3,2,-1,-1,-1]]},
    voting:{level:.65,phrases:[
      [2,-1,-1,3,-1,4,-1,3],[-1,2,-1,3,4,-1,2,-1],
      [3,-1,4,-1,-1,3,2,-1],[2,-1,3,-1,4,-1,-1,-1]]}
  };
  const cues = {
    launch: [[0,62],[.13,69],[.26,73],[.39,76],[.56,81],[.56,66],[.56,74]],
    final: [[0,76],[.15,81],[.30,83]],

    winner: [[0,62],[.16,66],[.32,69],[.48,74],[.64,78],[.8,81],[1.04,83],[1.22,81],
      [1.42,86],[1.42,81],[1.42,78],[1.42,74],[1.42,50],[1.78,90],[2,93]]
  };
  let context, master, bed, effects, feedback, timer;
  let effectsOn=true;
  let enabled=false, scene='lobby', next=0, step=0;
  let volume=.75;
  // Recordings, in board order. The voting and winner recordings are shared by all boards.
  const boardSlots=['discovery','culture','pakistan','pakistani-dramas'];
  const clips=new Map();
  let recordings=new Set(), board=0, playing=null;
  if (typeof fetch==='function') fetch('/music.json').then(reply=>reply.json()).then(slots=>{
    recordings=new Set(slots);
    if (enabled&&recordings.size) startScene();
  }).catch(()=>{});
  const level=()=>.88*volume;
  const hz=note=>440*Math.pow(2,(note-69)/12);

  function tone(channel, note, start, duration, volume, wave='sine', attack=.018) {
    const source=context.createOscillator();
    const envelope=context.createGain();
    source.type=wave;
    source.frequency.value=hz(note);
    envelope.gain.setValueAtTime(.0001,start);
    envelope.gain.exponentialRampToValueAtTime(volume,start+attack);
    envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
    source.connect(envelope).connect(channel);
    source.start(start);
    source.stop(start+duration+.02);
  }

  function clipFor(name) {
    const own=boardSlots[board];
    if (name==='voting'&&recordings.has('voting')) return 'voting';
    return (name==='lobby'||name==='voting')&&recordings.has(own)?own:null;
  }
  function audioFor(slot) {
    if (!clips.has(slot)) {
      const audio=new Audio('/music/'+slot);
      audio.preload='auto';
      audio.loop=slot!=='winner';
      clips.set(slot,{audio});
    }
    return clips.get(slot);
  }
  // Safari lets an element play later only if it first played during a tap or click.
  function unlockClips() {
    for (const slot of recordings) {
      const clip=audioFor(slot);
      if (clip.unlocked) continue;
      clip.unlocked=true;
      clip.audio.muted=true;
      clip.audio.play().catch(()=>{}).then(()=>{
        if (playing!==slot) clip.audio.pause();
        clip.audio.muted=false;
      });
    }
  }
  function stopClip() {
    if (!playing) return;
    const slot=playing, clip=clips.get(slot);
    playing=null;
    clip.gain.gain.setTargetAtTime(0,context.currentTime,.09);
    setTimeout(()=>{if(playing!==slot)clip.audio.pause();},450);
  }
  function playClip(slot) {
    if (playing!==slot) stopClip();
    const clip=audioFor(slot);
    if (!clip.gain) {
      clip.gain=context.createGain();
      clip.gain.gain.value=0;
      context.createMediaElementSource(clip.audio).connect(clip.gain).connect(master);
    }
    playing=slot;
    // Board music carries on where it stopped. Voting and winner music start from the top.
    if (!boardSlots.includes(slot)) clip.audio.currentTime=0;
    clip.audio.muted=false;
    clip.gain.gain.setTargetAtTime(.75,context.currentTime,.12);
    clip.audio.play().catch(()=>{});
  }

  // Each arrangement chooses a tonal center, chord order, groove and lead voicing.
  const mixes={
    lounge:{bpm:98,shift:-2,swing:.035,order:[0,1,2,3,4,2,6,7],lead:[3,-1,4,5,-1,4,2,-1],bass:[0,5],wave:'sine',attack:.015},
    arcade:{bpm:118,shift:3,swing:0,order:[2,3,0,7,2,6,3,7],lead:[2,3,4,-1,5,3,-1,4],bass:[0,3,4,7],wave:'triangle',attack:.006},
    island:{bpm:106,shift:0,swing:.012,order:[0,3,4,7,0,2,6,7],lead:[-1,4,3,-1,5,-1,4,2],bass:[0,3,6],wave:'sine',attack:.005},
    cinema:{bpm:86,shift:-4,swing:0,order:[3,0,2,7,3,4,6,7],lead:[5,-1,-1,4,-1,-1,3,-1],bass:[0,4],wave:'sine',attack:.075}
  };
  const defaults={orbit:'cinema',cinema:'cinema',gold:'cinema',lantern:'cinema',
    volt:'arcade',pixel:'arcade',candy:'arcade',reef:'island',lagoon:'island',sunset:'island'};
  let mix=mixes.lounge,noise;
  const position={lobby:0,voting:0};
  function setStyle(style,theme){
    const selected=mixes[style==='auto'?defaults[theme]:style]||mixes.lounge;
    if(selected===mix)return;
    mix=selected;
    if(enabled&&tracks[scene])startScene();
  }
  function percussion(time,length,level,cutoff,output=bed){
    if(!noise){
      noise=context.createBuffer(1,Math.ceil(context.sampleRate*.25),context.sampleRate);
      const data=noise.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    }
    const src=context.createBufferSource(),filter=context.createBiquadFilter(),env=context.createGain();
    src.buffer=noise;
    filter.type='highpass';filter.frequency.value=cutoff;
    env.gain.setValueAtTime(.0001,time);
    env.gain.linearRampToValueAtTime(level,time+.004);
    env.gain.exponentialRampToValueAtTime(.0001,time+length);
    src.connect(filter).connect(env).connect(output);
    src.start(time);src.stop(time+length+.01);
  }
  function schedule(){
    const track=tracks[scene];
    if(!enabled||!bed||!track)return;
    const now=context.currentTime;
    if(next<now)next=now+.035;
    const voting=scene==='voting',cinematic=mix===mixes.cinema,island=mix===mixes.island;
    const beat=30/(mix.bpm+(voting?14:0)),gain=track.level;
    while(next<now+.48){
      const bar=Math.floor(step/8),pos=step%8,section=Math.floor(bar/8);
      const chord=chords[mix.order[bar%8]].map(note=>note+mix.shift);
      const time=next+(pos%2&&!voting?mix.swing:0);
      const phrase=track.phrases[(bar+section*2)%track.phrases.length];
      const index=(!voting&&bar%2===0?mix.lead:phrase)[pos];
      if(mix.bass.includes(pos)){
        const root=chord[0]+(pos===0?0:pos===4?12:7);
        tone(bed,root,time,beat*3.4,gain*.158,'sine',.012);
        tone(bed,root+12,time,beat*1.6,gain*.045,'triangle',.009);
      }
      if(island?pos===1||pos===5:pos===0||(!voting&&!cinematic&&pos===3)){
        const duration=beat*(cinematic?10:island?2:pos?3:7);
        chord.slice(1,5).forEach((pitch,i)=>{
          tone(bed,pitch,time+i*.012,duration,gain*(pos&&!island ? .032 : .055),'sine',cinematic ? .14 : .024);
        });
      }
      if(index>=0){
        const pitch=chord[index]+(index<4?12:0);
        const sustain=cinematic?4.6:island?1.6:2.6;
        tone(bed,pitch,time,beat*sustain,gain*.098,mix.wave,mix.attack);
        tone(bed,pitch+12,time,beat*1.3,gain*.027,'sine',.009);
        if(island)tone(bed,pitch+19,time,.14,gain*.022,'sine',.004);
        if(!voting)tone(bed,pitch,time+beat*1.5,beat*1.9,gain*.017,'sine',.02);
      }
      if(section===2&&pos%2)tone(bed,chord[2+((pos+bar)%4)],time,beat*1.8,gain*.038);
      if(pos===0||pos===4||(!voting&&bar%2&&pos===7&&!cinematic)){
        const kick=context.createOscillator(),amp=context.createGain();
        kick.frequency.setValueAtTime(126,time);
        kick.frequency.exponentialRampToValueAtTime(50,time+.1);
        amp.gain.setValueAtTime(.135*gain,time);
        amp.gain.exponentialRampToValueAtTime(.0001,time+.26);
        kick.connect(amp).connect(bed);kick.start(time);kick.stop(time+.27);
      }
      if(!cinematic||section===2){
        if(pos===2||pos===6){
          percussion(time,.17,gain*.06,1450);
          tone(bed,55,time,.095,gain*.052,'sine',.004);
        }
        if(pos%2&&section!==3)percussion(time,bar%4===3&&pos===7 ? .155 : .067,gain*.035,6300);
      }
      next+=beat;
      step=(step+1)%256;
      position[scene]=step;
    }
  }

  function startScene() {
    const now=context.currentTime;
    if (bed) {
      const previous=bed;
      previous.gain.setTargetAtTime(.0001,now,.045);
      setTimeout(()=>previous.disconnect(),350);
      bed=null;
    }
    const clip=enabled&&clipFor(scene);
    if (clip) {
      playClip(clip);
      return;
    }
    stopClip();
    if (enabled&&tracks[scene]) {
      bed=context.createGain();
      bed.connect(master);
      next=now+.065;
      step=position[scene];
      schedule();
    }
  }

  async function prepare() {
    try {
      if (!context) {
        const Audio=window.AudioContext||window.webkitAudioContext;
        if (!Audio) return false;
        context=new Audio();
        feedback=context.createGain();
        feedback.gain.value=effectsOn?level():0;
        feedback.connect(context.destination);
        master=context.createGain();
        effects=context.createGain();
        master.gain.value=0;
        effects.connect(master);
        master.connect(context.destination);
      }
      if (context.state!=='running') await context.resume();
      return context.state==='running';
    } catch {
      return false;
    }
  }
  async function enable() {
    unlockClips();
    if (!await prepare()) return false;
    if(enabled)return true;
    enabled=true;
    master.gain.setTargetAtTime(level(),context.currentTime,.04);
    timer=setInterval(schedule,160);
    startScene();
    return true;
  }
  function setVolume(value) {
    if(!Number.isFinite(value))return;
    volume=Math.max(.2,Math.min(1,value));
    if(feedback&&effectsOn)feedback.gain.setTargetAtTime(level(),context.currentTime,.01);
    if(enabled)master.gain.setTargetAtTime(level(),context.currentTime,.04);
  }
  async function test() {
    if(!await prepare())return false;
    const output=context.createGain();
    output.gain.value=level();
    output.connect(context.destination);
    const t=context.currentTime+.025;
    for(const [i,note] of [69,73,76,81].entries()){
      tone(output,note,t+i*.14,.42,.24,'triangle');
      tone(output,note+12,t+i*.14,.28,.05);
    }
    setTimeout(()=>output.disconnect(),1100);
    return true;
  }

  function mute() {
    if (!enabled) return;
    enabled=false;
    clearInterval(timer);
    master.gain.setTargetAtTime(0,context.currentTime,.035);
    startScene();
    const previous=effects;
    effects=context.createGain();
    effects.connect(master);
    previous.disconnect();
  }

  // Independent of the music loop. Unlock synchronously during a local gesture.
  function setEffects(on){
    effectsOn=on;
    if(feedback)feedback.gain.setTargetAtTime(on?level():0,context.currentTime,.008);
  }
  function unlockEffects(){if(effectsOn)return prepare()}
  function effect(name){
    if(!effectsOn||context?.state!=='running')return;
    const t=context.currentTime+.008;
    if(name==='drumroll'){
      // Alternating sticks accelerate and crescendo over the last 2.3 seconds.
      for(let i=0,dt=0;dt<2.28;i++){
        const progress=dt/2.28,velocity=(.064+.19*progress)*(i%2 ? .78 : 1);
        percussion(t+dt,.115,velocity,1100+i%2*240,feedback);
        tone(feedback,i%2?55:54,t+dt,.11,velocity*.69,'sine',.002);
        dt+=.103-.065*progress;
      }
    }else if(name==='crash'){
      percussion(t,.24,.25,2600,feedback);
      tone(feedback,38,t,.51,.32,'sine',.004);
      tone(feedback,50,t,.27,.22,'triangle',.004);
    }else if(name==='place'){
      percussion(t,.12,.15,850,feedback);
      tone(feedback,50,t,.24,.21,'sine',.003);
    }else if(name==='pick'){
      // Same click for every choice, including changes.
      tone(feedback,71,t,.09,.20,'sine',.003);
      tone(feedback,78,t+.035,.12,.105,'triangle',.004);
    }else if(name==='reveal'||name==='correct'){
      for(const [i,pitch] of [62,69,78].entries()){
        tone(feedback,pitch+mix.shift,t+i*.085,.48,.18,'sine',.005);
        tone(feedback,pitch+12+mix.shift,t+i*.085,.18,.032,'triangle',.004);
      }
      if(name==='correct'){
        tone(feedback,81+mix.shift,t+.285,.38,.12);
        tone(feedback,86+mix.shift,t+.39,.52,.12);
      }
    }
  }

  function cue(name) {
    if (!enabled||context.state!=='running'||!cues[name]) return;
    if (name==='launch'&&playing) return;
    if (name==='winner'&&recordings.has('winner')) {
      playClip('winner');
      return;
    }
    const start=context.currentTime+.03;
    for (const [delay,note] of cues[name]) {
      const duration=name==='winner'?.72:.4;
      tone(effects,note+mix.shift,start+delay,duration*1.45,.115,mix.wave,.012);
      tone(effects,note+mix.shift+12,start+delay+.01,duration,.025);
    }
  }

  function setScene(nextScene) {
    if (scene===nextScene) return;
    scene=nextScene;
    if (enabled) startScene();
  }

  function setBoard(index) {
    if (board===index||!boardSlots[index]) return;
    board=index;
    if (enabled) startScene();
  }

  return {enable,mute,cue,setEffects,unlockEffects,effect,setStyle,setScene,setBoard,setVolume,test};
}
