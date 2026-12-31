let peer,conns=[],conn,host=false,cid=0,players=[],me,projs=[],fx=[],pt=[],nums=[],crate=null,gad=[],fires=[],ents=[],mt=0,hs=0,kc=0,rn=1,wins=[0,0,0,0],nd=0,AC,koTxt="",state='menu',sel='ninja',ready=false,cnt=0,fm=0,fr=0,shake=0,lagF=0,pid=0,endT=0,slowT=0,slowTgt=null,teamMode=false,solo=0,aiOn=0,localMode=0,localN=2,localPick=[],dummyCls='tank',dummyPick=0,aiMode=0,story={on:0,stage:0,cls:'ninja',hp:null,ult:0,res:'',hpStart:null,ultStart:0},lobby={cls:[],cls2:[],lk:[],lk2:[],ready:[],r:[],list:[]};
let TK=0,RS=1;const NET={on:0,re:0},REP={on:0},REC={on:0,code:null,cur:null};   // rollback / replay state (see ROLLBACK NETCODE)
// 2v2 TAG MODE (lobby choice): tagMode = the mode toggle, partner = my bench fighter when I control a whole team (online 1v1 tag),
// partnerPick = the next card click sets the partner. TG = the running match's tag state (in every rollback snapshot, see TAG MODE).
let tagMode=false,partner='tank',partnerPick=0,TG={on:0,cd:[0,0]};
// 🏃 CHASER TAG (lobby choice chaseMode): playground tag on a clock. CH = the running match's state (in every rollback snapshot / replay):
// t = frames left, it = id of the fighter who is IT, prev / cd = anti-tagback (prev can't be tagged by the new IT for cd frames),
// lt = fr of the last tag, tt[] = frames each fighter held IT, tg[] = tags made, done / bt / bx / by = the final explosion.
let chaseMode=false,CH={on:0};
// 🏆 SPORTS (see SPORTS & ARCADE): sportMode = lobby choice, SPORT = the running match's mode ('' = fighting), sportCpu = 1 vs CPU / 2 solo time trial
let sportMode='',SPORT='',sportCpu=0,SPORT_BACK=0,raceState=null,volleyBall=null,soccerBall=null;
const okSport=v=>v==='race'||v==='volley'||v==='soccer'?v:'',SPN={race:'🏁 Parkour Race',volley:'🏐 Volleyball',soccer:'⚽ Soccer'},sport24=()=>sportMode=='volley'||sportMode=='soccer';
const CHASE={t:90*60,cd:90,inv:45};                                                     // 90 s match, 1.5 s anti-tagback, respawn invulnerability
lobby.cls2=[];lobby.ping={};lobby.pingT={};                                              // guests' partner picks, lobby latency (ms) per slot
/* ===== SELECTION UI: roster grouped by playstyle, sticky preview, compact player cards ===== */
const ROLE={Rushdown:'#fb923c',Brawler:'#fbbf24',Heavy:'#f87171',Zoner:'#4ade80',Hybrid:'#60a5fa',Control:'#c084fc',Skirmisher:'#2dd4bf',Trickster:'#818cf8'};
const CATS=[{n:'Rushdown / Assassins',c:'#fb923c',k:['ninja','brawler','reaper','valkyrie','samurai']},
            {n:'Bruisers / Tanks',c:'#f87171',k:['tank','grappler','duelist','pirate'],rand:1},
            {n:'Ranged / Casters',c:'#60a5fa',k:['ranger','mage','pyro','engineer','monk','shadow']}];
