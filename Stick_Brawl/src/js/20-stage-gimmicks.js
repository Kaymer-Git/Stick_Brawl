/* ===================== ⏫ JUMP PADS (stage gimmick) =====================
   Map data: pads:[{pi: platform index, o: x offset on it, w: width, h: launch apex height px, vx: sideways push, lk: frames of no air-steer}].
   A pad rides its platform (PL[pi] is already in every snapshot), so pads on moving platforms stay in sync for free.
   DETERMINISM: the launch reads only sim state (position, platform, class gravity, the Ruleset law) and writes only sim state
   (vy / vx / jumps + p.pdc / p.pdi, which live on the player object = snapshot, hash, replay). Launch speed comes from the apex height,
   vy = -sqrt(2 g h): IEEE sqrt is exact, so every client computes the same bits, and light / heavy fighters reach the same height.
   The spring animation is drawn from p.pdc (sim state), so rollback redraws it right; sound / sparks are presentation only. */
const PAD={cd:14};                                                                            // p.pdc: frames of spring animation after a launch
const padsOn=()=>!REP.on||!!(REP.R&&REP.R.pd);
const juiceOn=()=>!REP.on||!!(REP.R&&REP.R.jx);                                                 // tiered hit-stop + skid: replays recorded before them keep the old sim rules                                                // replays recorded before pads existed play back without them
function padTick(p){if(p.pdc>0)p.pdc--;
  const P=MAPS[mapId].pads;if(!P||!p.g||p.gb||p.us||p.rk||state=='count'||state=='cut'||state=='fin'||!padsOn())return;
  for(let i=0;i<P.length;i++){const d=P[i],s=PL[d.pi];if(!s||p.gi!==d.pi)continue;const x0=s.x+d.o;
    if(p.x<x0-6||p.x>x0+d.w+6)continue;
    const g=(p.c.gv||.6)*(rrLaw()==0?.5:1);
    p.vy=-Math.sqrt(2*g*d.h);p.vx=d.vx?d.vx:p.vx;p.wk=Math.max(p.wk||0,d.lk||0);
    p.g=0;p.cy=0;p.jh=0;p.ff=0;p.dr=0;p.wl=0;p.jl=p.c.jumps-1;p.pdc=PAD.cd;p.pdi=i;          // jumps refreshed: a pad is a recovery tool
    snd('pad');burst(p.x,s.y-4,'#4ade80',10);break}}
/* ===================== 🧱 CRUMBLING PLATFORMS + 🕹️ HAZARD LEVERS (Environmental Chaos) =====================
   Map data: a platform with cr:N has N hit points (thin drop-through, non-moving platforms only, so no walls / riders to fix up).
   lever:{hz:'wind'|'lava', at:[[x,feetY],...]}: levers sharing one cooldown; any lever starts that map's hazard.
   SIMULATION STATE (rollback snapshot, hash, replays): per platform s.hp, s.gone (frames until it reforms; >0 = no collision),
   s.hc (hit cooldown, so one blast / rush can't take all 3 HP at once) in the snapshot's pl[] rows; LEVERS[] = {x,y,hz,s,cd,t,dir}.
   Damage: melee hitbox overlap (once per swing), explosions (Pyro flask, splash orbs, 💣 Hot Potato, Chaser KA-BOOM), and a fast
   crash-landing (vy >= PLAT.crashV) by a tumbling / launched fighter or a slam Ultimate (meteor, piledriver, dive all land via p.sv).
   PRESENTATION: cracks, the ghost and the lever handle are drawn straight from that state; shatter debris and the regrow sparkle are
   spawned by envFx() when it SEES the state change, so rollbacks and replays draw them right and the sim never touches them.
   Off in Story Mode and Roster & Moves (scripted chapters / showcases), and in replays recorded before this existed (no R.cz). */
const PLAT={regen:720,ghost:90,hc:18,crashV:9};                                               // 12 s to reform, 1.5 s ghost fade-in
const LEVER={cd:900,dur:360,ramp:45,windPx:2.2,windProj:.12,floodTop:455,floodBot:H+60,dmg:15};   // 15 s cooldown, 6 s hazard
let LEVERS=[];
const DEB=[],LVA=[];                                                                          // PRESENTATION ONLY: debris chunks, lever handle angles
const chaosOn=()=>!story.on&&!(COOP.on&&COOP.mode=='story')&&!(typeof roster!='undefined'&&roster.on)&&(!REP.on||!!(REP.R&&REP.R.cz));
function envReset(){const M=MAPS[mapId],on=chaosOn();                                         // spawn(): every round starts with an intact stage
  for(const s of PL){s.hp=on&&s.cr?s.cr:0;s.gone=0;s.hc=0;s._pg=0}DEB.length=0;LVA.length=0;
  LEVERS=on&&M.lever?M.lever.at.map(a=>({x:a[0],y:a[1],hz:M.lever.hz,s:0,cd:0,t:0,dir:1})):[]}
function plHit(i){const s=PL[i];if(!s||!s.cr||s.gone||s.hc>0||state!='play'||!chaosOn())return;
  s.hc=PLAT.hc;if(--s.hp>0){snd('crack');return}
  plShatter(s)}
function plShatter(s){s.hp=0;s.gone=PLAT.regen;s.hc=PLAT.hc;shake=Math.max(shake,9);snd('shatter')}   // collision off until it reforms
function plBlast(x,y,r){if(!chaosOn())return;                                                // explosion: every crumbly platform the blast touches
  PL.forEach((s,i)=>{if(s.cr&&!s.gone&&x+r>s.x&&x-r<s.x+s.w&&y+r>s.y&&y-r<s.y+(s.h||16))plHit(i)})}
function plTick(){for(const s of PL){if(!s.cr)continue;if(s.hc>0)s.hc--;if(s.gone>0&&--s.gone==0){s.hp=s.cr;snd('regrow')}}}
const leverHit=(L,x0,x1,y0,y1)=>x1>L.x-20&&x0<L.x+20&&y1>L.y-58&&y0<L.y;                     // lever body box
function leverPull(L,dir){if(L.cd>0||state!='play'||!chaosOn())return;
  for(const o of LEVERS)o.cd=LEVER.cd;L.s^=1;L.t=LEVER.dur;L.dir=dir<0?-1:1;                  // wind blows the way the hit / puller was going
  snd('lever');snd(L.hz=='lava'?'flood':'wind');burst(L.x,L.y-44,'#fde047',14);burst(L.x,L.y-44,'#fff',6);shake=Math.max(shake,6);
  num(L.x,L.y-95,L.hz=='lava'?'🌋 LAVA FLOOD!':L.dir>0?'🌪️ CROSSWIND ▶':'◀ CROSSWIND 🌪️',L.hz=='lava'?'#fb923c':'#a5f3fc',1)}
