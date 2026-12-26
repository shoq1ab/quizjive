function createSoundtrack() {
  // Four eight-bar variations. Notes index the current voicing, rests are -1.
  const chords=[
    [50,57,61,66,69,73,76],[49,57,64,69,71,76,81],
    [47,54,62,66,69,74,78],[43,50,59,62,66,69,74],
    [42,49,57,61,64,69,73],[47,54,62,66,69,74,78],
    [40,47,55,62,66,71,74],[45,52,59,61,64,71,76]
  ];
  const tracks={
    lobby:{beat:30/106,level:.94,phrases:[
      [3,-1,4,5,-1,4,-1,2],[-1,3,4,-1,5,-1,3,-1],
      [5,-1,-1,4,3,-1,2,3],[4,-1,3,-1,-1,2,-1,-1],
      [-1,4,5,6,-1,5,4,-1],[3,4,-1,5,-1,6,-1,-1],
      [5,-1,4,3,-1,2,3,-1],[4,-1,-1,3,2,-1,-1,-1]]},
    voting:{beat:30/122,level:.65,phrases:[
      [2,-1,-1,3,-1,4,-1,3],[-1,2,-1,3,4,-1,2,-1],
      [3,-1,4,-1,-1,3,2,-1],[2,-1,3,-1,4,-1,-1,-1]]}
  };
  const cues = {
    launch: [[0,62],[.13,69],[.26,73],[.39,76],[.56,81],[.56,66],[.56,74]],
    final: [[0,76],[.15,81],[.30,83]],
    result: [[0,66],[.12,69],[.29,74],[.29,81]],
    winner: [[0,62],[.16,66],[.32,69],[.48,74],[.64,78],[.8,81],[1.04,83],[1.22,81],
      [1.42,86],[1.42,81],[1.42,78],[1.42,74],[1.42,50],[1.78,90],[2,93]]
  };
  let context, master, bed, effects, timer;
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

  function schedule() {
    const track=tracks[scene];
    if (!enabled||!bed||!track) return;
    const now=context.currentTime;
    if (next<now) next=now+.035;
    while (next<now+.52) {
      const bar=Math.floor(step/8),pos=step%8,section=Math.floor(bar/8);
      const chord=chords[bar%8],voting=scene==='voting';
      const beat=track.beat,gain=track.level;
      const time=next+(pos%2 && !voting ? .023 : 0);
      const index=track.phrases[(bar+section*2)%track.phrases.length][pos];
      // Round bass, electric piano chords and a brief high reply on alternating phrases.
      if(pos===0||pos===5){
        tone(bed,chord[0]+(pos===5?7:0),time,beat*(pos?2:4),gain*.17,'triangle',.012);
      }
      if(pos===0||(!voting&&pos===3)){
        for(const pitch of chord.slice(1,5))tone(bed,pitch,time,beat*(pos?3:6),gain*(pos ? .032 : .052),'sine',.055);
      }
      if(index>=0){
        const pitch=chord[index]+(index<4?12:0);
        tone(bed,pitch,time,beat*2.1,gain*.105,'sine',.009);
        tone(bed,pitch+12,time,beat*.78,gain*.025,'triangle',.006);
        if(section%2)tone(bed,pitch,time+beat*1.5,beat*1.1,gain*.019);
      }
      if(section>=2&&pos%2)tone(bed,chord[2+((pos+bar)%4)],time,beat*1.4,gain*.045);
      if(pos===0||pos===4||(!voting&&bar%2&&pos===7)){
        const kick=context.createOscillator(),amp=context.createGain();
        kick.frequency.setValueAtTime(139,time);
        kick.frequency.exponentialRampToValueAtTime(52,time+.085);
        amp.gain.setValueAtTime(.16*gain,time);
        amp.gain.exponentialRampToValueAtTime(.0001,time+.21);
        kick.connect(amp).connect(bed);kick.start(time);kick.stop(time+.22);
      }
      if(pos===2||pos===6)tone(bed,76,time,.068,.05*gain,'triangle',.003);
      if(pos%2&&section!==3)tone(bed,103,time,.039,.012*gain,'sine',.002);
      next+=beat;
      step=(step+1)%256;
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
      step=0;
      schedule();
    }
  }

  async function prepare() {
    try {
      if (!context) {
        const Audio=window.AudioContext||window.webkitAudioContext;
        if (!Audio) return false;
        context=new Audio();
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
      tone(effects,note,start+delay,duration,.14,'triangle');
      tone(effects,note+12,start+delay+.01,duration*.72,.026);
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

  return {enable,mute,cue,setScene,setBoard,setVolume,test};
}