const RNG=['','Very short','Short','Medium','Long','Very long'];
let hov=null;
let CATM='';
function buildCats(){CATM=sportMode; // fighter cards grouped by playstyle (+ the Workshop's Custom Fighter, offline only); rebuilt on every visit to the select screen
  const G=CATS.concat(C.custom&&!isOnline()?[{n:'Workshop',c:'#f0abfc',k:['custom']}]:[]);
  $('cats').innerHTML=G.map(g=>'<div class="cat" style="--cc:'+g.c+'"><h3>'+g.n+'</h3>'+
  g.k.map(k=>'<div class="card" data-c="'+k+'" style="--c:'+C[k].col+'"><span class="swatch" style="'+artBg(C[k],C[k].col,0)+'"></span><span class="cn">'+C[k].n+'</span><small>'+(story.on?storyBadge(k):sportMode?SAB[sportMode][spKey(k)].n:(C[k].role2||C[k].role))+'</small></div>').join('')+
  (g.rand?'<div class="card" data-c="random" style="--c:#94a3b8"><span class="swatch qm">?</span><span class="cn">Random</span><small>'+(story.on?'Hidden until you begin':'Hidden until the countdown')+'</small></div>':'')+'</div>').join('');
  document.querySelectorAll('#cats .card').forEach(el=>{
    el.onclick=()=>{let c=el.dataset.c;if(solo&&dummyPick){setDummy(c);return}if(ready)return;if(partnerPick&&onlineTag()){setPartner(c);return}pickClass(c)};
    el.oncontextmenu=e=>{const tg=onlineTag()&&!ready;if(!solo&&!tg)return;e.preventDefault();const c=el.dataset.c;if(tg)setPartner(c);else setDummy(c)};   // right-click = set as Dummy (training) / Tag partner
    el.onmouseenter=()=>{if(!ready){hov=el.dataset.c;showPrev(hov)}};
    el.onmouseleave=()=>{hov=null;showPrev(sel)}});
  const s=document.querySelector('#cats .card[data-c="'+sel+'"]');if(s)s.classList.add('sel')}
const curPi=()=>localMode?Math.min(3,localPick.filter(c=>c===sel).length):solo?0:Math.min(3,(lobby.r||[]).filter((r,k)=>r&&r.c===sel&&k<cid).length);
const bar=(l,v,t)=>'<div class="bar"><span>'+l+'</span><div class="bt"><div style="width:'+Math.round(Math.min(1,v)*100)+'%"></div></div><em>'+t+'</em></div>';
const tag=(r,col)=>'<span class="role" style="--rc:'+(col||ROLE[r]||'#94a3b8')+'">'+r+'</span>';
const RANDOM='random';                                                    // ❓ the blind pick (see BLIND RANDOM)
function showPrev(c){
  {const M=$('mvl');M.style.setProperty('--c',C[c]?C[c].col:'#94a3b8');M.innerHTML=c===RANDOM||sportMode?'':mvList(c)}
  if(c===RANDOM){const P=$('prev');P.style.setProperty('--c','#94a3b8');P.innerHTML=mystPrev();return}
  const k=C[c],col=pcol(k.col,(ready||localMode)&&c==sel?curPi():0),P=$('prev'),m=k.mv;
  P.style.setProperty('--c',col);
  P.innerHTML='<div class="pv-head"><span class="swatch" style="'+artBg(k,col,(ready||localMode)&&c==sel?curPi():0)+'"></span><div><h2>'+k.n+'</h2><div class="tags">'+
    (sportMode?tag(SPN[sportMode].replace(/^\S+ /,''),'#4ade80'):tag(k.role)+(k.role2?tag(k.role2):'')+(k.jumps>1?tag('Double jump','#94a3b8'):''))+(auraHas(c)?tag('★ Grandmaster','#facc15'):'')+(lvOf(c)?tag('Mastery '+lvOf(c),'#7dd3fc'):'')+'</div></div></div><canvas id="pvc" class="doll" aria-label="Animated preview"></canvas>'+
    (sportMode?sportPrev2(c):bar('Speed',k.spd/6.4,k.spd)+bar('HP',k.hp/150,k.hp)+bar('Range',k.rng/5,RNG[k.rng])+
    '<div class="mv"><b>'+esc(key('a'))+'</b><span><u>'+m.j[0]+'</u> '+m.j[1]+'</span><b>'+esc(key('s'))+'</b><span><u>'+m.k[0]+'</u> '+m.k[1]+
    '</span><b>'+esc(keyUlt())+'</b><span><u>'+m.u[0]+'</u> '+m.u[1]+'</span></div>')+
    (story.on?'<div class="mv"><b>📖</b><span><u>'+esc(storyMeta(c).t)+'</u> '+esc(storyMeta(c).d)+'</span></div>':'')}