function envMelee(p,a,x0,x1,y0,y1){const e=a.ev||(a.ev={});                                   // swing hitbox vs crumbly platforms + levers (once each per swing)
  PL.forEach((s,i)=>{if(s.cr&&!s.gone&&!e[i]&&x1>s.x&&x0<s.x+s.w&&y1>s.y-2&&y0<s.y+(s.h||16)){e[i]=1;plHit(i)}});
  LEVERS.forEach((L,j)=>{if(!e['L'+j]&&leverHit(L,x0,x1,y0,y1)){e['L'+j]=1;leverPull(L,p.f)}})}
const hzAct=k=>{for(const L of LEVERS)if(L.t>0&&L.hz==k)return L;return null};
const hzK=L=>Math.max(0,Math.min(1,(LEVER.dur-L.t)/LEVER.ramp,L.t/LEVER.ramp));                // 0..1 ramp in / hold / ramp out
function floodY(){const L=hzAct('lava');return L?LEVER.floodBot-(LEVER.floodBot-LEVER.floodTop)*hzK(L):null}
function envTick(){ // step(), before the fighters move (wind feeds p.ex like the black hole does)
  plTick();if(!LEVERS.length||state!='play')return;
  for(const L of LEVERS){if(L.cd>0)L.cd--;if(L.t>0&&--L.t==0)snd('clk')}
  for(const p of players)if(isLoc(p)&&p.alive&&!p.g&&!p.us)for(const L of LEVERS)                  // jump-in collision
    if(L.cd<=0&&leverHit(L,p.x-10,p.x+10,p.y-80,p.y)){leverPull(L,p.vx||p.f);break}
  const W=hzAct('wind');if(W){const f=W.dir*hzK(W);
    for(const p of players)if(isLoc(p)&&p.alive&&!p.g&&!p.held&&!p.us)p.ex=(p.ex||0)+f*LEVER.windPx;
    for(const q of projs)if(!q.bmr)q.vx+=f*LEVER.windProj}
  const fy=floodY();if(fy!=null)for(const p of players)if(isLoc(p)&&p.alive&&p.y>=fy&&!p.lv&&!p.us){   // same burn + launch as the Lava Pit
    p.hp-=LEVER.dmg;p.vy=-22;p.vx=0;p.stun=18;p.dash=0;p.atk=null;p.lv=45;impact(p,LEVER.dmg,1,1);burst(p.x,fy,'#fb923c',16)}}
function aiFlood(p,K){const fy=floodY();if(fy==null||p.y<=LEVER.floodTop-20)return null;      // AI: climb above the flood line
  let b=null,bd=1e9;for(const s of PL)if(!s.gone&&s.y<LEVER.floodTop-30&&s.y>p.y-260){const cx=Math.max(s.x+20,Math.min(s.x+s.w-20,p.x)),d=Math.abs(cx-p.x);if(d<bd){bd=d;b=cx}}
  if(b==null)return null;if(Math.abs(b-p.x)>12){if(b>p.x)K.r=1;else K.l=1}
  if(p.g&&bd<90)K.jump=1;else if(!p.g&&p.vy>0&&p.jl>0)K.jump=1;K.u=1;return K}
/* ===================== 🛢️ STAGE PROPS: explosive barrels, swinging pendulums, trapeze bars =====================
   Map data (optional):  props:[{t:'barrel',x,y}, {t:'pendulum',x,y,len,a?,skin?:'chandelier'}, {t:'bar',x1,y1,x2,y2}]
     barrel: x, y = where it stands (y = the platform's top). pendulum: x, y = anchor, len = chain length, a = start angle (rad).
   SIMULATION STATE: stageProps[] (plain objects: deep-copied by snap(), restored by unsnap(), mixed into hashState()), plus the fighter
   fields p.gb (barrel stood on), p.carry (barrel held), p.swinging (bar held), p.brc (re-grab cooldown). Ids are 1..n, so 0 = none.
   DETERMINISM: no rnd() is drawn (the match's random stream is unchanged); only + - * / and sqrt (exact in IEEE 754), with pSin() in
   place of Math.sin (whose last bits differ between browsers); every integrated value is snapped to a 1/1024 grid (qz) each tick.
   HITS: attack code calls propMelee / propBox / propShot / propBlast where it tests fighters; props hurt fighters through applyHit().
   PRESENTATION (PVIS, PFX): explosions, fuse smoke and glows are derived from state changes when drawing, so a rollback can neither
   lose nor double them. Off in Story Mode, Roster & Moves, and replays recorded before props existed (no R.sp).
   (props[] / drawProp / updProps are the older severed-limb system.) */
let stageProps=[];
const PROP={max:12,g:.55,r:22,mass:8,hp:20,e:.45,roll:.982,ice:.998,vmax:22,boomV:18,fuse:150,chain:20,blastR:160,blastD:26,hs:6,respawn:900,
  hitV:7,carrySpd:.8,throwV:15,damp:.002,haz:.04,barL:48,barG:.55,barPump:.0045,barMax:.19,barDamp:.004,barBoost:1.35,barLift:6,barT:360};
const PVIS=[],PFX=[];                                                                        // PRESENTATION ONLY: last seen state per prop, explosions + smoke
const propsOn=()=>!story.on&&!(COOP.on&&COOP.mode=='story')&&!(typeof roster!='undefined'&&roster.on)&&(!REP.on||!!(REP.R&&REP.R.sp));
const qz=v=>Math.round(v*1024)/1024,pCl=(v,a,b)=>v<a?a:v>b?b:v;
function pSin(x){const P=3.141592653589793;while(x>P)x-=2*P;while(x<-P)x+=2*P;if(x>P/2)x=P-x;else if(x<-P/2)x=-P-x;const q=x*x;   // Taylor to x^13: error < 1e-9
  return x*(1-q/6*(1-q/20*(1-q/42*(1-q/72*(1-q/110*(1-q/156))))))}
