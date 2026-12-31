/* ---------- networking: star topology. The host connects to up to 3 guests and relays between them ---------- */
const wr=(c,m)=>{try{if(c&&c.open)c.fast&&m.t=='dm'&&m.d.k=='p'?c.fast(m):c.send(m)}catch(e){}};
const send=m=>{if((NET.on||REP.on)&&!NET_MSG.has(m.t))return;if(host)conns.forEach(c=>wr(c,m));else wr(conn,{...m,b:1})};      // broadcast to everyone else (guests go through the host)
const sendTo=(k,m)=>{if((NET.on||REP.on)&&!NET_MSG.has(m.t))return;if(host)wr(conns[k],m);else wr(conn,{...m,to:k})};            // message one client by slot id
const show=id=>{document.querySelectorAll('.ov').forEach(e=>e.classList.toggle('on',e.id==id));for(const k in kd)kd[k]=0;mb[0]=mb[2]=0;$('mdp').classList.remove('on');if(id=='menu'){NX.g=0;NX.nw=[];nxtPaint();modeReset();fitMenu();menuBest()}updTB(id)};   // one overlay at a time; held keys never carry over
function recv(m,from){                                                               // host: tag the sender, relay, then handle what is for us
  m.from=from;
  if(m.b)conns.forEach((c,k)=>k!==from&&wr(c,m));
  else if(m.to!=null&&m.to!==0){wr(conns[m.to],m);return}
  onData(m)}
function lobbyReset(){lobby.lk=[];lobby.lk2=[];lobby.cls=[];lobby.cls2=[];lobby.ready=[];lobby.r=[];lobby.ping={};lobby.pingT={};partnerPick=0}
const ROOM_ABC='abcdefghjkmnpqrstuvwxyz23456789',newCode=()=>Array.from({length:5},()=>ROOM_ABC[Math.random()*ROOM_ABC.length|0]).join('');   // no 0 / o, 1 / i / l: codes are read aloud
const NO_TXT={ver:'You and your friend have different versions of the game. Both of you need the same stick-brawl.html file.',full:'This room is full (4 players).',busy:'Your friends are in the middle of a match. Try again when they are back in the room.'};
function hostGame(){
  if(peer)peer.destroy();host=true;cid=0;conns=[];conn=null;solo=localMode=0;lobbyReset();LINK.tok=[];
  const code=newCode();$('code').textContent='';$('st').textContent='Opening a room…';
  const R=peer=roomHost(code,{ready:()=>{if(peer!==R)return;$('code').textContent=code.toUpperCase();$('st').textContent='Share this code. Waiting for players (up to 3 guests)…'},
    dup:()=>{if(peer===R)hostGame()},conn:c=>{if(peer===R)hostConn(c)},
    fail:()=>{if(peer!==R)return;R.destroy();peer=null;$('st').textContent='No connection to the internet, or a firewall blocks the game. Try another network.'}});
}
/* A new connection gets a seat only after its first message ('jn'): a guest may dial over two lines at once and keep just one of them. */
function hostConn(c){const rj=c.metadata&&c.metadata.rj;if(rj!=null){netRejoin(c,typeof rj=='string'?rj:'');return}   // 📡 a guest who lost the line
  let seen=0;const no=w=>{wr(c,{t:'no',w});setTimeout(()=>{try{c.close()}catch(e){}},600)},tm=setTimeout(()=>{if(!seen){seen=1;wr(c,{t:'bye'});setTimeout(()=>{try{c.close()}catch(e){}},600)}},9000);
  c.on('data',m=>{if(seen||!m||m.t!='jn')return;seen=1;clearTimeout(tm);if(m.v!==NET_VER){no('ver');$('st').textContent=NO_TXT.ver;if(state=='sel')toast('A friend tried to join with a different version of the game');return}
    if(state!='menu'&&state!='sel'||POV.isOpen()){no('busy');return}const k=[1,2,3].find(i=>!conns[i]);if(k==null){no('full');return}
    conns[k]=c;LINK.tok[k]=newTok();bindGuest(c,k);wr(c,{t:'hi',id:k,tk:LINK.tok[k],v:NET_VER});if(state=='menu')toSelect();ros()});
  c.on('close',()=>clearTimeout(tm))}