function pickClass(c){
  sel=c;document.querySelectorAll('#cats .card').forEach(e=>e.classList.toggle('sel',e.dataset.c==c));
  if(host&&!solo&&!localMode&&!story.on)ros();
  else{if(!host&&conn)sendTo(0,{t:'pick',c,p2:partner,...lookMsg()});updPI()}
  if(story.on&&state=='sel')rbText()}                                                   // story: Continue / New Campaign follow the picked fighter's own save
const rndClass=()=>{const ks=Object.keys(C).filter(k=>k!='custom');return ks[Math.random()*ks.length|0]};
const dummyRoll=()=>{const d=rollPick(dummyCls);dummyCls=d.cls;return d};      // a Random dummy is drawn here, at match start
function setDummy(c){dummyCls=c;dummyPick=0;updDm()}                    // used by the Choose-Dummy button and by right-click on a card
/* ---- lobby mode toggle: free-for-all -> 2v2 -> Tag 2v2 ---- */
const modeLabel=()=>coopMode?'Mode: '+COOP_N[coopMode][0]:sportMode?'Mode: '+SPN[sportMode]:chaseMode?'Mode: 🏃 Chaser Tag':tagMode?'Mode: 🔁 Tag 2v2':teamMode?'Mode: 2v2 (4 players)':'Mode: free-for-all';
const onlineTag=()=>tagMode&&state=='sel'&&isOnline()&&!solo&&!localMode&&!story.on;            // online Tag lobby: a 2-player room needs a partner pick each
const localNeed=()=>GNT.sel||sportMode&&sportCpu?1:tagMode&&localN==2?4:localN,localOwner=i=>tagMode&&localN==2?i>>1:i;      // local Tag with 2 players: each player locks in point + partner
function setPartner(c){if(c!==RANDOM&&(!C[c]||c=='custom'))c=rndClass();partner=c;partnerPick=0;
  if(host)ros();else{if(conn)sendTo(0,{t:'pick',c:sel,p2:partner,...lookMsg()});updPI()}updMode()}
function updMode(){boPaint();cardPaint();if(CATM!==sportMode&&state=='sel')buildCats();$('maps').parentNode.classList.toggle('sp',!!sportMode&&!story.on); // mode button + partner button (lobby)
  $('tm').textContent=modeLabel();$('maps').classList.toggle('lock',!host||!!story.on||!!coopMode&&coopMode!='train');if(state=='sel'&&coopMode&&coopMode!='train'){$('mh').textContent=coopMode=='duel'?'The duel has its own ring.':'Every fight is in a different arena.';$('md').textContent=''}else if(state=='sel'&&!story.on){const w=sportMode?SPN[sportMode].replace(/^\S+ /,'').toLowerCase()+' arena':'map',m=MAPS[lobbyMap()]||MAPS[0];$('mh').textContent=(host?'Pick the ':'The host picks the ')+w+':';$('md').textContent=m.n+' — '+(sportMode?arenaText(sportMode,lobbyMap()):m.d)}const pb=$('ptn');if(!pb)return;
  const on=onlineTag()&&!ready;pb.style.display=on?'':'none';
  pb.textContent=partnerPick?'Click a fighter for your partner…  (cancel)':'Partner: '+(partner===RANDOM?'? Random':C[partner]?C[partner].n:'—');pb.style.borderColor=partnerPick?'#facc15':''}
