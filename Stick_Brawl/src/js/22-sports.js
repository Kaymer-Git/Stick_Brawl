/* ===================== 🏆 SPORTS & ARCADE (non-combat modes): 🏁 parkour race · 🏐 volleyball · ⚽ soccer =====================
   sportMode = the lobby choice ('' = fighting), SPORT = the mode of the running match. Travels like Tag / Chaser: 'ros', 'go', replay header (R.sm).
   SIMULATION STATE (deep-copied by snap(), restored by unsnap(), every field mixed into hashState()):
     raceState  {t, k0, done, w, cr[] (crumble fuse per platform), lv[] (frames a lever stays on), pl[] {cp, ct, ft, rs, rt, ox, oy}}
     volleyBall {x, y, vx, vy, radius, spin, rot, trailColor, lastHitTeam, touchCount, ...rally: ph, pt, srv, score, hc[]}
     soccerBall {x, y, vx, vy, rot, vr, radius, lastKickTeam, ...match: ph, pt, half, t, score, hc[]}
   plus the fighter fields p.spA / p.spT (sport swing + frames left), p.slide / p.slCd (slide tackle / dive).
   DETERMINISM: 60 Hz ticks from step(), only + - * / and sqrt, values snapped to 1/1024 (qz); the AI uses the seeded rnd().
   COMBAT: dealHit() / applyHit() return at once, upd() hands J / K / dash to sportAct() instead of fire(), and phOn() is false (no
   laws, sudden death, streaks). Every fighter starts from the same ATHLETE body; v2 adds sport stats (equal totals) and one ability. */
const ATHLETE={spd:5.6,jumps:2,jv:-13,gv:.6,air:1},TEAMC=['#3b82f6','#ef4444'],TEAMN=['BLUE','RED'];
const sportIs2=()=>SPORT=='volley'||SPORT=='soccer';
const sportQuit=()=>players.length>1&&(sportIs2()?!(players.some(p=>p.alive&&p.team==0)&&players.some(p=>p.alive&&p.team==1)):players.filter(p=>p.alive).length<2);
function sportMap(){                                                       // startList(): the lobby's arena decides which course / court / pitch is loaded; the lobby's map comes back afterwards
  if(SPORT){if(typeof mapId=='number')SPORT_BACK=mapId;sportArena(SPORT_BACK);setMap(SPORT)}else if(typeof mapId=='string')setMap(SPORT_BACK)}
function basePos(p){if(SPORT=='race')return COURSE.cps[0];const n=players.length==4,k=n?p.id%2:0,s=p.team?1:-1;
  return SPORT=='volley'?[VB.nx+s*(n?(k?430:190):300),VB.fy]:[SB.W/2+s*(n?(k?700:260):340),SB.fy]}
function sportPlace(p,x,y){p.x=p.px=x;p.y=p.py=y;p.vx=p.vy=0;p.g=1;p.stun=p.dash=p.dg=p.dgg=p.wk=p.sk=p.ff=p.jh=p.bj=p.ba=p.bs=p.wl=p.cy=p.dr=0;p.atk=null;p.jl=p.c.jumps-1;p.spA=p.spT=p.slide=p.slCd=0;if(SRV>=2)p.vlT=p.vlO=p.wrT=p.wrI=0;if(SRV>=3)p.trp=p.jo=0;if(SRV>=4)p.fal=p.chk=0}
function sportSpawn(){raceState=volleyBall=soccerBall=null;if(!SPORT)return;                     // end of spawn()
  for(const p of players){if(SRV>=2)sportBody(p);else{p.c={...p.c,...ATHLETE};keepDeep(p.c)}p.ult=0;const b=basePos(p);sportPlace(p,b[0],b[1]);p.f=SPORT=='race'||!p.team?1:-1;p.tx=p.x;p.ty=p.y;
    if(sportIs2()){p.pi=0;p.col=(SET.cb?[['#3b9eff','#7dd3fc'],['#ff9f1c','#ffd166']]:[['#60a5fa','#22d3ee'],['#f87171','#fb923c']])[p.team][players.length==4?p.id%2:0]}}
  if(SPORT=='race'){raceState={t:0,k0:0,done:0,w:-1,cr:PL.map(()=>0),lv:COURSE.levers.map(()=>0),pl:players.map(()=>({cp:0,ct:0,ft:0,rs:0,rt:0,ox:0,oy:0}))};raceGates()}
  else if(SPORT=='volley'){volleyBall={x:0,y:0,vx:0,vy:0,radius:VB.r,spin:0,rot:0,trailColor:'#fff',lastHitTeam:-1,touchCount:0,ph:'serve',pt:0,srv:0,sn:[0,0],score:[0,0],win:-1,why:'',hc:[0,0,0,0],dig:-1,pw:0,hits:0,px:0,py:0,prot:0};
    vbServe(rnd()<.5?0:1)}
  else{soccerBall={x:0,y:0,vx:0,vy:0,rot:0,vr:0,radius:SB.r,lastKickTeam:-1,lastP:-1,pos:-1,ph:'live',pt:0,half:1,t:SB.half,score:[0,0],win:-1,hc:[0,0,0,0],pw:0,still:0,px:0,py:0,prot:0,...(SRV>=2?{ok:0,os:0,ot:0}:{})};sbReset()}}
// ---- the input interceptor: step() -> sportIn() (locks) -> upd() -> sportAct() (J / K / ground dash become sport moves) ----
const sportLock=p=>SPORT=='race'?!!(raceState&&raceState.pl[p.id].ft):SPORT=='soccer'?soccerBall.ph!='live'&&soccerBall.pt<=SB.reset:false;
const sportIn=(p,K)=>SPORT&&sportLock(p)?ZERO:K;                             // (the real input was still read and recorded)
function sportAct(p,K){                                                     // called by upd() after the fighter moved, in place of attacks / specials / ultimates
  p.spK={l:K.l|0,r:K.r|0,u:K.u|0,dn:K.dn|0};if(p.spT>0&&--p.spT==0)p.spA=0;if(p.slide>0)p.slide--;if(p.slCd>0)p.slCd--;
  if(state!='play'||sportLock(p)||p.swinging||SRV>=3&&p.stun>0)return;const V2=SRV>=2,sl=V2?(SPORT=='volley'?spS(p,1):spS(p,2)):0;if(V2)abUse(p,K);
  const k=p.bs>0?2:p.ba>0?1:0;
  if(k&&!p.spT&&!p.cd1&&!(p.slide>0)){p.spA=k;p.spT=SPORT=='volley'?VB.act:8;p.an=12;p.k=k-1;p.cd1=13;p.ba=p.bs=0;snd('sw')}
  if(K.dodge&&p.g&&!(p.slCd>0)&&SPORT!='race'){const d=(K.r?1:0)-(K.l?1:0)||p.f;p.f=d;p.slide=SLIDE.t;p.slCd=SLIDE.cd-sl*4;p.wk=SLIDE.t;p.vx=qz(d*SLIDE.v*(1+sl*.025));p.sk=0;snd('dodge')}}   // SLIDE TACKLE / volleyball dive
const SLIDE={t:20,v:10.5,cd:55};
function sportPrev(){for(const b of[volleyBall,soccerBall])if(b){b.px=b.x;b.py=b.y;b.prot=b.rot}}
function sportTick(){if(!SPORT)return;if(SRV>=2)abTick();                                        // step(), after the fighters moved
  if(state=='play'&&sportQuit()){state='ko';kc=90;koTxt='';return}
  if(SPORT=='race')raceTick();else if(SPORT=='volley')vbTick();else sbTick()}
function sportFall(p){if(SPORT=='race'){raceReset(p);return}const b=basePos(p);sportPlace(p,b[0],b[1])}
function sportHash(s,mix){const go=v=>{if(typeof v=='number')mix(v);else if(typeof v=='boolean')mix(v?1:0);else if(typeof v=='string'){mix(v.length);for(let i=0;i<v.length;i++)mix(v.charCodeAt(i))}else if(v)for(const k in v)go(v[k])};
  for(const o of[s.raceState,s.volleyBall,s.soccerBall])if(o){go(o);for(const p of s.players){mix(p.spA);mix(p.spT);mix(p.slide);mix(p.slCd);mix(p.dgcd);mix(p.inv);if(SRV>=2)for(const k of['abT','abC','vlT','vlO','wrT','wrI'])mix(p[k]);if(SRV>=3){mix(p.trp);mix(p.jo)}if(SRV>=4){mix(p.fal);mix(p.chk)}}}}

/* ===================== 🏁 MODULE 1: PARKOUR =====================
   The course is an ordinary map (MAPS.race: platforms, pads, props, lz) plus cps [x, feetY] (cps[0] = start), levers {x, y, k:'bridge'|'laser'}
   and the finish box. Platforms: cr = shatters RACE.crumble frames after the first step, br:n = solid only while lever n runs.
   Nothing kills: the abyss, lava, lasers and moving pendulums all call raceReset(). */
const RACE={fall:760,inv:30,crumble:18,regen:150,lever:240,slip:600,beam:420,cnt:120,best:2};
const COURSE=MAPS.race={n:'Skyline Sprint',d:'Parkour course',col:'#33406e',top:'#5ee7ff',c:'#131a44,#070914',bz:[-1e4,1e5,-1e9],sp:[[60,500],[60,500],[60,500],[60,500]],
  pl:[{x:-260,y:500,w:960,h:60,sd:1},{x:360,y:446,w:60,h:54,sd:1},{x:830,y:430,w:150},{x:1090,y:360,w:150},{x:1340,y:460,w:520,h:60,sd:1},     // start, hurdle, hops
      {x:1560,y:90,w:40,h:230,sd:1},{x:1700,y:170,w:160,h:290,sd:1},                                                                           // 5-6 wall-kick shaft
      {x:1950,y:240,w:110,cr:2},{x:2150,y:240,w:110,cr:2},{x:2350,y:240,w:110,cr:2},{x:2560,y:300,w:460,h:50,sd:1},                              // 7-9 crumbling, 10 launch deck
      {x:3400,y:360,w:560,h:50,sd:1},{x:4960,y:360,w:520,h:50,sd:1},{x:5480,y:360,w:520,h:16,sd:1,br:0},{x:6000,y:360,w:860,h:50,sd:1},{x:6180,y:225,w:120},   // 11 pendulums, 12 after the bars, 13 bridge, 14 laser hall, 15 lever ledge
      {x:6990,y:420,w:560,h:60,sd:1}],                                                                                                          // 16 finish
  pads:[{pi:10,o:385,w:60,h:290,vx:9.5,lk:46}],
  props:[{t:'pendulum',x:3630,y:130,len:190,a:1.1},{t:'pendulum',x:3850,y:130,len:190,a:-1.1},{t:'bar',x1:4100,y1:215,x2:4170,y2:215},{t:'bar',x1:4400,y1:215,x2:4470,y2:215},{t:'bar',x1:4700,y1:215,x2:4770,y2:215}],
  lz:[{x:3990,y:620,w:940,h:300}],cps:[[60,500],[1400,460],[2610,300],[3450,360],[5010,360],[6050,360]],
  levers:[{x:5130,y:360,k:'bridge'},{x:6240,y:225,k:'laser'}],lasers:[{x:6560,y0:-500,y1:360,lv:1}],fin:{x:7260,w:70,y:420,h:210}};
COURSE.pl.forEach(q=>{q.bx=q.x;q.by=q.y;q.wall=wallOf(q)});
const raceProps=P=>P.flatMap(d=>d.t=='bar'?players.map(()=>d):[d]);         // one copy of each trapeze per racer: nobody can block a bar
const raceSlip=p=>{if(SPORT!='race'||!raceState||raceState.pl[p.id].ft)return false;let m=-1e9;for(const q of players)if(q!==p&&q.alive)m=Math.max(m,q.x);return m-p.x>RACE.slip};   // SLIPSTREAM: > 600 px behind the leader
function raceGates(){PL.forEach(s=>{if(s.br!=null)s.gone=raceState.lv[s.br]>0?0:1e6})}     // bridges exist only while their lever runs
function raceReset(p){const r=raceState.pl[p.id],c=COURSE.cps[r.cp];                       // hazard: no damage, warp back to the last flag
  if(p.swinging){const b=propById(p.swinging);if(b)barFree(p,b);p.swinging=0}
  r.rs++;r.rt=raceState.t;r.ox=p.x;r.oy=p.y;for(const[x,y]of[[p.x,Math.min(p.y,RACE.fall)],c]){burst(x,y-45,'#a5f3fc',18);fx.push({x,y:y-45,r:60,t:15})}snd('warp');
  sportPlace(p,c[0],c[1]);p.brc=0;p.f=1;p.inv=RACE.inv}
function raceTick(){const S=raceState;if(state!='play'||S.done)return;
  if(!S.t)S.k0=TK;S.t++;
  for(let i=0;i<S.lv.length;i++)if(S.lv[i]>0&&--S.lv[i]==0)snd('clk');
  PL.forEach((s,i)=>{if(!s.cr||s.gone)return;                                              // CRUMBLING: 18 frames from the first step to the drop
    if(S.cr[i]>0){if(--S.cr[i]==0){s.hp=0;s.gone=RACE.regen;snd('shatter')}}
    else if(players.some(p=>p.alive&&p.g&&!p.gb&&p.gi===i&&p.y===s.y)){S.cr[i]=RACE.crumble;s.hp=1;snd('crack')}});
  let win=null;
  for(const p of players){const r=S.pl[p.id];if(!p.alive||r.ft)continue;
    COURSE.levers.forEach((L,i)=>{if(S.lv[i]>0)return;                                     // LEVER: touch it or strike it
      const touch=Math.abs(p.x-L.x)<24&&p.y>L.y-62&&p.y<=L.y+6,hit=p.spT>0&&Math.abs(p.x+p.f*30-L.x)<52&&Math.abs(p.y-L.y)<70;
      if(touch||hit){S.lv[i]=RACE.lever;snd('lever');burst(L.x,L.y-44,'#fde047',14);num(L.x,L.y-90,L.k=='laser'?'LASER OFF · 4 s':'BRIDGE DOWN · 4 s','#fde047',1)}});
    let bad=p.y>RACE.fall;
    for(const z of COURSE.lz)if(p.x>z.x&&p.x<z.x+z.w&&p.y>z.y)bad=true;
    if(!(p.inv>0)){for(const z of COURSE.lasers)if(!(S.lv[z.lv]>0)&&p.x+12>z.x-5&&p.x-12<z.x+5&&p.y>z.y0&&p.y-78<z.y1)bad=true;
      for(const q of stageProps)if(q.k=='pendulum'&&q.hazardActive&&propTouch(q,p.x-14,p.x+14,p.y-78,p.y,-3))bad=true}
    if(bad){raceReset(p);continue}
    for(let k=COURSE.cps.length-1;k>r.cp;k--){const c=COURSE.cps[k];if(Math.abs(p.x-c[0])<30&&p.y>c[1]-RACE.beam&&p.y<=c[1]+4){r.cp=k;r.ct=S.t;snd('chime',k);burst(c[0],c[1]-90,'#4ade80',16);break}}
    const F=COURSE.fin;if(p.x>=F.x&&p.x<=F.x+F.w&&p.y>F.y-F.h&&p.y<=F.y+4){r.ft=S.t;burst(p.x,p.y-50,'#fde047',26);if(!win||p.x>win.x)win=p}}
  raceGates();
  if(win){S.done=1;S.w=win.id;wins[win.id]++;state='ko';kc=players.length>1?150:70;koTxt='';snd('fanfare')}}
const raceT=t=>{const c=Math.floor(t*100/60);return Math.floor(c/6000)+':'+String(Math.floor(c/100)%60).padStart(2,'0')+'.'+String(c%100).padStart(2,'0')};   // M:SS.CC

/* ===================== 🏐 MODULE 2: VOLLEYBALL =====================
   Ball: gravity .38, drag .994 per tick, restitution .82 on sand, side walls and the net. Net = pillar up to y 320 with a round cap (a
   capsule: closest point on its segment). One contact = one touch; a team's 4th in a row, the ball on its sand, or out of bounds = a point.
   J = bump / set: vbArc() solves the launch so the ball lands at a chosen spot, raising the arc until it clears the net.
   K above the net (y < 320, airborne) = spike at 2.5 x base speed. Running into the ball = passive body dig. */
