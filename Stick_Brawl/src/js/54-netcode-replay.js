/* ===================== ROLLBACK NETCODE (online) + INSTANT MATCH REPLAYS =====================
   DETERMINISM: a match = its seed + every human input per tick.
     - Every random decision of the simulation (crates, limb loss, the AI) uses rnd(): a seeded mulberry32 whose state RS is in the snapshot.
     - TK counts step() calls (hit-stop frames included), so every client numbers ticks the same way. The sim never reads wall-clock time.
     - Particles, damage numbers, screen shake, sounds and the IK animation layer (p.A) are presentation only: never in a snapshot.
   ROLLBACK (online, 2-4 players): every client simulates EVERY fighter (exactly like Local Party). Each tick:
     1) the local input is sampled, stored for tick TK+1 and sent to everyone ('ri'), so it takes effect immediately (zero input delay);
     2) the state before the tick goes into a 16-slot ring of snapshots (NET.S);
     3) remote fighters use their confirmed input for that tick, or a prediction (their last confirmed input, one-shot presses stripped).
   When a confirmed input differs from the one used, the game restores the snapshot of that tick and re-simulates up to the present
   in the same frame (sounds muted, the re-run's particles discarded); drawn fighters then ease from the old to the corrected spot.
   A client never runs more than NET.MAX ticks past the last confirmed input of a remote (it waits), a light time sync drops a tick now and
   then while it is ahead, and every 60 ticks the clients compare a checksum of a fully confirmed state ('rh') to detect desyncs.
   REPLAYS: Local Party + Online matches record seed + human inputs (run-length encoded: a few KB), shareable as an "SBR1." code. */
const newSeed=()=>(Math.random()*4294967296)>>>0;
function rnd(){let t=RS=(RS+0x6D2B79F5)|0;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}   // seeded: sim only
const nid=s=>(NET.on||REP.on?'n':cid)+s+(pid++);            // ids of projectiles / entities: identical on every client in a rollback match
const auth=()=>host||NET.on||REP.on;                         // this client decides crates and round ends
const mine=t=>NET.on||REP.on||t.own===cid;                   // this client applies hits to that fighter
const NET_MSG=new Set(['ri','rq','rh','again','sy','rib','em','rv','rvs','cop']);             // the only messages a rollback match / replay sends (no state, no hits)
// ---- inputs: 10 bits per fighter per tick (bit 9 = Tag Mode's tag press; older 9-bit replays decode unchanged) ----
const IN_KEYS=['l','r','u','dn','a','s','dg','jump','dodge','tag'],IN_N=IN_KEYS.length,IN_MASK=(1<<IN_N)-1,IN_EDGE=(1<<7)|(1<<8)|(1<<9);   // jump / dodge / tag = one-shot presses (never predicted)
const encIn=K=>{let b=0;for(let i=0;i<IN_N;i++)if(K[IN_KEYS[i]])b|=1<<i;return b};
const decIn=b=>{const K={};for(let i=0;i<IN_N;i++)K[IN_KEYS[i]]=b>>i&1;return K};
function inputFor(p){ // the input a fighter uses for tick TK (called from step() only while state == 'play')
  let b;if(p.ctrl=='gh')return decIn(GHI&&GHI[raceState.t]||0);                               // 👻 a ghost run (raceSim)
  if(REP.on){if(p.ctrl=='ai')return sample(p);const a=REP.inp[p.id];b=a&&TK<a.length?a[TK]:0}   // replay: recorded presses; the AI re-thinks with the seeded RNG
  else if(NET.on){if(p.ctrl=='ai')return sample(p);b=netIn(p.id)}                      // co-op rivals think with the seeded RNG on every client
  else{const T=solo?trnInput(p):null;if(T)return T;const K=sample(p);if(p.ctrl=='ai'||p.ctrl=='demo')return K;b=encIn(K)}
  if(REC.on&&p.ctrl!='ai')(REC.in[p.id]||(REC.in[p.id]=[]))[TK]=b;                           // overwritten on a re-simulation: the replay keeps the final timeline
  return decIn(b)}