$('ptn').onclick=()=>{if(!onlineTag()||ready)return;partnerPick=!partnerPick;updMode()};
const AIM=['1/3 Stationary (Sandbag)','2/3 Guard / Evade','3/3 Fights Back'];
function updDm(){if(dummyCls!==RANDOM&&!C[dummyCls])dummyCls='tank';                                     // e.g. the Workshop fighter was deleted
  $('dm').textContent=dummyPick?'Click a fighter…  (cancel)':'Choose Dummy: '+(dummyCls===RANDOM?'? Random':C[dummyCls].n);$('dm').style.borderColor=dummyPick?'#facc15':'';
  $('ai').textContent='Dummy: '+AIM[aiMode];
  if(solo)$('ss').textContent=dummyPick?'Pick the Dummy: left-click a fighter card (right-click any card sets it at any time).':'Training: pick your class and map, then press Ready. (Esc = back)';
  updPI()}
$('dm').onclick=()=>{dummyPick=!dummyPick;updDm()};
// ---- TRAINING BAR (in-match): change the dummy's fighter / behaviour without going back to the select screen ----
function updTB(id){const on=!!solo&&id===''&&!REP.on&&!TUT.on&&!(typeof roster!='undefined'&&roster.on);   // only while a solo training match is on screen
  $('tbar').style.display=on?'':'none';trnUI();if(!on)return;
  const dk=mystOn()&&lobby.list[1]&&lobby.list[1].rd?null:C[dummyCls];$('tdn').textContent=dk?dk.n:'?';$('tdn').style.color=dk?dk.col:'';$('tdm').textContent=AIM[aiMode].replace(/^\d\/3 /,'')}
function trainDummy(c){if(!solo||!players.length||!C[c])return;dummyCls=c;updDm();               // restart the round on the same map with the new dummy
  startList([{own:0,cls:C[sel]?sel:players[0].cls,ctrl:'kb'},{own:0,cls:dummyCls,ctrl:'ai'}])}
const tdList=()=>Object.keys(C).filter(k=>k!='custom'),tdStep=d=>{const L=tdList(),i=L.indexOf(dummyCls);return L[((i<0?0:i)+d+L.length)%L.length]};
const tbtn=(id,f)=>{$(id).onclick=e=>{e.currentTarget.blur();f()}};                              // blur: Space / Enter keep controlling the fighter
tbtn('tdp',()=>trainDummy(tdStep(-1)));tbtn('tdx',()=>trainDummy(tdStep(1)));tbtn('tdr',()=>trainDummy(rndClass()));
tbtn('tdm',()=>{aiMode=(aiMode+1)%3;players.forEach(p=>{if(p.ctrl=='ai')p.ai=null});updDm();updTB('')});   // behaviour changes live
tbtn('tdq',()=>leaveSolo());
$('bk').onclick=()=>{if(state!='sel')return;if(solo||localMode||story.on)leaveSolo();else leaveMatch()};   // select screen -> main menu (online: leaves the room)
// Leave the current match / room for the main menu. Online: closes the connection (the others see "Disconnected" or a quit).
function leaveMatch(){
  if(REP.on)stopReplay(1);
  if(!solo&&!localMode&&!story.on&&(peer||conn||conns.some(Boolean))){NET.on=0;linkReset();netWait();const p=peer;if(host)conns.forEach(c=>wr(c,{t:'bye'}));else wr(conn,{t:'bye'});peer=null;conn=null;conns=[];host=false;cid=0;lobbyReset();
    $('code').textContent='';if(p)setTimeout(()=>{try{p.destroy()}catch(e){}},250)}                      // (the short wait lets the goodbye reach the others)
  solo=0;localMode=0;story.on=0;players=[];me=null;state='menu';partnerPick=0;shoutFx=null;show('menu');$('st').textContent=''}