const pCos=x=>pSin(x+1.5707963267948966);
const propById=id=>{for(const q of stageProps)if(q.id===id)return q;return null};
function mkProp(d,id){const n=()=>[0,0,0,0];
  if(d.t=='barrel'){const x=d.x,y=d.y-PROP.r;return{id,k:'barrel',x,y,vx:0,vy:0,rot:0,vr:0,hp:PROP.hp,active:true,ignited:0,by:-1,car:-1,g:0,gi:0,dx:0,dy:0,gt:0,pc:0,hc:n(),rt:0,boom:0,hx:x,hy:y,px:x,py:y,prot:0}}
  if(d.t=='pendulum'){const q={id,k:'pendulum',anchorX:d.x,anchorY:d.y,length:Math.max(60,d.len||150),angle:qz(d.a||0),angularVelocity:0,radius:26,hazardActive:false,by:-1,hc:n(),skin:d.skin||'spike',x:0,y:0,px:0,py:0,pang:0};
    pendPos(q);q.px=q.x;q.py=q.y;q.pang=q.angle;return q}
  if(d.t=='bar')return{id,k:'bar',x1:d.x1,y1:d.y1,x2:d.x2,y2:d.y2,occupiedBy:null,swingT:0,gx:0,gy:0,ang:0,av:0,pang:0};
  return null}
function propsReset(){PVIS.length=0;PFX.length=0;                                             // spawn(): every round starts from the map's own layout
  stageProps=(SPORT=='race'?raceProps(COURSE.props):(propsOn()&&MAPS[mapId].props||[]).slice(0,PROP.max)).map((d,i)=>mkProp(d,i+1)).filter(Boolean);
  for(const p of players)p.gb=p.carry=p.swinging=p.brc=0}
function propsPrev(){for(const q of stageProps)if(q.k=='barrel'){q.px=q.x;q.py=q.y;q.prot=q.rot}else if(q.k=='pendulum'){q.px=q.x;q.py=q.y;q.pang=q.angle}else q.pang=q.ang}
// ---- main tick: step(), after movePl() / envTick() and before the fighters move (so riders are carried like on moving platforms) ----
function stagePropsTick(){if(!stageProps.length)return;
  propLinks();
  for(const q of stageProps)if(q.k=='barrel')barrelTick(q);else if(q.k=='pendulum')pendTick(q);
  propPairs();
  if(state=='play')for(const p of players)if(isLoc(p)&&p.alive)propContact(p)}
function propLinks(){                                                                        // a hit, grab, ultimate, KO, tag-out... breaks a carry / a hang
  for(const p of players){const ok=p.alive&&!(p.stun>0)&&!p.held&&!p.us&&!p.rk&&!(p.ice>0);
    if(p.carry){const b=propById(p.carry);if(!b||!b.active||b.car!==p.id)p.carry=0;else if(!ok||p.dg>0)propRelease(b,p.vx*.5,-3)}
    if(p.swinging){const b=propById(p.swinging);if(!b||b.occupiedBy!==p.id)p.swinging=0;else if(!ok)barFree(p,b)}}
  for(const q of stageProps)if(q.k=='barrel'){if(q.car>=0&&(!players[q.car]||players[q.car].carry!==q.id))q.car=-1}
    else if(q.k=='bar'&&q.occupiedBy!=null&&(!players[q.occupiedBy]||players[q.occupiedBy].swinging!==q.id)){q.occupiedBy=null;q.swingT=0}}
// ---- A. BARRELS ----
function propRelease(b,vx,vy){const p=players[b.car];if(p&&p.carry===b.id)p.carry=0;if(b.car>=0)b.by=b.car;b.car=-1;b.g=0;b.gt=14;b.vx=qz(pCl(vx,-PROP.vmax,PROP.vmax));b.vy=qz(pCl(vy,-16,16))}
function barrelGone(b,boom){const p=players[b.car];if(p&&p.carry===b.id)p.carry=0;b.car=-1;b.active=false;b.boom=boom;b.rt=PROP.respawn;b.vx=b.vy=b.vr=b.dx=b.dy=0;b.ignited=0;b.g=0}
function barrelHome(b){b.x=b.px=b.hx;b.y=b.py=b.hy-40;b.vx=b.vy=b.vr=b.rot=b.prot=0;b.hp=PROP.hp;b.active=true;b.boom=0;b.by=-1;b.gt=0;b.rt=0;snd('regrow')}
function barrelTick(b){const r=PROP.r;for(let i=0;i<4;i++)if(b.hc[i]>0)b.hc[i]--;if(b.pc>0)b.pc--;if(b.gt>0)b.gt--;
  if(!b.active){if(--b.rt<=0)barrelHome(b);return}
  if(b.ignited>0){if(b.ignited%30==0)snd('fuse');if(--b.ignited==0)b.hp=0}
  if(b.hp<=0){detonate(b);return}                                                            // every detonation happens here, in array order
  if(b.car>=0){b.dx=b.dy=0;return}                                                           // carried: placed by propCarry() after the fighters move
  const ox=b.x,oy=b.y,s0=b.g?PL[b.gi]:null;if(s0&&s0.mv&&!s0.gone){b.x+=s0.dx;b.y+=s0.dy}
  const W=hzAct('wind');if(W)b.vx+=W.dir*hzK(W)*.12;
  for(const e of ents)if(e.k=='hole'&&e.tk<100){const dx=e.x-b.x,dy=e.y-b.y,d=Math.sqrt(dx*dx+dy*dy)||1;if(d<300){const f=1.1*(1-d/300)+.2;b.vx+=dx/d*f;b.vy+=dy/d*f}}
  b.vy=Math.min(b.vy+PROP.g*(rrLaw()==0?.5:1),17);b.vx=pCl(b.vx,-PROP.vmax,PROP.vmax);
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(b.vx),Math.abs(b.vy))/10));                  // sub-steps <= 10 px: never tunnels
  for(let k=0;k<n&&b.hp>0;k++){const pb=b.y+r;b.x+=b.vx/n;b.y+=b.vy/n;b.g=0;
    if(b.vy>=0)for(let i=0;i<PL.length;i++){const s=PL[i];
      if(s.gone||b.x<s.x||b.x>s.x+s.w||pb>s.y+1+Math.max(0,-(s.dy||0))||b.y+r<s.y)continue;
      b.y=s.y-r;b.gi=i;if(b.vy>2.2){if(b.vy>6)snd('clang');b.vy*=-PROP.e}else{b.vy=0;b.g=1}break}
    for(const s of PL)if(s.wall&&!s.gone)barrelWall(b,s.wall)}
  const s=b.g?PL[b.gi]:null;
  if(s){b.vx*=s.ice||rrLaw()==3?PROP.ice:PROP.roll;if(Math.abs(b.vx)<.05)b.vx=0;b.vr=b.vx/r}else b.vr*=.995;   // rolls without slipping: Δrot = vx / r
  b.x=qz(b.x);b.y=qz(b.y);b.vx=qz(b.vx);b.vy=qz(b.vy);b.vr=qz(b.vr);b.rot=qz(b.rot+b.vr);
  if(b.rot>6.25){b.rot-=6.25;b.prot-=6.25}else if(b.rot<-6.25){b.rot+=6.25;b.prot+=6.25}
  b.dx=b.x-ox;b.dy=b.y-oy;
  if(state=='play'){const M=MAPS[mapId],fy=floodY(),f=b.y+r;
    if((M.lava&&f>=lavaY())||(fy!=null&&f>=fy))b.hp=0;
    if(M.lz)for(const z of M.lz)if(b.x>z.x&&b.x<z.x+z.w&&f>z.y-SD.lv&&b.y-r<z.y+z.h)b.hp=0;
    if(!b.ignited)for(const q of fires)if(Math.abs(b.x-q.x)<q.w/2+r&&f>q.y-40&&f<q.y+8){b.ignited=PROP.fuse;if(b.by<0)b.by=q.o;break}}   // fire lights the fuse
  const B=bz();if(b.y>H+200||b.x<B[0]||b.x>B[1])barrelGone(b,0)}