function joinGame(){
  const code=$('in').value.trim().toLowerCase();if(!code){$('st').textContent='Type the 5-letter room code first.';$('in').focus();return}
  if(peer)peer.destroy();host=false;cid=-1;conns=[];conn=null;solo=localMode=0;lobbyReset();$('code').textContent='';$('st').textContent='Connecting…';
  LINK.room=code;LINK.mine='';LINK.bye=0;LINK.why='';clearTimeout(LINK.jt);
  const D=peer=roomDial(code,{},RLY.lead,{relay:()=>{if(peer===D)$('st').textContent='Still connecting, now through a relay…'},
    open:c=>{if(peer!==D)return;conn=c;bindHost(c);wr(c,{t:'jn',v:NET_VER});LINK.jt=setTimeout(()=>{if(conn===c&&cid<0){LINK.why='The room does not answer. Ask your friend to open a new one.';lostNow()}},9000)},
    fail:w=>{if(peer!==D)return;peer=null;$('st').textContent=w=='none'?'Room not found. Check the code, and that your friend still has the room open.':'Could not connect. Check your internet connection, or try another network.'}});
}
function gone(k){if(!conns[k])return;if(netLive())netHold(k);else goneNow(k)}                      // mid-match: keep the slot for a while (see 55-net-recovery)
function lost(){if(!conn)return;if(!netLive()||!LINK.mine||LINK.bye){lostNow();return}
  const c=conn;conn=null;LINK.rj={until:performance.now()+NET_HOLD-1000,next:0,c:null};try{c.close()}catch(e){}netWait()}
function ros(){ // host: roster of connected players (+ chosen classes / ready flags), sent to every guest
  lobby.r=[0,1,2,3].map(k=>k==0?{c:sel,c2:partner,r:1}:conns[k]?{c:lobby.cls[k]||null,c2:lobby.cls2[k]||null,r:!!lobby.ready[k]}:null);
  send({t:'ros',co:coopMode,r:lobby.r,map:lobbyMap(),tm:teamMode,tg:tagMode,ch:chaseMode,sm:sportMode,bo:BO,mc:MAPS[lobbyMap()].custom?MAPS[lobbyMap()].code:0});updPI();updStart();updMode()}
const okCls=c=>typeof c=='string'&&c!='custom'&&Object.prototype.hasOwnProperty.call(C,c)?c:null;   // validate a class name from the network
const lobbyCount=()=>Math.max(1,(lobby.r||[]).filter(Boolean).length);                    // players in the online room (host included)
function updStart(){if(!host||solo||localMode||story.on||state!='sel')return;const g=lobby.r.slice(1).filter(Boolean),ok=g.length&&g.every(x=>x.r),n=g.length+1,tgBad=coopMode=='duel'?n!=2:(tagMode||sport24())&&n!=2&&n!=4;
  $('rb').disabled=!ok||tgBad;
  $('ss').textContent=!g.length?'Waiting for players… share the room code (2-4 players).':tgBad&&coopMode?'The duel is for exactly 2 players. Now: '+n+'.':tgBad&&sportMode?SPN[sportMode]+' needs 2 players (1v1) or 4 (P1+P2 vs P3+P4). Now: '+n+'.':tgBad?'🔁 Tag Mode needs 2 players (each brings a partner) or 4 players (2 teams). Now: '+n+'.':
    ok?'Everyone is ready: press Start Match!'+(coopMode?'  '+COOP_N[coopMode][1]+'.':'')+(chaseMode?'  (🏃 Chaser Tag: '+CHASE.t/60+' s, don\'t be IT at zero!)':'')+(tagMode?(n==2?'  (Tag 1v1: point + partner each)':'  (Tag: P1+P2 vs P3+P4)'):''):'Waiting for guests to press Ready ('+g.filter(x=>x.r).length+'/'+g.length+')…'}
/* ---------- LOBBY LATENCY: the host pings every guest once a second over the same data channel ('lp' -> 'lo'), keeps a smoothed RTT
   per slot and shares the table ('lpi') so every lobby card shows a live dot + ms. Own message types, lobby only (state 'sel', no
   rollback match running), so they never touch the lobby sync ('ros' / 'pick' / 'rdy' / 'go'). ---------- */
const PING_GOOD=80,PING_OK=150,PING_STALE=4000;
function pingHtml(k){if(k==0)return'<span class="png n" data-png="0">host</span>';const v=lobby.ping[k],t=lobby.pingT[k];
  if(host&&t!=null&&performance.now()-t>PING_STALE)return'<span class="png r" data-png="'+k+'" title="No ping reply for 4 s">timeout</span>';   // only the host sees replies stop
  if(v==null)return'<span class="png n" data-png="'+k+'">… ms</span>';
  return'<span class="png '+(v<PING_GOOD?'g':v<PING_OK?'y':'r')+'" data-png="'+k+'" title="Round trip to the host">'+Math.round(v)+' ms</span>'}