const VB={fy:500,L:0,R:1200,wall:-160,nx:600,hw:9,top:320,r:24,g:.38,e:.82,drag:.994,base:7,spike:2.5,act:9,hc:16,win:7,max:3,ptT:120,auto:300};
MAPS.volley={n:'Sunset Beach Court',d:'Stick Volleyball',col:'#d9a85b',top:'#ffe3a3',c:'#ff8a5c,#3b1d5e',bz:[-1e4,1e5,-1e9],sp:[[300,500],[900,500],[300,500],[900,500]],pl:[{x:-400,y:500,w:2000,h:240,sd:1}]};
MAPS.volley.pl.forEach(q=>{q.bx=q.x;q.by=q.y;q.wall=wallOf(q)});
// one tick of free flight (also used on copies by the landing reticle and the AI). Returns bits: 1 = sand, 2 = side wall, 4 = net, 8 = out
function vbFly(b){let ev=0;b.vy+=VB.g;b.vx*=VB.drag;b.vy*=VB.drag;const r=VB.r;
  for(let i=0;i<2;i++){b.x+=b.vx/2;b.y+=b.vy/2;
    if(VB.nb){}                                                                             // v2: no walls, a free zone
    else if(b.y>VB.wall){if(b.x<VB.L+r){b.x=VB.L+r;if(b.vx<0){b.vx*=-VB.e;ev|=2}}else if(b.x>VB.R-r){b.x=VB.R-r;if(b.vx>0){b.vx*=-VB.e;ev|=2}}}
    else if(b.x<VB.L-r||b.x>VB.R+r)ev|=8;                                                   // over the wall
    const cy=pCl(b.y,VB.top+VB.hw,VB.nb?VB.nb-VB.hw:VB.fy),dx=b.x-VB.nx,dy=b.y-cy,d2=dx*dx+dy*dy,R=r+VB.hw;
    if(d2<R*R){const d=Math.sqrt(d2),nx=d>0?dx/d:(b.vx>0?-1:1),ny=d>0?dy/d:0;b.x=VB.nx+nx*R;b.y=cy+ny*R;const vn=b.vx*nx+b.vy*ny;if(vn<0){b.vx-=(1+VB.e)*vn*nx;b.vy-=(1+VB.e)*vn*ny;ev|=4}}
    if(b.y>VB.fy-r){b.y=VB.fy-r;if(b.vy>0){b.vy*=-VB.e;ev|=1;if(VB.nb&&(b.x<VB.L-r||b.x>VB.R+r))ev|=8}}}
  b.spin*=.99;b.rot=qz(b.rot+b.spin);b.x=qz(b.x);b.y=qz(b.y);b.vx=qz(b.vx);b.vy=qz(b.vy);b.spin=qz(b.spin);return ev}
function vbLand(b){const c={x:b.x,y:b.y,vx:b.vx,vy:b.vy,spin:0,rot:0};for(let t=1;t<420;t++){const e=vbFly(c);if(e&9)return{x:c.x,t,out:!!(e&8)}}return{x:c.x,t:420,out:false}}   // predicted touchdown
function vbArc(b,tx,apex){const sd=b.x<VB.nx?-1:1;if((b.x<VB.nx)!==(tx<VB.nx)&&b.y>VB.top-VB.r&&Math.abs(b.x-VB.nx)<VB.r+VB.hw+26)b.x=VB.nx+sd*(VB.r+VB.hw+26);   // pressed against the net: take a little room first
  let h=Math.max(60,b.y-apex);                                      // launch so the ball comes down at x = tx (y 400), clearing the net if it must cross
  for(let k=0;k<6;k++){const vy=-Math.sqrt(2*VB.g*h);let y=b.y,v=vy,s=0,q=1,n=0;
    do{v=(v+VB.g)*VB.drag;y+=v;q*=VB.drag;s+=q;n++}while(n<400&&!(v>0&&y>=400));
    b.vx=qz((tx-b.x)/s);b.vy=qz(vy);
    if((b.x<VB.nx)===(tx<VB.nx))break;
    const c={x:b.x,y:b.y,vx:b.vx,vy:b.vy,spin:0,rot:0};let hit=0;for(let i=0;i<n&&!hit;i++)hit=vbFly(c)&4;
    if(!hit)break;h*=1.35}
  b.spin=qz(b.vx*.012)}
function vbServe(team){const b=volleyBall,T=players.filter(p=>p.team===team&&p.alive),s=T[b.sn[team]++%Math.max(1,T.length)]||players[0];
  for(const p of players){const c=basePos(p);sportPlace(p,c[0],c[1]);p.f=p.team?-1:1}
  sportPlace(s,VB.nx+(team?1:-1)*(VB.nb?VB.R-VB.nx+34:470),VB.fy);b.ph='serve';b.pt=0;b.srv=s.id;b.vx=b.vy=b.spin=b.pw=0;b.lastHitTeam=-1;b.touchCount=0;b.dig=-1;b.hc=[0,0,0,0];b.x=b.px=s.x;b.y=b.py=s.y-132;b.trailColor='#fff'}
function vbPoint(team,why){const b=volleyBall;if(b.ph!='live')return;b.score[team]++;b.win=team;b.why=why;b.pt=VB.ptT;b.ph='point';snd('whistle');snd('cheer');
  if(b.score[team]>=VB.win){b.ph='over';state='ko';kc=190;koTxt=''}}
function vbTouch(p,free){const b=volleyBall;if(free){b.hc[p.id]=VB.hc;return}               // free = a swing that upgrades the same player's body dig a moment later
  if(b.lastHitTeam===p.team)b.touchCount++;else{b.lastHitTeam=p.team;b.touchCount=1}
  for(const q of players)if(q!==p&&q.team===p.team)b.hc[q.id]=Math.max(b.hc[q.id],9);     // partners reaching the ball together count as ONE touch
  b.hits++;b.hc[p.id]=VB.hc;b.dig=-1;b.trailColor=TEAMC[p.team];b.pw=0}
const vbFault=p=>{if(volleyBall.touchCount>VB.max)vbPoint(1-p.team,'4 TOUCHES!')};
function vbSpike(p,K){const b=volleyBall,s=p.team?-1:1,back=K.r-K.l===-s,deep=K.r-K.l===s,clr=VB.top-VB.r-14;   // aim: deep (forward), mid court (neutral), short (Down / back)
  let dx=VB.nx+s*(deep?520:K.dn||back?170:350)-b.x,dy=VB.fy-VB.r-b.y;
  const tn=Math.abs(VB.nx-b.x)/16,drop=.2*tn*tn;                                             // gravity's sag on the way to the net
  if((VB.nx-b.x)*s>4&&b.y+dy*(VB.nx-b.x)/dx+drop>clr){dx=VB.nx-b.x;dy=clr-drop-b.y}                    // too steep: aim over the tape
  const l=Math.sqrt(dx*dx+dy*dy)||1,v=VB.base*VB.spike*(SRV>=2?(1+spS(p,0)*.035)*abF(p,'spk',1):1);b.vx=qz(dx/l*v);b.vy=qz(dy/l*v);b.spin=qz(s*.35);b.pw=45;
  hs=Math.max(hs,2);shake=Math.max(shake,8);snd('spike');burst(b.x,b.y,TEAMC[p.team],18);fx.push({x:b.x,y:b.y,r:52,t:10});num(b.x,b.y-50,'SPIKE!',TEAMC[p.team],1)}
function vbPlay(p,K){const b=volleyBall,s=p.team?-1:1,up=b.dig===p.id&&b.hc[p.id]>0;          // one player against the ball, once per tick
  const dx=b.x-p.x,dy=b.y-p.y,srv=b.ph=='serve';
  if(srv&&b.srv!==p.id)return;
  if(p.spT>0&&(!(b.hc[p.id]>0)||up)&&Math.abs(dx)<74+abF(p,'rch',0)&&dy>-172-abF(p,'rch',0)&&dy<14){
    const third=srv||b.touchCount-(up?1:0)>=VB.max-1&&b.lastHitTeam===p.team,fwd=K.r-K.l===s;
    vbTouch(p,up);b.ph='live';
    if(p.spA==2&&!p.g&&b.y<VB.top)vbSpike(p,K);
    else{const over=third||fwd||p.spA==2,back=K.r-K.l===-s;                                  // BUMP / SET: to the net, over it (forward, 3rd touch, serve), or back
      vbArc(b,over?VB.nx+s*(srv?360:K.dn?170:390):VB.nx-s*(back?380:120),srv?110:over?150:90);snd('bump');burst(b.x,b.y+10,'#fff7d6',6)}
    p.spT=p.spA=0;vbFault(p);return}
  if(srv||b.hc[p.id]>0)return;
  const dv=SRV>=2?spS(p,1):0,w=(p.slide>0?46:16)+dv*2+abF(p,'dg',0),cx=pCl(b.x,p.x-w,p.x+w),cy=pCl(b.y,p.y-86,p.y),ex=b.x-cx,ey=b.y-cy;                 // PASSIVE BODY DIG (a dive reaches further)
  if(ex*ex+ey*ey<VB.r*VB.r){vbTouch(p,0);b.vy=qz(-(9.5+Math.min(4,Math.abs(b.vy)*.25)));b.vx=qz(dx*.07+(p.vx*.45+b.vx*.2)*(1-dv*.06));b.spin=qz(b.vx*.02);b.dig=p.id;snd('bump');vbFault(p)}}
function vbTick(){const b=volleyBall;
  for(const p of players){const a=p.team?VB.nx+VB.hw+17:VB.L+17-VB.fz*(VB.nb?1:0),z=p.team?VB.R-17+(VB.nb?VB.fz:0):VB.nx-VB.hw-17;                // the invisible plane at the net + the side walls
    if(p.x<a){p.x=a;if(p.vx<0)p.vx=0}else if(p.x>z){p.x=z;if(p.vx>0)p.vx=0}}
  if(state!='play'&&state!='ko')return;
  for(let i=0;i<4;i++)if(b.hc[i]>0)b.hc[i]--;if(b.pw>0)b.pw--;
  if(b.ph=='serve'){const s=players[b.srv];b.pt++;if(!s||!s.alive){vbServe(s?s.team:0);return}
    b.x=qz(s.x);b.y=qz(s.y-132);b.rot=qz(b.rot+.03);if(b.pt>=VB.auto&&!s.spT){s.spA=1;s.spT=2}}                  // no serve for 5 s: it goes by itself
  else{const ev=vbFly(b),side=b.x<VB.nx?0:1;if(ev&6)snd('bounce');
    if(b.ph=='live'){if(VB.nb&&b.lastHitTeam>=0&&b.y>VB.nb-VB.hw&&(b.px<VB.nx)!==(b.x<VB.nx))vbPoint(1-b.lastHitTeam,'UNDER THE NET!');else if(ev&8)vbPoint(1-(b.lastHitTeam<0?side:b.lastHitTeam),'OUT!');
      else if(ev&1){burst(b.x,VB.fy-4,'#ffe3a3',16);vbPoint(1-side,b.lastHitTeam===side?(b.touchCount>=VB.max?'NO RETURN!':'OWN COURT!'):b.pw>0?'KILL!':'POINT!')}}
    else if(ev&1)snd('bounce');
    if(b.ph=='point'&&--b.pt<=0){vbServe(b.win);return}}
  if((b.ph=='live'||b.ph=='serve')&&state=='play'){const o=players.length;for(let i=0;i<o;i++){const p=players[(i+TK)%o];if(p.alive&&(b.ph=='live'||b.ph=='serve'))vbPlay(p,p.spK||ZERO)}}}   // (rotating order: no side is favoured)

/* ===================== ⚽ MODULE 3: SOCCER =====================
   Ball: gravity .55, turf roll .982 per tick, walls / posts .75, rotation = vx / radius. Moves in sub-steps of <= 9 px, so a 28 px/tick shot
   can't tunnel. Solids: turf, end walls, both goal roofs (capsules: the crossbar's rounded lip) and the platforms (circle vs box, clean corners).
   GOAL = the ball's centre crosses x 0 / SB.W below the crossbar. */
const SB={W:2400,fy:500,gd:120,gh:180,br:8,r:20,g:.55,roll:.982,wall:.75,turf:.62,kick:13,pw:2.2,lob:10.7,half:5400,goalT:120,reset:60,body:0,hump:[],bd:[],seg:[]};
MAPS.soccer={n:'Neon Stadium',d:'Stick Soccer',col:'#17683a',top:'#4ade80',c:'#0b1536,#04060f',bz:[-1e4,1e5,-1e9],sp:[[860,500],[1540,500],[860,500],[1540,500]],
  pl:[{x:-500,y:500,w:3400,h:240,sd:1},{x:-120,y:320,w:120,h:16,sd:1,goal:1},{x:2400,y:320,w:120,h:16,sd:1,goal:1},{x:560,y:325,w:240},{x:1600,y:325,w:240},{x:1070,y:240,w:260}]};
MAPS.soccer.pl.forEach(q=>{q.bx=q.x;q.by=q.y;q.wall=wallOf(q)});
function sbBounce(b,cx,cy,R,e){const dx=b.x-cx,dy=b.y-cy,d2=dx*dx+dy*dy;if(d2>=R*R)return 0;                   // push a circle out of a point, reflect with restitution e
  const d=Math.sqrt(d2),nx=d>0?dx/d:0,ny=d>0?dy/d:-1,vn=b.vx*nx+b.vy*ny;b.x=cx+nx*R;b.y=cy+ny*R;
  if(vn<0){const k=vn>-1.2?1:1+e;b.vx-=k*vn*nx;b.vy-=k*vn*ny}return ny<-.7?2:vn<-2?1:4}
function sbFly(b){let ev=0,on=0;b.vy+=SB.g;const n=Math.max(1,Math.ceil(Math.max(Math.abs(b.vx),Math.abs(b.vy))/9)),r=SB.r,L=-SB.gd+r,R=SB.W+SB.gd-r;
  for(let i=0;i<n;i++){b.x+=b.vx/n;b.y+=b.vy/n;
    if(b.y>SB.fy-r){b.y=SB.fy-r;if(b.vy>0){if(b.vy>2.2)ev|=1;b.vy=b.vy>1.6?-b.vy*SB.turf:0}on=1}
    if(b.x<L){b.x=L;if(b.vx<0){if(b.vx<-2)ev|=2;b.vx*=-SB.wall}}else if(b.x>R){b.x=R;if(b.vx>0){if(b.vx>2)ev|=2;b.vx*=-SB.wall}}
    for(const x0 of[-SB.gd,SB.W]){const k=sbBounce(b,pCl(b.x,x0,x0+SB.gd),SB.fy-SB.gh+SB.br,r+SB.br,SB.wall);if(k==2)on=1;if(k==1)ev|=4}   // goal roof / crossbar
    for(let j=3;j<PL.length;j++){const q=PL[j],k=sbBounce(b,pCl(b.x,q.x,q.x+q.w),pCl(b.y,q.y,q.y+16),r,SB.wall);if(k==2)on=1;if(k==1)ev|=2}
    for(const q of SB.seg){const ux=q[2]-q[0],uy=q[3]-q[1],t=pCl(((b.x-q[0])*ux+(b.y-q[1])*uy)/(ux*ux+uy*uy),0,1),k=sbBounce(b,q[0]+ux*t,q[1]+uy*t,r+q[5],q[4]);if(k==2)on=1;if(k&&q[5])ev|=34}   // v3: ramps + rebound boards
    if(SB.body){const g=sbGround(b.x)-r;if(b.y>g){b.y=g;if(b.vy>0)b.vy=0;on=1}}
    if(b.y>SB.fy-SB.gh+SB.br){if(b.x<0){ev|=8;break}if(b.x>SB.W){ev|=16;break}}}
  if(on){b.vx*=SB.roll;if(Math.abs(b.vx)<.04)b.vx=0;b.vr=b.vx/r}
  b.vr=qz(b.vr);b.rot=qz(b.rot+b.vr);b.x=qz(b.x);b.y=qz(b.y);b.vx=qz(b.vx);b.vy=qz(b.vy);return ev}
function sbReset(){const b=soccerBall;b.x=b.px=SB.W/2;b.y=b.py=SB.fy-SB.r;b.vx=b.vy=b.vr=b.pw=b.still=0;b.lastKickTeam=b.lastP=b.pos=-1;b.hc=[0,0,0,0];
  for(const p of players)if(p.alive){const c=basePos(p);sportPlace(p,c[0],c[1]);p.f=p.team?-1:1}}