// ---- snapshots: deep copies of the simulation state (static data such as class / map definitions is shared, never copied) ----
const KEEP=new WeakSet();
const plain=o=>{const p=Object.getPrototypeOf(o);return p===Object.prototype||p===Array.prototype||p===null};
function keepDeep(o,seen){if(!o||typeof o!='object'||!plain(o))return;seen=seen||new Set();if(seen.has(o))return;seen.add(o);KEEP.add(o);for(const k in o)keepDeep(o[k],seen)}
function dclone(v,m){if(v===null||typeof v!='object'||KEEP.has(v)||!plain(v))return v;m=m||new Map();let r=m.get(v);if(r)return r;
  if(Array.isArray(v)){r=new Array(v.length);m.set(v,r);for(let i=0;i<v.length;i++)r[i]=dclone(v[i],m);return r}
  r={};m.set(v,r);for(const k in v)if(k!=='A')r[k]=dclone(v[k],m);return r}                   // p.A = animation layer (presentation)
// pl rows: [x, y, dx, dy, hp, gone, hc] (PL objects are shared map data, so their live fields travel as plain numbers); LEVERS deep-copied
function snap(){return dclone({TK,fr,mt,hs,kc,rn,nd,state,cnt,fm,pid,endT,koTxt,RS,wins,PH,SD,RR,TG,CH,wpn,crate,players,projs,ents,fires,gad,props,LEVERS,stageProps,raceState,volleyBall,soccerBall,
  pl:PL.map(s=>[s.x,s.y,s.dx||0,s.dy||0,s.hp||0,s.gone||0,s.hc||0])})}
function unsnap(s){const old=players;
  ({TK,fr,mt,hs,kc,rn,nd,state,cnt,fm,pid,endT,koTxt,RS,wins,PH,SD,RR,TG,CH,wpn,crate,players,projs,ents,fires,gad,props}=s);LEVERS=s.LEVERS||[];stageProps=s.stageProps||[];raceState=s.raceState||null;volleyBall=s.volleyBall||null;soccerBall=s.soccerBall||null;
  s.pl.forEach((v,i)=>{const q=PL[i];if(q){q.x=v[0];q.y=v[1];q.dx=v[2];q.dy=v[3];q.hp=v[4]||0;q.gone=v[5]||0;q.hc=v[6]||0}});
  players.forEach((p,i)=>{if(old[i]&&old[i].A)p.A=old[i].A});me=players[NET.me]||players[0]}
function hashState(s){let h=2166136261>>>0;const mix=v=>{h=Math.imul(h^(Math.round((+v||0)*1000)|0),16777619)>>>0};
  mix(s.RS);mix(s.TK);mix(s.state.length);for(const p of s.players){mix(p.x);mix(p.y);mix(p.vx);mix(p.vy);mix(p.hp);mix(p.alive?1:0);mix(p.ult);mix(p.stun);mix(p.bn);mix(p.ko);mix(p.ast?p.ast.t+1:0);mix(p.pdc);mix(p.sk);mix(p.gb);mix(p.carry);mix(p.swinging);mix(p.brc);if(p.gm!=null){mix(p.gm);mix(p.gd);mix(p.brk)}if(p.di!=null)mix(p.di)}mix(s.hs)
  if(s.TG&&s.TG.on){mix(s.TG.cd[0]);mix(s.TG.cd[1])}
  if(s.CH&&s.CH.on){mix(s.CH.it);mix(s.CH.t);mix(s.CH.cd);mix(s.CH.prev);mix(s.CH.done)}
  for(const v of s.pl)if(v[4]||v[5]){mix(v[4]);mix(v[5]);mix(v[6])}                                     // 🧱 platform HP / shattered timers
  for(const L of s.LEVERS||[]){mix(L.s);mix(L.cd);mix(L.t);mix(L.dir)}                                  // 🕹️ lever state + hazard clock
  for(const q of s.stageProps||[])propHash(q,mix);sportHash(s,mix);                                                      // 🛢️ barrels, pendulums, trapeze bars
  for(const q of s.projs){mix(q.x);mix(q.y)}mix(s.ents.length);mix(s.fires.length);mix(s.gad.length);mix(s.props.length);return h}