function barrelWall(b,w){const r=PROP.r,cx=pCl(b.x,w.x0,w.x1),cy=pCl(b.y,w.y0,w.y1);let dx=b.x-cx,dy=b.y-cy;const d2=dx*dx+dy*dy;if(d2>=r*r-.01)return;
  let nx,ny;
  if(d2>0){const d=Math.sqrt(d2);nx=dx/d;ny=dy/d;b.x=cx+nx*r;b.y=cy+ny*r}
  else{const L=b.x-w.x0,R=w.x1-b.x,T=b.y-w.y0,D=w.y1-b.y,m=Math.min(L,R,T,D);nx=ny=0;            // centre inside the block: leave by the nearest face
    if(m===T){ny=-1;b.y=w.y0-r}else if(m===L){nx=-1;b.x=w.x0-r}else if(m===R){nx=1;b.x=w.x1+r}else{ny=1;b.y=w.y1+r}}
  const vn=b.vx*nx+b.vy*ny;if(vn>=0)return;
  if(Math.abs(nx)>.7&&b.vx*b.vx+b.vy*b.vy>PROP.boomV*PROP.boomV){b.hp=0;return}                // high-speed WALL impact: detonates
  if(vn<-4)snd('clang');b.vx-=(1+PROP.e)*vn*nx;b.vy-=(1+PROP.e)*vn*ny}
function propAid(q,t){return q.by>=0&&q.by!==t.id&&players[q.by]?q.by:-1}                      // who gets the credit (own barrel / nobody: -1)
function detonate(b){const x=b.x,y=b.y,R=PROP.blastR;barrelGone(b,1);snd('kabarrel');hs=Math.max(hs,PROP.hs);
  plBlast(x,y,R);propBlast(x,y,R,PROP.blastD,b.by,1);if(state!='play')return;
  for(const t of players){if(!isLoc(t)||!t.alive)continue;let dx=t.x-x,dy=t.y-40-y;const d=Math.sqrt(dx*dx+dy*dy);if(d>=R)continue;
    if(d>0){dx/=d;dy/=d}else{dx=0;dy=-1}const k=1-.55*d/R;
    applyHit(t,{d:Math.round(PROP.blastD*k),kx:qz(dx*17*k),ky:qz(dy*12*k-6),hy:b.y,aid:propAid(b,t)})}}
function propPairs(){const L=stageProps,r=PROP.r;                                               // equal-mass barrel collisions + pendulum heads batting barrels
  for(let i=0;i<L.length;i++){const a=L[i];if(a.k!='barrel'||!a.active||a.car>=0)continue;
    for(let j=0;j<L.length;j++){const b=L[j];if(j===i)continue;
      if(b.k=='pendulum'){if(!b.hazardActive||a.pc>0||state!='play')continue;const dx=a.x-b.x,dy=a.y-b.y,R=r+b.radius;
        if(dx*dx+dy*dy<R*R){a.pc=20;propHit(a,8,(b.angularVelocity*pCos(b.angle)<0?-1:1)*14,-9,b.by)}continue}
      if(j<i||b.k!='barrel'||!b.active||b.car>=0)continue;
      let dx=b.x-a.x,dy=b.y-a.y;const d2=dx*dx+dy*dy;if(d2>=4*r*r)continue;const d=Math.sqrt(d2);if(d>0){dx/=d;dy/=d}else{dx=1;dy=0}
      const o=(2*r-d)/2;a.x=qz(a.x-dx*o);a.y=qz(a.y-dy*o);b.x=qz(b.x+dx*o);b.y=qz(b.y+dy*o);
      const vn=(b.vx-a.vx)*dx+(b.vy-a.vy)*dy;if(vn>=0)continue;const J=-(1+PROP.e)*vn/2;
      a.vx=qz(a.vx-J*dx);a.vy=qz(a.vy-J*dy);b.vx=qz(b.vx+J*dx);b.vy=qz(b.vy+J*dy);if(vn<-4)snd('clang')}}}
// ---- props vs fighters ----
function propTouch(q,x0,x1,y0,y1,pad){if(q.k=='bar'||(q.k=='barrel'&&!q.active))return false;  // circle (barrel / pendulum head) vs box
  const r=(q.k=='barrel'?PROP.r:q.radius)+(pad||0),dx=q.x-pCl(q.x,x0,x1),dy=q.y-pCl(q.y,y0,y1);return dx*dx+dy*dy<r*r}