function sbKick(p,vx,vy,pw){const b=soccerBall;b.vx=qz(vx);b.vy=qz(vy);b.vr=qz(vx/SB.r);b.lastKickTeam=p.team;b.lastP=p.id;b.hc[p.id]=14;b.pw=pw;b.still=0;p.spT=p.spA=0}
function sbPlay(p,K){const b=soccerBall,f=p.f,dx=b.x-p.x,dy=b.y-p.y;if(b.hc[p.id]>0)return;
  const sl=p.slide>0,ad=p.dg>0,V2=SRV>=2,tk=V2?spS(p,2)*4+abF(p,'tkl',0):0,ct=V2?spS(p,3)*3+abF(p,'rch',0):0,sh=V2?(1+spS(p,1)*.03)*abF(p,'shot',1):1;
  if((sl&&dx*f>-40&&dx*f<72+tk&&dy>-62)||(ad&&Math.abs(dx)<58+tk*.5&&dy>-112&&dy<22)){if(V2){const h=players.find(q=>q.team!==p.team&&q.alive&&abF(q,'hold',0)&&Math.abs(q.x-b.x)<90&&Math.abs(q.y-p.y)<80);if(h){b.hc[p.id]=24;num(h.x,h.y-110,'SHIELDED!','#7dd3fc');return}}const d=ad&&p.dgx?Math.sign(p.dgx):f;      // SLIDE TACKLE / air-dodge interception
    for(const q of players)if(q.team!==p.team&&q.alive&&Math.abs(q.x-b.x)<80&&Math.abs(q.y-p.y)<80){b.hc[q.id]=26-(V2?spS(q,3)*2:0);q.spT=q.spA=0;num(q.x,q.y-110,'STRIPPED!','#fde047')}
    sbKick(p,d*14,-3,16);shake=Math.max(shake,4);snd('kick',1);burst(b.x,b.y,'#bbf7d0',12);return}
  {const h=!sl&&!ad&&p.y>b.y-60?sbShield(p,b):undefined;if(h){if(p.spT>0&&dx*f>0&&dx*f<76+ct){p.spT=p.spA=0;b.hc[p.id]=12;num(h.x,h.y-110,'SHIELDED!','#7dd3fc');snd('bump')}return}}                    // v4: the ball is behind a rival's body
  if(p.spT>0&&dx*f>-30&&dx*f<76+ct&&dy>-124-ct*.5&&dy<10){
    if(V2&&SRV>=4&&p.spA==1&&dy<-66){const gx=(p.team?0:SB.W)-b.x,v=SB.kick*(p.g?1.5:1.8)*sh;let s=gx*f>0?(SB.fy-SB.gh*.4-b.y)/Math.max(60,Math.abs(gx)):0;s=pCl(s,-.5,.9)+(K.u?-.45:0)+(K.dn?.45:0);   // v4: J with the ball at head height = HEADER, down towards the goal mouth
      const l=Math.sqrt(1+s*s);sbKick(p,f*v/l,s*v/l,40);shake=Math.max(shake,7);snd('kick',2);burst(b.x,b.y,'#fde68a',14);num(b.x,b.y-50,'HEADER!','#fde68a',1);return}
    if(p.spA==2){sbKick(p,f*SB.lob*(1+(sh-1)*.5),-SB.lob*(1+(sh-1)*.5),0);snd('kick');burst(b.x,b.y,'#e0f2fe',8)}                             // K: 45-degree chip
    else if(p.g){sbKick(p,f*SB.kick*sh+p.vx*.3,-1.4,0);snd('kick');burst(b.x,b.y,'#e0f2fe',8)}                       // J: driven ground shot
    else{const gx=(p.team?0:SB.W)-b.x,v=SB.kick*SB.pw*sh;let s=gx*f>0?(SB.fy-SB.gh*.45-b.y)/Math.max(60,Math.abs(gx)):0;s=pCl(s,-.5,.5)+(K.u?-.45:0)+(K.dn?.45:0);   // AIR + J: POWER SHOT toward the goal mouth, Up / Down bend it
      const l=Math.sqrt(1+s*s);sbKick(p,f*v/l,s*v/l,60);shake=Math.max(shake,12);snd('kick',2);burst(b.x,b.y,'#fb923c',22);fx.push({x:b.x,y:b.y,r:55,t:12});num(b.x,b.y-50,'POWER SHOT!','#fdba74',1)}
    return}
  if(p.g&&dy>-52&&Math.abs(dx)<18+SB.r){const m=Math.abs(p.vx)>.8?Math.sign(p.vx):0;                              // DRIBBLE: pushed ahead of the feet at running speed
    const rival=players.some(q=>q.team!==p.team&&q.alive&&q.g&&Math.abs(q.x-b.x)<20+SB.r&&(q.x-b.x)*(p.x-b.x)<0&&!(b.hc[q.id]>0));
    if(rival){b.vy=-7.5;b.vx=qz((p.vx||0)*.4);b.hc=[10,10,10,10];b.pos=-1;snd('bump');return}                      // 50 / 50: squeezed ball pops up
    if(m&&dx*m>-12){b.x=qz(Math.max(dx*m,17+SB.r)*m+p.x);b.vx=qz(Math.max(b.vx*m,p.vx*m*1.03)*m)}
    else if(!m){const s=Math.sign(dx)||f;b.x=qz(p.x+s*(18+SB.r));if(b.vx*s<0)b.vx=qz(-b.vx*.2)}                    // standing: trap it
    else return;
    b.lastKickTeam=p.team;b.lastP=p.id;b.still=0;return}
  const cx=pCl(b.x,p.x-14,p.x+14),cy=pCl(b.y,p.y-86,p.y);                                                          // body / head: soft bounce relative to the player
  b.vx-=p.vx;b.vy-=p.vy;const k=sbBounce(b,cx,cy,SB.r,.5);b.vx=qz(b.vx+p.vx);b.vy=qz(b.vy+p.vy);if(k){b.x=qz(b.x);b.y=qz(Math.min(b.y,SB.fy-SB.r));b.lastKickTeam=p.team;b.lastP=p.id;b.hc[p.id]=5;b.still=0;if(k!=4)snd('bump')}}
function sbOver(w){const b=soccerBall;b.ph='over';b.win=w;state='ko';kc=200;koTxt='';snd('whistle')}
function sbGoal(team){const b=soccerBall;b.score[team]++;b.win=team;hs=Math.max(hs,4);shake=Math.max(shake,14);snd('goal');
  if(b.half==3)sbOver(team);else{b.ph='goal';b.pt=SB.goalT}}
function sbTick(){const b=soccerBall;if(SB.body)sbBodies();
  for(const p of players){const a=-SB.gd+18,z=SB.W+SB.gd-18;if(p.x<a){p.x=a;if(p.vx<0)p.vx=0}else if(p.x>z){p.x=z;if(p.vx>0)p.vx=0}}
  if(state!='play'&&state!='ko')return;
  for(let i=0;i<4;i++)if(b.hc[i]>0)b.hc[i]--;if(b.pw>0)b.pw--;
  if(b.ph=='live'&&state=='play'){const o=players.length;if(SRV>=2)sbMagnet();for(let i=0;i<o;i++){const p=players[(i+TK)%o];if(p.alive)sbPlay(p,p.spK||ZERO)}
    let n=null,nd2=70;for(const p of players){const d=Math.abs(p.x-b.x)+Math.abs(p.y-40-b.y)*.5;if(p.alive&&d<nd2){nd2=d;n=p}}b.pos=n?n.team:b.pos}
  if(b.ph!='live'&&b.pt<=SB.reset&&b.ph!='over'){b.vx=b.vy=0}
  else{const ev=sbFly(b);if(ev&7)snd(ev&4?'post':'bounce');if(ev&32&&Math.abs(b.vx)+Math.abs(b.vy)>4){burst(b.x,b.y,'#7dd3fc',10);if(b.ph=='live'&&b.vy>0)num(b.x,b.y+46,'REBOUND!','#7dd3fc')}if(b.ph!='live'&&(b.x<0||b.x>SB.W))b.vx*=.8;             // the net catches it
    if(b.ph=='live'&&ev&24){sbGoal(ev&8?1:0);return}if(SRV>=2&&b.ph=='live'&&state=='play'&&(b.x<-SB.r||b.x>SB.W+SB.r)){sbOut(b.x<0?0:1);return}
    if(b.y<SB.fy-60&&Math.abs(b.vx)+Math.abs(b.vy)<.8){if(++b.still>(SB.body?50:150)){b.vx=b.x<SB.W/2?3:-3;b.still=0}}else b.still=0}   // resting on a roof / platform nobody visits: roll back into play
  if(b.ph=='live'&&state=='play'){if(b.half==3)b.t++;else if(--b.t<=0){
      if(b.half==1){b.half=2;b.t=SB.half;b.ph='half';b.pt=150;snd('whistle')}
      else if(b.score[0]===b.score[1]){b.half=3;b.t=0;b.ph='half';b.pt=150;snd('whistle');snd('siren')}
      else sbOver(b.score[0]>b.score[1]?0:1)}}
  else if(b.ph=='goal'||b.ph=='half'||b.ph=='out'){if(--b.pt===SB.reset){if(b.ph=='out')sbRestart();else sbReset()}else if(b.pt<=0){const co=b.ph=='out'&&b.ok==2;b.ph='live';if(co)sbCross();else snd('go')}}}

/* ===================== 📐 SPORTS RULES v2: regulation arenas + athlete stats + sport abilities =====================
   SRV = rules version of the running match. 2 = these arenas / stats / abilities, 1 = the first version (kept so older replays, whose header has
   no `sr`, still play exactly as recorded). sportRules() swaps the arena data in place; it runs in startList(), before anything is spawned.
   SCALE: heights use 64 px = 1 m everywhere. Volleyball is 64 px / m in length too; the 105 m pitch is laid out at 24 px / m so it fits a match.
   Volleyball: court 18 m (9 m a side), attack lines 3 m from the net, net top 2.43 m and 1 m deep, antennae .8 m above it, 3 m free zone.
   Soccer: penalty area 16.5 m, goal area 5.5 m, spot 11 m, circle 9.15 m, corner arc 1 m, goal 2.44 m high; over the bar = goal kick / corner. */
let SRV=1;
const SRD=(()=>{const pk=(o,ks)=>{const r={};for(const k of ks)r[k]=o[k];return r},RK=['n','col','top','c','pl','pads','props','lz','cps','levers','lasers','fin'],MK=['n','col','top','c','pl'],
  W=a=>{a.forEach(q=>{q.bx=q.x;q.by=q.y;q.wall=wallOf(q)});return a},vb=(x,y,w,h)=>({x,y:y-h,w,h,sd:1,vault:1}),bar=(x,y)=>({t:'bar',x1:x-30,y1:y,x2:x+30,y2:y});
  return{1:{race:{...pk(MAPS.race,RK),wr:[]},volley:pk(MAPS.volley,MK),soccer:pk(MAPS.soccer,MK),VB:{...VB,nb:0,al:0,fz:0},SB:{...SB}},
  2:{race:{n:'Rooftop Speed Run',col:'#59627a',top:'#dbe4f0',c:'#7fa8d8,#dfe9f5',pads:[],lz:[],levers:[],lasers:[],
      pl:W([{x:-260,y:500,w:1020,h:300,sd:1},vb(300,500,44,50),vb(520,500,96,58),                      // start: speed vault, table vault
        {x:920,y:480,w:100,h:320,sd:1},{x:1160,y:450,w:100,h:350,sd:1},                              // precision jumps
        {x:1410,y:470,w:730,h:330,sd:1},vb(1700,470,24,60),{x:2140,y:350,w:420,h:450,sd:1},           // rail vault, arm jump (cat leap) wall
        {x:3060,y:360,w:420,h:440,sd:1},vb(3250,360,70,56),                                            // after wall-run 1
        {x:4450,y:360,w:570,h:440,sd:1},{x:4720,y:-10,w:40,h:230,sd:1},{x:4860,y:70,w:300,h:730,sd:1},  // after the lache bars: tic-tac shaft
        {x:5760,y:200,w:1200,h:600,sd:1},vb(6020,200,44,50),vb(6200,200,44,50),vb(6380,200,96,58)]),   // after wall-run 2: the closing vault line
      wr:[{x:2585,y:110,w:450,h:330},{x:5185,y:-130,w:550,h:360}],props:[bar(3650,215),bar(3940,215),bar(4230,215)],
      cps:[[60,500],[1470,470],[3110,360],[4510,360],[4960,70],[5830,200]],fin:{x:6700,w:70,y:200,h:210}},
    volley:{n:'Regulation Indoor Court',col:'#1f6f78',top:'#1f6f78',c:'#16233f,#2c3f63',pl:W([{x:-900,y:500,w:3000,h:300,sd:1}])},
    soccer:{n:'Regulation Pitch',col:'#2c7a3f',top:'#2c7a3f',c:'#5b8fc9,#cfe2f3',pl:W([{x:-700,y:500,w:3920,h:300,sd:1},{x:-128,y:344,w:128,h:16,sd:1,goal:1},{x:2520,y:344,w:128,h:16,sd:1,goal:1}])},
    VB:{...VB,L:24,R:1176,top:344,nb:408,al:192,fz:192},SB:{...SB,W:2520,gd:128,gh:156}}}})();
MAPS.race.wr=[];
/* ---- v3: parkour flags all stand 60 px behind the edge of their roof, as on the other arenas (shaft tops there: 100 px); volleyball plays as in v2; SOCCER gets solid players and a stadium:
   body = players collide, hump = kicker ramps [x0, x1, x2, x3, height], bd = sloped rebound boards over the penalty areas [x1, y1, x2, y2], two low platforms (one-way for
   players, solid for the ball), seg = everything sloped as line pieces for the ball [x1, y1, x2, y2, restitution, half thickness]. The pitch itself stays regulation. ---- */
const SRL=4;
SRD[3]=(()=>{const A=SRD[2],W=A.SB.W,fy=A.SB.fy,pl=[[860,170],[1490,170]].map(([x,w])=>{const q={x,y:360,w};q.bx=q.x;q.by=q.y;q.wall=wallOf(q);return q}),hump=[[560,640,680,760,34],[W-760,W-680,W-640,W-560,34]],bd=[[26,236,150,100],[W-26,236,W-150,100]];
  return{race:{...A.race,cps:[[60,500],[1470,470],[3120,360],[4510,360],[4920,70],[5820,200]]},volley:A.volley,soccer:{...A.soccer,n:'Floodlight Stadium',pl:[...A.soccer.pl,...pl]},VB:A.VB,
    SB:{...A.SB,body:1,hump,bd,seg:[...hump.flatMap(([a,b,c,d,h])=>[[a,fy,b,fy-h,.25,0],[b,fy-h,c,fy-h,.25,0],[c,fy-h,d,fy,.25,0]]),...bd.map(q=>[...q,.85,7])]}}})();
/* ---- v4: SOCCER only. Contact play (sbBodies: shoulder-checks, shielding, falls that can be vaulted), headers, two more kicker ramps in the corners in front of the goals
   (long run-up on the pitch side, short drop on the goal side: a ball at rest never rolls into the net) and an overhead platform outside each rebound board. ---- */
SRD[4]=(()=>{const A=SRD[3],S=A.SB,W=S.W,fy=S.fy,pl=[310,W-440].map(x=>{const q={x,y:345,w:130};q.bx=q.x;q.by=q.y;q.wall=wallOf(q);return q}),cr=[[28,40,52,122,34],[W-122,W-52,W-40,W-28,34]];
  return{...A,soccer:{...A.soccer,pl:[...A.soccer.pl,...pl]},SB:{...S,hump:[...S.hump,...cr],seg:[...S.seg,...cr.flatMap(([a,b,c,d,h])=>[[a,fy,b,fy-h,.25,0],[b,fy-h,c,fy-h,.25,0],[c,fy-h,d,fy,.25,0]])]}}})();
const sbGround=x=>{for(const h of SB.hump)if(x>h[0]&&x<h[3])return SB.fy-h[4]*(x<h[1]?(x-h[0])/(h[1]-h[0]):x>h[2]?(h[3]-x)/(h[3]-h[2]):1);return SB.fy};   // height of the turf (kicker ramps included)
function rampLand(p){const g=sbGround(p.x);if(p.vy>=0&&p.y>=g-(p.cy==FEEL.coyote?9:0)&&p.y<g+40){p.y=qz(g);p.vy=0;p.g=1;p.gi=0;p.jl=p.c.jumps-1}}   // upd(): stand on a slope; a fighter who was on the ground follows it downhill
/* ---- SOLID PLAYERS (v3 soccer). Boxes SBOD.w x SBOD.h; a sliding tackler is only SBOD.low tall, so he goes under a jump. Runs after everybody moved, before the ball.
   push-out: shared by weight (Tackling stat; planted feet and slides count more), speeds along the contact line merge = body-blocking and jostling. The side is taken from the
   last tick, so nobody can tunnel through. SLIDE into a rival near the ball = trip (a short stumble; the tackler slides on), two slides = both bounce back, a shielding
   ability ("hold") stands firm. Landing on a head = a small hop off the shoulders. p.trp = no second trip while > 0, p.jo = ticks of being blocked (the AI jumps out of it). ---- */
const SBOD={w:15,h:78,low:30,trip:26,safe:50,near:120,fall:36,up:66,chk:45,stag:11,hold:58,vt:24};
/* v4 (p.fal = ticks on the ground after a trip, p.chk = no second shoulder-check while > 0, p.vlT = ticks of a vault):
   SHIELD   a rival who stands between a player and a low ball keeps it: no shot, chip or touch goes through his body, and a charge from behind does not move him. A slide tackle, or going over him, does; a strong magnet (Magnet Touch) pulls the ball around him.
   SHOULDER running into a rival near the ball knocks him off it (short stagger) if the runner's weight x speed beats his weight. Holding Down braces against it, and two players who run at each other just bounce.
   FALL     a tripped player goes down: his box is only SBOD.low tall. Running at him, or jumping just before a slide arrives, is a VAULT: low, fast, and the ball stays in reach. */
const sbLow=p=>p.slide>0&&p.g||SRV>=4&&p.fal>0,
  sbShields=(q,p,b)=>q.team!==p.team&&q.alive&&q.g&&!(q.stun>0)&&!sbLow(q)&&(q.x-p.x)*(b.x-q.x)>0&&Math.abs(b.x-q.x)<SBOD.hold&&Math.abs(q.y-p.y)<50&&b.y>q.y-64,
  sbShield=(p,b)=>SRV>=4&&!(abF(p,'mag',0)>120)?players.find(q=>sbShields(q,p,b)):undefined;
function sbVault(P){for(const p of P){if(p.vlT>0&&(--p.vlT,p.g))p.vlT=0;if(p.stun>0||p.slide>0||p.vlT>0||p.swinging)continue;const k=p.spK||ZERO,d=k.r-k.l,up=!p.g&&p.vy<-9&&p.py-p.y<16&&p.jh;if(!d||!p.g&&!up)continue;
  const q=P.find(q=>{const z=(q.x-p.x)*d;return q!==p&&sbLow(q)&&(q.fal>0||q.team!==p.team&&up)&&z>0&&Math.abs(q.y-p.y)<34&&z<(up?125:36+Math.abs(p.vx))});if(!q)continue;
  p.vlT=SBOD.vt;p.vy=-8.6;p.g=0;p.cy=0;p.jh=p.ff=p.sk=p.jo=0;p.vx=qz(d*p.c.spd*1.2);p.wk=12;p.f=d;snd('jump');dust(p.x,p.y,3);if(q.slide>0)num(p.x,p.y-112,'VAULT!','#86efac')}}