// ---- rollback session ----
NET.N=16;NET.MAX=14;                                                                                   // ring size / max ticks ahead of the last confirmed remote input
function netReset(){Object.assign(NET,{on:0,re:0,rb:null,me:0,loc:[],rem:[],inp:{},used:{},conf:{},last:{},ra:{},quit:{},ed:{},S:new Array(NET.N),H:{},hash:{},rhash:{},bad:{},syQ:0,syT:0,syN:0,syIn:null,fixed:0,
  hsent:0,desync:0,rbCount:0,rbFrames:0,rbMax:0,stall:0,skip:0,skips:0});SFXR.live.length=0;SFXR.q=null}
netReset();
const netMinConf=()=>{let m=Infinity;for(const id of NET.rem)if(NET.quit[id]==null)m=Math.min(m,NET.conf[id]);return m==Infinity?TK:m};
function netBegin(list){ // startList(): set up rollback (online) and recording (local party / online) for a new match
  netReset();linkReset();REC.on=0;REC.cur=null;
  if(!REP.on&&isOnline()&&!solo&&!story.on){NET.on=1;lagF=0;slowT=0;
    list.forEach((s,i)=>{if(COOP.on&&s.ctrl=='ai')return;(s.own===cid?NET.loc:NET.rem).push(i);NET.inp[i]=[];NET.used[i]=[];NET.conf[i]=0;NET.last[i]=0})}
  if(!REP.on&&!solo&&!story.on&&!GNT.on&&!COOP.on&&(NET.on||localMode)&&!(typeof roster!='undefined'&&roster.on)){REC.on=1;REC.in={};
    REC.R={v:1,pd:1,cz:1,jx:1,sp:1,mv:2,di:1,sd:RS,map:mapId,mc:SPORT?(SAR&&MAPS[SAR].custom?MAPS[SAR].code:0):MAPS[mapId].custom?MAPS[mapId].code:0,...(SPORT&&SAR?{ar:SAR}:{}),tm:teamMode?1:0,tg:TG.on?1:0,ch:CH.on?1:0,sm:SPORT||0,...(SPORT&&SRV>=2?{sr:SRV}:{}),list:list.map(s=>({c:s.cls,ai:s.ctrl=='ai'?1:0,...(s.ctrl=='ai'&&s.df!=null?{d:s.df}:{}),...(s.lk?{l:s.lk}:{})})),me:0,ph:{lw:PH.lw,su:PH.su,sn:PH.sn,tw:PH.tw,...(PH.ft==3?{ft:3}:{})}}}}
function netIn(id){const t=TK,a=NET.inp[id];let b=a?a[t]:undefined;
  if(b==null)b=NET.quit[id]!=null&&t>=NET.quit[id]?0:(NET.last[id]||0)&~IN_EDGE;                    // predict: keep holding what they held
  if(NET.used[id])NET.used[id][t]=b;return b}
function netRecv(m){if(!NET.on||!NET.rem.includes(m.i))return;const id=m.i,t=m.f|0,b=m.k&IN_MASK;if(t<1||t>NET.conf[id]+1)return;                                   // in order only: a gap is refilled by the reconnect exchange
  NET.inp[id][t]=b;if(t>NET.conf[id]){NET.conf[id]=t;NET.last[id]=b}NET.ra[id]=m.a|0;
  if(t<=TK){const u=NET.used[id][t];if(u!==undefined&&u!==b)NET.rb=NET.rb==null?t:Math.min(NET.rb,t)}}   // mispredicted -> roll back to that tick
