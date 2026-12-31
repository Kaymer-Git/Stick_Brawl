/* ===================== SPORTS AI (inputs only, like aiInput) ===================== */
function sportAi(p){const K={l:0,r:0,u:0,dn:0,a:0,s:0,dg:0,jump:0,dodge:0},A=p.ai||(p.ai={});if(SRV>=2){SPORT=='race'?aiRace2(p,K,A):SPORT=='volley'?aiVolley(p,K,A):aiSoccer(p,K,A);aiAbility(p,K);return K}return SPORT=='race'?aiRace(p,K,A):SPORT=='volley'?aiVolley(p,K,A):aiSoccer(p,K,A)}
const aiGo=(p,K,x,tol)=>{if(x>p.x+tol)K.r=1;else if(x<p.x-tol)K.l=1};
function aiLand(p,d){let x=p.x,y=p.y,vx=p.vx,vy=p.vy,wk=p.wk|0;                                                    // steering d from here: is there anything to land on (or a bar to catch)?
  for(let i=0;i<80&&y<620;i++){if(wk>0)wk--;else vx+=(d*p.c.spd-vx)*MOVE.air;vy=Math.min(vy+p.c.gv,17);const py=y;x+=vx;y+=vy;if(vy<=0)continue;
    if(PL.some(q=>!q.gone&&x+4>q.x&&x-4<q.x+q.w&&py<=q.y+1&&y>=q.y))return true;
    if(d>=0&&i>=p.brc&&stageProps.some(b=>b.k=='bar'&&b.occupiedBy==null&&b.x2>p.x+(d?20:4)&&x>b.x1-12&&x<b.x2+12&&py-88<=b.y1&&y-88>=b.y1))return true}
  return false}
function aiPend(p,Q,jump){const c=Q.map(q=>({...q,hc:[0,0,0,0]})),E=Math.max(...Q.map(q=>q.anchorX))+165;let x=p.x,y=p.y,vx=p.vx,vy=jump?p.c.jv:0;     // run now (or jump now): does any pendulum hit on the way through?
  for(let i=0;i<120&&x<E;i++){c.forEach(pendTick);if(jump&&!i)vy-=p.c.gv;vx+=(p.c.spd-vx)*(y<p.y?MOVE.air:MOVE.accel);x+=vx;if(vy||y<p.y){vy+=p.c.gv;y+=vy;if(y>=p.y){y=p.y;vy=0}}
    if(c.some(q=>q.hazardActive&&propTouch(q,x-16,x+16,y-80,y,4)))return false}
  return true}
function aiRace(p,K,A){const S=raceState,r=S.pl[p.id];if(r.ft)return K;
  if(p.swinging){const b=propById(p.swinging);K.r=1;if(b&&b.swingT>20&&b.av>.09&&b.ang>.05&&b.ang<.9)K.jump=1;return K}
  if(A.rs!==r.rs){A.rs=r.rs;A.go=0}
  if(A.go>0)A.ps=0;if(A.ps>0){A.ps--;if(p.g)return K}else if(p.g&&!A.pg&&rnd()<.22)A.ps=8+(rnd()*20|0);A.pg=p.g;                     // human-like hesitation after some landings
  const L=COURSE.levers,Z=COURSE.lasers[0];let d=1;
  if(p.g&&p.x>L[0].x+60&&p.x<5480&&S.lv[0]<30)d=-1;                                                                // bridge up again: back to its lever
  if(p.x>5990&&p.x<Z.x-8&&S.lv[1]<(Z.x-p.x)/5+12){                                                                  // laser: climb to the ledge lever
    if(p.y>L[1].y+4){if(p.g&&Math.abs(p.x-L[1].x)<46){K.jump=1;return K}if(!p.g&&p.vy>-3&&p.jl>0)K.jump=1}aiGo(p,K,L[1].x,8);return K}
  if(p.g){const Q=stageProps.filter(q=>q.k=='pendulum'&&q.anchorX>p.x-150&&q.anchorX-p.x<470);
    if(A.go>0&&p.x>3390&&p.x<3930){A.go--;K.r=1;return K}A.go=0;                                                      // committed to the gap it saw
    if(Q.length){if(aiPend(p,Q,0)){A.go=110;K.r=1;return K}if(aiPend(p,Q,1)){A.go=110;K.r=K.jump=1;return K}if(p.x>3440)K.l=1;return K}}                                                           // wait at the edge for a gap
  if(!p.g&&d>0&&!p.wl){if(aiLand(p,1))K.r=1;else if(p.vy>0&&aiLand(p,0)){}else if(p.vy>0&&aiLand(p,-1))K.l=1;else{K.r=1;if(p.vy>2&&p.jl>0&&(p.y>300||!stageProps.some(b=>b.k=='bar'&&b.x1>p.x&&b.x1-p.x<330)))K.jump=1}return K}
  if(d>0)K.r=1;else K.l=1;
  if(p.g){if(p.wl===d||!sup(p.x+d*30,p.y,30))K.jump=1;return K}
  if(p.wl===1&&p.vy>-5){K.jump=1;return K}
  return K}