function pingPaint(){document.querySelectorAll('#pi [data-png]').forEach(e=>{const k=+e.dataset.png,d=document.createElement('div');d.innerHTML=pingHtml(k);e.replaceWith(d.firstChild)})}   // only the dots change: no full re-render
function lobbyPing(){
  if(state!='sel'||NET.on||REP.on||solo||localMode||story.on)return;
  if(host){let any=0;conns.forEach((c,k)=>{if(c&&c.open){any=1;wr(c,{t:'lp',c:performance.now()});if(lobby.pingT[k]==null)lobby.pingT[k]=performance.now()}});
    if(any)send({t:'lpi',p:lobby.ping});pingPaint()}}
setInterval(()=>{try{lobbyPing()}catch(e){}},1000);
function onData(m){switch(m.t){
  case'no':if(!host){LINK.why=NO_TXT[m.w]||'The room did not let you in.';lostNow()}break;
  case'hi':if(host)break;clearTimeout(LINK.jt);if(m.v!==NET_VER){LINK.why=NO_TXT.ver;lostNow();break}if(conn&&conn.relay)toast('Connected through a relay: a little slower than a direct line');cid=m.id;LINK.mine=typeof m.tk=='string'?m.tk:'';LINK.bye=0;toSelect();sendTo(0,{t:'pick',c:sel,p2:partner,...lookMsg()});break;
  case'pick':if(host&&state=='sel'){lobby.cls[m.from]=okPick(m.c);lobby.cls2[m.from]=okPick(m.p2);lobby.lk[m.from]=okLook(m.lk);lobby.lk2[m.from]=okLook(m.lk2);ros()}break;   // live pick (+ Tag partner), before Ready
  case'lp':if(!host)sendTo(0,{t:'lo',c:m.c});break;                                  // LOBBY LATENCY: host ping -> echo it back
  case'lo':if(host&&m.from!=null&&typeof m.c=='number'){const v=Math.max(0,performance.now()-m.c),o=lobby.ping[m.from];
    lobby.ping[m.from]=o==null?v:o*.6+v*.4;lobby.pingT[m.from]=performance.now();if(state=='sel')pingPaint()}break;
  case'lpi':if(!host&&m.p&&typeof m.p=='object'){lobby.ping=m.p;if(state=='sel')pingPaint()}break;   // the host's latency table
  case'fp':addFire({...m.f,own:0});break;                                              // fire patch from a remote fighter (display only)
  case'ue':ents.push({...m.e,own:0});break;                                            // ultimate entity from a remote fighter (display + motion only)
  case'ush':{const e=ents.find(z=>z.id==m.id);if(e){e.dead=1;e.alive=0;const o=players[e.o];if(o)burst(o.x+e.dx,o.y-40,o.col,12)}}break;
  case'rm':projs=projs.filter(q=>q.id!=m.pid);break;                                   // a reflected projectile is removed at its shooter
  case'tp':{const t=players[m.tid];if(t&&t.own===cid){t.x=m.x;t.y=m.y;t.vx=t.vy=0;t.stun=12;t.g=0;t.px=t.x;t.py=t.y;if(m.j)t.jl=Math.max(t.jl,1)}}break;   // swapped: airborne victims regain a jump
  case'cb':{const p=players[m.id];if(p){p.cbN=m.n;p.cbT=fr}}break;                                                           // combo counter display   // Shadow swap                                              // (guest) the host gave us a slot
  case'ros':lobby.r=Array.isArray(m.r)?m.r:[];if(m.mc&&!(MAPS[m.map]&&MAPS[m.map].code==m.mc))installMap(decodeMap(m.mc),m.mc);setMap(m.map);BO=m.bo==3?3:2;teamMode=!!m.tm;tagMode=!!m.tg;chaseMode=!!m.ch&&!tagMode;sportMode=okSport(m.sm);sportCpu=0;if(sportMode)tagMode=chaseMode=false;if(!tagMode)partnerPick=0;coopMode=okCoop(m.co);updMode();updPI();rbText();break;
  case'rdy':if(host){lobby.cls[m.from]=okPick(m.c);lobby.cls2[m.from]=okPick(m.p2);lobby.lk[m.from]=okLook(m.lk);lobby.lk2[m.from]=okLook(m.lk2);lobby.ready[m.from]=1;ros()}break;
  case'go':if(!Array.isArray(m.list)||m.list.length<2||m.list.some(s=>!s||!C[s.cls]))break;if(REP.on)stopReplay(1);teamMode=!!m.tm;tagMode=!!m.tg;chaseMode=!!m.ch&&!tagMode;sportMode=okSport(m.sm);sportCpu=0;if(m.mc&&!(MAPS[m.map]&&MAPS[m.map].code==m.mc))installMap(decodeMap(m.mc),m.mc);setMap(m.map);coSet(m.co);startList(m.list,m.sd,m.ph);break;
  case'cop':if(!host)coPan(m.p);break;case'cex':if(!host&&state!='menu')toSelect();break;                      // 🤝 co-op: the panel between two fights / back to the room
  case'dgo':if(!host)duOpen(m);break;case'dm':duMsg(m);break;                                       // 🥊 online duel
  case's':{const p=players[m.id];if(p&&p.ctrl=='remote'&&m.n===rn){                // state of a remote fighter (ignore stale rounds)
    if(state=='play'&&m.a>10&&p.an<9)snd(m.k?'sp':'sw',m.k?p.kc:p.jc);
    if(m.i>0&&!(p.dg>0))snd('dodge');
    p.tx=m.x;p.ty=m.y;p.vx=m.vx;p.f=m.f;p.hp=m.hp;p.an=m.a;p.k=m.k;p.q=m.q;p.par=m.r;p.sh=m.u;p.sb=m.w;p.wl=m.l|0;p.dg=m.i|0;p.ult=m.ul|0;p.sw=m.sw?{tid:m.sw-1,t:p.sw?p.sw.t:12}:null;lmSet(p,m.lb)}}break;
  case'lmb':{const p=players[m.id];if(p){lmOf(p)[m.k]=0;addProp(p.id,m.k,m.x,m.y,m.vx,m.vy,m.vr);burst(m.x,m.y,p.col,10)}}break;   // a remote fighter lost a limb
  case'h':if(players[m.tid])applyHit(players[m.tid],m);break;                      // a hit on one of OUR fighters: we are the authority
  case'dead':{const p=players[m.id];if(p&&p.alive){p.alive=false;burst(p.x,Math.min(p.y,H-20)-40,p.col,14);snd('ko');koDeath(p)}}break;
  case'rend':applyRend(m.w);break;
  case'slo':if(slowT<=0&&players[m.tid])startSlow(players[m.tid]);break;
  case'p':m.q.own=0;projs.push(m.q);break;
  case'g':gad=gad.filter(q=>q.o!==m.o).concat(m.gs.map(g=>({...g,own:0})));break;   // turrets of a remote fighter (display only)
  case'clk':if(!host&&players.length&&state!='over')mt=m.c+8;break;                 // host's platform clock
  case'pg':sendTo(host?m.from:0,{t:'po',c:m.c});break;                              // ping / pong => latency for dodge grace
  case'po':{const l=Math.min(12,(performance.now()-m.c)/2/16.7);lagF=lagF?lagF*.7+l*.3:l}break;
  case'cr':crate=m.c;break;                                                         // crates: the host owns them
  case'pk':if(host&&crate&&crate.id==m.id){const b=crate.b;crate=null;send({t:'gone',id:m.id});sendTo(m.from,{t:'ok',pid:m.pid,b})}break;
  case'ok':if(players[m.pid])grant(players[m.pid],m.b);break;
  case'gone':if(crate&&crate.id==m.id)crate=null;break;
  case'rr':if(!host&&!NET.on){RR=m.r;if(m.bm!=null&&players[m.bm])rrBoomFx(players[m.bm])}break;                  // Rulebook Roulette: the host's law / bomb
  case'rrp':if(host&&!NET.on&&RR.b&&RR.b.id===m.f&&!(RR.b.cd>0))rrPass(m.f,m.to);break;
  case'ri':netRecv(m);break;                                                       // ROLLBACK: a remote fighter's input for one tick
  case'rq':netQuit(m.i,m.f|0);break;                                                // a guest left: their fighter stops at tick f
  case'rh':netRhash(m);break;                                                       // state checksum of a confirmed tick
  case'ka':case'rj':case'rjc':case'rib':case'sy':case'rs':case'bye':netLink(m);break;                 // 📡 desync repair + reconnect
  case'em':emoRecv(m);break;case'rv':if(host&&m.from)rvVote(m.from);break;case'rvs':if(!host){RV.n=m.n|0;RV.of=m.of|0;if(!RV.n)RV.v={};rvPaint()}break;   // 💬 emotes + rematch votes
  case'again':if(COOP.on)break;if(REP.on){REP.again=1;break}if(state=='over'){if(host)send({t:'again'});toSelect()}break;
}}