function saveSnap(t){const s=snap();NET.S[t%NET.N]={t,s};if(t%60==0)NET.H[t]=s}
function rollback(f){
  const e=NET.S[f%NET.N];if(!e||e.t!==f||f>TK){NET.desync++;console.warn('rollback: no snapshot for tick',f);return}
  const cur=TK,pos=players.map(p=>[p.x,p.y]),keep=[pt,fx,nums,shake,koFx,koFlash];
  for(const id in NET.used){const u=NET.used[id];if(u.length>f)u.length=f}                            // forget what the wrong timeline used / recorded
  if(REC.on)for(const id in REC.in){const a=REC.in[id];if(a.length>f)a.length=f}
  pt=[];fx=[];nums=[];NET.re=1;NET.rbCount++;NET.rbFrames+=cur-f+1;NET.rbMax=Math.max(NET.rbMax,cur-f+1);SFXR.q=[];
  try{unsnap(dclone(e.s));while(TK<cur&&players.length){if(TK+1!==f)saveSnap(TK+1);step()}}
  finally{NET.re=0;[pt,fx,nums,shake,koFx,koFlash]=keep;const q=SFXR.q||[];SFXR.q=null;try{sfxFlush(q,cur)}catch(err){}}   // event sounds the live timeline missed
  players.forEach((p,i)=>{const A=p.A,o=pos[i];if(!A||!o)return;const dx=o[0]-p.x,dy=o[1]-p.y;          // ease the visible correction
    if(Math.abs(dx)+Math.abs(dy)<160){A.cx=(A.cx||0)+dx;A.cy=(A.cy||0)+dy}})}
function netTick(){ // one simulation tick of a rollback match; 'stall' = waiting for a remote
  if(NET.rb!=null){const f=NET.rb;NET.rb=null;rollback(f)}
  const t=TK+1;
  for(const id of NET.rem)if(NET.quit[id]==null&&t-NET.conf[id]>NET.MAX){NET.stall++;netWait();return'stall'}
  NET.stall=0;netWait();
  if(NET.skip>0)NET.skip--;                                                                             // TIME SYNC: drop a tick while clearly ahead
  else{let lead=0;for(const id of NET.rem)if(NET.quit[id]==null)lead=Math.max(lead,((TK-NET.conf[id])-(NET.ra[id]||0))/2);
    if(lead>=2&&TK>30){NET.skip=20;NET.skips++;return'skip'}}
  const adv=TK-netMinConf();
  for(const id of NET.loc){const p=players[id];if(!p)continue;const ed=NET.ed[id]||(NET.ed[id]={ctrl:p.ctrl});   // edge memory lives outside the snapshot
    const b=encIn(sample(ed));NET.inp[id][t]=b;send({t:'ri',i:id,f:t,k:b,a:adv})}
  saveSnap(t);step();netHash();if(NET.syQ&&host)netSync();return'ok'}
function netHash(){const mc=netMinConf();                                                              // states whose every input is confirmed: compare
  for(const k in NET.H){const t=+k;if(t-1>mc)continue;const v=hashState(NET.H[k]);delete NET.H[k];if(t<=NET.hsent)continue;NET.hsent=t;NET.hash[t]=v;
    send({t:'rh',f:t,h:v});if(NET.bad[t]||NET.rhash[t]!=null&&NET.rhash[t]!==v)netDesync(t)}}
function netRhash(m){if(!NET.on)return;if(NET.rhash[m.f]!=null&&NET.rhash[m.f]!==(m.h>>>0))NET.bad[m.f]=1;NET.rhash[m.f]=m.h>>>0;if(NET.hash[m.f]!=null&&NET.hash[m.f]!==(m.h>>>0))netDesync(m.f)}
function netDesync(t){NET.desync++;console.warn('rollback: state checksum mismatch at tick',t);if(host&&t>NET.syT){if(state=='over')netSync(1);else NET.syQ=1}}   // the host repairs it (55-net-recovery)
function netQuitSlot(k){ // host: a guest left mid-match -> its fighters stop at a tick every client agrees on
  lobby.list.forEach((s,id)=>{if(s.own===k&&NET.rem.includes(id)&&NET.quit[id]==null){const q=NET.conf[id]+1;send({t:'rq',i:id,f:q});netQuit(id,q)}})}