function aiVolley(p,K,A){const b=volleyBall,s=p.team?-1:1,home=basePos(p)[0];if(state!='play')return K;               // s = attack direction
  if(b.ph!='live'){if(b.ph=='serve'&&b.srv===p.id){if(b.pt>45&&!p.pa)K.a=1}else aiGo(p,K,home,12);return K}
  if(A.h!==b.hits){A.h=b.hits;A.e=(rnd()-.5)*(rnd()<.2?190:44);A.w=b.lastHitTeam!==p.team?(b.pw>0?(rnd()<.5?16+(rnd()*20|0):4):8):0}                                                      // a fresh (imperfect) read of every hit
  if(A.w>0){A.w--;return K}                                                                                          // reaction time (a hard spike often beats it)
  const L=vbLand(b),mine=(L.x-VB.nx)*s<0,own=b.lastHitTeam===p.team?b.touchCount:0,dx=b.x-p.x,dy=b.y-p.y;
  if(!mine||VB.nb&&L.out&&b.lastHitTeam!==p.team&&(A.e>-18||L.x<VB.L-90||L.x>VB.R+90)){aiGo(p,K,mine&&Math.abs(b.x-p.x)<90?VB.nx-s*200:home,14);return K}                       // (v2: lets a ball that is going out drop)
  const T=players.filter(q=>q.team===p.team&&q.alive),act=T.reduce((m,q)=>Math.abs(q.x-L.x)<Math.abs(m.x-L.x)?q:m,T[0]);
  if(act!==p){aiGo(p,K,VB.nx-s*(own?150:360),16);return K}
  const smash=own>=1&&own<3&&Math.abs(b.x-VB.nx)<300&&(VB.nx-b.x)*s>0;
  let tx=L.x-s*14+(A.e||0)*(L.t>30?1:.35);
  if(smash&&b.y<330)tx=b.x+b.vx*12-s*24;
  aiGo(p,K,tx,9);
  if(p.g){if(smash&&b.vy>0&&b.y>95&&b.y<230&&Math.abs(b.x+b.vx*12-p.x)<62){K.jump=1;return K}
    if(L.t<16&&Math.abs(L.x-p.x)>95&&!(p.slCd>0)){K.dodge=1;return K}
    if(b.vy>0&&Math.abs(dx)<60&&dy>-150&&!(smash&&b.y<300)&&!p.pa){K.a=1;if(own>=2){K.l=K.r=0;if(s>0)K.r=1;else K.l=1}}}
  else if(b.y>VB.top-4&&b.vy>0&&Math.abs(dx)<66&&dy>-150&&!p.pa)K.a=1;                                               // too low to spike: bump it on
  else if(Math.abs(dx)<70&&dy>-168&&dy<0&&b.y<VB.top-4&&p.vy>-9&&!p.ps){K.s=1;K.l=K.r=0;const q=rnd();if(q<.35){if(s>0)K.r=1;else K.l=1}else if(q<.55)K.dn=1}
  return K}