/* ---------- lobby flow ---------- */
function rbText(){
  const sv=story.on&&C[sel]?loadSave(sel):null,cont=!!(sv&&sv.stage>0&&!sv.done),sm=story.on&&C[sel]?storyMeta(sel):null;   // story: one save per fighter -> Continue + New Campaign
  $('sc').style.display=cont?'':'none';if(cont)$('sc').textContent='▶ Continue (Chapter '+(sv.stage+1)+'/'+sm.ch.length+')';
  const lp=localPick.length,lo='P'+(localOwner(lp)+1)+(tagMode&&localN==2?(lp%2?' partner':' point'):'');   // local Tag (2 players): point, then partner
  $('rb').textContent=story.on?(cont?'↻ New Campaign':'Begin Campaign'):solo?'Ready!':localMode?'Lock in '+lo:host?'Start Match':'Ready!';
  $('ss').textContent=story.on&&!sm?'Random hero: revealed when you begin. A hero with an unfinished story continues it, nothing is overwritten.':story.on?C[sel].n+'\'s story: "'+sm.t+'". '+(cont?'Continue it, or start it over from Chapter 1.':'Every fighter has their own campaign.')+(sv&&sv.beaten?'  ★ Beaten':'')+'  Progress auto-saves after every chapter.':solo?'Training: pick your class and map, then press Ready. (Esc = back)':
    localMode?lo+': pick a fighter.  P1 '+keyMove()+' + '+key('a')+' '+key('s')+' '+key('dg')+(tagMode?' '+key('tg')+' tag':'')+' · P2 '+keyMove('kb2')+' + '+key('a','kb2')+' '+key('s','kb2')+' '+key('dg','kb2')+(tagMode?' '+key('tg','kb2')+' tag':'')+' · P3/P4 gamepads (else AI) · Esc = back'+(sportMode?'  ·  '+SPN[sportMode]+(sportCpu==2?' time trial':sportCpu?' vs CPU':'')+': every fighter has their own '+SPN[sportMode].replace(/^\S+ /,'')+' stats and an ability on '+key('tg')+' (P2 '+key('tg','kb2')+', pad RB)':'')+(chaseMode?'  ·  🏃 Chaser Tag: '+CHASE.t/60+' s, hit someone to pass IT':'')+(tagMode?(localN==2?'  ·  🔁 Tag: each player picks a point fighter + a partner':'  ·  🔁 Tag: P1+P2 vs P3+P4'):''):
    host?'':'Pick a class, then press Ready.'+(coopMode?'  '+COOP_N[coopMode][0]+': '+COOP_N[coopMode][1]+'.':'')+(sportMode?'  '+SPN[sportMode]+' (no combat).':'')+(chaseMode?'  🏃 Chaser Tag: whoever is IT when the clock hits 0 explodes. Hit someone to pass IT!':'')+(tagMode?'  🔁 Tag Mode: in a 2-player room also choose a Partner (button or right-click a card). '+key('tg')+' = tag / assist.':'');if(GNT.sel)gntSelText()}