function sbCheck(A,B,s,b){                                                   // -> true = the speeds are settled here
  if(A.slide>0||B.slide>0||!A.g||!B.g||A.fal>0||B.fal>0||A.stun>0||B.stun>0||A.team===B.team||b.ph!='live')return false;
  const ca=A.vx*s,cb=-B.vx*s,W=ca>=cb?A:B,L=W===A?B:A,c=Math.max(ca,cb),cl=Math.min(ca,cb),wt=p=>(1+spS(p,2)*.07)*(abF(p,'hold',0)?1.5:1),mW=wt(W),mL=wt(L)*(L.spK&&L.spK.dn?1.7:1),d=W===A?s:-s;
  if(c<4.4||c+cl<2.5||L.chk>0||Math.abs(b.x-L.x)>SBOD.near||Math.abs(b.y-L.y)>SBOD.near)return false;
  if(sbShields(L,W,b)||abF(L,'hold',0)||abF(L,'mag',0)>120){L.chk=SBOD.chk;W.vx=qz(-d*1.5);L.vx=qz(L.vx+d*.8);snd('bump');dust((A.x+B.x)/2,L.y-30,3);num(L.x,L.y-110,'SHIELDED!','#7dd3fc');return true}
  if(c*mW<=mL*(4.8+Math.max(cl,0)*.7))return false;
  L.chk=SBOD.chk;L.stun=SBOD.stag;L.vx=qz(d*(4.6+Math.min(2,c*mW/mL*.25)));L.sk=0;L.spA=L.spT=0;b.hc[L.id]=Math.max(b.hc[L.id],SBOD.stag+5);W.vx=qz(W.vx*.7);
  shake=Math.max(shake,3);snd('kick',1);burst(L.x-d*12,L.y-54,'#fde68a',8);num(L.x,L.y-110,'SHOULDER!','#fde047');return true}
function sbBodies(){const b=soccerBall,P=players.filter(p=>p.alive),n=P.length,lo=-SB.gd+18,hi=SB.W+SB.gd-18,feint=p=>p.abT>0&&p.wk>0&&abOf(p).dash&&abOf(p).hold,tele=p=>Math.abs(p.x-p.px)>40;
  const V4=SRV>=4;for(const p of P){if(p.trp>0)p.trp--;if(p.jo>0)p.jo--;if(V4){if(p.fal>0)p.fal--;if(p.chk>0)p.chk--;p.x=qz(pCl(p.x,lo,hi))}}if(V4)sbVault(P);
  for(let it=0,on=1;it<(V4?12:4)&&(!V4||on);it++,on=on>1?1:0)for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const A=P[i],B=P[j],sa=A.slide>0&&A.g,sb=B.slide>0&&B.g,ha=sbLow(A)?SBOD.low:SBOD.h,hb=sbLow(B)?SBOD.low:SBOD.h;
    if(feint(A)||feint(B)||A.y-ha>=B.y||B.y-hb>=A.y||V4&&(A.vlT>0&&sbLow(B)||B.vlT>0&&sbLow(A)))continue;
    const d=B.x-A.x,d0=tele(A)||tele(B)?d:B.px-A.px,s=Math.sign(d0)||Math.sign(d)||1,pen=2*SBOD.w-d*s;if(pen<=(V4&&it?.01:0))continue;
    if((sa||sb)&&A.team===B.team||sa&&B.trp>0||sb&&A.trp>0)continue;                                  // a slide passes team mates and a rival who is already down
    const U=A.y<B.y?A:B,L=U===A?B:A,hl=U===A?hb:ha;
    if(U.vy>0&&!U.g&&U.py<=L.py-hl+3){U.y=qz(L.y-hl);U.vy=-7.5;U.vx=qz(U.vx+(U===A?-s:s)*3.4);U.jl=Math.max(U.jl,1);U.ff=0;snd('bump');dust(U.x,U.y,3);continue}
    if(sa!==sb&&b.ph=='live'){const T=sa?A:B,V=sa?B:A,f=T===A?s:-s;
      if(V.g&&T.vx*f>1&&!abF(V,'hold',0)&&Math.abs(b.x-V.x)<SBOD.near&&Math.abs(b.y-V.y)<SBOD.near){V.stun=V4?SBOD.fall:SBOD.trip;V.trp=V4?SBOD.up:SBOD.safe;if(V4){V.fal=SBOD.fall;V.vlT=0}V.vx=qz(T.vx*.4);V.vy=-5;V.g=0;V.cy=0;V.sk=0;V.spA=V.spT=0;b.hc[V.id]=Math.max(b.hc[V.id],V.stun);T.vx=qz(T.vx*.85);
        shake=Math.max(shake,4);snd('kick',1);burst(V.x,V.y-14,'#bbf7d0',10);num(V.x,V.y-110,'TACKLED!','#fde047');continue}}
    const wt=(p,sl)=>(1+spS(p,2)*.07)*(sl?1.4:1)*(p.g?p.spK&&p.spK.l===p.spK.r?1.7:1:.75)*(abF(p,'hold',0)?1.5:1),ma=wt(A,sa),mb=wt(B,sb),m=ma+mb;
    A.x=qz(pCl(A.x-s*pen*mb/m,lo,hi));B.x=qz(pCl(B.x+s*pen*ma/m,lo,hi));
    if(V4){on=2;const q=2*SBOD.w-(B.x-A.x)*s;if(q>.01){if(A.x===lo||A.x===hi)B.x=qz(pCl(B.x+s*q,lo,hi));else if(B.x===lo||B.x===hi)A.x=qz(pCl(A.x-s*q,lo,hi))}}   // v4: a player pressed against the wall passes the push on, repeated until everybody has room
    const r=(A.vx-B.vx)*s;if(V4&&!it&&r>0&&sbCheck(A,B,s,b))continue;if(r>0){const cm=(ma*A.vx+mb*B.vx)/m,e=sa&&sb?.6:r>7?.15:0;A.vx=qz(cm-s*e*r*mb/m);B.vx=qz(cm+s*e*r*ma/m);
      if(!it){for(const p of[A,B])p.jo=Math.min(60,p.jo+2);if(r>7||sa||sb){snd('bump');dust((A.x+B.x)/2,Math.max(A.y,B.y)-30,3)}if(sa&&sb)A.slide=B.slide=0}}}
  for(const p of P)if(p.g&&p.y>SB.fy-60)p.y=qz(sbGround(p.x))}
function sportRules(v){v=v>=1&&v<=SRL?v|0:SRL;if(SRV===v)return;SRV=v;const D=SRD[v];for(const k of['race','volley','soccer'])Object.assign(MAPS[k],D[k]);Object.assign(VB,D.VB);Object.assign(SB,D.SB);if(typeof mapId=='string')PL=MAPS[mapId].pl}
/* ===================== 🗺️ ARENA CHOICE IN SPORTS =====================
   SAR = the arena of the running match (index in MAPS, 0 = the original course / hall / pitch). Volleyball and soccer keep the regulation court, net, antennae,
   lines and goal cages everywhere: an arena brings its own scenery, surface and light, and ice stays slippery. Parkour has a different course per arena.
   A Workshop map becomes a course too: rcCustom() walks through the design from left to right and turns every item into a parkour element.
   Both sides of an online match and every replay build the arena from (index, map code) alone, with integers only. Replay header: ar (absent = 0). */
let SAR=0;const RC={},RCH={k:'',v:null};
const STH=[null,
  {k:'sky',c:'#3f8fd0,#d9f1fb',col:'#8a93a6',top:'#f1f5f9',v:['#3d7ea6','#e6c27a','#d3a453'],s:['#3a7f52','#46955f','#52a56c'],rn:'Cloud Hopper',rd:'crumbling stones, trapeze bars and a wall-run between the pillars',sd:'open-air court above the clouds'},
  {k:'lava',c:'#2a0a0a,#8a2c12',col:'#4a3a3a',top:'#fb923c',v:['#2b1f24','#8a4a35','#74392a'],s:['#3a2f2a','#5b5140','#665b48'],rn:'Crater Run',rd:'stepping stones and vaults over a lava lake',sd:'ash floor on the crater rim'},
  {k:'ice',c:'#0f2c47,#5fa3c8',col:'#5f93b3',top:'#e6f7ff',ice:1,ln:'#1e3a8a',v:['#3f7f9f','#9fd3e8','#84bfd8'],s:['#6ea9c4','#a3d2e6','#b7dfee'],rn:'Glacier Dash',rd:'slippery roofs, a tic-tac shaft and a long wall-run',sd:'frozen, slippery floor'},
  {k:'foundry',c:'#1a120c,#6a4326',col:'#6b5a50',top:'#f59e0b',v:['#3a322c','#a8703f','#925d33'],s:['#3f4a34','#566a42','#61774b'],rn:'Assembly Line',rd:'moving lifts, a vault line and two sets of bars',sd:'factory hall between the furnaces'},
  {k:'ruins',c:'#1e1838,#7a68a8',col:'#5a5a70',top:'#c7d2fe',v:['#3b3a55','#8f7fb8','#7b6ba6'],s:['#2f4a45','#3f625a','#4a7067'],rn:'Tower Climb',rd:'the highest course: arm jumps and two shafts, then the way down',sd:'moonlit courtyard of the old tower'}];
const STC={k:'custom',v:['#2a1f4a','#6d4aa0','#5a3b8a'],s:['#24374a','#33536a','#3d6179'],rn:'Workshop Course',rd:'your Workshop map as a course: each piece becomes a parkour element',sd:'your Workshop map is the scenery'};
const sth=a=>a?MAPS[a]&&MAPS[a].custom?{...STC,c:MAPS[a].c,col:MAPS[a].col,top:MAPS[a].top,ice:MAPS[a].pl.filter(q=>q.ice).length*2>MAPS[a].pl.length?1:0}:STH[a]:null;
const arenaText=(m,a)=>{const t=sth(a);return m=='race'?t?t.rn+': '+t.rd:'Rooftop Speed Run: vaults, wall-runs and trapeze bars':(m=='volley'?'regulation 18 m court with net and antennae, ':'regulation 105 m pitch, kicker ramps, rebound boards and overhead platforms, ')+(t?t.sd+(t.ice&&t.k!='ice'?', slippery':''):m=='volley'?'indoor hall':'stadium')};
/* course builder. The cursor (x, y) walks to the right; every piece uses distances that every fighter can clear.
   ['R', width, boxes [[type, offset]], flag] roof · ['g', gap, dy] · ['up'] arm jump, 120 up · ['st', n, dy] crumbling steps · ['lift', n] platforms going up and down · ['wr', drop] wall-run panel · ['bars', n] trapeze · ['sh'] tic-tac shaft, 290 up */
function rcBuild(n,th,S,lava){const pl=[],wr=[],props=[],cps=[[60,500]],VT={s:[44,50],t:[96,58],r:[24,60],b:[70,56]};let x=-260,y=500;
  const roof=(w,X,Y)=>{const q={x:X==null?x:X,y:Y==null?y:Y,w,sd:1};q.h=Math.max(80,800-q.y);if(th.ice)q.ice=1;pl.push(q);return q};
  for(const q of S)switch(q[0]){
    case'R':{roof(q[1]);for(const[t,o]of q[2]||[])pl.push({x:x+o,y:y-VT[t][1],w:VT[t][0],h:VT[t][1],sd:1,vault:1});if(q[3])cps.push([x+60,y]);x+=q[1];break}
    case'g':x+=q[1];y+=q[2]|0;break;
    case'up':y-=120;break;
    case'st':for(let i=0;i<q[1];i++){x+=95;y+=q[2]|0;pl.push({x,y,w:110,cr:2});x+=110}x+=95;break;
    case'lift':for(let i=0;i<q[1];i++){x+=105;pl.push({x,y:y-10,w:140,mv:{ax:'y',a:40,sp:.03,ph:i*2}});x+=140}x+=105;break;
    case'wr':wr.push({x:x+25,y:y-240,w:450,h:330});x+=500;y+=q[1]|0;break;
    case'bars':for(let i=0;i<q[1];i++)props.push({t:'bar',x1:x+140+i*290,y1:y-145,x2:x+200+i*290,y2:y-145});x+=q[1]*290+100;break;
    case'sh':roof(570);cps.push([x+60,y]);{const w={x:x+270,y:y-370,w:40,h:230,sd:1};if(th.ice)w.ice=1;pl.push(w)}roof(300,x+410,y-290);cps.push([x+510,y-290]);x+=710;y-=290}
  pl.forEach(q=>{q.bx=q.x;q.by=q.y;q.wall=wallOf(q)});
  const o={n,col:th.col,top:th.top,c:th.c,pads:[],lz:lava?[{x:-260,y:640,w:x+260,h:400}]:[],levers:[],lasers:[],pl,wr,props,cps,fin:{x:x-260,w:70,y,h:210}};o.v=raceHash(o);return o}
const RCS=[null,
  [['R',880,[['s',560]]],['st',4,-10],['R',420,0,1],['bars',3],['R',460,[['t',220]],1],['wr',10],['R',300,0,1],['st',3,15],['R',520,[['s',240]],1],['g',150,40],['R',1000,[['s',200],['b',420]],1]],
  [['R',980,[['s',560],['t',780]]],['g',140,-20],['R',110],['g',140,-30],['R',110],['g',150,40],['R',380,[['r',200]],1],['up'],['R',420,0,1],['wr',10],['R',420,[['b',190]],1],['g',140,-30],['R',110],['g',150,30],['R',110],['g',140,0],['R',360,0,1],['bars',2],['R',1150,[['s',200],['s',390],['t',580]],1]],
  [['R',900,[['s',600]]],['g',150,-30],['R',420,[['t',210]],1],['g',160,20],['sh'],['g',150,90],['R',480,[['r',230]],1],['wr',30],['R',420,0,1],['g',150,60],['R',300],['g',150,60],['R',1050,[['s',210],['t',430]],1]],
  [['R',860,[['b',580]]],['lift',2],['R',440,[['s',220]],1],['bars',2],['R',360,0,1],['sh'],['lift',2],['R',700,[['s',200],['t',400]],1],['g',120,130],['R',360,0,1],['bars',3],['R',950,[['b',220]],1]],
  [['R',880,[['s',560]]],['up'],['R',420,[['t',200]],1],['g',140,-30],['sh'],['wr',10],['R',340,0,1],['sh'],['st',3,20],['R',420,[['s',210]],1],['g',150,120],['R',340],['g',150,130],['R',300],['g',150,120],['R',950,[['s',200],['r',400]],1]]];
function rcCustom(m){const it=(decodeMap(m.code)||[]).slice().sort((a,b)=>a.x-b.x||a.y-b.y||(a.t<b.t?-1:1)),S=[['R',860,[['s',560]]]],lim=(v,a,b)=>Math.max(a,Math.min(b,v)),th=sth(CUST);let y=500,py=0,len=860,box=0,roof=1,n=0;   // s roof · i ice roof · t crumbling step · m lift · b vault box · p wall-run · h bars · l lava below
  const R=(w,o)=>{S.push(['R',w,o,1]);len+=w;roof=1},base=()=>{if(!roof){S.push(['g',100,0]);len+=100;R(260)}};
  for(let k=0;k<4&&(len<4600||!k)&&n<40;k++)for(const q of it){if(n++>=40||len>7600)break;const d=py?lim(Math.round((q.y-py)/10)*10,-90,100):0;
    if(q.t=='s'||q.t=='i'){py=q.y;const w=lim(Math.round(q.w/10)*10,200,520),e=lim(y+d,180,520)-y;y+=e;S.push(['g',e<-60?120:150,e]);len+=150;R(box&&w<300?300:w,box?[[['s','b','t'][n%3],box%2?170:190]]:0);box=0}
    else if(q.t=='t'){py=q.y;const c=Math.max(1,Math.min(3,Math.round(q.w/180)));S.push(['st',c,0]);len+=c*205+95;S.push(['R',240,0,1]);len+=240;roof=1}
    else if(q.t=='m'){base();S.push(['lift',1]);len+=350;R(260)}else if(q.t=='p'){base();S.push(['wr',10]);y+=10;len+=500;R(320)}else if(q.t=='h'){base();const c=q.w>140?3:2;S.push(['bars',c]);len+=c*290+100;R(340)}else if(q.t=='b')box++}
  S.push(['g',150,0],['R',950,[['s',220],['t',440]],1]);return rcBuild('Workshop Course',th,S,it.some(q=>q.t=='l'))}
const rcOf=a=>{if(MAPS[a].custom){if(RCH.k!==MAPS[a].code){RCH.v=rcCustom(MAPS[a]);RCH.k=MAPS[a].code}return RCH.v}return RC[a]||(RC[a]=rcBuild(STH[a].rn,STH[a],RCS[a],a==2))};
function sportArena(a){a=SRV>=2&&typeof a=='number'&&MAPS[a]&&sth(a)?a:0;const D=SRD[SRV],t=sth(a);SAR=a;for(const k of['race','volley','soccer']){Object.assign(MAPS[k],D[k]);delete MAPS[k].ex}
  if(SRV>=2)COURSE.v=RACE_V;if(t){Object.assign(COURSE,rcOf(a));for(const k of['volley','soccer'])Object.assign(MAPS[k],{n:MAPS[a].n,c:t.c,...(t.ice?{pl:D[k].pl.map((q,i)=>i?q:{...q,ice:1})}:{})})}
  keepDeep(MAPS);if(typeof mapId=='string')PL=MAPS[mapId].pl}