function aiSoccer(p,K,A){const b=soccerBall,s=p.team?-1:1,own=p.team?SB.W:0,goal=p.team?0:SB.W;if(state!='play'||b.ph!='live')return K;
  if(SB.body&&p.g&&!(p.stun>0)){if(p.jo>16&&rnd()<.16||players.some(q=>q.team!==p.team&&q.slide>6&&q.g&&(p.x-q.x)*q.f>0&&Math.abs(p.x-q.x)<100)&&rnd()<.1)K.jump=1}   // v3: jump out of a body block / over a slide tackle
  if(SRV>=4&&p.g&&!(p.stun>0)&&!(p.slCd>0)&&Math.abs(b.x-p.x)<110&&sbShield(p,b)&&rnd()<.05){if(b.x>p.x)K.r=1;else K.l=1;K.jump=0;K.dodge=1;return K}   // v4: he shields the ball: go through his legs
  if(!(A.n>0)){A.n=30+(rnd()*30|0);A.r=rnd()}else A.n--;
  const T=players.filter(q=>q.team===p.team&&q.alive),D=q=>Math.abs(q.x-b.x)+((b.x-q.x)*s<0?140:0),act=T.reduce((m,q)=>D(q)<D(m)?q:m,T[0]);
  const bx=b.x+pCl(b.vx,-12,12)*8,dx=b.x-p.x,ah=dx*s,dy=b.y-p.y,foe=players.filter(q=>q.team!==p.team&&q.alive);
  if(p.spT>0){aiGo(p,K,p.x+s*50,1);return K}                                                                         // follow through facing the right goal
  if(act!==p){aiGo(p,K,Math.abs(b.x-own)<900?own+s*60:own+(b.x-own)*.5,30);if(p.g&&Math.abs(dx)<170&&b.y<435&&b.vx*s<-4)K.jump=1;if(Math.abs(dx)<74&&ah>0&&p.f===s&&dy>-124&&!p.pa)K.a=1;return K}
  const near=foe.some(q=>(q.x-p.x)*s>0&&(q.x-p.x)*s<150&&Math.abs(q.y-p.y)<90),press=foe.some(q=>Math.abs(q.x-b.x)<70);
  if(ah<-6){aiGo(p,K,bx-s*70,10);if(p.g&&ah<-150&&b.vx*s<-5&&!(p.slCd>0)&&p.f===-s&&(p.x-own)*s>330){K.dodge=1;return K}          // beaten: slide back to catch up
if(p.g&&ah>-95&&dy>-70)K.jump=1;return K}                                          // ball behind: get goal-side of it (hop over)
  if(dy<-105){const far=Math.abs(goal-p.x)>760;aiGo(p,K,bx-s*22,10);if(far)return K;                                      // long high ball: let it drop
    if(p.g&&Math.abs(bx-p.x)<70&&b.vy>0&&dy>-250)K.jump=1;else if(!p.g&&Math.abs(dx)<74&&dy>-124&&p.f===s&&!p.pa)K.a=1;return K}
  if(Math.abs(b.x-own)<900&&ah>60&&(b.vx*s<-3||b.pos===1-p.team)){                                                   // under attack: keep goal, jump to high balls, clear what comes close
    if(p.g&&ah<190&&b.y<435&&b.vx*s<-4)K.jump=1;
    if(ah<76&&dy>-124&&!p.pa){if(p.f!==s)aiGo(p,K,p.x+s*50,1);else K.a=1;return K}
    if(b.y<400||ah>190){aiGo(p,K,own+s*60,14);return K}}
  {const fd=foe.reduce((m,q)=>Math.min(m,Math.abs(q.x-b.x)),1e9),md=Math.abs(dx);                                     // rival is first to the ball: hold a goal-side position, don't dive in
    if(ah>0&&fd>75&&(fd<md-25||md>230&&fd<md+60&&A.r<.55)){const gap=pCl(Math.abs(b.x-own)*.34,110,420);aiGo(p,K,bx-s*gap,16);return K}}
  if(ah>0&&ah<300&&b.pos===1-p.team&&foe.some(q=>Math.abs(q.x-b.x)<75)){                                             // rival on the ball: jockey goal-side, then tackle or block
    if(p.g&&ah<135&&ah>45&&dy>-60&&!(p.slCd>0)&&A.r<.4){if(p.f!==s){aiGo(p,K,p.x+s*50,1);return K}K.dodge=1;A.r=1;return K}
    if(A.r<.75||ah>150){aiGo(p,K,bx-s*(80+A.r*60),12);return K}}
  if(ah>74){aiGo(p,K,bx,4);if(p.g&&press&&ah<150&&dy>-60&&!(p.slCd>0)&&A.r<.35){K.dodge=1;A.r=1}return K}
  aiGo(p,K,p.x+s*50,1);if(p.f!==s)return K;                                                                         // in reach, facing the goal
  const dist=Math.abs(goal-p.x);
  if(!p.g){if(!p.pa&&dist<620&&A.r<.6)K.a=1;return K}
  if(near&&!p.ps&&A.r<.6)K.s=1;
  else if(dist<560&&!p.pa&&A.n%14==1&&rnd()<.4){if(A.r<.3&&dy>-70&&dist>260){if(b.y<455)K.jump=1;else K.s=1}else K.a=1}
  else if(A.n==1&&!p.pa&&A.r>.7)K.a=1;
  return K}