function toSelect(){
  if(REP.on)stopReplay(1);coEnd();NET.on=0;netWait();if(solo||localMode||story.on)coopMode='';if(coopMode){teamMode=tagMode=chaseMode=false;sportMode='';sportCpu=0}
  players=[];me=null;projs=[];fires=[];ents=[];state='sel';ready=false;localPick=[];slowT=0;hov=null;if(host)lobby.ready=[];
  show('sel');$('rb').disabled=false;
  $('maps').classList.toggle('lock',!host||!!story.on);$('mh').textContent=story.on?'Story arenas are chosen for you.':host?'Pick the map:':'The host picks the map:';
  $('bk').style.display='';$('bk').textContent=(solo||localMode||story.on)?'← Main Menu':'← Leave Room';   // offline: back to the menu (also Esc); online: leave the room
  $('ai').style.display=solo?'':'none';$('dm').style.display=solo?'':'none';if(typeof mapId=='string')setMap(SPORT_BACK);SPORT='';if(solo||story.on)sportMode='';if(!sportMode)sportCpu=0;
  $('np').style.display=localMode&&!sportCpu&&!GNT.sel?'':'none';$('tm').style.display=(host&&!solo&&!story.on&&!sportCpu&&!GNT.sel)?'':'none';
  if(chaseMode&&tagMode)chaseMode=false;if(chaseMode)teamMode=false;if(sportMode){tagMode=chaseMode=false;teamMode=sport24();if(localMode&&!sportCpu&&(localN==3&&sport24()))localN=4}                       // 🏃 Chaser Tag is every fighter for themselves
  if(tagMode)teamMode=true;if(tagMode&&localMode&&localN==3)localN=4;partnerPick=0;if(!okPick(partner))partner='tank';
  $('np').textContent='Players: '+localN;updMode();
  if(solo)dummyCls=rndClass();
  if(sel=='custom'&&(!C.custom||isOnline()))sel='ninja';buildCats();                     // the Custom Fighter is offline-only
  rbText();if(host&&!solo&&!localMode&&!story.on)ros();else updPI();if(solo){dummyPick=0;updDm()}if(GNT.sel)gntSelText();boPaint()
}
function spawn(){
  const M=MAPS[mapId],L=lobby.list,old=players,tm=teamMode&&L.length==4;PL=M.pl;cv.style.background='linear-gradient('+M.c+')';
  players=L.map((s,i)=>{const sp=COOP.on?coSpot(L,i,M):M.sp[i],p=mk(s.cls,sp[0],sp[0]<600?1:-1);p.y=sp[1];p.id=i;p.own=s.own;p.ctrl=REP.on?(s.ctrl=='ai'?'ai':'rep'):COOP.on&&s.ctrl=='ai'?'ai':s.own===cid?(s.ctrl||'kb'):NET.on?'net':'remote';   // net = rollback-simulated remote, rep = replay
    p.name='P'+(i+1);p.team=tm?i>>1:i;p.tx=p.x;p.ty=p.y;p.ult=rn>1&&old[i]?old[i].ult||0:0;       // ult meter carries over between rounds
    p.pi=Math.min(3,L.slice(0,i).filter(q=>q.cls===s.cls).length);p.col=pcol(p.c.col,p.pi);
    cosApply(p,s);guardInit(p,rn>1&&old[i]);p.gma=p.ctrl!='ai'&&p.ctrl!='remote'&&p.ctrl!='net'&&p.ctrl!='rep'&&auraHas(s.cls);                                            // GRANDMASTER AURA (unlocked by beating Story Mode with this hero)
    if(s.team!=null)p.team=s.team;if(s.name)p.name=s.name;                                              // STORY overrides: team, name, HP, speed, dark clone, boss traits
    if(s.hp){p.hp=p.mhp=s.hp}if(s.spd)p.c={...p.c,spd:p.c.spd*s.spd};if(s.dark){p.pi=2;p.col=pcol(p.c.col,2)}if(s.col)p.col=s.col;if(s.j)p.c={...p.c,jumps:p.c.jumps+s.j};if(s.o)Object.assign(p,COOP.on?dclone(s.o):s.o);if(s.ctrl=='ai')dfPut(p,s.df);
    if(s.cx)p.c={...p.c,sp:{...p.c.sp,...s.cx}};                                                       // story-only special-move tuning (Master Duelist)
    if(story.on&&i==0){p.hp=p.mhp;p.ult=story.ult||0}                                                  // story: the hero starts EVERY chapter at full HP (ult meter carries over)
    return p}); // duplicate class => alternate palette
  me=REP.on?players[REP.R.me]||players[0]:players.find(p=>p.own===cid&&p.ctrl!='ai'&&p.ctrl!='remote'&&p.ctrl!='net')||players[0];players.forEach(p=>keepDeep(p.c));
  projs=[];fx=[];pt=[];nums=[];gad=[];fires=[];ents=[];crate=null;wpn=[];slowT=0;endT=0;koFx=null;koFlash=0;props=[];mt=0;movePl();PL.forEach(q=>q.dx=q.dy=0);nd=1200+(rnd()*300|0);CAM.on=0;sdReset();
  tagSpawn();chSpawn();envReset();propsReset();sportSpawn();if(COOP.on)coSpawned();                                                          // envReset: intact platforms + fresh levers every round
}
function startList(list,sd,ph){setBal(REP.on?REP.R&&REP.R.mv||0:2);SPORT=solo||story.on||roster.on?'':okSport(sportMode);if(SPORT){tagMode=chaseMode=false;teamMode=SPORT!='race'&&list.length==4;sportRules(REP.on?REP.R&&REP.R.sr||1:SRL)}sportMap();   // 🏆 sports: own arena, teams of 2 with 4 players
  lobby.list=list;phBegin(list,ph);MF=null;rvReset();wins=[0,0,0,0];rn=1;fr=0;pid=0;TK=0;hs=0;RS=(sd==null?newSeed():sd)>>>0;   // seeded: replays + rollback
  TG={on:tagMode&&list.length==4&&!solo&&!story.on&&!roster.on?1:0,cd:[0,0]};if(TG.on)teamMode=true;   // 🔁 TAG MODE: 2 teams of point + bench partner
  CH={on:chaseMode&&!TG.on&&list.length>=2&&!solo&&!story.on&&!roster.on?1:0};if(CH.on)teamMode=false;   // 🏃 CHASER TAG: everyone for themselves
  keepDeep(C);keepDeep(MAPS);keepDeep(MV);keepDeep(THROW);netBegin(list);spawn();NET.me=Math.max(0,players.indexOf(me));if(REC.on)REC.R.me=NET.me;state='count';cnt=SPORT?RACE.cnt:solo?60:180;fm=0;if(SPORT=='race')ghostLoad();show('')}