function propContact(p){if(SPORT)return;const z=p.sz||1;
  for(const q of stageProps){if(q.k=='bar'||q.hc[p.id]>0||!propTouch(q,p.x-16*z,p.x+16*z,p.y-80*z,p.y,-2))continue;
    if(q.k=='pendulum'){if(!q.hazardActive)continue;const w=q.angularVelocity,dir=w*pCos(q.angle)<0?-1:1;
      q.hc[p.id]=40;applyHit(p,{d:Math.min(20,8+Math.round((Math.abs(w)-PROP.haz)*200)),kx:dir*12,ky:-9,hy:q.y,aid:propAid(q,p)});q.angularVelocity=qz(w*.8);continue}
    if(q.car>=0)continue;
    const v2=q.vx*q.vx+q.vy*q.vy,o=players[q.by],pal=TM()&&o&&o!==p&&o.team===p.team;
    if(v2>=PROP.hitV*PROP.hitV){if(pal||(q.gt>0&&q.by===p.id))continue;const sp=Math.sqrt(v2),ev=p.dg>0||p.dgg>0||p.inv>0;   // thrown / flying barrel
      q.hc[p.id]=30;applyHit(p,{d:Math.round(4+sp*.4),kx:qz(pCl(q.vx*.7,-14,14)),ky:-6,hy:q.y,aid:propAid(q,p)});
      if(!ev){q.vx=qz(-q.vx*.4);q.vy=-5;q.g=0;q.hp-=8;if(q.hp<=PROP.hp/2&&!q.ignited)q.ignited=PROP.fuse}}
    else if(p.g&&!p.gb&&Math.abs(p.vx)>1&&(q.x-p.x)*p.vx>0&&Math.abs(q.y+PROP.r-p.y)<14){q.vx=qz(p.vx*.9);if(!(q.gt>0))q.by=p.id}}}   // walking into it rolls it
function propLand(p,py){if(p.g||p.vy<0||p.dr>0||!stageProps.length)return;                     // upd(): barrel tops are one-way platforms
  for(const b of stageProps)if(b.k=='barrel'&&b.active&&b.car<0){const top=b.y-PROP.r;
    if(Math.abs(p.x-b.x)<PROP.r&&py<=top+1+Math.max(0,-b.dy)&&p.y>=top){p.y=top;p.vy=0;p.g=1;p.gb=b.id;if(b.g)p.gi=b.gi;p.jl=p.c.jumps-1;return}}}   // gi = the platform under the barrel: its friction (ice) is inherited
function propRide(p){const b=propById(p.gb);if(b&&b.active&&b.car<0&&Math.abs(b.dx)<10){p.x+=b.dx;p.y+=b.dy}}
function propCarry(){for(const b of stageProps)if(b.k=='barrel'&&b.car>=0){const p=players[b.car];if(p){b.x=qz(p.x);b.y=qz(p.y-110*(p.sz||1));b.vr=0}}}   // step(), after the fighters moved
function propAct(p,K,wa,ws,wu){                                                               // upd(): Down + J = pick up, J = throw (Down + J = put down), K = let go + Special
  if(state!='play'||p.stun>0||p.par>0||wu||p.us||p.rk||p.dg>0)return false;
  if(p.carry){const b=propById(p.carry);if(!b){p.carry=0;return false}
    if(ws&&((wa&&p.ult>=100)||!p.cd2||(p.wp&&!(p.wcd>0)))){propRelease(b,p.vx*.5,-3);return false}
    if(p.ba>0&&!p.cd1){p.ba=0;p.cd1=16;p.an=12;p.k=0;p.sk=0;b.x=qz(p.x+p.f*(K.dn?40:22));b.y=qz(p.y-(K.dn?PROP.r+2:54));
      if(K.dn)propRelease(b,0,0);else{propRelease(b,p.f*(PROP.throwV+Math.min(4,Math.abs(p.vx)*.6)),-3);snd('sw')}}   // a running throw is fast enough to blow up on a wall
    return true}                                                                              // hands full: no attacks
  if(!K.dn||!(p.ba>0)||p.cd1)return false;
  const D=p.c.atk,w=(D.w||70)/2,h=(D.h||60)/2,x=p.x+p.f*(D.w?D.off:35),y=p.y-40;
  for(const b of stageProps)if(b.k=='barrel'&&b.car<0&&propTouch(b,x-w,x+w,y-h,y+h)){p.ba=0;propLift(p,b);return true}
  return false}
function propLift(p,b){b.car=b.by=p.id;b.vx=b.vy=b.vr=b.dx=b.dy=0;b.g=0;p.carry=b.id;p.gb=0;p.cd1=Math.max(p.cd1,12);snd('pick')}
// ---- attacks vs props (called next to the fighter hit tests) ----
function propHit(q,dmg,kx,ky,by){if(state!='play'||!(dmg>0)||q.k=='bar'||(q.k=='barrel'&&!q.active))return;
  if(q.k=='pendulum'){const dir=Math.sign(kx),m=1.9*Math.sqrt(PROP.g/q.length);if(!dir)return;      // Δω = damage · direction / (length · 2.5); capped so it never loops over
    q.angularVelocity=qz(pCl(q.angularVelocity+dmg*dir/(q.length*2.5),-m,m));q.by=by;if(by>=0)q.hc[by]=Math.max(q.hc[by],20);snd('chain');return}
  if(q.car>=0)propRelease(q,0,0);
  q.hp-=dmg;q.vx=qz(pCl(dmg*kx/PROP.mass,-PROP.vmax,PROP.vmax));q.vy=qz(pCl(dmg*ky/PROP.mass,-16,16));q.g=0;q.by=by;q.gt=14;   // v = damage · k / mass
  if(q.hp<=PROP.hp/2&&!q.ignited)q.ignited=PROP.fuse;snd('clang');if(!NET.re)burst(q.x,q.y,'#fdba74',8)}
function propBox(x0,x1,y0,y1,dmg,kx,ky,by,mem){for(const q of stageProps){if(q.car===by&&q.k=='barrel')continue;   // area / entity hit; mem = once per prop
  if((mem&&mem['P'+q.id])||!propTouch(q,x0,x1,y0,y1))continue;if(mem)mem['P'+q.id]=1;propHit(q,dmg,kx,ky,by)}}
function propBlast(x,y,r,dmg,by,chain){for(const q of stageProps){if(q.k=='bar'||(q.k=='barrel'&&!q.active))continue;   // radial hit
  let dx=q.x-x,dy=q.y-y;const d=Math.sqrt(dx*dx+dy*dy),R=r+(q.k=='barrel'?PROP.r:q.radius);if(d>=R)continue;if(d>0){dx/=d;dy/=d}else{dx=0;dy=-1}const k=1-.5*d/R;
  if(chain&&q.k=='barrel'){propRelease(q,dx*16*k,dy*12*k-5);if(by>=0)q.by=by;q.ignited=q.ignited?Math.min(q.ignited,PROP.chain):PROP.chain}   // barrel blast: thrown clear, then blows up too
  else propHit(q,Math.round(dmg*k),dx*10,dy*8-5,by)}}