function netQuit(id,q){if(!NET.on||NET.quit[id]!=null)return;NET.quit[id]=q;if(q<=TK)NET.rb=NET.rb==null?q:Math.min(NET.rb,q)}
function netQuitTick(){for(const k in NET.quit){const p=players[k];if(!p||TK<NET.quit[k])continue;
  if(p.alive){p.alive=false;p.us=null;p.held=null;num(p.x,p.y-110,p.name+' LEFT','#94a3b8',1);if(TG.on)tagKO(p);if(CH.on&&!CH.done)chQuit(p)}
  else if(TG.on&&p.bn&&!p.ko){p.ko=1;p.bn=0}}}                                                         // Tag: a benched fighter whose player left is out too
function netWait(){const w=$('netw');if(!w)return;const s=NET.on&&state!='over'?netWaitText():'';w.classList.toggle('on',!!s||!!NET.on&&NET.stall>20);const t=s||'⏳ Waiting for the other player…';if(w.textContent!==t)w.textContent=t}
// ---- replays ----
const RP_KEY='stickbrawl.replay.v1';
try{REC.code=localStorage.getItem(RP_KEY)||null}catch(e){REC.code=null}
const b64e=s=>btoa(unescape(encodeURIComponent(s))),b64d=s=>decodeURIComponent(escape(atob(s)));
function encodeReplay(){const R={...REC.R,n:TK,in:{}};
  for(const id in REC.in){const a=REC.in[id],s=[];let v=-1,c=0;const put=()=>{if(c)s.push(v.toString(36)+(c>1?'*'+c.toString(36):''))};
    for(let t=1;t<=TK;t++){const b=a[t]||0;if(b===v)c++;else{put();v=b;c=1}}put();R.in[id]=s.join(',')}
  return'SBR1.'+b64e(JSON.stringify(R))}
function decodeReplay(code){try{
  code=String(code||'').replace(/\s+/g,'');if(!code.startsWith('SBR1.')||code.length>3e6)return null;
  const R=JSON.parse(b64d(code.slice(5)));
  if(!R||R.v!==1||!Array.isArray(R.list)||R.list.length<(R.sm=='race'?1:2)||R.list.length>4||!(Number.isInteger(R.n)&&R.n>0&&R.n<2e6)||typeof R.sd!='number')return null;
  for(const e of R.list)if(!e||typeof e.c!='string'||!C[e.c]||!Object.prototype.hasOwnProperty.call(C,e.c))return{err:'This replay uses a fighter that is not on this device'+(e&&e.c=='custom'?' (a Workshop fighter).':'.')};
  if(R.mc){if(typeof R.mc!='string'||!decodeMap(R.mc))return null}else if(!MAPS[R.map]||MAPS[R.map].custom)return null;
  if(!(R.me>=0&&R.me<R.list.length))R.me=0;
  R.inp={};for(const id in R.in||{}){const i=+id;if(!(i>=0&&i<R.list.length))return null;const a=new Uint16Array(R.n+1);let t=1;
    for(const tok of String(R.in[id]).split(',')){if(!tok)continue;const[v,c]=tok.split('*'),b=parseInt(v,36),n=c?parseInt(c,36):1;
      if(!(b>=0&&b<=IN_MASK&&n>0))return null;for(let k=0;k<n&&t<=R.n;k++)a[t++]=b}
    R.inp[i]=a}
  return R}catch(e){return null}}