function startMatch(){ // host: everyone connected and ready
  const ks=[0,1,2,3].filter(k=>k==0||conns[k]),c1=k=>k==0?sel:lobby.cls[k]||'ninja',c2=k=>k==0?partner:lobby.cls2[k]||rndClass(),lk=(k,n)=>{const l=(n==1?c1(k):c2(k))===RANDOM?null:k==0?myLook(n==1?sel:partner):(n==1?lobby.lk:lobby.lk2)[k];return l?{lk:l}:{}};
  if(ks.length<2)return;
  if(coopMode){if(coopMode=='duel'&&ks.length!=2)updStart();else coStart(ks);return}
  if((tagMode||sport24())&&ks.length!=2&&ks.length!=4){updStart();return}                                // Tag: 2 players (point + partner each) or 4 (one fighter each)
  const list=tagMode&&ks.length==2?ks.flatMap(k=>[{own:k,...rollPick(c1(k)),ctrl:'kb',...lk(k,1)},{own:k,...rollPick(c2(k)),ctrl:'kb',...lk(k,2)}]):ks.map(k=>({own:k,...rollPick(c1(k)),ctrl:'kb',...lk(k,1)}));   // Random is drawn here, not earlier
  const sd=newSeed(),ph=phFor(list),lm=lobbyMap();send({t:'go',list,map:lm,tm:teamMode,tg:tagMode,ch:chaseMode,sm:sportMode,mc:MAPS[lm].custom?MAPS[lm].code:0,sd,ph});startList(list,sd,ph)}   // ph = rivalry carry-over (crown / streak)