function propMelee(p,a,el,x0,x1,y0,y1){const D=a.d,M=a.ph||(a.ph={});if(D.hold)return;
  for(const q of stageProps){if(q.k=='bar'||(q.k=='barrel'&&q.car===p.id)||!propTouch(q,x0,x1,y0,y1))continue;
    const h=M[q.id]||(M[q.id]={n:0,nx:0});if(h.n>=(D.hits||1)||el<h.nx||wallBetween(p.x,p.y-40,q.x,q.y))continue;
    h.n++;h.nx=el+(D.gap||0);a.hit=1;
    if(D.grab&&q.k=='barrel'){if(!p.carry&&q.car<0)propLift(p,q);continue}                        // Command Grab picks barrels up
    propHit(q,D.dmg,(D.off?p.f:Math.sign(q.x-p.x)||p.f)*D.kx,D.ky,p.id)}}
function propShot(q){const x0=q.x-q.vx,y0=q.y-(q.vy||0),l2=q.vx*q.vx+(q.vy||0)*(q.vy||0);         // projectile (swept) vs props: true = it stops here
  for(const b of stageProps){if(b.k=='bar'||(b.k=='barrel'&&(!b.active||b.car===q.o)))continue;
    const t=l2>0?pCl(((b.x-x0)*q.vx+(b.y-y0)*(q.vy||0))/l2,0,1):0,dx=b.x-(x0+q.vx*t),dy=b.y-(y0+(q.vy||0)*t),R=(b.k=='barrel'?PROP.r:b.radius)+(q.big||q.spl?10:4);
    if(dx*dx+dy*dy>=R*R)continue;
    if(!q.spl)propHit(b,q.dmg,Math.sign(q.vx)*q.kx,q.ky,q.o);                                    // (a splash orb delivers its damage through its blast)
    if(q.fl&&b.k=='barrel'&&!b.ignited)b.ignited=PROP.fuse;return true}
  return false}
// ---- B. PENDULUMS ----
function pendPos(q){q.x=qz(q.anchorX+q.length*pSin(q.angle));q.y=qz(q.anchorY+q.length*pCos(q.angle))}
function pendTick(q){for(let i=0;i<4;i++)if(q.hc[i]>0)q.hc[i]--;
  const al=-(PROP.g/q.length)*pSin(q.angle)-(SPORT?0:PROP.damp)*q.angularVelocity;
  q.angularVelocity=Math.round((q.angularVelocity+al)*1048576)/1048576;q.angle=Math.round((q.angle+q.angularVelocity)*1048576)/1048576;   // finer grid: the per-frame changes are tiny
  q.hazardActive=Math.abs(q.angularVelocity)>PROP.haz;pendPos(q)}
// ---- C. TRAPEZE BARS: the fighter's body centre is a pendulum of length PROP.barL below the grip; hands meet the bar exactly ----
function barFree(p,b){b.occupiedBy=null;b.swingT=0;p.swinging=0;p.brc=24}
function barPose(p,b){const s=pSin(b.ang),c=pCos(b.ang),L=PROP.barL;p.x=qz(b.gx+L*s);p.y=qz(b.gy+L*c+40);p.vx=qz(b.av*L*c);p.vy=qz(-b.av*L*s);p.g=0;p.gb=0;p.wl=0;p.cy=0}
function segBox(b,x0,x1,y0,y1){const dx=b.x2-b.x1,dy=b.y2-b.y1;let t0=0,t1=1;                       // Liang-Barsky: does the bar cross the box?
  for(const[p,q]of[[-dx,b.x1-x0],[dx,x1-b.x1],[-dy,b.y1-y0],[dy,y1-b.y1]]){if(p==0){if(q<0)return false;continue}const r=q/p;if(p<0){if(r>t0)t0=r}else if(r<t1)t1=r;if(t0>t1)return false}
  return true}
function barGrab(p,K){if(p.brc>0)p.brc--;                                                    // upd(), after moving: falling with the bar at chest-to-hand height (hold Down to pass)
  if(state!='play'||p.g||!(p.vy>0)||p.brc>0||K.dn||p.stun>0||p.us||p.rk||p.held||p.ice>0||p.dg>0||p.dash>0||p.par>0||p.sw||p.carry||p.atk)return false;
  for(const b of stageProps)if(b.k=='bar'&&b.occupiedBy==null&&segBox(b,p.x-16,p.x+16,p.y-92,p.y-44)){
    const flat=Math.abs(b.x2-b.x1)>=1,t=flat?pCl((p.x-b.x1)/(b.x2-b.x1),0,1):pCl((p.y-80-b.y1)/((b.y2-b.y1)||1),0,1);
    b.gx=qz(b.x1+(b.x2-b.x1)*t);b.gy=qz(b.y1+(b.y2-b.y1)*t);b.occupiedBy=p.id;b.swingT=0;b.ang=b.pang=0;b.av=qz(pCl(p.vx/PROP.barL*.9,-PROP.barMax,PROP.barMax));
    p.swinging=b.id;p.ff=p.jh=p.sk=p.bj=p.wk=0;p.jl=p.c.jumps-1;barPose(p,b);snd('bargrab');return true}
  return false}
function barSwing(p,K){const b=propById(p.swinging);if(!b||b.occupiedBy!==p.id){p.swinging=0;return false}   // upd() while hanging; false = back to normal movement
  if(p.stun>0||p.ice>0||p.us||p.rk){barFree(p,b);return false}
  const dn=K.dn&&!p.pdn,L=PROP.barL;p.pdn=K.dn;p.pa=K.a;p.ps=K.s;p.ba=p.bs=p.bj=0;p.ex=p.ey=0;p.q=p.cd2/p.m2;
  if(K.jump&&state=='play'){const v=b.av*L*PROP.barBoost*barK(p);                                      // LAUNCH along the tangent, x1.35, plus a small hop
    p.vx=qz(v*pCos(b.ang));p.vy=qz(Math.max(-LAUNCH_MAX,-v*pSin(b.ang)-PROP.barLift));p.wk=16;if(p.vx)p.f=Math.sign(p.vx);barFree(p,b);snd('jump');return true}
  if(dn||b.swingT>=PROP.barT){barFree(p,b);p.brc=40;return true}                               // Down = let go; grip slips after 6 s (no stalling)
  const d=(K.r?1:0)-(K.l?1:0);let al=-(PROP.barG/L)*pSin(b.ang)-PROP.barDamp*b.av;
  if(d){p.f=d;if(b.av*d>=0||Math.abs(b.av)<.012)al+=d*PROP.barPump}                              // pump: push only with the swing, so holding a direction builds momentum
  b.av=qz(pCl(b.av+al,-PROP.barMax,PROP.barMax));b.ang=qz(b.ang+b.av);b.swingT++;barPose(p,b);return true}