function upd(p,K){ // K = this fighter's input for this step (keyboard / gamepad / AI)
  const c=p.c;p.t++;if(diOn())p.di=diBits(K);                                               // held directions, for applyDI()
  if(p.enr&&!p.enraged&&p.hp>0&&p.hp<p.enr)enrage(p);                                       // story boss: Titan enrage phase
  if(p.held){const h=players[p.held.by];if(!h||!h.alive||--p.held.t<=0)p.held=null;     // GRABBED: carried by the Grappler
    else{p.x=h.x+h.f*24;p.y=h.y;p.vx=p.vy=0;p.stun=2;p.g=0;p.wl=0;return}}
  if(p.us){K=ZERO;ultTick(p)}else p.sv=null;
  if(p.wcd>0)p.wcd--;if(p.ice>0){p.ice--;p.stun=Math.max(p.stun,2);p.atk=null;p.dash=0;p.par=0;K=ZERO}if(p.rk)K=ZERO;   // ICE CUBE: helpless; ROCKET: no steering                                              // scripted ultimate: no input
  if(p.stun>0)p.stun--;if(p.an>0)p.an--;if(p.cd1>0)p.cd1--;if(p.cd2>0)p.cd2--;if(p.par>0)p.par--;if(p.dr>0)p.dr--;if(p.sb>0)p.sb--;if(p.lv>0)p.lv--;if(p.dgcd>0)p.dgcd--;if(p.dgg>0)p.dgg--;if(p.arm>0)p.arm--;if(p.blk>0)p.blk--;if(p.inv>0)p.inv--;if(p.slw>0)p.slw--;if(p.dmCd>0)p.dmCd--;
  if(p.rg)for(const k in p.rg)if(--p.rg[k]<=0){delete p.rg[k];if(!lmOf(p)[k])reattach(p,k)}   // limb lost in the abyss regrows
  if(p.sw){const t=players[p.sw.tid];if(!t||!t.alive)p.sw=null;else if(--p.sw.t<=0){p.sw=null;execSwap(p,t)}}   // Shadow swap wind-up
  if(p.swinging&&barSwing(p,K))return;if(SPORT=='race'&&SRV>=2){K=raceMove(p,K);if(p.vlT>0||p.vlO)return}                                                       // 🎪 hanging on a trapeze bar
  if(p.gm!=null)guardTick(p,K);
  const wu=!!p.sw||!!(p.atk&&p.atk.d.wind&&p.atk.d.dur-p.atk.t<p.atk.d.wind),               // wind-up: rooted, can't jump or start another move
        d=(p.par>0||wu||p.gd>0)?0:(K.r?1:0)-(K.l?1:0);
  if(p.dg>0){p.sk=0;p.vx=p.dgx;p.vy=p.dgy;if(--p.dg==0){p.vx*=.4;p.vy*=.25;p.dgg=Math.round(lagF)}} // AIR DODGE
  else if(p.dash>0){p.dash--;p.sk=0;p.vx=p.f*(p.dsp||c.sp.dash);p.vy=0}
  else{
    if(p.wk>0){p.wk--;p.sk=0}else if(p.stun<=0){{const sb=p.sb>0?1.5:1,tv=d*c.spd*sb*(p.slw>0?PYRO_SLOW.mult:1)*(legless(p)?DISM.spd:1)*(p.carry?PROP.carrySpd:1)*(p.g?1:c.air||1),ice=p.g&&(rrLaw()==3||PL[p.gi]&&PL[p.gi].ice);
      // SKID / WEIGHT REVERSAL (sim state p.sk = skid frame, p.skd = the direction asked for): reversing on the ground at >= 60% of run
      // speed does NOT flip instantly. Friction bleeds the speed (x SKID.fric per frame, ~6 frames from a full run) while the fighter keeps
      // facing the old way; below SKID.pivot px/frame it pivots to the new side. Jump / attack cancel it (velocity kept); ice / air skip it.
      if(p.sk>0){if(!p.g||ice||d===-p.skd)p.sk=0;                                              // airborne / ice / pushed back the original way: cancel
        else{p.sk++;p.vx*=SKID.fric;if(Math.abs(p.vx)<SKID.pivot||p.sk>SKID.max){p.sk=0;p.f=p.skd}}}   // PIVOT
      else if(state=='play'&&p.g&&!ice&&d&&juiceOn()&&p.vx*d<0&&Math.abs(p.vx)>=SKID.th*c.spd*sb){p.sk=1;p.skd=d;p.vx*=SKID.fric}
      // ACCELERATION: ease toward the target speed (ice = very slippery); releasing the stick on the ground = weighted friction stop
      if(!(p.sk>0)){const rate=ice?MOVE.ice*(rrLaw()==3?.22:1):!p.g?MOVE.air:d?MOVE.accel:MOVE.fric;p.vx+=(tv-p.vx)*rate;if(!d&&Math.abs(p.vx)<.05)p.vx=0}}
    if(d&&!(p.sk>0))p.f=d}else{p.sk=0;p.vx*=(p.ice>0?(p.g?.993:.996):p.g&&rrLaw()==3?.995:p.g&&PL[p.gi]&&PL[p.gi].ice?.985:.93)}   // an ice cube slides a long way
    // FAST-FALL: tap Down at the apex or while falling -> heavier gravity and a higher terminal speed until landing
    const dnE=K.dn&&!p.pdn;p.pdn=K.dn;
    if(p.g||p.stun>0||p.dg>0)p.ff=0;else if(dnE&&!p.ff&&p.vy>MOVE.ffApex&&state=='play'){p.ff=1;p.vy=Math.max(p.vy,MOVE.ffKick);fx.push({x:p.x,y:p.y-40,r:22,t:8})}
    p.vy=Math.min(p.vy+(c.gv||.6)*(p.ff?MOVE.ffGrav:1)*(rrLaw()==0?.5:1),p.ff?MOVE.ffMax:17);
    if(p.wl&&!p.g&&p.vy>WALL.slide)p.vy=Math.max(WALL.slide,p.vy*.7); // WALL SLIDE
  }
  // VARIABLE JUMP HEIGHT: let go of jump while still rising fast -> short hop (only jumps the player started; knockback launches are never cut)
  if(p.jh){if(p.vy>=0||p.stun>0)p.jh=0;else if(!K.u&&p.ctrl!='ai'&&p.vy<MOVE.hopV){p.vy*=MOVE.shortHop;p.jh=0}}
  // INPUT BUFFER: a J / K / jump press that can't act right now (hit-stun, recovery, wind-up, no jump left) is remembered for FEEL.buf frames
  p.ba=K.a&&!p.pa?FEEL.buf:Math.max(0,(p.ba||0)-1);p.pa=K.a;
  p.bs=K.s&&!p.ps?FEEL.buf:Math.max(0,(p.bs||0)-1);p.ps=K.s;
  p.bj=K.jump?FEEL.buf:Math.max(0,(p.bj||0)-1);
  const wa=K.a||p.ba>0,ws=K.s||p.bs>0;
  // COYOTE TIME: for FEEL.coyote frames after walking off a ledge the grounded jump still works
  if(p.g)p.cy=FEEL.coyote;else if(p.cy>0)p.cy--;
  if(p.bj>0&&state=='play'&&p.stun<=0&&!p.par&&!wu){const j0=p.bj,jv=c.jv*(legless(p)?DISM.jump:1);p.bj=0;   // cleared when a jump happens; restored below if none could. One leg = lower jumps
    if(p.g&&K.dn&&(p.gb||!PL[p.gi].sd)){p.dr=p.gb?9:14;p.y+=2;p.g=0;p.cy=0;snd('jump')}
    else if(p.g||(p.cy>0&&p.vy>=0)){p.vy=jv;p.cy=0;p.jh=1;p.ff=0;snd('jump')}                // ground jump (or coyote jump)
    else if(p.wl&&!p.g){const sd=p.wl;p.vy=jv*.95;p.jh=1;p.ff=0;p.vx=-sd*c.spd*WALL.kick;p.wk=WALL.lock;p.f=-sd;p.jl=Math.max(p.jl,c.jumps-1);p.wl=0;snd('wall');dust(p.x+sd*8,p.y-40,3)}
    else if(p.jl>0){p.vy=jv*.92;p.jl--;p.jh=1;p.ff=0;snd('jump')}
    else p.bj=j0                                                                              // no jump available: keep it buffered (e.g. lands a few frames later)
    if(!p.bj)p.sk=0                                                                           // a jump cancels a skid (keeps its velocity)
  }
  if(K.dodge&&state=='play'&&!p.g&&p.stun<=0&&!p.par&&p.dg<=0&&p.dgcd<=0){ // AIR DODGE
    let dx=(K.r?1:0)-(K.l?1:0),dy=(K.dn?1:0)-(K.u?1:0);if(!dx&&!dy)dx=p.f;const n=Math.hypot(dx,dy);
    p.dgx=dx/n*DODGE.speed;p.dgy=dy/n*DODGE.speed;p.dg=DODGE.frames;p.dgcd=raceSlip(p)?DODGE.cd/2:p.rx?Math.round(DODGE.cd*p.rx.dge):DODGE.cd;p.atk=null;p.dash=0;
    if(dx)p.f=Math.sign(dx);snd('dodge');fx.push({x:p.x,y:p.y-40,r:45,t:12})}
  if(p.sv){p.vx=p.sv.x;p.vy=p.sv.y}
  if(p.rk)rocketTick(p);                                                                   // Rocket Hammer flight                                                       // scripted ultimate velocity overrides everything
  {const q=p.g&&PL[p.gi];if(p.g&&p.gb)propRide(p);else if(q&&q.mv){p.x+=q.dx;p.y+=q.dy}}p.gb=0; // ride moving platforms
  const py=p.y;p.x+=p.vx+(p.ex||0);p.y+=p.vy+(p.ey||0);p.ex=p.ey=0;p.g=0;                // ex/ey = outside forces (black hole)
  const lv0=p.vy,crash=lv0>=PLAT.crashV&&(p.stun>0||!!p.us||!!p.lau);                          // 🧱 tumbling / slamming into a crumbly platform
  if(p.vy>=0)PL.forEach((s,i)=>{if(s.gone||(!s.sd&&p.dr>0))return;                               // a shattered platform has no collision
    if(p.x+8>s.x&&p.x-8<s.x+s.w&&py<=s.y+1&&p.y>=s.y){if(crash&&s.cr&&!p.g)plHit(i);p.y=s.y;p.vy=0;p.g=1;p.gi=i;p.jl=c.jumps-1}});
  if(SB.body&&SPORT=='soccer')rampLand(p);propLand(p,py);                                                                          // 🛢️ barrel tops are platforms
  padTick(p);                                                                              // ⏫ jump pads (right after landing, before walls)
  p.wl=wallPush(p);
  if(stageProps.length&&barGrab(p,K))return;                                                 // 🎪 fell onto a trapeze bar
  if(p.sk>0&&((wa&&!p.cd1)||(ws&&(!p.cd2||p.wp)))&&p.stun<=0&&!p.par&&!wu){p.sk=0;p.f=p.skd}   // attack out of a skid: turn-around strike, momentum kept
  if(SPORT)sportAct(p,K);                                                                     // 🏆 J / K / dash are sport moves: no attack, special or ultimate can start
  else if(stageProps.length&&propAct(p,K,wa,ws,wu)){}                                             // 🛢️ pick up / throw a barrel
  else if(wa&&ws&&p.ult>=100&&state=='play'&&p.stun<=0&&!p.par&&!p.us){fireUlt(p);p.ba=p.bs=0}  // ULTIMATE: J + K together with a full meter
  else if(ws&&p.wp&&p.stun<=0&&!p.par&&!wu&&!(p.wcd>0)&&!p.rk&&!p.us){if(useWeapon(p)){p.bs=0;if(p.mv)p.mv=''}}   // CHAOS WEAPON replaces the Special while held
  else if(p.gd>0&&wa&&!p.cd1&&p.stun<=0&&!wu)throwStart(p);
  else if(wa&&!p.cd1&&p.stun<=0&&!p.par&&!wu){fire(p,0,K);p.ba=0}                          // (buffered presses fire on the first free frame)
  else if(ws&&!p.cd2&&p.stun<=0&&!p.par&&!wu){fire(p,1,K);p.bs=0}
  if(p.atk){ // melee swing: tests EVERY enemy (multi-hit moves keep a hit counter per target)
    const sz=p.sz||1,a=p.atk,D=a.d,cx=p.x+p.f*D.off*sz,cy=p.y-(40-(D.oy||0))*sz,el=D.dur-a.t,hn=D.hits||1;   // sz = body scale (boss hitboxes grow with it)
    if(state=='play'){
      if(D.refl&&el<D.refl)reflect(p,D);if(D.draw&&el===D.wind){p.dsp=D.draw[0];p.dash=D.draw[1]}      // Samurai: the sword is drawn, the dash begins
      for(const t of enemies(p)){if(D.thr&&(!t.g||t.stun>0&&!t.gd))continue;const h=a.h[t.id]||(a.h[t.id]={n:0,nx:0});
        if(h.n<hn&&el>=Math.max(h.nx,D.wind||0)&&Math.abs(t.x-cx)<D.w*sz/2+16*(t.sz||1)&&t.y>cy-D.h*sz/2&&t.y-80*(t.sz||1)<cy+D.h*sz/2){
          const wb=wallBetween(p.x,p.y-40*sz,t.x,t.y-40*(t.sz||1));                       // LINE OF SIGHT: a solid wall between them deflects the swing
          if(wb){h.n=hn;if(!a.clk){a.clk=1;wallSpark(wb.x,wb.y);snd('block')}continue}      // no damage; one spark + clink per swing
          const fin=hn>1&&h.n==hn-1,dr=D.off?p.f:(Math.sign(t.x-p.x)||p.f);
          h.n++;h.nx=el+(D.gap||0);a.hit=1;
          if(D.mark)addEnt({k:'mark',o:p.id,own:1,tid:t.id},1);                           // Reaper ultimate: skull mark
          if(D.hold&&p.us)p.us.v=t.id;                                                    // Grappler ultimate: grabbed someone
          const xt=D.slow?{slow:1}:D.grab?(D.hold?{grab:1,hold:1}:D.thr?{grab:1,thr:1}:{grab:1}):null;
          dealHit(p,t,D.dmg,dr*D.kx*(fin?1.6:1),D.ky,hn>1?{...xt,mh:1}:xt)}}                  // mh = multi-hit swing (rush / jab strings): gentle vertical combo scaling
      if(!a.mh&&mirrorHit(p,cx-D.w*sz/2,cx+D.w*sz/2,cy-D.h*sz/2,cy+D.h*sz/2))a.mh=1;
      if(el>=(D.wind||0)&&(LEVERS.length||PL.some(s=>s.cr)))envMelee(p,a,cx-D.w*sz/2,cx+D.w*sz/2,cy-D.h*sz/2,cy+D.h*sz/2);   // 🧱🕹️ platforms + levers
      if(stageProps.length&&p.atk===a&&el>=(D.wind||0))propMelee(p,a,el,cx-D.w*sz/2,cx+D.w*sz/2,cy-D.h*sz/2,cy+D.h*sz/2);   // 🛢️ barrels + pendulums
    }
    if(--a.t<=0){if(!a.hit&&D.whiff){if(a.k==1)p.cd2+=D.whiff;else p.cd1+=D.whiff}p.atk=null}   // whiff punish
  }
  p.q=p.cd2/p.m2;
}
