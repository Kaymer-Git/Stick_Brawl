/* ---------- juice: sparks, damage numbers, hit-stop ---------- */
function burst(x,y,col,n){for(let i=0;i<n;i++){const a=Math.random()*6.28,v=2+Math.random()*5;
  pt.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-2,t:20+(Math.random()*10|0),c:i%3?col:'#fff'})}}
function num(x,y,s,c,big){if(!SET.nums&&/^-\d/.test(s))return;nums.push({x,y,s,c,big,t:50})}   // Settings: numeric damage pop-ups can be hidden
const HV=(d,k)=>d>=9||Math.abs(k)>=14; // "heavy" hit => bigger effects + 2-frame hit-stop
/* ===== TIERED ASYMMETRIC HIT-STOP =====
   SIM: hs (global freeze counter, in every snapshot) = 2 / 4 / 8 frames for light / medium / heavy-or-fatal hits; a multi-hit rush
   stays at 2 per hit so it never stalls. The victim also records p.hjT (tick), p.hjN (freeze length) and p.hjx/p.hjy (unit normal
   PERPENDICULAR to its knockback): plain player fields, so rollbacks and replays reproduce them.
   PRESENTATION: while hs > 0 every fighter's animation clock stops (attacker frozen rigid in the strike pose), and drawP shakes the
   victim along that normal: offset = sin(t·2π·45Hz)·A·n, A = 4px decaying with the remaining freeze. The hit sparks are queued and
   discharged the frame the freeze ends (HSQ, presentation only; the knockback itself is already stored in vx/vy and resumes with the sim). */
const HSTOP={light:2,med:4,heavy:8,mh:2,jitA:4,jitHz:45};
const HSQ=[];                                                                                   // presentation: sparks waiting for the freeze to end
function impact(p,d,hv,mh,hz){p.hz=hz||3;p.hd=Math.sign(p.vx||0)||-p.f;   // impact zone + direction (presentation tag; default 3 = lava / hazards underfoot)
  if(!NET.re)HSQ.push(p.x,p.y-45,p.col,hv?18:10);if(d>0)num(p.x,p.y-95,'-'+d,hv?'#fbbf24':'#fff',hv);snd('hit',hv);shake=hv?8:5;
  const n=hv||(p.hp<=0&&d>0)?HSTOP.heavy:d>=6?HSTOP.med:HSTOP.light,f=mh?Math.min(n,HSTOP.mh):n;if(juiceOn())hs=Math.max(hs,f);else if(hv)hs=2;   // (legacy replays: 2 frames on heavy only)
  const vx=p.vx||0,vy=p.vy||0,l=Math.hypot(vx,vy);p.hjT=TK;p.hjN=f;if(l>.5){p.hjx=-vy/l;p.hjy=vx/l}else{p.hjx=1;p.hjy=0}}
function hsFlush(){if(hs>0||!HSQ.length)return;for(let i=0;i<HSQ.length;i+=4)burst(HSQ[i],HSQ[i+1],HSQ[i+2],HSQ[i+3]);HSQ.length=0}   // discharge
/* ===== CLIMAX: inverted impact frame + camera zoom-punch + shockwave + chromatic aberration =====
   Triggered from the SIM on match-point KOs (koDeath), fatal blows (applyHit) and Ultimate finisher landings that connect (ultTick).
   SIM part: hs >= CLX.freeze (the inverted frames are a real freeze, deterministic). Everything else lives in MF (presentation, real time). */
const CLX={freeze:3,zoom:1.8,inv:.05,hold:.15,ret:6.5,caMax:7,caEnd:.65};
function climax(x,y,aid,vid,z){if(solo||roster.on||state=='cut'||state=='fin')return;if(juiceOn())hs=Math.max(hs,CLX.freeze);z=z||CLX.zoom;
  if(MF&&MF.t<.6){MF.z=Math.max(MF.z||CLX.zoom,z);return}                                     // already running: a bigger moment upgrades the zoom
  MF={x:Math.max(MX()[0]-40,Math.min(MX()[1]+40,x)),y:Math.max(-420,Math.min(H-40,y)),t:0,a:aid,v:vid,z}}
// Attacker-side hit: tell the opponent (they apply damage/knockback to themselves) and show feedback right away.
/* ---------- hits (attacker-side detection, victim-side authority), slow-mo ---------- */
const LAUNCH_MAX=16;   // UNIVERSAL UPWARD LAUNCH CAP (px/step): at the default gravity .6 a victim rises at most ~213 px (16²/1.2), so stays on screen and can air-dodge / recover.
                       // Applied in applyHit(), the one place where every hit's knockback reaches the victim (local, rollback online, legacy online).