function startLocal(){ // local party: P1 kb1, P2 kb2, P3/P4 gamepads (AI if no pad). Tag with 2 players: slots 0+1 = P1, 2+3 = P2
  aiOn=1;if(GNT.sel){gntStart(localPick[0]);return}if(sportMode&&sportCpu){startList([{own:0,...rollPick(localPick[0]),ctrl:'kb'}].concat(sportCpu==1?[{own:0,cls:rndClass(),ctrl:'ai'}]:[]));return}const pad=i=>typeof navigator!='undefined'&&navigator.getGamepads&&navigator.getGamepads()[i];
  startList(localPick.map((c,i)=>{const o=localOwner(i),ai=o>1&&!pad(o-2);return{own:0,...rollPick(c),ctrl:o<2?['kb1','kb2'][o]:ai?'ai':'pad'+(o-2),...(ai&&!sportMode?dfOf(SET.cpu):{})}}))}
// Round result (decided by the host): w = winning unit (player id, or team in 2v2), -1 = nobody
function applyRend(w){if(state=='ko'||state=='over')return;state='ko';kc=110;koTxt=w<0?'DOUBLE K.O.':'K.O.!';if(w>=0)wins[w]++;phRound(w);snd(me&&w==unit(me)?'win':'ko')}
function endKo(){if(COOP.on){coAfter();return}if(GNT.on){gntAfter();return}if(story.on){storyAfter();return}
  if(SPORT){sportEnd();return}
  if(CH.on){const L=players[CH.it],nm=L?L.name+' ('+L.c.n+')':'?';                                // 🏃 CHASER TAG: one timed match, IT loses
    end(CH.left?'🏁 Not enough players left: match over':localMode||!me?'💥 '+nm+' was IT: everyone else escapes!':me.id===CH.it?'💥 You were IT when the clock hit zero!':'🏆 You escaped! '+nm+' was IT');
    const acc=$('acc');if(acc&&state=='over')acc.insertAdjacentHTML('afterbegin',chSummary());return}
  const mw=wins.findIndex(v=>v>=winNeed());
  if(mw>=0)end(me&&mw==unit(me)?'🏆 You win the match! ('+wins[mw]+' rounds)':'💀 '+(TM()?'Team ':'Player ')+(mw+1)+' wins the match');
  else{rn++;spawn();state='count';cnt=120;fm=0}}
function end(t){
  if(REP.on){state='over';REP.done=1;repHud();return}                                          // a replay finished: hold the last frame
  if(REC.on){REC.on=0;try{REC.cur=REC.code=encodeReplay();localStorage.setItem(RP_KEY,REC.code)}catch(e){}}progMatch(t);   // 📼 the match just played
  bgmJingle(/^🏆/.test(t)||localMode||!me?'win':'lose');                                         // results jingle
  state='over';$('rt').textContent=t;phAccolades(wins.findIndex(v=>v>=winNeed()));$('rtw').style.display=host||localMode?'':'none';$('rtw').textContent=SPORT?'↻ Play Again':'🎲 Rematch with Twist';$('wr').style.display=$('wcp').style.display=REC.cur?'':'none';$('wmsg').textContent='';rvReset();
  setTimeout(()=>state=='over'&&!REP.on&&show('res'),700)}