buildCats();                                                                 // (the preview is drawn by updPI() at the end of the script)
function updPI(){ // compact P1-P4 status cards + alt palettes + roster colours + preview
  const B=[];
  if(story.on)B.push({n:'You',c:sel,s:'ready',t:'READY'});
  else if(solo)B.push({n:'You',c:sel,s:'ready',t:'READY'},{n:'Dummy',c:dummyCls,s:'ai',t:['SANDBAG','GUARD','FIGHTS'][aiMode]});
  else if(localMode&&tagMode&&localN==2)for(let o=0;o<2;o++){const a=localPick[o*2],b=localPick[o*2+1],cur=localPick.length>>1==o&&localPick.length<4;   // local Tag, 2 players: point + partner each
    B.push({n:'P'+(o+1)+' · Team '+(o+1),c:a||(cur?sel:null),c2:b||(cur&&a?sel:null),s:b?'ready':cur?'pick':'wait',t:b?'LOCKED':cur?(a?'PARTNER':'POINT'):'WAITING'})}
  else if(localMode)for(let i=0;i<localNeed();i++){const c=localPick[i],cur=i==localPick.length;
    B.push({n:'P'+(i+1)+(tagMode?' · T'+((i>>1)+1):''),c:c||(cur?sel:null),s:c?'ready':cur?'pick':'wait',t:c?'LOCKED':cur?'PICKING':'WAITING'})}
  else{const tg2=tagMode&&lobbyCount()==2;                                                  // online Tag 1v1: every player brings a partner
    for(let k=0;k<4;k++){const r=lobby.r&&lobby.r[k];
      if(k==cid)B.push({n:'P'+(k+1)+' · You',c:sel,c2:tg2?partner:null,s:(k==0||ready)?'ready':'pick',t:k==0?'HOST':ready?'READY':'PICKING',k});
      else if(r)B.push({n:'P'+(k+1),c:r.c,c2:tg2?r.c2:null,s:r.r?'ready':'pick',t:k==0?'HOST':r.r?'READY':'PICKING',k});
      else B.push({n:'P'+(k+1),c:null,s:'wait',t:'OPEN'})}}
  $('pi').innerHTML=B.map((b,i)=>{
    const pi=b.c&&b.c!==RANDOM?Math.min(3,B.slice(0,i).filter(q=>q.c===b.c).length):0,col=b.c&&C[b.c]?pcol(C[b.c].col,pi):'#64748b',nm=c=>c===RANDOM?'Random':C[c]?C[c].n:'???';
    return'<div class="badge '+b.s+'"><i style="'+(b.c&&C[b.c]?artBg(C[b.c],col,pi,pi?',0 0 8px #fff':''):'background:'+col)+'"'+(b.c===RANDOM?' class="qm">?':'>')+'</i><div><b>'+b.n+'</b><small>'+
      (b.c?nm(b.c)+(pi?' ✦':'')+(b.c2?' + '+nm(b.c2):''):'—')+'</small>'+(b.k!=null?pingHtml(b.k):'')+'</div><em>'+b.t+'</em></div>'}).join('');
  const myPi=curPi();
  document.querySelectorAll('#cats .card').forEach(e=>{const c=e.dataset.c;if(c!='random'&&C[c])e.style.setProperty('--c',pcol(C[c].col,(ready||localMode)&&c==sel?myPi:0))});
  $('cats').classList.toggle('lock',!!ready);
  showPrev(hov||sel)}

/* =====================  PLAYERS ARCHITECTURE  =====================
   players[i] = one fighter (2-4). Every fighter has: id (index), own (client slot that simulates it: 0 = host / offline),
   ctrl ('kb' merged keyboard+mouse+pad0, 'kb1' WASD, 'kb2' arrows+numpad, 'pad0'..'pad3', 'ai', or 'remote' = driven by network state),
   team, alive, ult (0-100). Each client simulates its own fighters and sends their state; hits go to the victim's client. */
const ZERO={l:0,r:0,u:0,dn:0,a:0,s:0,dg:0,jump:0,dodge:0,tg:0,tag:0};
const isLoc=p=>p.ctrl!='remote',TM=()=>story.on||COOP.on&&COOP.mode!='train'||(teamMode&&players.length==4),unit=p=>TM()?p.team:p.id;      // unit = who scores (team in 2v2, else the player)
const enemies=p=>players.filter(t=>t!==p&&t.alive&&(!TM()||t.team!==p.team));