const ULT_GAIN={deal:1.4,take:2.4};   // meter per damage dealt / taken (taking hits charges faster = comeback mechanic)
const chargeUlt=(p,v)=>{if(p.rx)v*=p.rx.ult;p.ult=Math.min(100,(p.ult||0)+v)};
function startSlow(t){slowT=.5;slowTgt=t}                                              // SLOW-MO FINISH: 0.5 s at 25% speed + zoom on the victim
function dealHit(a,t,d,kx,ky,xt){if(SPORT)return;                                            // 🏆 sports: no combat damage at all
  if(a.ctrl=='ai'&&d>0)d=Math.max(1,Math.round(d*AI_DMG*(a.dmgx||1)));if(a.kbx){kx*=a.kbx;ky*=a.kbx}   // boss: heavier hits, bigger knockback
  if(UN.mirrorHit&&a.uc=='shadow'&&d>0&&!(xt&&xt.dot))for(const e of ents)if(e.k=='mirror'&&e.o===a.id&&e.alive)d+=UN.mirrorHit;   // Hall of Mirrors: every copy strikes along
  if(a.asx&&d>0)d=Math.max(1,Math.round(d*a.asx));                                                     // story assist: the hero hits harder...
  if(a.rx&&d>0)d=rxDeal(a,t,d,xt&&xt.thr);                                                             // Expedition upgrades
  if(t.kbr&&Math.hypot(kx,ky)>9){kx*=t.kbr;ky*=t.kbr}
  const RL=rrLaw();if(RL==1&&d>0){d=Math.round(d*3.5);kx*=1.9;ky*=1.7}                                  // 💥 GLASS CANNON
  if(RL==2&&RR.b&&RR.b.id===a.id&&t!==a&&t.alive&&!(RR.b.cd>0)&&d>0&&!(xt&&(xt.dot||xt.pid))){if(auth())rrPass(a.id,t.id);else sendTo(0,{t:'rrp',f:a.id,to:t.id})}   // 💣 punch = pass the bomb                                                   // ...and heavy launches knock the hero back less (fewer ring-outs; light hits unchanged)
  if(t.hp<15&&t.hp-d<=0&&d>0&&HV(d,kx)&&slowT<=0&&!NET.on){startSlow(t);send({t:'slo',tid:t.id})}   // fatal heavy hit on a nearly dead fighter
  chargeUlt(a,d*ULT_GAIN.deal);
  if(mine(t)){applyHit(t,{d,kx,ky,aid:a.id,...xt});return}                         // victim is simulated on this client
  sendTo(t.own,{t:'h',tid:t.id,aid:a.id,d,kx,ky,...xt});t.hp-=d;if(RL==4&&d>0&&a.alive)a.hp=Math.min(a.mhp,a.hp+d);
  if(xt&&(xt.dot||xt.lt)){burst(t.x,t.y-30,'#fb923c',4);num(t.x,t.y-95,'-'+d,'#fb923c')}   // light feedback only
  else if(d>0){t.stun=8;impact(t,d,HV(d,kx),0,2)}}
const PYRO_SLOW={frames:30,mult:.75};   // Pyro fire slow (30f, -25% move speed); Death Sentence damage removed per hit the marked enemy lands on Reaper
function slowHit(t){if(!(t.slw>0))num(t.x,t.y-118,'SLOWED','#fdba74');t.slw=PYRO_SLOW.frames}
/* ===== DIRECTIONAL INFLUENCE (DI) =====
   A fighter launched at DINF.min px/step or more bends the path by up to DINF.max radians (18 degrees) towards the direction they hold.
   Only the angle changes, never the speed; holding along the launch line does nothing.
   SIM: reads p.di = the held directions upd() received last. Never call inputFor() / sample() from here: a second read would eat jump /
   dodge presses and draw extra random numbers for the CPU. Trigonometry uses pSin / pCos (same result in every browser).
   Replays recorded before this have no R.di and keep the old launches. */