// jc / kc / uc = the class whose Basic attack / Special / Ultimate this fighter uses (all = cls, except the Workshop's Custom Fighter)
function mk(cls,x,f){const c=C[cls];return{cls,c,jc:c.gear||cls,kc:c.spc||cls,uc:c.ult||cls,x,y:500,vx:0,vy:0,f,hp:c.hp,mhp:c.hp,jl:0,g:0,cd1:0,cd2:0,m2:1,q:0,atk:null,stun:0,dash:0,an:0,k:0,t:0,par:0,sh:0,sb:0,dr:0,gi:0,lv:0,col:c.col,pi:0,wl:0,wk:0,dg:0,dgx:0,dgy:0,dgcd:0,dgg:0,ult:0,arm:0,blk:0,inv:0,sc:0,sv:null,ex:0,ey:0,us:null,held:null,sw:null,cbN:0,cbT:-999,alive:true,id:0,own:0,ctrl:'remote',team:0,name:''}}
$('hb').onclick=()=>{coopMode='';story.on=0;sportMode='';sportCpu=0;hostGame()};$('jb').onclick=()=>{coopMode='';story.on=0;sportMode='';sportCpu=0;joinGame()};
$('rb').onclick=()=>{
  if(story.on){const r=sel===RANDOM;if(r)sel=rndClass();const sv=r&&loadSave(sel);if(sv&&sv.stage>0&&!sv.done)continueCampaign();else newCampaign(sel)}                                                        // story: rb = Begin / ↻ New Campaign (wipes the saved progress)
  else if(solo)startList([{own:0,...rollPick(sel),ctrl:'kb'},{own:0,...dummyRoll(),ctrl:'ai'}]);
  else if(localMode){localPick.push(sel);if(localPick.length>=localNeed())startLocal();else{rbText();updPI()}}
  else if(host)startMatch();
  else if(conn){ready=true;partnerPick=0;$('rb').disabled=true;$('rb').textContent='Waiting…';$('maps').classList.add('lock');sendTo(0,{t:'rdy',c:sel,p2:partner,...lookMsg()});updMode();updPI()}};
$('rm').onclick=()=>{if(REP.on)return;if(!solo&&!localMode&&!story.on){if(host)send({t:'again'});else if(conn)sendTo(0,{t:'again'});else{leaveMatch();return}}toSelect()};
// 🎲 REMATCH WITH TWIST: same fighters + map, one Arena Law stays on for the whole match (host / local party decides; travels in 'go' + replays)
$('rtw').onclick=()=>{const list=lobby.list&&noRd(lobby.list);if(!(host||localMode)||REP.on||!list||(list.length<2&&!sportMode))return;
  if(!localMode&&!solo&&list.some(s=>s.own&&!conns[s.own])){$('wmsg').textContent='A player left: use Rematch instead.';return}
  let tw=Math.random()*LAWS.length|0;if(chaseMode&&tw==2)tw=(tw+1+(Math.random()*(LAWS.length-1)|0))%LAWS.length;   // Chaser Tag: no second hot potato
  const ph={...phFor(list),tw:sportMode?-1:tw};
  if(localMode||solo){startList(list,null,ph);return}
  NET.on=0;const sd=newSeed(),lm=lobbyMap();send({t:'go',list,map:lm,tm:teamMode,tg:tagMode,ch:chaseMode,sm:sportMode,mc:MAPS[lm].custom?MAPS[lm].code:0,sd,ph});startList(list,sd,ph)};
// local lobby changes restart the lock-in sequence (the number / order of picks depends on them)
const localRestart=()=>{if(!localMode||state!='sel')return;localPick=[];rbText();updPI();dfPaint()};
$('np').onclick=()=>{if(state!='sel'||!localMode)return;localN=tagMode||sport24()?(localN==2?4:2):localN>=4?2:localN+1;$('np').textContent='Players: '+localN;localRestart()};   // Tag: 2 or 4
$('tm').onclick=()=>{if(state!='sel'||!host||solo||story.on)return;if(!localMode){mdOpen();return}                                   // free-for-all -> 2v2 -> 🔁 Tag 2v2 -> 🏃 Chaser Tag -> 🏁 🏐 ⚽ -> free-for-all
  if(sportMode){sportMode={race:'volley',volley:'soccer',soccer:''}[sportMode];teamMode=sport24()}else if(chaseMode){chaseMode=false;sportMode='race'}else if(tagMode){tagMode=false;teamMode=false;chaseMode=true}else if(teamMode)tagMode=true;else teamMode=true;partnerPick=0;
  if((tagMode||sport24())&&localMode&&localN==3){localN=4;$('np').textContent='Players: 4'}
  updMode();if(localMode)localRestart();else ros()};
