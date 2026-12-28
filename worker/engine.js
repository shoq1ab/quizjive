const secret=()=>crypto.randomUUID().replaceAll("-","");
const randomInt=n=>Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]*n/4294967296);

// Each original category appears four times and each new one twice.
const rotation = [[0,1,3,4],[2,0,1,5],[3,2,4,0],[1,2,5,3],[0,1,2,3]];

const avatarIcons = ['rocket','planet','star','moon','robot','alien','comet','astronaut'];
const avatarColors = ['gold','blue','mint','pink','purple','orange'];
const defaultAvatar = {icon:'rocket',color:'blue'};
function readAvatar(avatar=defaultAvatar) {
  if (!avatarIcons.includes(avatar?.icon) || !avatarColors.includes(avatar?.color)) throw Error('Choose an available avatar and color.');
  return {icon:avatar.icon,color:avatar.color};
}
const readingMs = 10_000;
const votingMs = 45_000;
const finalChangesMs = 8_000;
const resultsMs = 30_000;

const digits = new Intl.NumberFormat('en-US',{maximumFractionDigits:1});

function shuffle(items) {
  const ordered=[...items];
  for(let i=ordered.length-1;i>0;i--) {
    const j=randomInt(i+1);
    [ordered[i],ordered[j]]=[ordered[j],ordered[i]];
  }
  return ordered;
}
function categoryIds(board,index) {
  return boards[board].categories.length===4?[0,1,2,3]:rotation[index%rotation.length];
}
// IDs remain stable as questions are appended to each original tier.
const questionPools=boards.map(board=>board.categories.map(c=>c.tiers.flatMap((tier,t)=>
  tier.map((row,j)=>({id:t*1000+j,row,level:c.levels[t][j]})))));
function newHistory(board) {
  const {categories,tie}=boards[board];
  return {next:0,seen:categories.map(()=>[]),tieOrder:shuffle(tie.map((_,i)=>i))};
}

function publicPlayer(p) {return {name:p.name,score:p.score,avatar:p.avatar};}

