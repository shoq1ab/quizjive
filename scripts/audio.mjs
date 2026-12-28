import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const folder='worker/';
let context, tick;
const oscillators=[];
class AudioContext {
  currentTime=0;
  state='suspended';
  destination={};
  constructor(){context=this;}
  async resume(){this.state='running';}
  sampleRate=44100;
  createBuffer(){return {getChannelData:()=>new Float32Array(1024)}}
  createBufferSource(){return {connect:node=>node,start(){},stop(){}}}
  createBiquadFilter(){return {frequency:{},connect:node=>node}}
  createGain(){
    return {connect(next){return next;},disconnect(){this.disconnected=true;},
      gain:{value:0,linearRampToValueAtTime(){},setValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){}}};
  }
  createOscillator(){
    const osc={frequency:{value:0,setValueAtTime(v){this.value=v},exponentialRampToValueAtTime(v){this.value=v}},connect(next){return next;},
      start(time){this.started=time;},stop(time){this.stopped=time;}};
    oscillators.push(osc);
    return osc;
  }
}
const engine=runInNewContext(readFileSync(folder+'soundtrack.js','utf8')+'\ncreateSoundtrack();',{
  window:{AudioContext},setInterval(fn){tick=fn;return 1;},clearInterval(){tick=null;},setTimeout(fn){fn();}
});
assert.equal(context,undefined);
engine.cue('launch');
assert.equal(oscillators.length,0);
assert.equal(await engine.enable(),true);
assert.ok(tick&&oscillators.length>5);
for(let i=0;i<500;i++){context.currentTime+=.16;tick()}
for(const style of ['arcade','cinema','island','lounge']){
 const before=oscillators.length;
 engine.setStyle(style);
 for(let i=0;i<120;i++){context.currentTime+=.16;tick()}
 assert(oscillators.length>before);
}
engine.setStyle('auto','orbit');
const lobbyLength=oscillators.length;
engine.setScene('quiet');
context.currentTime+=1;
tick();
assert.equal(oscillators.length,lobbyLength);
engine.setScene('voting');
assert.ok(oscillators.length>lobbyLength);
for(let i=0;i<500;i++){context.currentTime+=.16;tick()}
let previous=oscillators.length;
for(const name of ['launch','final','winner']){
  engine.cue(name);
  assert.ok(oscillators.length>previous);
  previous=oscillators.length;
}
for(const o of oscillators){
  assert.ok(o.frequency.value>0&&Number.isFinite(o.frequency.value));
  assert.ok(o.stopped>o.started);
}
engine.mute();
assert.equal(tick,null);
assert.equal(await engine.unlockEffects(),true);
for(const [name,count] of [['pick',2],['reveal',6],['correct',8]]){
 const n=oscillators.length;
 engine.effect(name);
 assert.equal(oscillators.length-n,count);
}
const roll=oscillators.length;
engine.effect('drumroll');
const hits=oscillators.slice(roll);
assert(hits.length>30);
assert(hits.at(-1).started-hits[0].started>2.1);
assert(hits[1].started-hits[0].started>hits.at(-1).started-hits.at(-2).started);
engine.effect('crash');
engine.setEffects(false);
previous=oscillators.length;
engine.effect('drumroll');engine.effect('pick');engine.effect('reveal');engine.effect('correct');
assert.equal(oscillators.length,previous);
engine.setEffects(true);
engine.cue('launch');
assert.equal(oscillators.length,previous);
assert.equal(await engine.enable(),true);
assert.ok(oscillators.length>previous);
engine.mute();
if(engine.test){
  const beforeTest=oscillators.length;
  engine.setVolume(.5);
  assert.equal(await engine.test(),true);
  assert.equal(oscillators.length,beforeTest+8);
  assert.equal(tick,null,'Sound check must work without enabling the soundtrack');
}
console.log('PASS: audio waits for activation, schedules loops and cues, pauses for reading, and resumes after mute.');