function playReplay(R,ret){
  if(!R||R.err)return false;
  if(!REP.on)REP.saved={SAR,back:SPORT_BACK,sportMode,SPORT,sportCpu,raceState,volleyBall,soccerBall,solo,localMode,story:story.on,mapId,teamMode,tagMode,chaseMode,TG:JSON.parse(JSON.stringify(TG)),CH:JSON.parse(JSON.stringify(CH)),list:lobby.list,players,me,wins:wins.slice(),rn,state,cust:MAPS[CUST],ret,ph:JSON.parse(JSON.stringify(PH))};
  else REP.on=0;
  solo=0;localMode=0;story.on=0;slowT=0;
  if(R.mc){if(!(MAPS[CUST]&&MAPS[CUST].code==R.mc)&&!installMap(decodeMap(R.mc),R.mc))return false;setMap(CUST)}else setMap(okSport(R.sm)?(MAPS[R.ar|0]&&(R.ar|0)<CUST?R.ar|0:0):R.map);   // sports: the arena (none recorded = the first one)
  teamMode=!!R.tm||!!R.tg;tagMode=!!R.tg&&R.list.length==4;chaseMode=!!R.ch&&!tagMode;if(chaseMode)teamMode=false;sportMode=okSport(R.sm);REP.R=R;REP.inp=R.inp;REP.speed=REP.speed||1;REP.paused=0;REP.done=0;REP.on=1;
  startList(R.list.map(e=>({own:0,cls:e.c,ctrl:e.ai?'ai':'rep',lk:e.l,...dfOf(e.d)})),R.sd>>>0,R.ph&&typeof R.ph=='object'?R.ph:{lw:-1,su:-1,sn:0});
  show('');repHud();return true}
function stopReplay(silent){if(!REP.on)return;REP.on=0;setBal(2);const S=REP.saved||{};REP.saved=null;repHud();
  solo=S.solo||0;localMode=S.localMode||0;story.on=S.story||0;teamMode=!!S.teamMode;tagMode=!!S.tagMode;chaseMode=!!S.chaseMode;sportMode=S.sportMode||'';SPORT=S.SPORT||'';sportCpu=S.sportCpu||0;raceState=S.raceState||null;volleyBall=S.volleyBall||null;soccerBall=S.soccerBall||null;TG=S.TG||{on:0,cd:[0,0]};CH=S.CH||{on:0};lobby.list=S.list||[];
  if(S.cust!==undefined&&MAPS[CUST]!==S.cust){if(S.cust)MAPS[CUST]=S.cust;else delete MAPS[CUST];refreshMapCard&&MAPS[CUST]&&refreshMapCard(CUST)}
  sportRules(SRL);if(S.back!=null)SPORT_BACK=S.back;sportArena(S.SAR||0);setMap(S.mapId||0);players=S.players||[];me=S.me||null;wins=S.wins||[0,0,0,0];rn=S.rn||1;state=S.state||'menu';if(S.ph)PH=S.ph;MF=null;
  projs=[];ents=[];fires=[];gad=[];props=[];crate=null;wpn=[];fx=[];pt=[];nums=[];slowT=0;hs=0;koFx=null;koFlash=0;
  LEVERS=[];DEB.length=0;stageProps=[];PVIS.length=PFX.length=0;for(const s of PL){s.gone=0;s.hc=0;s.hp=s.cr||0}                        // no replay stage damage leaks back
  if(silent)return;if(REP.again){REP.again=0;toSelect();return}show(S.ret||'menu')}
const fmtT=t=>{t=Math.max(0,t/60|0);return(t/60|0)+':'+String(t%60).padStart(2,'0')};
function repHud(){const h=$('rhud');if(!h)return;h.classList.toggle('on',!!REP.on);if(!REP.on)return;
  $('rpp').textContent=REP.done?'↻ Again':REP.paused?'▶ Play':'⏸ Pause';
  document.querySelectorAll('#rhud [data-rs]').forEach(b=>b.classList.toggle('on',+b.dataset.rs===REP.speed));
  $('rtm').textContent=(REP.done?'Finished · ':'Round '+rn+' · ')+fmtT(TK)+' / '+fmtT(REP.R?REP.R.n:0)}