// ---- AI ----
function aiProps(p,K,ts){const t=ts.reduce((b,q)=>Math.abs(q.x-p.x)<Math.abs(b.x-p.x)?q:b),dir=Math.sign(t.x-p.x)||p.f,go=d=>{if(d>0)K.r=1;else K.l=1};
  if(p.swinging){const b=propById(p.swinging);go(dir);if(b&&b.swingT>40&&b.av*dir>.07&&Math.abs(b.ang)<.8)K.jump=1;return K}
  if(p.carry){p.f=dir;if(!p.pa)K.a=1;return K}                                                  // throw it at the target
  if(p.gb&&p.g){go(dir);K.jump=1;return K}                                                     // hop off a barrel
  for(const b of stageProps)if(b.k=='barrel'&&b.active&&b.ignited>0&&b.ignited<70&&b.car<0&&Math.abs(b.x-p.x)<175&&Math.abs(b.y-p.y)<150){   // run from a short fuse
    const d=Math.sign(p.x-b.x)||1;if(!p.g||sup(p.x+d*50,p.y,0))go(d);else{go(-d);K.jump=1}return K}
  return null}
// ---- drawing (reads sim state, never writes it) ----
function propFx(){if(!stageProps.length)return;                                                // state changes since the last frame -> explosions, respawn sparkle, fuse smoke
  for(const q of stageProps){if(q.k!='barrel')continue;const v=PVIS[q.id]||(PVIS[q.id]={on:q.active,s:0});
    if(v.on&&!q.active&&q.boom&&q.rt>PROP.respawn-30){PFX.push({k:'boom',x:q.x,y:q.y,t:0,l:.6});shake=Math.max(shake,18);
      for(const c of['#fde047','#fb923c','#ef4444'])burst(q.x,q.y,c,16);
      for(let i=0;i<9;i++)DEB.push({x:q.x,y:q.y,vx:(Math.random()-.5)*16,vy:-3-Math.random()*9,w:8+Math.random()*12,h:4+Math.random()*4,r:Math.random()*3,vr:(Math.random()-.5)*.6,t:1.6+Math.random(),c:i%3?'#b91c1c':'#cbd5e1'})}
    else if(!v.on&&q.active)burst(q.x,q.y,'#fdba74',12);
    v.on=q.active;
    if(q.active&&q.ignited>0&&(v.s+=DT)>.04){v.s=0;PFX.push({k:'smoke',x:q.x+(Math.random()-.5)*8,y:q.y-PROP.r-8,vx:(Math.random()-.5)*20,t:0,l:.7});
      pt.push({x:q.x,y:q.y-PROP.r-8,vx:(Math.random()-.5)*4,vy:-1-Math.random()*3,t:10,c:Math.random()<.5?'#fde047':'#fb923c'})}}}
function drawPropFx(){for(let i=PFX.length-1;i>=0;i--)if((PFX[i].t+=DT)>=PFX[i].l)PFX.splice(i,1);   // over the fighters
  for(const e of PFX){const u=e.t/e.l;ctx.save();
    if(e.k=='smoke'){ctx.globalAlpha=(1-u)*.4;ctx.fillStyle='#94a3b8';ctx.beginPath();ctx.arc(e.x+e.vx*e.t,e.y-60*e.t,3+9*u,0,7);ctx.fill()}
    else{const R=PROP.blastR,k=1-(1-u)*(1-u)*(1-u);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=1-u;
      const g=ctx.createRadialGradient(e.x,e.y,2,e.x,e.y,R*(.4+.6*k));g.addColorStop(0,'#fff7cc');g.addColorStop(.3,'#fde047');g.addColorStop(.65,'rgba(249,115,22,.7)');g.addColorStop(1,'rgba(239,68,68,0)');
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(e.x,e.y,R*(.4+.6*k),0,7);ctx.fill();
      ctx.strokeStyle='#fde68a';ctx.lineWidth=8*(1-u)+1;ctx.beginPath();ctx.arc(e.x,e.y,R*k,0,7);glowStroke(ctx,'#fb923c',24);ctx.stroke()}
    ctx.restore()}}
function drawProps(c,al){for(const q of stageProps){c.save();c.lineCap=c.lineJoin='round';
  if(q.k=='barrel'){if(q.active)drawBarrel(c,q,lerp(q.px,q.x,al),lerp(q.py,q.y,al),lerp(q.prot,q.rot,al))}
  else if(q.k=='pendulum')drawPend(c,q,lerp(q.pang,q.angle,al));else if(SPORT=='race'&&SRV>=2)drawLache(c,q);else drawBar(c,q);
  c.restore()}}
function drawBarrel(c,b,x,y,rot){const r=PROP.r,ig=b.ignited>0,hot=ig&&Math.floor(b.ignited/(b.ignited<50?4:9))%2==0,col=hot?'#fff1c2':ig?'#fb923c':'#f87171';
  c.translate(x,y);c.save();c.rotate(rot);
  glowSpr(c,'barrel'+(ig?hot?2:1:0),2*r+90,2*r+90,(g,k)=>{g.shadowColor=ig?'#fb923c':'#ef4444';g.shadowBlur=(ig?26:14)*k;g.fillStyle=hot?'#dc2626':'#7f1d1d';g.beginPath();g.arc(0,0,r-1.5,0,7);g.fill();   // body + neon rim
    g.strokeStyle=col;g.lineWidth=3;g.stroke()});
  c.strokeStyle='rgba(0,0,0,.4)';c.lineWidth=2;c.beginPath();for(let i=-1;i<=1;i++){const h=Math.sqrt((r-5)*(r-5)-i*i*81);c.moveTo(i*9,-h);c.lineTo(i*9,h)}c.stroke();   // staves (show the roll)
  c.fillStyle='#fbbf24';c.beginPath();c.moveTo(0,-12);c.lineTo(11,8);c.lineTo(-11,8);c.closePath();c.fill();                              // hazard sign
  c.fillStyle='#1c0a0a';c.fillRect(-1.5,-5,3,7);c.fillRect(-1.5,4,3,2.5);
  if(b.hp<PROP.hp){c.strokeStyle='#fde68a';c.lineWidth=1.6;c.beginPath();c.moveTo(-r+5,-3);c.lineTo(-9,-7);c.lineTo(-7,-14);if(b.hp<=PROP.hp/2){c.moveTo(r-5,4);c.lineTo(9,10);c.lineTo(6,16)}c.stroke()}   // cracks
  c.restore();
  const g=c.createLinearGradient(-r,-r,r,r);g.addColorStop(0,'rgba(255,255,255,.5)');g.addColorStop(.35,'rgba(255,255,255,.05)');g.addColorStop(1,'rgba(0,0,0,.45)');   // light from the upper left: does not roll with the body
  c.fillStyle=g;c.beginPath();c.arc(0,0,r-3,0,7);c.fill();
  c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=2;c.beginPath();c.arc(0,0,r-6,Math.PI*1.08,Math.PI*1.42);c.stroke();
  if(ig){c.fillStyle='#fde047';c.shadowColor='#fb923c';c.shadowBlur=16;c.beginPath();c.arc(0,-r-5,3+2*Math.sin(fr*.9),0,7);c.fill();                                        // spark + countdown ring
    c.strokeStyle='#fde047';c.lineWidth=2.5;c.beginPath();c.arc(0,0,r+6,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,b.ignited/PROP.fuse));c.stroke()}}