const SCOL=(k,d)=>{const t=sth(SAR);return t&&t[k]||d};
/* scenery of the arenas 1-5 and of Workshop maps, shared by the three sports (parallax layers, no simulation data) */
function arenaBack(c,L,R,T,B){const t=sth(SAR),k0=t.k,g=c.createLinearGradient(0,-260,0,620),cc=t.c.split(','),tile=(k,w,f)=>{for(let i=Math.floor((L-CAM.x*k)/w)-1;i<=Math.ceil((R-CAM.x*k)/w);i++)f(par(i*w,k),i)},cx=CAM.x,cy=CAM.y;g.addColorStop(0,cc[0]);g.addColorStop(1,cc[1]);c.fillStyle=g;c.fillRect(L,T,R-L,B-T);
  const disc=(x,y,r,col,gl)=>{const q=c.createRadialGradient(x,y,r*.5,x,y,r*2.6);q.addColorStop(0,gl);q.addColorStop(1,gl.replace(/[0-9.]+[)]$/,'0)'));c.fillStyle=q;c.fillRect(x-r*3,y-r*3,r*6,r*6);c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill()},cloud=(x,y,s,a)=>{c.fillStyle='rgba(255,255,255,'+a+')';c.beginPath();for(const[u,v,r]of[[0,0,26],[30,-12,32],[64,-4,28],[92,4,20]]){c.moveTo(x+(u+r)*s,y+v*s);c.arc(x+u*s,y+v*s,r*s,0,7)}c.rect(x,y,92*s,20*s);c.fill()};
  if(k0=='sky'){disc(cx+330,cy-190,46,'#fffbe6','rgba(255,250,210,.55)');tile(.85,420,(x,i)=>cloud(x+hrand(i,1)*120,60+hrand(i,2)*170,.9+hrand(i,3)*.6,.55));
    tile(.65,620,(x,i)=>{const y=230+hrand(i,4)*130,w=150+hrand(i,5)*110;c.fillStyle='#8fb7cf';c.beginPath();c.moveTo(x,y);c.lineTo(x+w,y);c.lineTo(x+w*.62,y+120);c.lineTo(x+w*.42,y+150);c.lineTo(x+w*.2,y+90);c.fill();c.fillStyle='#a9d3b5';c.fillRect(x-4,y-9,w+8,14)});tile(.5,360,(x,i)=>cloud(x,430+hrand(i,6)*90,1.5,.8))}
  else if(k0=='lava'){tile(.85,560,(x,i)=>{const h=250+hrand(i,1)*150;c.fillStyle='#3b1512';c.beginPath();c.moveTo(x-260,620);c.lineTo(x-46,620-h);c.lineTo(x+46,620-h);c.lineTo(x+280,620);c.fill();c.fillStyle='#d9531f';c.beginPath();c.moveTo(x-46,620-h);c.lineTo(x+46,620-h);c.quadraticCurveTo(x+36,640-h,x+38,676-h);c.quadraticCurveTo(x+32,686-h,x+27,674-h);c.quadraticCurveTo(x+22,634-h,x+10,640-h);c.quadraticCurveTo(x+4,700-h,x+10,746-h);c.quadraticCurveTo(x,762-h,x-9,744-h);c.quadraticCurveTo(x-6,690-h,x-18,640-h);c.quadraticCurveTo(x-36,634-h,x-46,656-h);c.fill();c.fillStyle='#ffb057';c.fillRect(x-46,618-h,92,5);c.fillStyle='rgba(255,130,60,.16)';c.beginPath();c.ellipse(x,596-h,120,46,0,0,7);c.fill()});
    tile(.6,300,(x,i)=>{const h=90+hrand(i,2)*120;c.fillStyle='#260d0c';c.beginPath();c.moveTo(x-20,640);c.lineTo(x+40,560-h);c.lineTo(x+90,600-h);c.lineTo(x+170,640);c.fill()});for(let i=0;i<34;i++){const v=(fr*(.35+hrand(i,3)*.5)+hrand(i,4)*700)%700,x=L+((hrand(i,5)*2600-cx*.4)%(R-L)+(R-L))%(R-L)+Math.sin(fr*.02+i)*12;c.fillStyle='rgba(255,'+(130+i%5*18)+',60,'+(.75*(1-v/700)).toFixed(2)+')';c.fillRect(x,560-v,3,3)}}
  else if(k0=='ice'){tile(.8,240,(x,i)=>{const h=170+hrand(i,1)*210;c.fillStyle='#2d6488';c.beginPath();c.moveTo(x-70,640);c.lineTo(x-20,640-h);c.lineTo(x+20,610-h);c.lineTo(x+90,640);c.fill();c.fillStyle='rgba(190,232,250,.28)';c.beginPath();c.moveTo(x-20,640-h);c.lineTo(x+20,610-h);c.lineTo(x+10,640);c.lineTo(x-24,640);c.fill()});
    tile(.6,130,(x,i)=>{const h=70+hrand(i,2)*150;c.fillStyle='#1b4766';c.beginPath();c.moveTo(x-34,T-5);c.lineTo(x+34,T-5);c.lineTo(x,T+h);c.fill()});c.fillStyle='#1b4766';c.fillRect(L,T-10,R-L,14)}
  else if(k0=='foundry'){const gear=(x,y,r,a)=>{c.save();c.translate(x,y);c.rotate(a);c.fillStyle='#3b2a1e';c.beginPath();for(let i=0;i<24;i++){const q=i/24*Math.PI*2,m=i%4<2?r:r*.82;c.lineTo(Math.cos(q)*m,Math.sin(q)*m)}c.fill();c.fillStyle='#2a1c12';c.beginPath();c.arc(0,0,r*.36,0,7);c.fill();c.restore()};
    tile(.8,520,(x,i)=>{gear(x+120,190+hrand(i,1)*90,92,fr*.004+i);gear(x+262,290+hrand(i,1)*90,64,-fr*.0057+i)});tile(.6,390,(x,i)=>{const h=250+hrand(i,2)*130;c.fillStyle='#24170f';c.fillRect(x,620-h,150,B-620+h);c.fillRect(x+30,560-h,34,70);c.fillStyle='#ff9a3c';for(let r=0;r<4;r++)for(let q=0;q<3;q++)if(hrand(i*7+q,r)>.35)c.fillRect(x+18+q*42,650-h+r*46,26,22)});c.fillStyle='rgba(255,140,50,.12)';c.fillRect(L,430,R-L,B-430)}
  else if(k0=='ruins'){disc(cx-320,cy-170,54,'#eef2ff','rgba(199,210,254,.45)');for(let i=0;i<50;i++){c.fillStyle='rgba(226,232,255,'+(.25+.4*hrand(i,1)).toFixed(2)+')';c.fillRect(L+hrand(i,2)*(R-L),T+hrand(i,3)*(B-T)*.6,2.4,2.4)}
    tile(.8,430,(x,i)=>{const h=300+hrand(i,1)*160;c.fillStyle='#463d6e';c.fillRect(x,620-h,130,B-620+h);for(let q=0;q<4;q++)if(hrand(i,q+4)>.3)c.fillRect(x+q*34,600-h,24,24);c.fillStyle='#322a55';c.beginPath();c.arc(x+65,690-h,20,Math.PI,0);c.lineTo(x+85,740-h);c.lineTo(x+45,740-h);c.fill()});
    tile(.6,270,(x,i)=>{const h=110+hrand(i,2)*170;c.fillStyle='#2c2550';c.fillRect(x,620-h,40,B-620+h);c.fillRect(x-9,612-h,58,14);if(i%3==0){c.fillRect(x+140,620-h,40,B-620+h);c.fillRect(x-9,600-h,206,18)}})}
  else{const m=MAPS[SAR],k=.7;c.strokeStyle='rgba(244,114,182,.13)';c.lineWidth=1.5;c.beginPath();tile(k,90,x=>{c.moveTo(x,T);c.lineTo(x,B)});for(let y=Math.floor(T/90)*90;y<B;y+=90){c.moveTo(L,y);c.lineTo(R,y)}c.stroke();   // Workshop map: the design itself stands in the distance
    tile(k,1320,x=>{for(const z of m.lz||[]){c.fillStyle='rgba(255,106,42,.5)';c.fillRect(x+z.x,z.y-90,z.w,Math.max(14,z.h))}for(const q of m.pl){c.fillStyle=q.ice?'rgba(155,216,245,.55)':'rgba(120,96,190,.6)';c.fillRect(x+q.bx,q.by-90,q.w,Math.max(14,q.h||14));c.fillStyle='rgba(244,114,182,.65)';c.fillRect(x+q.bx,q.by-90,q.w,4)}})}}
/* ---- STADIUM: crowd (silhouettes, one cached strip per row and colour), floodlights, video wall, LED boards. Drawn only, no simulation data ---- */
const CRW=new Map();
function crowdStrip(t,r){const key=t+'|'+r;let q=CRW.get(key);if(q)return q;q=document.createElement('canvas');q.width=680;q.height=60;const g=q.getContext('2d'),sh=t?['#7a2a3e','#93394b','#5c2438','#3a3358']:['#264a8c','#3560a6','#20396d','#333a62'];g.lineCap='round';
  for(let i=0;i<20;i++){const h=k=>hrand(i+r*41+t*97,k);if(h(1)<.08)continue;const x=17+i*34+(h(2)-.5)*9,y=24+h(3)*5,c=sh[h(4)*4|0];g.fillStyle=g.strokeStyle=c;g.beginPath();g.ellipse(x,y+24,11,17,0,0,7);g.fill();g.beginPath();g.arc(x,y,6.6,0,7);g.fill();
    if(h(5)<.3){g.lineWidth=4.2;g.beginPath();g.moveTo(x-8,y+14);g.lineTo(x-11,y-9);g.moveTo(x+8,y+14);g.lineTo(x+11,y-9);g.stroke();if(h(6)<.5){g.strokeStyle=t?'#fca5a5':'#93c5fd';g.lineWidth=4;g.beginPath();g.moveTo(x-12,y-11);g.lineTo(x+12,y-11);g.stroke()}}   // arms up, scarf
    else if(h(7)<.3){g.fillStyle=t?'#fca5a5':'#93c5fd';g.fillRect(x-7,y+7,14,3.4)}}
  CRW.set(key,q);return q}
function crowd(c,L,R,r0,y0,stp){const b=soccerBall,gl=b&&(b.ph=='goal'||b.ph=='over')?b.win:-1,near=b&&b.ph=='live'?Math.max(0,1-Math.min(b.x,SB.W-b.x)/420):0;
  for(let r=r0;r<6;r++){const yb=y0+(r-r0)*stp;c.fillStyle=r%2?'#141d42':'#111838';c.fillRect(L,yb+20,R-L,stp+26);
    for(let i=Math.floor(L/170);i<=Math.floor(R/170);i++){const t=i*170+85<SB.W/2?0:1,w=Math.pow(Math.max(0,Math.cos(i*.42-fr*.03)),12)*9,up=gl===t?Math.abs(Math.sin(fr*.22+i*1.9+r*.8))*14:gl>=0?-2:near*Math.abs(Math.sin(fr*.16+i*2.3+r))*5+Math.sin(fr*.045+i*2+r)*1.2;   // stadium wave, excitement near a goal, celebration
      c.drawImage(crowdStrip(t,r),((i%4)+4)%4*170,0,170,60,i*170,yb-8-w-up,170,60)}}
  for(let i=Math.floor(L/510);i<=Math.floor(R/510);i++){const x=i*510+240,t=x<SB.W/2?0:1,y=y0+34+hrand(i,3)*20,a=gl===t?2:1;c.strokeStyle='#cbd5e1';c.lineWidth=3;c.beginPath();c.moveTo(x,y+46);c.lineTo(x,y-16);c.stroke();wave(c,x,y-16,1,58,34,TEAMC[t],a,i);c.fillStyle='rgba(255,255,255,.85)';c.font='900 17px system-ui';c.textAlign='center';c.fillText('★',x+29,y+7+Math.sin(fr*.13*a+i-2.4)*3*a)}   // supporters' banners
  if(gl>=0||fr%50<18)for(let k=0;k<(gl>=0?9:2);k++){const q=Math.floor(fr/7)*13+k*31,a=1-(fr%7)/7;c.globalAlpha=a;c.fillStyle='#fff';c.beginPath();c.arc(L+hrand(q,1)*(R-L),y0+20+hrand(q,2)*(5-r0)*stp,3.4,0,7);c.fill()}c.globalAlpha=1}   // camera flashes
// a waving cloth: pole side at (x, y), s = direction, w x h, a = strength of the wind
function wave(c,x,y,s,w,h,col,a,p){const f=k=>Math.sin(fr*.13*(a>1?1.5:1)+(p||0)-k*3.6)*k*h*.2*a,n=8;c.fillStyle=col;c.beginPath();c.moveTo(x,y);for(let i=1;i<=n;i++)c.lineTo(x+s*w*i/n,y+f(i/n));for(let i=n;i>=0;i--)c.lineTo(x+s*w*i/n,y+h+f(i/n));c.fill();
  c.fillStyle='rgba(0,0,0,.16)';c.beginPath();c.moveTo(x+s*w*.45,y+f(.45));c.lineTo(x+s*w*.7,y+f(.7));c.lineTo(x+s*w*.7,y+h+f(.7));c.lineTo(x+s*w*.45,y+h+f(.45));c.fill()}
function floodlights(c){for(const[x0,s]of[[-60,1],[760,1],[1760,-1],[2580,-1]]){const x=par(x0*.88,.12),y=-52;c.fillStyle='#26325e';c.fillRect(x-6,y,12,300);c.fillRect(x-22,y+60,44,6);c.fillRect(x-22,y+120,44,6);
    c.save();c.globalCompositeOperation='lighter';const g=c.createLinearGradient(x,y,x+s*260,470);g.addColorStop(0,'rgba(255,244,200,.2)');g.addColorStop(1,'rgba(255,244,200,0)');c.fillStyle=g;c.beginPath();c.moveTo(x-58,y);c.lineTo(x+58,y);c.lineTo(x+s*260+230,470);c.lineTo(x+s*260-230,470);c.fill();
    const q=c.createRadialGradient(x,y-10,6,x,y-10,150);q.addColorStop(0,'rgba(255,248,214,.6)');q.addColorStop(1,'rgba(255,248,214,0)');c.fillStyle=q;c.fillRect(x-150,y-160,300,300);c.restore();
    c.fillStyle='#1a2348';c.fillRect(x-66,y-34,132,48);c.fillStyle='#fffbe8';for(let i=0;i<5;i++)for(let r=0;r<2;r++){c.beginPath();c.arc(x-48+i*24,y-21+r*22,8.4,0,7);c.fill()}}}
function videoWall(c){const b=soccerBall;if(!b)return;const x=par(SB.W/2*.94,.06),y=98,gl=b.ph=='goal';c.fillStyle='#26325e';c.fillRect(x-100,y+96,10,60);c.fillRect(x+90,y+96,10,60);c.fillStyle='#0a0f24';c.fillRect(x-150,y,300,100);c.strokeStyle=gl?TEAMC[b.win]:'#475a94';c.lineWidth=5;c.strokeRect(x-150,y,300,100);c.textAlign='center';
  if(gl){c.fillStyle=fr%16<8?'#fff':TEAMC[b.win];c.font='900 56px system-ui';c.fillText('GOAL!',x,y+70)}else{c.font='900 46px system-ui';c.fillStyle='#e2e8f0';c.fillText(b.score[0]+' : '+b.score[1],x,y+58);c.font='bold 17px system-ui';c.fillStyle='#93c5fd';c.fillText('BLUE',x-104,y+54);c.fillStyle='#fca5a5';c.fillText('RED',x+104,y+54);c.fillStyle='#fde047';c.fillText('FLOODLIGHT STADIUM',x,y+86)}}
function ledBoards(c,L,R){c.fillStyle='#0c1330';c.fillRect(L,424,R-L,34);c.fillStyle='#e2e8f0';c.fillRect(L,424,R-L,3);const T=[['STICK BRAWL','#fde047'],['★ SPORTS ARENA ★','#7dd3fc'],['PLAY FAIR','#86efac'],['GO BLUE','#60a5fa'],['GO RED','#f87171']],w=330,o=(fr*.6)%(w*5);c.font='900 21px system-ui';c.textAlign='center';
  for(let i=Math.floor((L+o)/w);i<=Math.ceil((R+o)/w);i++){const q=T[((i%5)+5)%5];c.fillStyle=q[1];c.fillText(q[0],i*w-o+w/2,449)}}
const spM=(m,u)=>m*24;                                                       // pitch metres -> px along the length