function run(data,origin,room,path,auth,body){
const usage={};
let historyChanged=false;
const {players,tokens,histories,hostKey}=data;let {game,serial}=data;
const host=auth===hostKey,ip=origin,adapters=[],playerPath="/p/"+room,base=()=>origin,hostUrl=()=>origin+"/host/"+room+"#"+hostKey;
function historyFor(board){if(!histories.has(board))histories.set(board,newHistory(board));return histories.get(board)}
function saveHistory(board,h){histories.set(board,h)}
// A custom round shares the preset queues. Convert older rooms lazily.
function inventory(b){
  const h=historyFor(b);
  h.used??=boards[b].categories.map((_,i)=>rotation.slice(0,h.next).filter((_,n)=>categoryIds(b,n).includes(i)).length);
  h.tieUsed??=h.next;
  h.tieOrder??=h.orders.at(-1);
  // Recover the exact positions dealt before difficulty selection was introduced.
  h.seen??=boards[b].categories.map((c,i)=>c.tiers.flatMap((_,t)=>
    (h.orders[i*4+t]??[]).slice(0,h.used[i]).map(j=>t*1000+j)));
  // Older host profiles predate additional categories in this board.
  while(h.used.length<boards[b].categories.length)h.used.push(0);
  while(h.seen.length<boards[b].categories.length)h.seen.push([]);
  return h;
}
function buckets(b,i){
  const seen=inventory(b).seen[i],pool={e:[],m:[],h:[]};
  for(const q of questionPools[b][i])if(!seen.includes(q.id))pool[q.level].push(q);
  return pool;
}
function difficultyNow(){return game.custom?.difficulty??game.spec?.difficulty??'mixed'}
function catalog(difficulty=difficultyNow()){
  return boards.flatMap((board,b)=>board.categories.map((c,i)=>{
    const {e,m,h}=buckets(b,i);
    const levels={easy:Math.floor(e.length/4),medium:Math.floor(m.length/4),hard:Math.floor(h.length/4),
      mixed:Math.min(e.length,m.length,h.length,Math.floor((e.length+m.length+h.length)/4))};
    return {id:b*10+i,name:c.name,b,i,left:levels[difficulty],levels};
  }));
}
function plan(b){
  const pref=categoryIds(b,inventory(b).next);
  const available=catalog().filter(c=>c.b===b&&c.left);
  const original=()=>pref.map(i=>available.find(c=>c.i===i)).filter(Boolean);
  const h=inventory(b);
  if(!h.mixed&&original().length===4)return original();
  return available.sort((a,b)=>b.left-a.left||Number(pref.includes(b.i))-Number(pref.includes(a.i))).slice(0,4);
}
function roundsLeft(b){
  const counts=catalog().filter(c=>c.b===b).map(c=>c.left);
  let n=0;
  while(counts.sort((a,b)=>b-a)[3]>0){for(let i=0;i<4;i++)counts[i]--;n++}
  return n;
}
function selected(ids,difficulty){
  const all=catalog(difficulty);
  return ids.map(id=>all.find(c=>c.id===id));
}
function deal(board,custom){
  historyChanged=true;
  const difficulty=custom?.difficulty??'mixed';
  const picks=custom?selected(custom.ids,difficulty):plan(board);
  if(picks.length<(custom?1:4)||picks.some(c=>!c?.left))throw Error('Pick fresh categories to continue.');
  const clues=picks.flatMap(({b,i})=>{
    const h=inventory(b);
    if(custom)h.mixed=true;
    h.used[i]++;
    const pool=buckets(b,i);
    let levels=Array(4).fill(difficulty[0]);
    if(difficulty==='mixed'){
      // Take the fourth clue from the largest pool so future rounds stay balanced.
      const extra=['m','e','h'].sort((a,b)=>pool[b].length-pool[a].length)[0];
      levels=['e','m','h'].flatMap(k=>k===extra?[k,k]:[k]);
    }
    return levels.map(level=>{
      const choices=pool[level];
      const [q]=choices.splice(randomInt(choices.length),1);
      h.seen[i].push(q.id);
      return q.row;
    });
  });
  const source=picks.find(({b})=>inventory(b).tieUsed<boards[b].tie.length)?.b;
  let tie;
  if(source!==undefined){
    const h=inventory(source);
    tie=boards[source].tie[h.tieOrder[h.tieUsed++]];
  }
  return {number:custom?undefined:++inventory(board).next,ids:picks.map(c=>c.i),clues,tie};
}
function compose(spec){
  const ids=spec.topics.filter(t=>t.id!==undefined).map(t=>t.id);
  const stock=ids.length?deal(game.board,{ids,difficulty:spec.difficulty}):null;
  const clues=[],translated=[],names=[],sizes=[];
  let n=0;
  for(const t of spec.topics){
    if(t.id!==undefined){
      names.push(selected([t.id])[0].name);
      sizes.push(4);
      for(let j=0;j<4;j++){clues.push(stock.clues[n++]);translated.push(null)}
    }else{
      names.push(t.name);sizes.push(t.questions.length);
      for(let j=0;j<4;j++){
        const q=t.questions[j];
        if(!q){clues.push(null);translated.push(null);continue}
        const order=[q.correct,...[0,1,2,3].filter(k=>k!==q.correct)];
        clues.push([q.prompt,...order.map(k=>q.answers[k])]);
        translated.push([q.urdu[0],...order.map(k=>q.urdu[k+1])]);
      }
    }
  }
  if(new Set(clues.filter(Boolean).map(c=>c[0].toLowerCase())).size!==sizes.reduce((a,b)=>a+b,0))
    throw Error('A question matches a built-in clue. Change its wording or topic.');
  return {names,sizes,clues,translated,tie:stock?.tie};
}
function currentCategories(){
  if(game.spec)return game.deck.names.map(name=>({name}));
  if(game.custom)return selected(game.custom.ids);
  if(game.deck)return game.deck.ids.map(i=>boards[game.board].categories[i]);
  const choices=plan(game.board);
  return choices.length===4?choices:boards[game.board].categories.slice(0,4);
}
function total(){return game.deck?.sizes?.reduce((n,k)=>n+k,0)??game.deck?.clues.length??currentCategories().length*4}

function reset(board, deck) {
  historyFor(board);
  game = {board, deck,
    started:false, active:null, done:[], chooser:null, boardTurn:++serial,
    finished:false, leaders:[], tiePlayed:false};
  for(const p of players.values()){
    p.score=0;
    p.answers={right:0,wrong:0,skipped:0};
    delete p.place;
  }
}

if(!game){
  reset(0);
  const pool=shuffle(catalog().filter(c=>c.b!==2&&c.b!==3));
  game.custom={ids:pool.sort((a,b)=>Number(!!b.left)-Number(!!a.left)).slice(0,4).map(c=>c.id)};
}
function orderedPlayers() {
  const champions=new Set(game.finished?game.leaders:[]);
  return [...players.values()].sort((a,b)=>Number(champions.has(b.id))-Number(champions.has(a.id))||
    b.score-a.score||a.name.localeCompare(b.name));
}
function ranking(limit=players.size){
  return orderedPlayers().slice(0,limit).map(publicPlayer);
}
function awardPlaces(){
  game.podiumAt=Date.now();
  game.podium=[];
  // Freeze the field on finish. People joining the next lobby cannot change these ranks.
  const ordered=orderedPlayers().filter(p=>game.fieldSize===undefined||p.place);
  game.fieldSize=ordered.length;
  let rank=0;
  for(const [index,p] of ordered.entries()){
    // A zero-point tie-break separates champions from other players on the same score.
    if(!index||ordered[index-1].score!==p.score||index===game.leaders.length){
      rank=index+1;
      if(rank<=3)game.podium.push({rank,players:[]});
    }
    p.place=rank;
    p.answers??={right:0,wrong:0,skipped:0,partial:game.done.length>0};
    if(rank<=3)game.podium.at(-1).players.push(publicPlayer(p));
  }
}
function finish() {
  game.finished=true;
  game.chooser=null;
  const best=Math.max(0,...[...players.values()].map(p=>p.score));
  game.leaders=[...players.values()].filter(p=>p.score===best).map(p=>p.id);
  awardPlaces();
}
function openClue(id) {
  usage.questions=1;
  const categories=currentCategories();
  const category = id===-1 ? 'Tie-break' : categories[Math.floor(id/4)].name;
  const [clue, ...options]=id===-1 ? game.deck.tie : game.deck.clues[id];
  const [clueUr,...optionsUr]=game.deck.translated?.[id]??urdu[clue];
  const order=shuffle(options.map((_,i)=>i));
  game.active={id, turn:++serial, category, clue, clueUr, points:id===-1 ? 0 : 100*(1+id%4),
    choices:order.map(i=>options[i]), choicesUr:order.map(i=>optionsUr[i]),
    correct:order.indexOf(0), eligible:new Set(id===-1 ? game.leaders : players.keys()),
    votes:new Map(), counts:[0,0,0,0], phase:'ready', deadline:Date.now()+readingMs,
    phaseDuration:readingMs, allAnswered:false, earned:0};
  game.chooser=null;
  game.boardTurn=++serial;
}
function openVoting(a) {
  if(a.id!==-1) a.eligible=new Set(players.keys());
  a.phase='voting';
  a.phaseDuration=game.seconds?game.seconds*1000:votingMs;
  a.deadline=Date.now()+a.phaseDuration;
}
function chooseNextPlayer(eligible, correct) {
  const pool=[...eligible].map(id=>players.get(id));
  if(!pool.length) return null;
  const fewest=Math.min(...pool.map(p=>p.pickTurns));
  const due=pool.filter(p=>p.pickTurns===fewest);
  const dueAndCorrect=due.filter(p=>correct.has(p.id));
  const candidates=dueAndCorrect.length?dueAndCorrect:due;
  return candidates[randomInt(candidates.length)].id;
}
function advanceClue() {
  const a=game.active;
  if(!a?.deadline || Date.now()<a.deadline) return;
  if(a.phase==='ready') openVoting(a);
  else if(a.phase==='voting') reveal(a);
  else if(a.phase==='revealed') leaveResults();
}
function reveal(a) {
  const correct=new Set();
  // Count the final ballot only. Spectators and late arrivals were never eligible.
  for(const id of a.eligible){
    const p=players.get(id);
    p.answers??={right:0,wrong:0,skipped:0,partial:game.done.length>0};
    const vote=a.votes.get(id);
    p.answers[vote===undefined?'skipped':vote===a.correct?'right':'wrong']++;
  }
  for (const [id,option] of a.votes) {
    if (option!==a.correct) continue;
    correct.add(id);
    players.get(id).score+=a.points;
  }
  a.phase='revealed';
  a.deadline=Date.now()+resultsMs;
  a.phaseDuration=resultsMs;
  a.earned=correct.size;
  if (a.id===-1) {
    game.tiePlayed=true;
    if(correct.size) game.leaders=[...correct];
  } else {
    game.done.push(a.id);
    if(game.done.length===total()&&game.counted)usage.completed=1;
    if(game.done.length<total()) game.chooser=chooseNextPlayer(a.eligible,correct);
  }
}
function leaveResults() {
  if(game.active.id===-1)awardPlaces();
  game.active=null;
  if(game.chooser) players.get(game.chooser).pickTurns++;
  if(game.done.length===total() && !game.finished) finish();
}
function view(role, ip, adapters, player) {
  const group=game.spec?.group??(game.custom?collectionFor(game.custom.ids,game.custom.group):Number([2,3].includes(game.board)));
  const title=game.spec?.title??collections[group].title;
  const categories=currentCategories();
  const a=game.active;
  const host=role==='host', phone=role==='player';
  const revealed=a?.phase==='revealed';
  const active=a && {id:a.id,turn:a.turn,category:a.category,points:a.points,clue:a.clue,clueUr:a.clueUr,choices:a.choices,choicesUr:a.choicesUr,phase:a.phase,
    voteCount:a.votes.size,eligibleCount:a.eligible.size,deadline:a.deadline,phaseDuration:a.phaseDuration,allAnswered:a.allAnswered,
    ...(revealed ? {correct:a.correct,results:a.counts.map(count=>({count,percent:a.votes.size ? digits.format(count*100/a.votes.size) : '0'})),earned:a.earned} : {})};
  return {theme:data.theme||"paper",sizes:game.deck?.sizes,total:total(),board:game.board,boardTurn:game.boardTurn,started:game.started,finished:game.finished,done:game.done,active,title,
    now:Date.now(),
    categories:categories.map(c=>c.name), playerCount:players.size, chooser:players.get(game.chooser)?.name,
    leaders:game.finished ? game.leaders.map(id=>players.get(id).name) : undefined,
    podium:game.finished&&!a?game.podium:undefined,podiumAt:game.podiumAt,
    winnerProfiles:game.finished ? game.leaders.slice(0,12).map(id=>publicPlayer(players.get(id))) : undefined,
    canTie:!!game.deck?.tie&&game.finished&&!game.tiePlayed&&game.leaders.length>1,
    ...(phone ? {me:player && {...publicPlayer(player),vote:a?.votes.get(player.id),
      results:game.finished&&!a&&player.place?{
        rank:player.place,field:game.fieldSize,...player.answers
      }:undefined,
      eligible:a?.eligible.has(player.id),canPick:game.chooser===player.id}} : {
      standings:ranking(host ? players.size : 8), invite:base(ip)+playerPath
    }),
    ...(host ? {sharedHistory:!!data.profile,
      dealt:boards.reduce((n,_,b)=>n+inventory(b).used.reduce((sum,count)=>sum+4*count,0),0),
      group,boards:collections.map(({label})=>({label})),
      difficulty:difficultyNow(),spec:game.spec,prepared:!!game.deck&&!game.started,catalog:catalog(),custom:game.custom,seconds:game.seconds||45,
      questionSet:game.deck?.number,remainingSets:game.spec?0:game.custom?Math.min(...currentCategories().map(c=>c.left)):roundsLeft(game.board),
      networks:adapters,ip,projectorUrl:base(ip)+'/screen/'+room,remoteHostUrl:hostUrl(ip)} : {})
  };
}
function select(value) {
  if (!game.started || game.finished || game.active || !Number.isInteger(value) ||
      value<0 || !game.deck?.clues[value] || game.done.includes(value)) throw Error('That tile is unavailable.');
  openClue(value);
}
function act({action,value,turn}) {
  if(action==='theme'){
    if(!themes.some(t=>t.id===value))throw Error('Unknown theme.');
    data.theme=value;
    return;
  }
  const a=game.active;

  if(action==='clearHistory'){
    if(turn!==game.boardTurn||a||game.started&&!game.finished||game.deck&&!game.started)
      throw Error('Reset history between rounds, before preparing a board.');
    histories.clear();
    historyChanged=true;
    return;
  }
  if(action==='publishGame'){
    if(turn!==game.boardTurn||a||game.started&&!game.finished)throw Error('The board has changed.');
    const spec=validateGame(value,catalog(),true);
    const deck=compose(spec);
    const id=spec.topics.find(t=>t.id!==undefined)?.id??0;
    reset(Math.floor(id/10),deck);
    Object.assign(game,{spec,seconds:spec.seconds});return;
  }
  if(action==='configure'){
    if(turn!==game.boardTurn||a||game.started&&!game.finished)throw Error('The board has changed.');
    const {ids,seconds,difficulty='mixed'}=value||{};
    if(!Array.isArray(ids)||ids.length<4||ids.length>8||new Set(ids).size!==ids.length||
       ![15,30,45,60].includes(seconds)||!difficulties.includes(difficulty)||selected(ids,difficulty).some(c=>!c?.left))
      throw Error('Choose 4–8 different categories with unused questions.');
    reset(Math.floor(ids[0]/10));
    game.custom={ids,difficulty,group:collectionFor(ids,value.group)};game.seconds=seconds;return;
  }
  if(action==='reset'||action==='recycle') {
    if(game.spec)throw Error('Choose a game from your library.');
    if(game.custom){
      if(value!==game.board||turn!==game.boardTurn||action==='recycle'||a)throw Error('The board has changed.');
      const {custom,seconds}=game;
      reset(value,deal(value,custom));Object.assign(game,{custom,seconds});return;
    }
    if(value!==game.board||turn!==game.boardTurn)throw Error('The board has changed.');
    if(action==='recycle'){
      if(roundsLeft(value)!==0||game.started&&!game.finished||a||game.deck&&!game.started)
        throw Error('That action is unavailable.');
      saveHistory(value,newHistory(value));
      historyChanged=true;
      reset(value);
    } else reset(value,deal(value));
    return;
  }
  if (action==='switch' && Number.isInteger(value) && boards[value]) {
    if (game.spec||game.custom||value!==game.board) reset(value);
    return;
  }
  if (action==='clear' && !a && (!game.started || game.finished)) {
    const {custom,seconds,spec}=game;
    players.clear();tokens.clear();reset(game.board,game.started?undefined:game.deck);
    Object.assign(game,{custom,seconds,spec:game.deck?spec:undefined});return;
  }
  if (action==='start' && !game.started) {
    if(turn!==game.boardTurn)throw Error('The board has changed.');
    game.deck ??= deal(game.board,game.custom);
    game.boardTurn=++serial;
    game.started=true;usage.started=1;return;
  }
  if (action==='select') {if(turn!==game.boardTurn) throw Error('The board has changed.'); select(value);return;}
  if (action==='finish' && !a && game.started && !game.finished) {finish();return;}
  if (action==='tie' && game.deck?.tie && game.finished && !a && !game.tiePlayed && game.leaders.length>1) {openClue(-1);return;}
  if (a && turn===a.turn) {
    if (action==='open' && a.phase==='ready') {
      openVoting(a);return;
    }
    if (action==='next' && a.phase==='revealed') {
      leaveResults();
      return;
    }
  }
  throw Error('That action is unavailable.');
}

const changed=!!(game.active && game.active.deadline<=Date.now()); if(changed)advanceClue();
function applyAction(){if(!body)return view(path===playerPath+"/state"?"player":host?"host":"screen",ip,adapters,players.get(tokens.get(auth)));
if(path==="/host"){if(!host)throw Error("Private host link required.");act(body);return view("host",ip,adapters)}
    const id=tokens.get(auth);
    const player=players.get(id);
    if (path.endsWith('/join')) {
      if(player) return {...publicPlayer(player),token:auth};
      const name=String(body.name ?? '').trim().replace(/\s+/g,' ');
      if (!name || name.length>28) throw Error('Enter a nickname or team name of 1–28 characters.');
      if (players.size>=250) throw Error('The room limit is 250 players. Join as a team.');
      if ([...players.values()].some(p=>p.name.toLowerCase()===name.toLowerCase())) throw Error('That name is taken. Try another.');
      const token=secret(), newId=secret();
      const profile={id:newId,name,score:0,answers:{right:0,wrong:0,skipped:0},pickTurns:0,avatar:readAvatar(body.avatar)};
      players.set(newId,profile);
      usage.joins=1;
      tokens.set(token,newId);
      return {...publicPlayer(profile),token};
    }
    if (!player) return {error:'Please join again.'};
    if (path.endsWith('/avatar')) {
      player.avatar=readAvatar(body.avatar);
    } else if (path.endsWith('/select')) {
      if (id!==game.chooser || body.turn!==game.boardTurn) return {error:'The board has changed or it is another player’s turn.'};
      select(body.value);
    } else {
      const a=game.active;
      if (!a || body.turn!==a.turn || !a.eligible.has(id)) return {error:'Voting is unavailable for you on this clue.'};
      if (!Number.isInteger(body.value) || body.value<0 || body.value>=a.choices.length) throw Error('Select an answer.');
      if (a.phase!=='voting') return {error:'Voting is closed.'};
      const previous=a.votes.get(id);
      if(previous===undefined){
        usage.answers=1;
        if(!game.counted&&a.id!==-1){game.counted=true;usage.played=1}
      }
      if(previous!==body.value) {
        if(previous!==undefined) a.counts[previous]--;
        a.votes.set(id,body.value);
        a.counts[body.value]++;
      }
      if(!a.allAnswered&&a.votes.size===a.eligible.size){
        a.allAnswered=true;
        const now=Date.now();
        const shortened=now+finalChangesMs;
        if(shortened<a.deadline){
          a.deadline=shortened;
          a.phaseDuration=finalChangesMs;
        }
      }
    }
    return view('player',ip,adapters,player);

} const result=applyAction();Object.assign(data,{game,serial});return {result,usage,historyChanged,write:changed||!!body};}