const DINF={min:6,max:.314,tell:.7};
const diOn=()=>!SPORT&&(!REP.on||!!(REP.R&&REP.R.di)),diBits=K=>(K.l?1:0)|(K.r?2:0)|(K.u?4:0)|(K.dn?8:0);
function applyDI(t,kx,ky){                                                           // launch velocity in -> [vx, vy] out
  const vy=Math.max(-LAUNCH_MAX,ky),v=Math.sqrt(kx*kx+vy*vy),b=diOn()?t.di|0:0,ix=(b>>1&1)-(b&1),iy=(b>>3&1)-(b>>2&1);
  if(!(v>=DINF.min)||!ix&&!iy)return[kx,vy];
  const s=(kx*iy-vy*ix)/(v*Math.sqrt(ix*ix+iy*iy));if(!s)return[kx,vy];               // = sin(input angle - launch angle)
  const a=pCl(s,-1,1)*DINF.max,c=pCos(a),n=pSin(a),x=kx*c-vy*n,y=kx*n+vy*c;
  if(Math.abs(s)>=DINF.tell&&!NET.re){const w=s<0?-1:1,nx=-y/v*w,ny=x/v*w;for(let i=1;i<6;i++)pt.push({x:t.x+nx*i*5,y:t.y-45+ny*i*5,vx:nx*i*.9,vy:ny*i*.9,t:12+i*2,c:i>3?'#fff':'#7dd3fc'})}   // tell: a streak towards the side they steer to
  return[x,Math.max(-LAUNCH_MAX,y)]}