function drawPend(c,q,a){const L=q.length,r=q.radius,h=q.hazardActive,near=Math.min(1,Math.abs(q.angularVelocity)/PROP.haz),col=h?'#f43f5e':q.skin=='chandelier'?'#fbbf24':'#a78bfa';
  c.translate(q.anchorX,q.anchorY);c.fillStyle='#334155';c.fillRect(-16,-6,32,8);c.fillStyle='#94a3b8';c.fillRect(-16,-6,32,2);
  if(h){c.save();c.globalCompositeOperation='lighter';c.strokeStyle='rgba(244,63,94,.35)';c.lineWidth=r*1.3;const d=q.angularVelocity>0?-1:1,s=Math.PI/2-a;c.beginPath();c.arc(0,0,L,s-(d>0?.32:0),s+(d<0?.32:0));c.stroke();c.restore()}   // motion trail behind the head
  c.rotate(-a);c.strokeStyle='#94a3b8';c.lineWidth=2.5;for(let y=6;y<L-r;y+=11){c.beginPath();c.ellipse(0,y,((y/11|0)%2)?2:4,6,0,0,7);c.stroke()}   // chain
  c.translate(0,L);const lv=Math.round(near*6);glowSpr(c,'pend'+r+col+lv,2*r+100,2*r+100,(c,k)=>{c.shadowColor=col;c.shadowBlur=(10+16*lv/6)*k;                 // glow in 7 steps
  c.fillStyle=h?'#fecdd3':'#cbd5e1';c.beginPath();for(let i=0;i<8;i++){const t=i*Math.PI/4+Math.PI/8,x=Math.cos(t),y=Math.sin(t);c.moveTo(x*(r-7)-y*5,y*(r-7)+x*5);c.lineTo(x*(r+4),y*(r+4));c.lineTo(x*(r-7)+y*5,y*(r-7)-x*5)}c.fill();   // spikes
  c.fillStyle=h?'#4c0519':'#1e1b4b';c.strokeStyle=col;c.lineWidth=3;c.beginPath();c.arc(0,0,r-6,0,7);c.fill();c.stroke()});
  if(q.skin=='chandelier'){c.strokeStyle='#fde68a';c.lineWidth=3;c.beginPath();c.ellipse(0,-4,r+8,7,0,0,Math.PI);c.stroke();                       // candle ring
    for(let i=-1;i<=1;i++){const x=i*(r+4),y=i?-6:2;c.fillStyle='#fef3c7';c.fillRect(x-2,y-9,4,9);c.fillStyle='#fb923c';c.shadowColor='#fbbf24';c.shadowBlur=14;c.beginPath();c.ellipse(x,y-13,2.6,4.5+Math.sin(fr*.4+i*2),0,0,7);c.fill();c.shadowBlur=0}}
  c.rotate(a);const g=c.createRadialGradient(-8,-9,1,0,0,r-6);g.addColorStop(0,'rgba(255,255,255,.75)');g.addColorStop(.4,'rgba(255,255,255,.1)');g.addColorStop(1,'rgba(0,0,0,.35)');c.fillStyle=g;c.beginPath();c.arc(0,0,r-7,0,7);c.fill()}
function drawBar(c,b){const busy=b.occupiedBy!=null,col=busy?'#fde047':'#22d3ee',pu=.5+.5*Math.sin(fr*.1+b.id);
  c.strokeStyle='rgba(148,163,184,.45)';c.lineWidth=1.5;c.beginPath();c.moveTo(b.x1,b.y1);c.lineTo(b.x1,b.y1-70);c.moveTo(b.x2,b.y2);c.lineTo(b.x2,b.y2-70);c.stroke();   // ropes fade upward
  c.shadowColor=col;c.shadowBlur=busy?20:9+7*pu;c.strokeStyle=col;c.lineWidth=6;c.beginPath();c.moveTo(b.x1,b.y1);c.lineTo(b.x2,b.y2);c.stroke();
  c.shadowBlur=0;c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=1.8;c.beginPath();c.moveTo(b.x1,b.y1-1.6);c.lineTo(b.x2,b.y2-1.6);c.stroke();
  c.fillStyle='#e2e8f0';c.beginPath();c.arc(b.x1,b.y1,4.5,0,7);c.arc(b.x2,b.y2,4.5,0,7);c.fill();
  if(busy){const v=b.av;if(Math.abs(v)>.05){c.globalAlpha=Math.min(1,Math.abs(v)/PROP.barMax);c.strokeStyle='#fde047';c.lineWidth=3;c.beginPath();c.arc(b.gx,b.gy,PROP.barL+44,Math.PI/2-b.ang,Math.PI/2-b.ang+(v>0?.5:-.5),v<0);c.stroke()}}}   // swing-power arc
function propHash(q,mix){const m=v=>mix(v*1.024);                                               // 1/1024 grid -> exact integers
  if(q.k=='barrel')for(const v of[q.x,q.y,q.vx,q.vy,q.rot,q.vr,q.hp,q.active?1:0,q.ignited,q.by,q.car,q.g,q.gi,q.gt,q.pc,q.rt])m(v);
  else if(q.k=='pendulum'){mix(q.angle*1048.576);mix(q.angularVelocity*1048.576);m(q.hazardActive?1:0);m(q.by)}
  else for(const v of[q.occupiedBy==null?-1:q.occupiedBy,q.swingT,q.gx,q.gy,q.ang,q.av])m(v);
  if(q.hc)for(const v of q.hc)m(v)}