/* ---- ATHLETE STATS, 1-10 (6 = average). Every fighter has the same total of 24 in every sport: strengths differ, budgets do not. ---- */
const SSN={race:['Sprint Speed','Leap','Wall-Run','Grip & Flow'],volley:['Spike Power','Dig Recovery','Jump Reach','Court Speed'],soccer:['Sprint Speed','Shot Power','Tackling','Ball Control'],box:['Hand Speed','Punch Power','Chin','Footwork']};
const SST={race:{ninja:[8,6,7,3],tank:[5,4,6,9],ranger:[6,7,6,5],mage:[6,9,5,4],duelist:[7,6,4,7],brawler:[6,4,6,8],reaper:[6,8,7,3],engineer:[4,5,7,8],monk:[7,7,5,5],grappler:[5,5,6,8],pyro:[7,5,4,8],valkyrie:[5,9,5,5],shadow:[9,5,6,4],samurai:[8,5,6,5],pirate:[5,6,5,8]},
  volley:{ninja:[4,7,6,7],tank:[9,7,5,3],ranger:[6,5,6,7],mage:[7,4,9,4],duelist:[6,8,4,6],brawler:[8,6,5,5],reaper:[8,3,7,6],engineer:[5,9,5,5],monk:[6,8,6,4],grappler:[7,8,5,4],pyro:[9,5,6,4],valkyrie:[7,5,8,4],shadow:[5,6,5,8],samurai:[7,6,7,4],pirate:[8,7,5,4]},
  soccer:{ninja:[8,4,5,7],tank:[3,8,8,5],ranger:[6,8,4,6],mage:[6,8,4,6],duelist:[7,5,5,7],brawler:[6,8,6,4],reaper:[7,7,6,4],engineer:[4,6,7,7],monk:[7,6,6,5],grappler:[4,6,9,5],pyro:[5,9,5,5],valkyrie:[7,6,6,5],shadow:[8,3,5,8],samurai:[7,8,5,4],pirate:[5,7,8,4]},
  box:{ninja:[9,4,3,8],tank:[3,8,9,4],ranger:[7,5,4,8],mage:[6,6,5,7],duelist:[8,6,4,6],brawler:[7,7,6,4],reaper:[5,9,4,6],engineer:[5,6,8,5],monk:[8,5,6,5],grappler:[4,9,8,3],pyro:[6,8,5,5],valkyrie:[6,7,6,5],shadow:[7,4,4,9],samurai:[8,7,4,5],pirate:[5,8,7,4]}};
/* ---- SPORT ABILITIES: one per fighter and sport, on L (Num3, pad RB). t = frames active, cd = recharge. The other keys are the effect:
   spd / jmp / spk / shot = multipliers, hang = gravity share, dash / up = launch speed, tp = blink px, aj = air jump back, wr = wall-run time, bar = lache launch,
   dg = dig reach, rch = contact reach, tkl = tackle reach, hold = cannot be dispossessed, mag = ball pull radius.
   Boxing (the full-meter rush): dm = flurry damage, fin = finisher damage, heal, st = stun frames, inv = untouchable frames after it, met = meter kept. ---- */
const SAB={race:{ninja:{n:'Shadow Step',d:'A burst of speed along the ground or through the air.',dash:13,t:30,cd:360},tank:{n:'Freight Train',d:'Slow to start, then nothing holds him back.',spd:1.22,t:150,cd:540},
   ranger:{n:'Eagle Leap',d:'Jumps carry much higher for a moment.',jmp:1.2,t:130,cd:420},mage:{n:'Levitate',d:'Drifts across a gap at a fraction of the weight.',hang:.45,t:80,cd:480},duelist:{n:'Flèche Lunge',d:'A long fencing lunge into a quick stride.',dash:10,spd:1.1,t:70,cd:390},
   brawler:{n:'Second Wind',d:'Digs deep for a long, steady push.',spd:1.12,t:240,cd:540},reaper:{n:'Wraith Glide',d:'Light and fast: glides over the longest gaps.',hang:.62,spd:1.1,t:100,cd:480},engineer:{n:'Spring Boots',d:'Fires straight up, from the ground or in the air.',up:15,t:20,cd:360},
   monk:{n:'Inner Flow',d:'Gives the air jump back and quickens the feet.',aj:1,spd:1.08,t:120,cd:420},grappler:{n:'Iron Grip',d:'Longer wall-runs and stronger throws off the bars.',wr:1.6,bar:1.2,t:300,cd:480},pyro:{n:'Rocket Burst',d:'An explosion kicks him up and forward.',up:10,dash:9,t:24,cd:420},
   valkyrie:{n:'Wing Beat',d:'One wing beat: the air jump is back, and stronger.',aj:1,jmp:1.12,t:120,cd:420},shadow:{n:'Blink',d:'Vanishes and reappears a few steps ahead.',tp:160,t:12,cd:420},
   samurai:{n:'Swift Draw',d:'One long, straight dash.',dash:12,spd:1.06,t:50,cd:390},pirate:{n:'Rope Swing',d:'Sure hands: stronger throws and longer wall-runs.',wr:1.4,bar:1.25,t:300,cd:480}},
  volley:{ninja:{n:'Flash Dig',d:'Darts under a ball that looked lost.',dash:12,dg:26,t:36,cd:360},tank:{n:'Cannon Arm',d:'The heaviest spike on the court.',spk:1.3,t:180,cd:540},ranger:{n:'Eagle Eye',d:'Reads the ball early and meets it further out.',rch:26,t:240,cd:480},
   mage:{n:'Hang Time',d:'Floats at the net and picks the moment to swing.',hang:.42,t:80,cd:480},duelist:{n:'Precision Cut',d:'A sharp, well-timed swing with extra reach.',spk:1.14,rch:14,t:200,cd:480},brawler:{n:'Power Jump',d:'Jumps higher and hits harder.',jmp:1.14,spk:1.12,t:150,cd:510},
   reaper:{n:'Soul Harvest',d:'Hangs over the tape, then swings down hard.',hang:.7,spk:1.18,t:120,cd:540},engineer:{n:'Shock Pads',d:'Padded arms save balls from much further away.',dg:36,t:260,cd:480},monk:{n:'Zen Receive',d:'Calm feet and a wide, soft platform.',dg:18,spd:1.12,t:240,cd:480},
   grappler:{n:'Wall of Muscle',d:'Rises high and covers a wide slice of the net.',jmp:1.1,rch:18,t:200,cd:480},pyro:{n:'Meteor Spike',d:'Blasts off the floor for a burning swing.',up:14,spk:1.22,t:80,cd:510},valkyrie:{n:'Sky Dive',d:'Soars above the net and takes her time coming down.',up:15,hang:.75,t:80,cd:480},shadow:{n:'Blink',d:'Steps through the shadows to the ball.',tp:170,t:12,cd:390},
   samurai:{n:'Clean Cut',d:'A sharp swing at full stretch.',spk:1.18,rch:12,t:170,cd:490},pirate:{n:'Cannonball',d:'Jumps up and fires it over the net.',jmp:1.08,spk:1.2,t:150,cd:520}},
  soccer:{ninja:{n:'Shadow Feint',d:'Bursts past a defender with the ball on a string.',dash:12,hold:1,t:44,cd:390},tank:{n:'Battering Ram',d:'Keeps the ball and wins every challenge.',tkl:24,hold:1,t:200,cd:540},ranger:{n:'Curled Finish',d:'Strikes sooner, from further out.',shot:1.2,rch:24,t:220,cd:480},
   mage:{n:'Magnet Touch',d:'The ball bends towards the feet.',mag:180,t:160,cd:510},duelist:{n:'Elastico',d:'Quick feet that no tackle can catch.',hold:1,spd:1.12,t:150,cd:480},brawler:{n:'Hammer Strike',d:'Every shot leaves with real venom.',shot:1.24,t:200,cd:480},
   reaper:{n:'Ghost Run',d:'A sudden sprint behind the defence.',spd:1.28,t:100,cd:480},engineer:{n:'Tractor Boots',d:'A gentle pull and a firm hold on the ball.',mag:100,hold:1,t:90,cd:600},monk:{n:'Flowing Press',d:'Closes down fast and tackles from further away.',tkl:18,spd:1.12,t:200,cd:480},
   grappler:{n:'Iron Tackle',d:'The longest slide tackle in the game.',tkl:46,t:180,cd:450},pyro:{n:'Fireball Shot',d:'A short window for a thunderous shot.',shot:1.36,t:110,cd:510},valkyrie:{n:'Aerial Ace',d:'Rises above everyone to meet the cross.',up:14,rch:22,t:80,cd:420},shadow:{n:'Blink',d:'Slips past a tackle and takes the ball along.',tp:100,hold:1,t:14,cd:600},
   samurai:{n:'One Strike',d:'Runs in and finishes in one motion.',spd:1.1,shot:1.18,t:160,cd:500},pirate:{n:'Boarding Party',d:'Hooks the ball away from far out.',tkl:34,spd:1.06,t:190,cd:470}},
  box:{ninja:{n:'Thousand Cuts',d:'A blur of light punches; gone before the reply.',dm:1.25,fin:.9,inv:45},tank:{n:'Wrecking Ball',d:'The flurry is only the wind-up for the last punch.',dm:.7,fin:2.4},ranger:{n:'Bullseye',d:'Finds the chin and leaves them dazed.',fin:1.5,st:20},
   mage:{n:'Arcane Barrage',d:'Hard flurry that already feeds the next one.',dm:1.2,met:20},duelist:{n:'Riposte Storm',d:'Clean exit after a clean finish.',fin:1.25,inv:60},brawler:{n:'Haymaker Express',d:'Heavy from the first punch to the last.',dm:1.1,fin:1.35},
   reaper:{n:'Soul Drain',d:'Takes back what the round has cost.',dm:.9,heal:14},engineer:{n:'Overclock',d:'Runs hot: a third of the meter comes straight back.',met:34},monk:{n:'Hundred Palms',d:'Heals the monk and roots the rival.',heal:10,st:20},
   grappler:{n:'Skull Rattler',d:'Rings the bell and keeps it ringing.',dm:.95,st:45},pyro:{n:'Burning Hands',d:'All flurry: the fire is in the first nine punches.',dm:1.35,fin:.7},valkyrie:{n:'Valhalla\'s Call',d:'Fights on, and ends it with a flourish.',heal:9,fin:1.2},shadow:{n:'Phantom Rush',d:'Untouchable long after the last punch.',inv:90},
   samurai:{n:'Final Cut',d:'Quick hands, and one blow that ends it.',dm:.9,fin:1.7},pirate:{n:'Mutiny',d:'A rough flurry that rattles the rival.',dm:1.15,st:24}}};
const spKey=c=>SST.race[c]?c:C[c]&&SST.race[C[c].gear]?C[c].gear:'ninja';        // the Workshop fighter plays like the class it is dressed as
const spS=(p,i)=>SST[SPORT][spKey(p.jc)][i]-6,abOf=p=>SAB[SPORT][spKey(p.jc)];   // stat relative to the average; ability of a player in this match
const abF=(p,k,d)=>SRV>=2&&p.abT>0?abOf(p)[k]??d:d;                              // effect value while the ability runs, else the neutral value
const FXT={spd:v=>pct(v)+' run speed',jmp:v=>pct(v)+' jump power',spk:v=>pct(v)+' spike speed',shot:v=>pct(v)+' shot power',hang:v=>Math.round((1-v)*100)+'% lighter',dash:()=>'dash',up:()=>'launch',tp:v=>'blink '+(v/64).toFixed(1)+' m',aj:()=>'air jump back',wr:v=>pct(v)+' wall-run time',
  bar:v=>pct(v)+' bar launch',dg:()=>'longer dig reach',rch:()=>'longer reach',tkl:()=>'longer tackle',hold:()=>'cannot be tackled',mag:()=>'pulls the ball',dm:v=>pct(v)+' flurry damage',fin:v=>pct(v)+' finisher',heal:v=>'heals '+v,st:v=>'+'+(v/60).toFixed(1)+' s stun',inv:v=>'untouchable '+(v/60).toFixed(1)+' s after',met:v=>'keeps '+v+'% meter'};
const pct=v=>(v>=1?'+':'−')+Math.round(Math.abs(v-1)*100)+'%';
const abText=(m,k)=>{const a=SAB[m][k],l=[];for(const f in FXT)if(a[f]!=null)l.push(FXT[f](a[f]));return l.join(', ')+(a.cd?' · '+(a.t>=40?(a.t/60).toFixed(1).replace('.0','')+' s · ':'')+(a.cd/60)+' s recharge':' · full meter')};
function sportBody(p){                                                         // sportSpawn(): the athlete body + the version used while the ability runs
  const s=i=>spS(p,i),a=abOf(p),R=SPORT=='race',B={...p.c,...ATHLETE};
  B.spd=qz(ATHLETE.spd*(1+(R?s(0)*.012:SPORT=='volley'?s(3)*.025:s(0)*.022)));B.jv=qz(ATHLETE.jv*(1+(R?s(1)*.012:SPORT=='volley'?s(2)*.015:0)));
  p.cB=B;p.cA={...B,spd:qz(B.spd*(a.spd||1)),jv:qz(B.jv*(a.jmp||1)),gv:qz(B.gv*(a.hang||1))};keepDeep(p.cB);keepDeep(p.cA);p.c=B;p.abT=p.abC=0}
function abUse(p,K){                                                           // sportAct(): the ability button
  if(!K.tag||p.abC>0||state!='play'||p.stun>0||p.swinging)return;const a=abOf(p),d=(K.r?1:0)-(K.l?1:0)||p.f;p.abT=a.t;p.abC=a.cd;p.c=p.cA;
  if(a.dash){p.vx=d*a.dash;p.wk=12;p.f=d;p.sk=0}if(a.up){p.vy=-a.up;p.g=0;p.cy=0;p.jh=p.ff=0}if(a.aj)p.jl=Math.max(p.jl,p.c.jumps-1);
  if(a.tp){const b=soccerBall,wb=SPORT=='soccer'&&b.ph=='live'&&Math.abs(b.x-p.x)<90&&Math.abs(b.y+45-p.y)<110;p.f=d;burst(p.x,p.y-45,p.col,12);for(let i=0;i<a.tp/10;i++){const x=p.x+d*10;if(PL.some(q=>{const w=q.wall;return w&&p.y>w.y0+4&&p.y-60<w.y1&&x+8>w.x0&&x-8<w.x1}))break;p.x=x}p.x=qz(p.x);if(wb){b.x=b.px=qz(pCl(p.x+d*34,SB.r+2,SB.W-SB.r-2));b.vx=qz(d*p.c.spd);b.lastKickTeam=p.team;b.lastP=p.id}}
  snd('warp');burst(p.x,p.y-45,p.col,14);fx.push({x:p.x,y:p.y-45,r:54,t:14});num(p.x,p.y-128,a.n.toUpperCase()+'!',p.col,1)}
function abTick(){for(const p of players){if(p.abC>0)p.abC--;if(p.abT>0&&--p.abT==0)p.c=p.cB}}

/* ---- PARKOUR MOVES (upd(), before the normal movement): speed vault over knee-to-waist boxes, wall-run on the panels ---- */
const wrMax=p=>Math.round((44+spS(p,2)*5)*abF(p,'wr',1)),barK=p=>SPORT=='race'&&SRV>=2?(1+spS(p,3)*.02)*abF(p,'bar',1):1;
function raceMove(p,K){const d=(K.r?1:0)-(K.l?1:0),g=p.c.gv;
  if(p.vlT>0){const u=1-(--p.vlT)/p.vlN,e=pCl(Math.min(u,1-u)*4,0,1);p.x=qz(p.vlX+p.vlD*u);p.y=qz(p.vlY-(p.vlH+7)*e*e*(3-2*e));p.vx=qz(Math.sign(p.vlD)*p.c.spd);p.vy=0;p.g=0;p.wl=0;
    if(!p.vlT){p.y=p.vlY;p.g=1;p.cy=0;p.jl=p.c.jumps-1;p.vx=qz(Math.sign(p.vlD)*p.c.spd*(1.14+spS(p,3)*.02));dust(p.x,p.y,3)}else p.vlO=1;return K}   // a clean vault gives a little speed
  p.vlO=0;if(state!='play'||p.stun>0)return K;
  if(p.g){p.wrT=p.wrI=0;if(d&&!K.dn&&!K.jump&&!p.gb&&!(p.sk>0))for(const q of PL)if(q.vault&&Math.abs(q.y+q.h-p.y)<1){const z=d>0?q.x-p.x:p.x-q.x-q.w;
      if(z>=0&&z<=12+Math.abs(p.vx)){p.vlX=p.x;p.vlY=p.y;p.vlH=q.h;p.vlD=d*(z+q.w+24);p.vlN=p.vlT=Math.max(9,Math.round(Math.abs(p.vlD)/(p.c.spd*(1.06+spS(p,3)*.03))));p.f=d;p.ff=p.jh=0;snd('jump');break}}
    return K}
  if(p.dg>0)return K;const W=COURSE.wr,on=w=>p.x>w.x&&p.x<w.x+w.w&&p.y-40>w.y&&p.y-40<w.y+w.h;
  if(p.wrT>0){const w=W[p.wrI-1];if(d!==p.wrD||K.dn||!w||!on(w)||++p.wrT>wrMax(p)){p.wrT=0;return K}
    if(K.jump){p.wrT=0;p.vx=qz(d*p.c.spd*1.3);p.wk=6;p.vy=qz(p.c.jv*.95-g);p.jh=1;p.jl=Math.max(p.jl,p.c.jumps-1);p.bj=0;snd('wall');dust(p.x,p.y-10,4);return{...K,jump:0}}
    p.vx=qz(d*p.c.spd*1.1);p.vy=qz(-1.6+p.wrT*.05-g);p.bj=0;if(p.wrT%7==0){snd('clk');dust(p.x-d*6,p.y,1)}return K}
  if(d&&!K.dn&&!K.jump&&p.vy>-8&&!p.wl){const i=W.findIndex(on);if(i>=0&&p.wrI!==i+1){p.wrT=1;p.wrI=i+1;p.wrD=d;p.ff=p.jh=p.sk=0;p.f=d;snd('wall')}}
  return K}