// Hit flags: grab = bypasses parry/shield/guard. hold = grapple (victim is carried). rel = release. lt = light hit (chip, no flinch). dot = burning. slow = Pyro fire slow.
function applyHit(t,m){if(SPORT)return; // the victim's client decides what really happens
  if(state!='play'||!t.alive)return;
  const a0=players[m.aid];if(m.rel)t.held=null;const hz=hitZone(t,players[m.aid],m);                                  // (before the projectile is removed)
  projs=projs.filter(q=>q.id!=m.pid);if(m.fx)fx.push({x:m.fx[0],y:m.fx[1],r:m.fx[2],t:15});
  if(t.dg>0||t.dgg>0||t.inv>0){if(!m.dot){if((t.dg>0||t.dgg>0)&&phOn())phSt(t.id).gh++;num(t.x,t.y-95,'DODGE','#7dd3fc');if(story.on&&story.cs&&t.team==0&&(t.dg>0||t.dgg>0))story.cs.pd++}return}   // story stat: perfect dodge      // air-dodge / ultimate i-frames
  if(t.gd>0&&!m.grab&&!m.dot&&!m.lt&&guardHit(t,a0,m))return;                                       // 🛡 perfect guard / guard break
  if(CH.on&&(m.d>0||m.hold)&&!((t.par>0||t.sh>0)&&!m.grab&&!m.dot&&!m.hold))chHit(t,m.aid);   // 🏃 Chaser Tag: a landed IT hit passes IT (parry / shield blocks it)
  if(m.hold&&t.bos){num(t.x,t.y-115*t.sz,'TOO BIG TO CARRY','#fb923c');return}
  if(m.hold){t.held={by:m.aid,t:80};t.stun=3;t.atk=null;num(t.x,t.y-115,'GRABBED!','#fb923c',1);snd('hit',1);return}
  if(m.dot){if(m.slow)slowHit(t);t.hp-=m.d;phHit(t,m.aid,m.d,t.x,t.y-45);storyDmg(t,m.d,m);chargeUlt(t,m.d*ULT_GAIN.take*.5);burst(t.x,t.y-30,'#fb923c',4);num(t.x,t.y-95,'-'+m.d,'#fb923c');return}
  const a=players[m.aid];
  if(t.par>0&&!m.grab){const c=t.c.sp;if(a&&a.alive&&c.cdmg!=null)dealHit(t,a,c.cdmg,(Math.sign(a.x-t.x)||t.f)*c.ckx,c.cky);
    if(phOn())phSt(t.id).gh++;t.par=0;snd('block');num(t.x,t.y-95,'PARRY!','#fde047',1);if(story.on&&story.cs&&t.team==0)story.cs.pd++;fx.push({x:t.x+t.f*24,y:t.y-48,r:55,t:15});return}
  if(t.sh>0&&!m.grab){t.sh--;snd('block');burst(t.x,t.y-45,'#67e8f9',10);num(t.x,t.y-95,'BLOCKED','#67e8f9');return}
  let d=m.d,kx=m.kx,ky=m.ky;if(t.rx&&d>0)d=rxTake(t,a,d,m);if(t.bos&&t.bos.st=='open')d=Math.round(d*1.3);
  if(t.blk>0&&!m.grab){d=Math.ceil(d*.25);kx*=.3;ky*=.3;snd('block');num(t.x,t.y-95,'BLOCK','#67e8f9')}
  t.hp-=d;storyDmg(t,d,m);phHit(t,m.aid,d,t.x,t.y-45);
  if(d>0&&a&&a!==t&&a.alive&&mine(a)&&rrLaw()==4){a.hp=Math.min(a.mhp,a.hp+d);num(a.x,a.y-100,'+'+d,'#4ade80')}   // 🧛 VAMPIRISM
  if(m.frz&&!(t.ice>0)&&!t.sa){t.ice=FRZ;t.stun=FRZ;t.atk=null;t.dash=0;t.us=null;t.sv=null;t.rk=null;t.held=null;t.an=0;t.vx*=.3;t.vy=Math.min(t.vy,0)*.3;   // FROZEN in an ice cube
    num(t.x,t.y-110,'❄️ FROZEN!','#a5f3fc',1);snd('frz2');burst(t.x,t.y-40,'#a5f3fc',16);return}
  if(t.ice>0){const dr=Math.sign(kx)||(a?Math.sign(t.x-a.x):1)||1;t.vx=dr*Math.max(11,Math.abs(kx)*1.9);t.vy=Math.min(-2.5,ky*.3);   // ICE SLIDE: any hit launches the cube
    burst(t.x,t.y-40,'#e0f2fe',8);num(t.x,t.y-110,'ICE SLIDE!','#a5f3fc');snd('block');impact(t,d,1,0,2);return}chargeUlt(t,d*ULT_GAIN.take);if(m.slow)slowHit(t);
  if(d>0&&t.uc=='reaper')for(const e of ents)if(e.k=='mark'&&e.own&&e.o===t.id&&e.tid===m.aid){   // Death Sentence: the marked victim fights back
    e.red=(e.red||0)+UN.markRed;num(t.x,t.y-118,'SENTENCE -'+e.red,'#e2e8f0')}
  if(t.sw)cancelSwap(t);                                                                 // Shadow: being hit cancels the swap
  if(!m.lt){ // COMBO: hits within 45 frames chain. Each extra hit adds +12% knockback (cap +60%) so nobody can be juggled forever.
    t.cbN=(fr-t.cbT<=45&&t.cbN>0)?t.cbN+1:1;t.cbT=fr;const cs=1+.12*(Math.min(t.cbN,6)-1);kx*=cs;ky*=m.mh?Math.min(cs,1.1):cs;   // multi-hit rushes: vertical combo scaling capped at x1.1 (keeps the victim close)
    if(t.cbN>=2)send({t:'cb',id:t.id,n:t.cbN})}
  if(m.lt){burst(t.x,t.y-45,'#fb923c',5);num(t.x,t.y-95,'-'+d,'#fdba74');return}
  if(m.grab)num(t.x,t.y-115,'GRABBED!','#fb923c',1);
  const k=1+(1-Math.max(0,t.hp)/t.mhp)*.5;                                                  // low-HP knockback boost; the upward launch is capped AFTER it + combo scaling (LAUNCH_MAX)
  if(t.sa||t.rk){t.vx=kx*k*.2;t.vy=Math.max(-LAUNCH_MAX,ky*k*.15)}                              // heavy super-armor: barely pushed, never flinches or loses its attack
  else if(t.arm>0&&t.atk&&t.atk.d.arm)num(t.x,t.y-118,'ARMOR','#fbbf24');                 // Grappler grab startup: absorbs the hit, keeps grabbing
  else if(!(t.arm>0)){[t.vx,t.vy]=applyDI(t,kx*k,ky*k);if(Math.hypot(t.vx,t.vy)>9)t.lau=1;t.stun=t.blk>0?6:16;t.dash=0;t.atk=null;if(t.an>12&&t.k!=2)t.an=0}
  limbHit(t,d,kx,t.hp+d);                                                                    // DISMEMBERMENT: wear a limb, maybe sever one
  impact(t,d,HV(d,kx),m.mh,hz);
  if(t.hp<=0&&d>0&&a&&a!==t)climax((t.x+a.x)/2,t.y-45,a.id,t.id,CLX.zoom)}                   // FATAL BLOW: impact frame + zoom punch