function repSpeed(){return REP.on?(REP.paused||REP.done?0:REP.speed):1}
$('rpp').onclick=()=>{if(REP.done){playReplay(REP.R);return}REP.paused=!REP.paused;repHud()};
document.querySelectorAll('#rhud [data-rs]').forEach(b=>b.onclick=()=>{REP.speed=+b.dataset.rs;REP.paused=0;repHud()});
$('rrs').onclick=()=>playReplay(REP.R);$('rx').onclick=()=>stopReplay();
addEventListener('keydown',e=>{if(!REP.on||e.target&&e.target.tagName=='TEXTAREA')return;
  if(e.code=='Space'){e.preventDefault();$('rpp').onclick()}else if(e.key=='Escape'){e.stopImmediatePropagation();stopReplay();return}   // one Esc = leave the replay only (not also the screen it returns to)
  else if(e.key=='1')REP.speed=.5;else if(e.key=='2')REP.speed=1;else if(e.key=='3')REP.speed=2;else return;repHud()});
// results screen + menu "Replays" overlay
$('wr').onclick=()=>{if(!playReplay(decodeReplay(REC.cur),'res'))$('wmsg').textContent='This replay could not be loaded.'};
$('rmenu').onclick=()=>{if(state!='over'||REP.on)return;if(solo||localMode||story.on)leaveSolo();else leaveMatch()};   // results -> main menu (online: leaves the room)
addEventListener('keydown',e=>{if(e.key=='Escape'&&!REP.on&&state=='over'&&$('res').classList.contains('on'))$('rmenu').onclick()});
$('wcp').onclick=()=>{if(!REC.cur)return;copy(REC.cur);$('wmsg').textContent='Replay code copied ('+(REC.cur.length/1024).toFixed(1)+' KB). Paste it in 📼 Replays on the main menu.'};
function openReplays(){$('rmsg').textContent='';$('rlast').disabled=$('rcopy').disabled=!REC.code;show('replays')}
$('repb').onclick=openReplays;$('rback').onclick=()=>show('menu');
$('rlast').onclick=()=>{const R=decodeReplay(REC.code);if(!playReplay(R,'replays'))$('rmsg').textContent=R&&R.err||'The last replay could not be loaded.'};
$('rcopy').onclick=()=>{if(REC.code){copy(REC.code);$('rmsg').textContent='Last replay code copied ('+(REC.code.length/1024).toFixed(1)+' KB).'}};
$('rwatch').onclick=()=>{const R=decodeReplay($('rcode').value);if(!R||R.err){$('rmsg').textContent=R&&R.err||'That is not a valid replay code (it starts with SBR1.).';return}playReplay(R,'replays')};
addEventListener('keydown',e=>{if(e.key=='Escape'&&!REP.on&&$('replays').classList.contains('on'))show('menu')});

function runSim(ms){ // fixed 60 Hz steps. Online: rollback ticks (may wait for a remote). Replays: pause / 0.5x / 2x.
  const rs=repSpeed(),sc=(slowT>0?.25:1)*rs,STEP=1000/60;                     // SLOW-MO FINISH: 25% speed for 0.5 s (real time)
  slowT=Math.max(0,slowT-ms*rs/1000);acc+=ms*sc;let n=0;
  while(acc>=STEP){
    if(NET.on&&state!='over'&&players.length){if(netTick()=='stall'){acc=Math.min(acc,STEP*.99);break}}
    else step();
    acc-=STEP;if(++n>=40){acc=0;break}}                                       // never spiral after a long hitch
  alpha=acc/STEP;RT=Math.min(ms/1000,1/30);DT=RT*sc;                          // RT = real frame time (camera), DT = animation time
  if(REP.on){if(!REP.done&&state!='over'&&TK>REP.R.n+600){REP.done=1}         // inputs ran out (truncated code): stop
    if((REP.hk=(REP.hk||0)+1)%6==0||REP.done)repHud()}
  if(!NET.on)netWait()}