/* ---- SOCCER RESTARTS: ball over the goal line above the bar. Last touch by the attackers = goal kick from the goal area, by the defenders = corner ---- */
function sbOut(side){const b=soccerBall,def=side,co=b.lastKickTeam===def?1:0;b.ph='out';b.pt=130;b.ok=co?2:1;b.os=side;b.ot=co?1-def:def;b.win=-1;snd('whistle')}
function sbRestart(){const b=soccerBall,k=b.ok,s=b.os?-1:1,gx=b.os?SB.W:0;sbReset();const T=players.filter(p=>p.alive&&p.team===b.ot),D=players.filter(p=>p.alive&&p.team!==b.ot);
  if(k==1){b.x=b.px=gx+s*spM(5.5);T.forEach((p,i)=>{sportPlace(p,b.x-s*(i?-460:46),SB.fy);p.f=s});D.forEach((p,i)=>{sportPlace(p,gx+s*(720+i*240),SB.fy);p.f=-s})}   // rivals wait outside the penalty area
  else{b.x=b.px=gx+s*(SRV>=4?46:24);if(SRV>=4)b.y=b.py=qz(sbGround(b.x)-SB.r);T.forEach((p,i)=>{sportPlace(p,gx+s*(spM(16.5)+20+i*200),SB.fy);p.f=-s});D.forEach((p,i)=>{sportPlace(p,gx+s*(spM(9.15)+i*90),SB.fy);p.f=s})}}   // defenders 9.15 m away
function sbCross(){const b=soccerBall,s=b.os?-1:1;b.vx=qz(s*(6.2+rnd()*1.6));b.vy=qz(-15.5-rnd()*1.5);b.hc=[44,44,44,44];b.lastKickTeam=b.ot;b.lastP=-1;snd('kick')}                       // the corner swings in towards the penalty spot
function sbMagnet(){const b=soccerBall;for(const p of players){const r=abF(p,'mag',0);if(!r||!p.alive||b.hc[p.id]>0||b.pw>0)continue;const x=p.x+p.f*34-b.x,y=p.y-SB.r-b.y;if(x*x+y*y>r*r)continue;b.vx=qz(b.vx*.9+x*.045);b.vy=qz(b.vy*.95+y*.02)}}

/* ---- AI for the new course (inputs only) + the ability button for every CPU athlete ---- */
function aiRace2(p,K,A){const r=raceState.pl[p.id];if(r.ft)return K;
  if(p.swinging){const b=propById(p.swinging);K.r=1;if(b&&b.swingT>14&&b.av>.05){const v=b.av*PROP.barL*PROP.barBoost*barK(p),q={x:p.x,y:p.y,vx:v*pCos(b.ang),vy:Math.max(-LAUNCH_MAX,-v*pSin(b.ang)-PROP.barLift),wk:16,brc:16,c:p.c};   // let go when the arc reaches the next hold
    if(aiLand(q,1)||b.swingT>160&&b.av>.09&&b.ang>.05&&b.ang<.9)K.jump=1}return K}
  if(p.vlT>0){K.r=1;return K}if(p.wrT>0){K.r=1;const w=COURSE.wr[p.wrI-1];if(w&&p.x>w.x+w.w-24||p.wrT>wrMax(p)-2)K.jump=1;return K}
  if(A.rs!==r.rs){A.rs=r.rs;A.ps=0}if(A.ps>0){A.ps--;if(p.g)return K}else if(p.g&&!A.pg&&!p.vlO&&rnd()<.2)A.ps=6+(rnd()*18|0);A.pg=p.g;             // human-like hesitation after some landings
  if(!p.g&&!p.wl){const i=COURSE.wr.findIndex(w=>p.x>w.x-190&&p.x<w.x+w.w-40),w=COURSE.wr[i];if(w&&p.wrI!==i+1){K.r=1;if(p.vy>2&&p.y-40>w.y+w.h*.6&&p.jl>0)K.jump=1;return K}
    if(aiLand(p,1))K.r=1;else if(p.vy>0&&aiLand(p,0)){}else if(p.vy>0&&aiLand(p,-1))K.l=1;else{K.r=1;if(p.vy>2&&p.jl>0&&(p.y>300||!stageProps.some(b=>b.k=='bar'&&b.x1>p.x&&b.x1-p.x<330)))K.jump=1}return K}
  K.r=1;if(p.g){const v=PL.some(q=>q.vault&&q.x>=p.x&&q.x-p.x<60&&Math.abs(q.y+q.h-p.y)<1);if(!v&&(p.wl===1||!sup(p.x+30,p.y,30)))K.jump=1;return K}
  if(p.wl===1&&p.vy>-5)K.jump=1;return K}
function aiAbility(p,K){if(p.abC>0||state!='play'||p.stun>0||p.swinging||rnd()>.06)return;const a=abOf(p);
  if(SPORT=='race'){if(p.vlT>0||p.wrT>0)return;const run=p.g&&sup(p.x+200,p.y,40);if(a.up||a.hang||a.jmp||a.aj?!p.g&&p.vy>1&&!p.wl:a.wr?1:run)K.tag=K.r?1:0}
  else if(SPORT=='volley'){const b=volleyBall;if(b.ph!='live'||(b.x-VB.nx)*(p.team?1:-1)<0)return;const dx=Math.abs(b.x-p.x);if(a.dash||a.tp?dx>110&&dx<230&&(b.x-p.x)*((K.r?1:0)-(K.l?1:0))>0:a.up?p.g&&dx<60&&b.y<300&&b.vy>0&&b.touchCount>0:a.hang?!p.g&&dx<120:dx<260)K.tag=1}
  else{const b=soccerBall,dx=(b.x-p.x)*(p.team?-1:1);if(b.ph!='live')return;if(a.up?p.g&&Math.abs(dx)<60&&b.y<360:a.shot?dx>0&&dx<150:a.tp||a.dash?dx>0&&dx<90&&(p.team?K.l:K.r):Math.abs(dx)<260)K.tag=1}}

/* ---- DRAWING: a shallow oblique view. u = depth across the floor (0 far touchline, .5 the plane the athletes play in, 1 near touchline) ---- */
const FQ=(x,u)=>SPORT=='volley'?[x+(.5-u)*54,500+(u-.5)*(u<.5?46:86)]:[x+(.5-u)*120,500+(u-.5)*(u<.5?84:150)];
const fpoly=(c,P)=>{c.beginPath();for(const[x,u]of P){const q=FQ(x,u);c.lineTo(q[0],q[1])}},fline=(c,P,close)=>{fpoly(c,P);if(close)c.closePath();c.stroke()};
const wallText=(c,L,R,y0,y1,a,b)=>{const g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fillRect(L,y0,R-L,y1-y0)};
function sportBack2(c,L,R,T,B){if(SAR)arenaBack(c,L,R,T,B);
  if(SPORT=='race'){if(!SAR){c.fillStyle='rgba(255,255,255,.5)';c.beginPath();c.arc(CAM.x+260,CAM.y-150,64,0,7);c.fill();
    for(const[k,w,h0,col]of[[.8,260,330,'#a9c0dd'],[.6,340,220,'#8fa9cb']])for(let i=Math.floor((L-CAM.x*k)/w);i<=Math.ceil((R-CAM.x*k)/w);i++){const h=h0*(.5+.6*hrand(i,k*9));c.fillStyle=col;c.fillRect(par(i*w,k),620-h,w*(.6+.25*hrand(i,5)),B-620+h)}}
    COURSE.wr.forEach(w=>{const g=c.createLinearGradient(0,w.y,0,w.y+w.h);g.addColorStop(0,'#cfd8e6');g.addColorStop(1,'#a3afc4');c.fillStyle='#6b7690';for(const x of[w.x+40,w.x+w.w-60])c.fillRect(x,w.y+w.h,20,700);c.fillStyle=g;c.fillRect(w.x,w.y,w.w,w.h);   // WALL-RUN PANEL
      c.strokeStyle='rgba(71,85,105,.35)';c.lineWidth=2;c.beginPath();for(let x=w.x+110;x<w.x+w.w;x+=110){c.moveTo(x,w.y);c.lineTo(x,w.y+w.h)}c.stroke();c.strokeStyle='#64748b';c.lineWidth=4;c.strokeRect(w.x,w.y,w.w,w.h);
      c.strokeStyle='#f97316';c.lineWidth=7;c.lineCap=c.lineJoin='round';const y=w.y+w.h*.55;c.beginPath();for(let x=w.x+46;x<w.x+w.w-30;x+=88){c.moveTo(x,y-15);c.lineTo(x+15,y);c.lineTo(x,y+15)}c.stroke()})}
  else if(SAR){if(SPORT=='soccer'){crowd(c,L,R,4,352,30);ledBoards(c,L,R)}}
  else if(SPORT=='volley'){wallText(c,L,R,T,480,'#1b2a4a','#31486f');c.fillStyle='#22345a';c.fillRect(L,250,R-L,150);c.fillStyle='#3b5583';for(let i=0;i<4;i++)c.fillRect(L,268+i*34,R-L,5);c.fillStyle='#101b33';c.fillRect(L,404,R-L,72);c.fillStyle='#e2e8f0';c.fillRect(L,404,R-L,3);
    c.fillStyle='rgba(255,255,255,.9)';for(const x of[120,480,840,1200])c.fillRect(x-80+(CAM.x-600)*.4,-10,120,9)}
  else{wallText(c,L,R,T,470,'#0b1233','#41619f');for(let i=0;i<46;i++){c.fillStyle='rgba(226,232,255,'+(.2+.4*hrand(i,1)).toFixed(2)+')';c.fillRect(L+hrand(i,2)*(R-L),T+hrand(i,3)*Math.max(0,150-T),2.2,2.2)}
    floodlights(c);videoWall(c);c.fillStyle='#1b2650';c.fillRect(L,228,R-L,16);c.fillStyle='#4b5f9c';c.fillRect(L,228,R-L,4);crowd(c,L,R,0,244,30);ledBoards(c,L,R)}}
function vbWorld2(c){const X=VB.nx,L=VB.L,R=VB.R,x0=-900,x1=2100,CC=SCOL('v',['#1f6f78','#e08a4a','#cf7434']);c.fillStyle=CC[0];c.fillRect(x0,474,x1-x0,330);                                                                    // free zone, court, front zones
  c.fillStyle=CC[1];fpoly(c,[[L,0],[R,0],[R,1],[L,1]]);c.fill();c.fillStyle=CC[2];fpoly(c,[[X-VB.al,0],[X+VB.al,0],[X+VB.al,1],[X-VB.al,1]]);c.fill();
  {const z=VB.fz,ink=SAR==3?'rgba(30,58,138,':'rgba(255,255,255,';for(const[a,b,s]of[[L-z,L,-1],[R,R+z,1]]){c.fillStyle='rgba(8,20,40,.26)';fpoly(c,[[a,0],[b,0],[b,1],[a,1]]);c.fill();c.strokeStyle=ink+'.16)';c.lineWidth=5;for(let x=a+16;x<b;x+=32)fline(c,[[x,0],[x,1]]);   // OUT: hatched 3 m free zone, dashed outer limit
      c.setLineDash([12,9]);c.strokeStyle=ink+'.6)';c.lineWidth=2.5;fline(c,[[s<0?a:b,0],[s<0?a:b,1]]);c.setLineDash([]);const q=FQ((a+b)/2,.5);c.save();c.translate(q[0],q[1]+9);c.transform(1,0,-.5,.62,0,0);c.font='900 38px system-ui';c.textAlign='center';c.fillStyle=ink+'.6)';c.fillText('OUT',0,4);c.restore()}
    c.font='bold 15px system-ui';c.textAlign='center';c.strokeStyle=ink+'.55)';c.fillStyle=ink+'.85)';c.lineWidth=1.5;for(const[a,b,t]of[[L,X,'9 m'],[X,R,'9 m']]){const p=FQ(a,1),q=FQ(b,1),y=p[1]+15,m=(p[0]+q[0])/2;c.beginPath();c.moveTo(p[0]+6,y);c.lineTo(m-24,y);c.moveTo(m+24,y);c.lineTo(q[0]-6,y);for(const e of[p[0]+6,q[0]-6]){c.moveTo(e,y-5);c.lineTo(e,y+5)}c.stroke();c.fillText(t,m,y+5)}}   // 2 x 9 m = 18 m
  c.strokeStyle=SCOL('ln','#fff');c.lineWidth=6;fline(c,[[L,0],[R,0],[R,1],[L,1]],1);c.lineWidth=3.5;for(const x of[X,X-VB.al,X+VB.al])fline(c,[[x,0],[x,1]]);                                      // boundary, centre line, attack lines 3 m from the net
  c.setLineDash([7,8]);for(const x of[X-VB.al,X+VB.al]){fline(c,[[x,0],[x,-.19]]);fline(c,[[x,1],[x,1.19]])}c.setLineDash([]);
  const at=(u,h)=>{const q=FQ(X,u);return[q[0],q[1]-h]},ln=(a,b)=>{c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()},top=VB.fy-VB.top,bot=VB.fy-VB.nb;
  const post=u=>{c.strokeStyle='#cbd5e1';c.lineWidth=9;ln(at(u,0),at(u,top+8));c.strokeStyle='#2563eb';c.lineWidth=11;ln(at(u,8),at(u,84))};post(-.11);                                          // padded posts 1 m outside the sidelines
  c.strokeStyle='#cbd5e1';c.lineWidth=1.5;ln(at(-.11,top-2),at(1.11,top-2));ln(at(-.11,bot),at(1.11,bot));
  c.fillStyle='rgba(15,23,42,.42)';c.beginPath();for(const p of[at(0,top),at(1,top),at(1,bot),at(0,bot)])c.lineTo(...p);c.fill();c.strokeStyle='rgba(241,245,249,.75)';c.lineWidth=1;for(let i=1;i<9;i++)ln(at(i/9,top),at(i/9,bot));for(let i=1;i<7;i++)ln(at(0,lerp(top,bot,i/7)),at(1,lerp(top,bot,i/7)));
  c.strokeStyle='#fff';c.lineWidth=6;ln(at(0,top-2),at(1,top-2));c.lineWidth=3;ln(at(0,bot),at(1,bot));for(const u of[0,1]){c.lineWidth=4;ln(at(u,top),at(u,bot));for(let i=0;i<9;i++){c.strokeStyle=i%2?'#fff':'#dc2626';c.lineWidth=4;ln(at(u,bot+i*12.8),at(u,bot+(i+1)*12.8))}}   // tapes, side bands, antennae (1.8 m, .8 m above the net)
  post(1.11);{const a=at(1.11,0),x=a[0]-17,y0=at(1,0)[1],y1=at(1,top)[1];c.strokeStyle=c.fillStyle='rgba(255,255,255,.8)';c.lineWidth=1.5;c.beginPath();c.moveTo(x,y0);c.lineTo(x,y1);c.moveTo(x-5,y0);c.lineTo(x+5,y0);c.moveTo(x-5,y1);c.lineTo(x+5,y1);c.stroke();c.font='bold 13px system-ui';c.textAlign='right';c.fillText('2.43 m',x-6,(y0+y1)/2-14)}c.fillStyle='#fde047';c.beginPath();c.arc(X,VB.top+3,4,0,7);c.fill()}                                                                                                               // where the tape crosses the plane of play
function sbWorld2(c){const W1=SB.W,M=m=>m*24,U=m=>.5+m/68,x0=-700,x1=W1+700,CC=SCOL('s',['#256b38','#2f8145','#37904e']),LC=SCOL('ln','#fff');c.fillStyle=CC[0];c.fillRect(x0,456,x1-x0,350);
  for(let i=0;i<21;i++){c.fillStyle=CC[1+i%2];fpoly(c,[[M(i*5),0],[M(i*5+5),0],[M(i*5+5),1],[M(i*5),1]]);c.fill()}
  c.strokeStyle=LC;c.lineWidth=3.5;fline(c,[[0,0],[W1,0],[W1,1],[0,1]],1);fline(c,[[W1/2,0],[W1/2,1]]);
  const arc=(cx,cm,r,a0,a1)=>{const P=[];for(let i=0;i<=40;i++){const a=a0+(a1-a0)*i/40;P.push([cx+M(r)*Math.cos(a),U(cm+r*Math.sin(a))])}fline(c,P)},dot=(x)=>{const q=FQ(x,.5);c.fillStyle=LC;c.beginPath();c.ellipse(q[0],q[1],5,3,0,0,7);c.fill()};
  arc(W1/2,0,9.15,0,Math.PI*2);dot(W1/2);
  for(const t of[0,1]){const s=t?-1:1,g=t?W1:0,bx=(d,w)=>fline(c,[[g,U(-w/2)],[g+s*M(d),U(-w/2)],[g+s*M(d),U(w/2)],[g,U(w/2)]]);c.strokeStyle=LC;c.lineWidth=3.5;bx(16.5,40.32);bx(5.5,18.32);dot(g+s*M(11));                         // penalty area, goal area, spot, arc, corner arcs
    const a=Math.acos(5.5/9.15),b0=t?Math.PI:0;arc(g+s*M(11),0,9.15,b0-a,b0+a);for(const e of[-34,34])arc(g,e,1,t?(e<0?Math.PI:Math.PI):0,t?(e<0?Math.PI/2:Math.PI*1.5):(e<0?Math.PI/2:-Math.PI/2));
    if(Math.abs(g-CAM.x)>W/2/CAM.z+340)continue;const B=soccerBall,hit=B&&B.ph=='goal'&&B.win!==t,age=hit?SB.goalT-B.pt:0;
    for(const u of[0,1]){const q=FQ(g,u);c.strokeStyle='#f8fafc';c.lineWidth=3.5;c.beginPath();c.moveTo(...q);c.lineTo(q[0],q[1]-98);c.stroke();wave(c,q[0],q[1]-97,s,31,20,TEAMC[t],hit?2.2:1.1,t*2+u);c.strokeStyle=LC;c.lineWidth=3.5}   // CORNER FLAGS in the wind
    const G=(d,u,h)=>{const q=FQ(g-s*d,U(u));return[q[0],q[1]-h]},ln=(...p)=>{c.beginPath();p.forEach(q=>c.lineTo(...q));c.stroke()},H0=SB.gh-SB.br,w=3.66,D=SB.gd,amp=hit?17*Math.exp(-age*.04):0,
      N=(d,v,h)=>{const e=Math.hypot(D-d,h-SPV.gy,v*12),m=Math.sin(Math.PI*pCl(h/H0,0,1)),x=(amp*Math.sin(age*.4-e*.055)*Math.exp(-e*.006)+Math.sin(fr*.04+h*.04+v)*.9)*m*(d/D),z=amp*Math.sin(age*.36-e*.05)*.4*(1-Math.abs(v)/w)*(d/D);return G(d+x,v,h-(h>=H0-1?z:0))},    // NET: a damped wave runs out from where the ball hit it
      net=(n,f)=>{for(let i=0;i<=n;i++)c[i?'lineTo':'moveTo'](...f(i/n))};   // GOAL CAGE 7.32 m x 2.44 m
    c.fillStyle='rgba(15,23,42,.16)';c.beginPath();for(const q of[G(0,0,0),G(0,0,H0),G(D,0,H0),G(D,0,0)])c.lineTo(...q);c.fill();c.strokeStyle='rgba(248,250,252,.62)';c.lineWidth=1.2;
    c.beginPath();for(let i=1;i<=10;i++){const d=D*i/10;for(const v of[-w,w])net(6,k=>N(d,v,H0*k));net(4,k=>N(d,-w+2*w*k,H0))}for(let i=0;i<10;i++){const h=H0*i/10;for(const v of[-w,w])net(6,k=>N(D*k,v,h));net(5,k=>N(D,-w+2*w*k,h))}for(let i=1;i<6;i++)net(6,k=>N(D,-w+2*w*i/6,H0*k));c.stroke();
    c.strokeStyle='#94a3b8';c.lineWidth=5;ln(G(D,-w,0),G(D,-w,H0),G(D,w,H0),G(D,w,0));ln(G(0,-w,H0),G(D,-w,H0));ln(G(0,w,H0),G(D,w,H0));c.strokeStyle='#fff';c.lineWidth=10;ln(G(0,-w,0),G(0,-w,H0),G(0,w,H0),G(0,w,0));
    c.lineWidth=SB.br*2;ln([g-s*4,SB.fy-H0],[g-s*D,SB.fy-H0])}
  if(SB.body)sbStage(c)}
// v3: kicker ramps, low rebound platforms, sloped rebound boards. The colliders are the lines in the plane of play (u = .5)
function sbStage(c){const F=(x,u,y)=>{const q=FQ(x,u);return[q[0],q[1]-(SB.fy-y)]},pg=(col,...P)=>{c.fillStyle=col;c.beginPath();P.forEach(q=>c.lineTo(...q));c.closePath();c.fill()},ln=(col,w,...P)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();P.forEach(q=>c.lineTo(...q));c.stroke()},b=soccerBall,HT=SPV.bh||(SPV.bh=[]),
    hot=(i,x,y,m)=>{if(b&&Math.abs(b.vx)+Math.abs(b.vy)>3&&(b.x-x)*(b.x-x)+(b.y-y)*(b.y-y)<m*m)HT[i]=1;else HT[i]=Math.max(0,(HT[i]||0)-DT*2.4);return HT[i]};
  for(const[a,d,e,f,h]of SB.hump){const y=SB.fy,t=y-h,u=.16,v=.84;pg('#2563a8',F(a,u,y),F(d,u,t),F(d,v,t),F(a,v,y));pg('#dbeafe',F(d,u,t),F(e,u,t),F(e,v,t),F(d,v,t));pg('#1f4f8a',F(e,u,t),F(f,u,y),F(f,v,y),F(e,v,t));pg('#142f5c',F(a,v,y),F(d,v,t),F(e,v,t),F(f,v,y));   // KICKER RAMP
    for(const[p,q]of[[a,d],[f,e]])for(let i=0;i<2;i++){const m=k=>p+(q-p)*k,Y=k=>y-h*k,k0=.2+i*.34;ln('rgba(125,211,252,.9)',5,F(m(k0),.32,Y(k0)),F(m(k0+.2),.5,Y(k0+.2)),F(m(k0),.68,Y(k0)))}
    ln('#7dd3fc',3,F(a,v,y),F(d,v,t),F(e,v,t),F(f,v,y));ln('rgba(125,211,252,.55)',2,F(a,u,y),F(d,u,t),F(e,u,t),F(f,u,y))}
  for(let j=3;j<PL.length;j++){const q=PL[j],x=q.x,z=q.x+q.w,y=q.y,k=hot(j-3,pCl(b?b.x:0,x,z),pCl(b?b.y:0,y,y+16),SB.r+5),nn=k>0?mix('#38bdf8','#ffffff',k):'#38bdf8';   // LOW PLATFORM: jump up through it, S + jump drops; the ball bounces off both sides
    for(const X of[x+16,z-16])ln('rgba(148,163,184,.5)',2.5,F(X,.5,y),[X,-420]);pg('#33416e',F(x,.24,y),F(z,.24,y),F(z,.76,y),F(x,.76,y));pg('#182143',F(x,.76,y),F(z,.76,y),F(z,.76,y+16),F(x,.76,y+16));ln(nn,3.5,F(x,.76,y),F(z,.76,y));ln('rgba(56,189,248,.5)',2,F(x,.24,y),F(z,.24,y));ln('rgba(226,232,240,.4)',2,[x,y],[z,y]);
    for(let i=0;i<3;i++){const X=x+q.w*(.25+.25*i),p=F(X,.76,y+11);ln('#fde047',3,[p[0]-7,p[1]],[p[0],p[1]-6],[p[0]+7,p[1]])}}
  SB.bd.forEach((q,i)=>{const[x,y,X,Y]=q,ux=X-x,uy=Y-y,t=b?pCl(((b.x-x)*ux+(b.y-y)*uy)/(ux*ux+uy*uy),0,1):0,k=hot(PL.length+i,x+ux*t,y+uy*t,SB.r+12);                                              // SLOPED REBOUND BOARD over the penalty area: a high ball comes back down in front of the goal
    ln('rgba(148,163,184,.55)',3,[X,Y],[X,-420]);ln('rgba(148,163,184,.55)',3,[x,y],[x,-420]);pg('rgba(125,211,252,'+(.2+.4*k).toFixed(2)+')',F(x,.2,y),F(X,.2,Y),F(X,.8,Y),F(x,.8,y));
    for(let n=1;n<4;n++)ln('rgba(186,230,253,.35)',1.5,F(x+ux*n/4,.2,y+uy*n/4),F(x+ux*n/4,.8,y+uy*n/4));ln('#38bdf8',3,F(x,.2,y),F(X,.2,Y),F(X,.8,Y),F(x,.8,y),F(x,.2,y));ln(k>0?mix('#e0f2fe','#fde047',k):'#e0f2fe',14,[x,y],[X,Y]);ln('#0ea5e9',4,[x,y],[X,Y])})}
function raceDecor(c){PL.forEach(q=>{if(q.vault){const y=q.y,h=q.h,t=q.w<40;c.fillStyle=t?'#475569':'#b9875a';c.fillRect(q.x,y,q.w,h);if(!t){c.fillStyle='rgba(60,35,15,.4)';for(let i=1;i<3;i++)c.fillRect(q.x,y+8+i*(h-8)/3,q.w,2)}c.fillStyle=t?'#f97316':'#7c2d12';c.fillRect(q.x-3,y,q.w+6,9);const gy=y+h,rf=PL.find(r=>!r.vault&&r.y===gy&&r.x<=q.x&&r.x+r.w>=q.x+q.w);if(rf)for(let k=0;k<3;k++){const X=q.x-40-k*34;if(X>rf.x+8){c.fillStyle='rgba(249,115,22,'+(.85-k*.25)+')';c.beginPath();c.moveTo(X,gy+15);c.lineTo(X+16,gy+21);c.lineTo(X,gy+27);c.fill()}}return}   // run-up marks before a vault
    if(!q.sd){c.fillStyle='#eef3f9';c.fillRect(q.x,q.y,q.w,5);c.fillStyle=q.cr?'#f97316':'#22c55e';for(let x=q.x+6;x<q.x+q.w-8;x+=22)c.fillRect(x,q.y+7,12,4);if(q.mv){c.fillStyle='rgba(148,163,184,.5)';c.fillRect(q.x+q.w/2-3,q.y+16,6,900)}return}   // crumbling step (orange) / lift (green)   // vault box (padded top) / rail
    c.fillStyle='rgba(15,23,42,.13)';c.fillRect(q.x,q.y+16,q.w,(q.h||16)-16);c.fillStyle='rgba(15,23,42,.18)';for(let x=q.x+120;x<q.x+q.w-20;x+=120)c.fillRect(x,q.y+16,2,(q.h||16)-16);c.fillStyle=SAR?MAPS.race.top:'#eef3f9';c.fillRect(q.x-3,q.y,q.w+6,10);c.fillStyle='rgba(249,115,22,.9)';if(q.w>90){c.fillRect(q.x-3,q.y,26,10);c.fillRect(q.x+q.w-23,q.y,26,10)}})}
function drawLache(c,b){const x=(b.x1+b.x2)/2,y=b.y1,busy=b.occupiedBy!=null;c.lineCap='butt';for(const o of[16,-16]){c.strokeStyle=o>0?'#8593ab':'#64748b';c.lineWidth=o>0?6:8;c.beginPath();c.moveTo(x+o,y-(o>0?5:-5)-10);c.lineTo(x+o,900);c.stroke()}   // LACHE BAR between two scaffold posts
  c.lineCap='round';c.strokeStyle='#1e293b';c.lineWidth=11;c.beginPath();c.moveTo(b.x2,y-4);c.lineTo(b.x1,y+4);c.stroke();c.strokeStyle=busy?'#fde047':'#f97316';c.lineWidth=7;c.stroke();
  if(busy&&Math.abs(b.av)>.05){c.globalAlpha=Math.min(1,Math.abs(b.av)/PROP.barMax);c.strokeStyle='#f97316';c.lineWidth=3;c.beginPath();c.arc(b.gx,b.gy,PROP.barL+44,Math.PI/2-b.ang,Math.PI/2-b.ang+(b.av>0?.5:-.5),b.av<0);c.stroke()}}
function abHUD(){if(SRV<2||REP.on)return;const L=localHumans(),P=L.length>1?L:me?[me]:[];P.slice(0,4).forEach((p,i)=>{const a=abOf(p),rd=!(p.abC>0),on=p.abT>0,x=14+i*262,y=H-62,key=/^pad/.test(p.ctrl)?'RB':keyOf(p,'tg');   // ability button + recharge
  ctx.fillStyle='rgba(10,14,32,.82)';ctx.fillRect(x,y,250,30);ctx.fillStyle=on?'#fde047':rd?p.col:'#475569';ctx.fillRect(x,y+26,250*(rd||on?1:1-p.abC/a.cd),4);ctx.font='bold 14px system-ui';ctx.textAlign='left';ctx.fillStyle=rd||on?'#fff':'#94a3b8';ctx.fillText(key+'  '+a.n,x+9,y+18);ctx.textAlign='right';ctx.fillText(on?'ACTIVE':rd?'READY':Math.ceil(p.abC/60)+' s',x+241,y+18)})}

/* ---- SELECT SCREEN: sport stats, controls and the ability instead of the combat moves ---- */
const SPC={race:[['Run','A / D. Boxes are vaulted on their own while you run at them (hold S to stop)'],['Jump','W or Space. Into a panel = wall-run, jump again to leave it. Bars: swing, then jump']],
  volley:[['J','Bump or set. Hold forward to send it over the net'],['K','Above the net: spike. Forward = deep, S = short']],soccer:[['J','Shot. In the air = power shot, ball at head height = header'],['K','Chip at 45°. Shift = slide tackle. Run into a rival to shoulder him, hold S to brace']]};
const spBars=(m,k)=>SSN[m].map((n,i)=>bar(n,SST[m][k][i]/10,SST[m][k][i]+'/10')).join('');
function sportPrev2(c){const k=spKey(c),a=SAB[sportMode][k];return'<div class="spst">'+spBars(sportMode,k)+'</div><div class="mv">'+SPC[sportMode].map(q=>'<b>'+q[0]+'</b><span>'+q[1]+'</span>').join('')+
  '</div><div class="spab"><u>'+a.n+'</u> <kbd>L</kbd><p>'+a.d+'</p><small>'+abText(sportMode,k)+'</small></div>'}
const boxCard=(k,n)=>{const q=spKey(k),a=SAB.box[q];return'<section><div class="spst two">'+spBars('box',q)+'</div><div class="spab"><u>'+a.n+'</u> '+a.d+' <small>'+abText('box',q)+'</small></div></section>'};

/* ===================== ❓ BLIND RANDOM =====================
   Picking Random stores the word 'random', never a fighter: cards, lobby badges and network messages only ever say "?". The real fighter is drawn when the
   match is started (by the host online) and travels as an ordinary list entry with rd:1. mystDraw() then hides the arena behind a card per player and turns
   the "?" cards over during the countdown. Presentation only: the countdown keeps its length and rd is never read by the simulation. */
const okPick=c=>c===RANDOM?c:okCls(c),rollPick=c=>c===RANDOM?{cls:rndClass(),rd:1}:{cls:c},MYST={done:null,flip:null},noRd=l=>l.map(({rd,...s})=>s);
const mystPrev=()=>'<div class="pv-head"><span class="swatch qm">?</span><div><h2>Random</h2><div class="tags">'+tag('Mystery pick','#94a3b8')+'</div></div></div><div class="qbig">?</div><p class="qtx">Nobody sees this fighter, not even you, until '+(story.on?'the campaign begins. A hero with an unfinished story continues it.':'the countdown turns the card over.')+'</p>';
const mystOn=()=>state=='count'&&rn==1&&!REP.on&&!roster.on&&lobby.list&&MYST.done!==lobby.list&&lobby.list.some(s=>s&&s.rd);
function mystDraw(){if(!mystOn()){if(state=='play'&&lobby.list&&MYST.done!==lobby.list){MYST.done=lobby.list;if(solo&&$('tbar').style.display!='none')updTB('')}return}const c=ctx,n0=SPORT?RACE.cnt:solo?60:180,k=1-(cnt-alpha)/n0;if(k>=.8)return;const L=lobby.list,n=L.length,w=190,h=250,gp=34,x0=W/2-(n*w+(n-1)*gp)/2,y0=H/2-h/2+10;
  c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=k>.68?1-(k-.68)/.12:1;c.fillStyle='#0a0e20';c.fillRect(0,0,W,H);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#e2e8f0';c.font='800 34px system-ui';c.fillText(k<.4?'Who will it be?':'Fighters revealed',W/2,92);c.font='bold 26px system-ui';c.fillStyle='#94a3b8';c.fillText(Math.ceil(cnt/60),W/2,H-70);
  L.forEach((s,i)=>{const f=s.rd?pCl((k-.36)/.12,0,1):1,open=f>=.5,sx=s.rd?Math.max(.02,Math.abs(Math.cos(Math.PI*f))):1,p=players[i],col=open&&p?p.col:'#94a3b8';c.save();c.translate(x0+i*(w+gp)+w/2,y0+h/2);c.scale(sx,1);c.fillStyle='#161d3a';c.strokeStyle=col;c.lineWidth=4;c.beginPath();c.roundRect?c.roundRect(-w/2,-h/2,w,h,14):c.rect(-w/2,-h/2,w,h);c.fill();c.stroke();
    if(open&&p){try{const im=artSprite(p.c.art,p.col,p.pi,'bust','',p.c.head);c.drawImage(im,-74,-100,148,148)}catch(e){}c.fillStyle=col;c.font='800 24px system-ui';c.fillText(p.c.n,0,76)}else{c.fillStyle='#94a3b8';c.font='900 132px system-ui';c.fillText('?',0,-16);c.font='800 24px system-ui';c.fillText('???',0,76)}
    c.fillStyle='#cbd5e1';c.font='bold 16px system-ui';c.fillText(p?p.name:'P'+(i+1),0,104);c.restore()});c.restore();
  if(k>.42&&MYST.flip!==L){MYST.flip=L;snd('chime',3)}}
sportRules(SRL);

