/* ===== TWO-JOINT LIMBS =====  ADJUST THE LOOK HERE ===== */
const LIMB={
  thigh:17,shin:17,upperArm:19,foreArm:19, // bone lengths. A joint bends when (l1+l2) is longer than the root->target distance.
                                           // Legs: 34 vs hip height 32 => knees are always slightly bent. Shorter bones = straighter limbs.
  kneeBend:1,elbowBend:.7,                  // bend multiplier: 1 = true IK, <1 straightens, >1 exaggerates (limbs stretch a little), 0 = straight sticks
  stride:14,stepLift:9,stance:6,foot:5,    // run: stride length, foot lift height; idle: leg spacing; foot length
  armSwing:13,armRaise:5,restY:27,         // run: arm swing + hand rise (higher = more bent elbows); restY = hand height when hanging (lower = straighter arm)
  airFront:9,airFrontUp:10,airBack:7,airBackUp:4 // jump pose: tucked legs
};
// Two-bone IK. Root (sx,sy) -> target (tx,ty) with bones l1,l2. Returns [jointX,jointY,endX,endY].
// `bend` picks the side the joint pops out to (sign) and scales how much (see kneeBend/elbowBend). If the target is out of reach the limb is fully straight.
function ik(sx,sy,tx,ty,l1,l2,bend){
  const dx=tx-sx,dy=ty-sy,d=Math.hypot(dx,dy)||.001,ux=dx/d,uy=dy/d;
  const dc=Math.min(d,l1+l2-.01);              // clamp to max reach
  const a=(l1*l1-l2*l2+dc*dc)/(2*dc);          // law of cosines: distance along the line to the joint's projection
  const h=Math.sqrt(Math.max(l1*l1-a*a,0));    // how far the joint sticks out sideways (THE BEND AMOUNT)
  return[sx+ux*a-uy*h*bend,sy+uy*a+ux*h*bend,sx+ux*dc,sy+uy*dc];
}
function savePrev(){for(const p of players){p.px=p.x;p.py=p.y}PL.forEach(q=>{q.px=q.x;q.py=q.y});projs.forEach(q=>{q.px=q.x});propsPrev();sportPrev()}
function dust(x,y,n){for(let i=0;i<n;i++)pt.push({x:x+(Math.random()-.5)*14,y:y-2,vx:(Math.random()-.5)*3,vy:-.4-Math.random()*.8,t:14+(Math.random()*8|0),c:'#cbd5e1'})}
function onPlat(p){if(p.gb&&p.g||SPORT=='soccer'&&SB.body&&Math.abs(p.y-sbGround(p.x))<2.5)return true;for(const q of PL)if(!q.gone&&p.x+8>q.x&&p.x-8<q.x+q.w&&Math.abs(p.y-q.y)<2.5)return true;return false}
function anim(p){return p.A||(p.A={st:'idle',t:0,face:p.f,tilt:0,sq:0,sqv:0,lp:0,run:0,air:0,fall:0,flash:0,g:1,rx:p.x,ry:p.y,sx:1,sy:1,bob:0,dc:0,ag:agNew(),
  crouch:4,cb:4,land:0,asc:0,dsc:0,u:-1,wu:.2,dur:.2,pan:0,cast:0,k:0,
  // biomechanics: chest inertia spring (spx/spv), spine compression (spc/spcv), landing absorb spring (ld/ldv), hip drop (hd), hip shift (hs),
  // spine arch, shoulder twist (tw), tumble angle / spin (rot/rv), flail amount (tum), visor focus / wide / flare, fist clench, foot pitch, clock
  spx:0,spv:0,spc:0,spcv:0,ld:0,ldv:0,hd:0,hs:0,arch:0,tw:0,rot:0,rv:0,tum:0,eF:0,eW:0,eU:0,fs:.5,clk:0,aph:-1,whip:0,lvx:null,pfs:new Float64Array(4),chB:null,chS:null,
  // combat juice: head lag (hl), delayed chest snap timer (chD), volume squash spring (vs/vsv), jump pre-squash timer / take-off speed (jp/jv0),
  // damage squash timer (dq), damage stretch amount / axis (vk/va), hit-stop jitter clock (hjS/jt/jd), skid blend / memo (skA/psk/pf0/skd)
  // biomechanics (bioTick): swing segment (v, sg, sn, sd, arm, D, pw), contact / whiff (cn, con, snap, seen, wd, wf, ob), chain signals, reaction
  v:-1,sg:0,sn:1,sd:.2,arm:0,D:null,pw:.35,cn:0,con:0,snap:0,seen:0,wd:0,wf:0,ob:0,gf:1,bf:0,bh:0,bs:0,be:0,bc:0,gd:0,hy:0,sy2:0,dr:0,cm:0,ln:0,sl:0,stp:0,
  gw:new Float64Array(2),rS:p.hjT,rt:9,rz:2,rd:1,ra:0,rP:0,rQ:0,
  hl:0,chD:-1,vs:0,vsv:0,jp:0,jv0:0,dq:0,vk:0,va:0,hjS:null,jt:1,jd:0,skA:0,psk:0,pf0:p.f,skd:0})}
const SQ={vmax:22,land:.4,landMin:.65,k:676,c:52,pre:3/60,preSy:.8,jump:.25,hurtSy:.77,hurtT:2/60,pivot:.1,vel:.3};   // volume-preserving squash & stretch (sx = 1/sy)
function newSwing(A,p){A.t=0;A.dur=Math.max(.15,p.an/60);A.wu=p.an>12?(p.an-12)/p.an:.2;A.aph=0;A.cn=A.con=A.snap=A.seen=A.wd=0;A.wf=0;A.sn=1}  // swing clock: duration from the attack counter, wu = share spent winding up
function animate(p,dt0){
  // HIT-STOP: while the sim is frozen (hs) every fighter's animation clock stops (attacker rigid in its strike pose); real-time
  // effects (victim jitter, damage squash hold) keep using dt0.
  const dt=hs>0&&players.length&&state!='menu'?0:dt0;
  const A=anim(p),px=p.px==null?p.x:p.px,py=p.py==null?p.y:p.py,tele=Math.abs(p.x-px)>150||Math.abs(p.y-py)>150;
  A.rx=tele?p.x:lerp(px,p.x,alpha);A.ry=tele?p.y:lerp(py,p.y,alpha);if(tele){A.ikS=null;if(A.chB)A.chB.ok=0;if(A.chS)A.chS.ok=0;if(A.chC)A.chC.ok=0;A.lvx=null}
  if(A.cx||A.cy){if(tele)A.cx=A.cy=0;else{A.rx+=A.cx;A.ry+=A.cy;const k=Math.exp(-14*dt);A.cx*=k;A.cy*=k;if(Math.abs(A.cx)+Math.abs(A.cy)<.05)A.cx=A.cy=0}}   // ROLLBACK: a corrected position eases in (~70 ms) instead of popping   // teleport / respawn: limb targets snap to the new pose (drawP eases them otherwise)
  // HIT-STOP JITTER (victim): offset = sin(t·2π·45 Hz)·A(t) along the normal of the knockback, A decays 4px -> 0 over the freeze
  if(p.hjT!=null&&p.hjT!==A.hjS){A.hjS=p.hjT;A.jt=0;A.jd=Math.max(1,p.hjN||2)/60}
  if(A.jt<A.jd){A.jt+=dt0;const k=Math.max(0,1-A.jt/A.jd),o=Math.sin(A.jt*6.2832*HSTOP.jitHz)*HSTOP.jitA*k;A.rx+=(p.hjx||0)*o;A.ry+=(p.hjy||0)*o}
  const vx=p.vx||0;agTick(A,p,dt,vx);                                                     // pooled afterimages
  {const ds=p.dash>0||p.dg>0;if(ds&&!A.dsh)A.whip=2;A.dsh=ds}                                // cloth kick on dash / air-dodge start
  const vy=tele?0:p.y-py,g=onPlat(p);if(p.trl||p.c.trail)trailFx(p,A,dt,g,vx);
  if(p.gma&&p.alive&&(A.ga=(A.ga||0)+dt)>.08){A.ga=0;pt.push({x:A.rx+(Math.random()-.5)*34,y:A.ry-8-Math.random()*50,vx:(Math.random()-.5)*.8,vy:-2.4-Math.random()*1.5,t:20,c:Math.random()<.6?'#facc15':'#fff7c2'})}   // aura sparks                 // Workshop: custom particle trail
  // SKID (driven by the sim's p.sk): brake dust burst, a dust trail off the planted front foot, then on the PIVOT the facing flips
  // at once (no damped turn) with a (1.1, 0.9) anticipation squash
  const skN=p.sk>0;
  if(skN&&!A.psk)skid(A,p.skd||-Math.sign(vx));
  if(!skN&&A.psk&&p.f!==A.pf0){A.face=p.f;A.vs=-SQ.pivot;A.vsv=0}
  if(skN&&(A.skd+=dt)>.05){A.skd=0;dust(A.rx+A.face*16,A.ry,1)}
  A.psk=skN;A.pf0=p.f;A.skA=damp(A.skA,skN?1:0,skN?30:14,dt);
  // --- animation state machine ---
  const st=p.held?'hurt':p.stun>0?'hurt':p.an>0?'attack':p.dg>0||p.slide>0||p.vlT>0?'dodge':p.wrT>0?'run':!g&&p.wl?'wall':!g?'jump':Math.abs(vx)>.8?'run':'idle';
  if(st!=A.st){
    if(st=='hurt'){A.dq=SQ.hurtT;A.vk=0;A.flash=.1;A.eW=1;A.spv+=Math.sign(vx||-p.f)*150;A.spcv-=40;A.whip=-1;if(p.hz)A.spv-=Math.sign(vx||-p.f)*(p.hz==1?70:150)}   // HIT: eyes snap wide, the torso whips along the blow, cloth flings
    if(st=='attack'){A.sqv-=1.6;newSwing(A,p)}A.st=st;A.t=0}else A.t+=dt;
  if(st=='attack'&&p.an>A.pan+1)newSwing(A,p);                // a new swing started while still in the attack state
  A.pan=p.an;A.k=p.k;A.clk+=dt;A.iw=damp(A.iw==null?1:A.iw,st=='idle'?1:0,st=='idle'?9:20,dt);A.aw=damp(A.aw||0,st=='attack'&&p.k!=2?1:0,st=='attack'?34:12,dt);   // signature stance / weapon-on-strike blends
  A.u=st=='attack'?Math.min(1,A.t/A.dur):-1;                  // attack progress 0..1: wind-up -> strike -> recovery
  if(p.vp){const w=(state=='ko'||state=='over')&&p.alive&&!SPORT&&!CH.on&&!p.held&&st=='idle'&&!enemies(p).length;if(w&&!(A.vw>.01))A.vt=0;A.vt=(A.vt||0)+dt;A.vw=damp(A.vw||0,w?1:0,w?7:14,dt)}   // won: the chosen victory pose
  bioTick(A,p,st,dt,dt0,g);
  A.cast=damp(A.cast,(st=='attack'&&p.k==2)||p.carry||p.swinging?1:0,p.carry||p.swinging?40:16,dt);   // (arms up: ultimate cast, carrying a barrel, hanging on a bar)
  // --- events: landing = shock-absorbing knee crouch (spring, depth grows with the fall speed) + spine compression; take-off = extension ---
  // LANDING squash: scaleY = clamp(1 - vy/vmax·0.4, 0.65, 1), recovered by a critically damped spring (~10 frames)
  if(!A.g&&g&&A.fall>3){const fv=Math.min(A.fall,SQ.vmax),ly=Math.max(SQ.landMin,Math.min(1,1-fv/SQ.vmax*SQ.land));A.vs=Math.min(A.vs,ly-1);A.vsv=0;A.jp=0;A.jv0=0;
    A.ldv+=fv*fv*1.5;A.spcv+=fv*7;dust(A.rx,A.ry,4)}
  // TAKE-OFF: (1.25, 0.8) pre-squash for 3 frames, then (0.8, 1.25) stretch easing back to (1, 1) at the apex
  if(A.g&&!g&&vy<-2){A.jp=SQ.pre;A.jv0=-vy;A.ldv-=55;A.spcv-=25;dust(A.rx,A.ry,2)}
  A.fall=g?0:Math.max(A.fall,vy);A.g=g;
  // --- WEIGHT TRANSFER / KINETIC CHAIN: wind-up = hips drop, body coils back (arch), lead shoulder twists back;
  //     strike = hips fire forward first, then the chest snaps through (spring impulse) and the shoulders follow; recovery settles ---
  // ANTICIPATION COIL: hips drop 6-10px, pelvis back 4px, spine arches, lead shoulder winds back, head lags behind.
  // SNAP ORDER: pelvis fires first (damp 30/s), the chest impulse lands 2 frames later (chD), the limb follows on ease-out-back (atkHand).
  let thd=0,ths=0,tar=0,ttw=0,thl=0;
  if(st=='attack'){const s1=A.wu,s2=s1+(1-s1)*.35,uu=A.u,hv=(p.k==1||A.wu>.3)?1:.55;
    if(p.k==2){thd=5;tar=3}                                                                             // Ultimate: sink and arch into the cast
    else if(uu<s1){const e=ez(uu/s1);tar=3*hv*e;A.aph=0}                                                // (hips, shoulders, CoM and head slip come from bioTick)
    else if(uu<s2){tar=-3*hv;if(A.aph!==1){A.aph=1;A.chD=2/60;A.chH=hv;A.whip=1}}
    else{const e=1-ez((uu-s2)/(1-s2));tar=-1.2*e}}
  else{A.aph=-1;if(st=='hurt')tar=A.rt<.5?0:-3}
  if(A.skA>.05&&st!='attack')thd=Math.max(thd,6*A.skA);                                              // skid: hips drop 6px
  if(A.chD>0&&(A.chD-=dt)<=0){const hv=A.chH||1;A.spv+=p.f*40*hv;A.spcv+=30*hv;A.chD=-1}               // delayed chest snap
  A.hd=damp(A.hd,thd,20,dt);A.hs=damp(A.hs,ths,30,dt);A.tw=damp(A.tw,ttw,16,dt);A.arch=damp(A.arch,tar,12,dt);A.hl=damp(A.hl,thl,9,dt);   // hips (30/s) lead the shoulders (16/s), the head trails (9/s)
  // --- INERTIA: the chest lags behind speed changes and overshoots on abrupt stops (impulse = velocity change, so frame-rate independent) ---
  if(A.lvx!=null&&st!='hurt')A.spv-=(vx-A.lvx)*13;A.lvx=vx;
  // --- TUMBLE: heavy knockback spins the body along the impact vector; air drag slows it; on the ground (or recovered) it rights itself ---
  const spd=Math.hypot(vx,vy),tumb=st=='hurt'&&!g&&!p.held;
  if(tumb&&spd>7)A.rv=damp(A.rv,Math.sign(vx||-p.f)*(A.rz==3?-1:A.rz==2?.45:1)*Math.min(spd-5,16)*1.15,7,dt);   // swept legs spin the other way, a folded body spins less
  else if(tumb)A.rv*=Math.exp(-1.5*dt);
  else{A.rv=damp(A.rv,0,30,dt);const T=Math.round(A.rot/6.2832)*6.2832;A.rot=damp(A.rot,T,g?14:8,dt);if(Math.abs(A.rot-T)<.004)A.rot=0}
  A.rot+=A.rv*dt;if(Math.abs(A.rot)>62.8)A.rot%=6.2832;
  if(p.fal>0&&SPORT=='soccer'){const u=1-(p.fal-alpha)/SBOD.fall,k=u<.34?ez(Math.max(0,u)/.34):u<.62?1:1-ez((u-.62)/.38);A.rv=0;A.rot=p.f*1.42*k;A.ry+=27*k*(g?1:.6)}   // tripped: over the front foot, flat on the turf, back up
  if(p.swinging){const b=p.ghb||propById(p.swinging);if(b){A.rv=0;A.rot=-lerp(b.pang,b.ang,alpha)}}                        // hanging: the body follows the swing
  A.tum=damp(A.tum,st=='hurt'?(tumb&&Math.abs(A.rv)>2?1:.4):0,10,dt);if(p.ice>0){A.rv=0;A.rot=0;A.tum=0}   // frozen: no spin / flail                                  // flailing limbs
  // --- visor + hands ---
  A.eF=damp(A.eF,st=='attack'&&p.k!=2?1:p.blk>0?.5:0,18,dt);
  A.eW=damp(A.eW,st=='hurt'?.55:0,st=='hurt'?3:6,dt);
  A.eU=damp(A.eU,((A.cast>.25&&!p.carry&&!p.swinging)||p.us)?1:(p.ult||0)>=100?.25:0,8,dt);
  A.fs=damp(A.fs,st=='attack'?1:st=='idle'||st=='wall'?.6:st=='run'?.35:st=='hurt'?0:.15,st=='attack'?30:10,dt);
  // --- procedural motion: all springs sub-stepped at 120 Hz ---
  {const n=Math.ceil(dt*120),h=dt/n;for(let i=0;i<n;i++){A.sqv+=(-220*A.sq-16*A.sqv)*h;A.sq+=A.sqv*h;  // squash & stretch
    A.spv+=(-180*A.spx-12*A.spv)*h;A.spx+=A.spv*h;                                                      // chest inertia spring k=180, c=12 (underdamped: visible overshoot)
    A.vsv+=(-SQ.k*A.vs-SQ.c*A.vsv)*h;A.vs+=A.vsv*h;                                                     // volume squash (critically damped)
    A.spcv+=(-260*A.spc-15*A.spcv)*h;A.spc+=A.spcv*h;                                                   // spine compression
    A.ldv+=(-95*A.ld-17*A.ldv)*h;A.ld+=A.ldv*h}}                                                        // landing absorb (dip, then push back up)
  A.spx=Math.max(-11,Math.min(11,A.spx));A.spc=Math.max(-4,Math.min(7,A.spc));A.ld=Math.max(-4,Math.min(22,A.ld));
  A.flash=Math.max(0,A.flash-dt);
  A.face=damp(A.face,st=='wall'?p.wl:p.f,22,dt);
  A.run=damp(A.run,st=='run'?1:0,16,dt);A.air=damp(A.air,g?0:1,14,dt);
  A.asc=damp(A.asc,!g&&vy<-.5?1:0,18,dt);A.dsc=damp(A.dsc,!g&&vy>-.5?1:0,12,dt);   // ascending (tuck) vs falling (extend) blend
  A.lp+=dt*(5+Math.abs(vx)*2.6);
  if(st=='run'&&(A.dc+=dt)>.16){A.dc=0;dust(A.rx-p.f*8,A.ry,1)}
  // idle = slight crouch with a light bounce; landing adds a deep dip that eases out
  const ct=st=='idle'?4+Math.sin(A.t*5)*1.3:st=='run'?2:st=='attack'?3:0;
  A.cb=damp(A.cb,ct,14,dt);A.crouch=Math.min(24,A.cb+A.ld+A.hd+A.dr);
  // body lean: into movement; attacks lean BACK during wind-up and drive FORWARD on the strike
  let tv=Math.max(-.25,Math.min(.25,vx*.03));
  if(st=='hurt')tv=A.rt<.5?(A.rz==1?A.rd*.22*A.rQ:0):-Math.max(-.5,Math.min(.5,vx*.05));              // the reaction pose does the work, not a rigid tilt
  else if(st=='attack'&&p.k!=2){const s1=A.wu,s2=s1+(1-s1)*.35,u=A.u;
    tv=p.f*(u<s1?-.14*(u/s1):u<s2?lerp(-.14,.3,(u-s1)/(s2-s1)):lerp(.3,0,(u-s2)/(1-s2)))*(1-A.gf)}                                                                   // grounded: feet stay planted, bioTick leans the trunk
  else if(st=='attack')tv=-p.f*.05;
  else if(st=='dodge')tv=Math.sign(vx||p.f)*.5;
  if(A.skA>.05&&st!='attack'&&st!='hurt')tv=lerp(tv,-A.face*.31,A.skA);                                // skid: spine tilts back ~18 deg against the slide
  if(p.swinging)tv=0;
  A.tilt=damp(A.tilt,tv,p.swinging?40:14,dt);
  // VOLUME-PRESERVING SQUASH & STRETCH: every factor multiplies scaleY, then scaleX = 1 / scaleY (sx·sy = 1), pivot at the feet
  const br=st=='idle'?Math.sin(A.t*2.6)*.02:0;let sy=(1-A.sq*.9)*(1+A.vs)*(1+br);
  if(A.jp>0){A.jp-=dt0;sy*=SQ.preSy}                                                                    // take-off pre-squash (1.25, 0.8)
  else if(!g&&vy<0&&A.jv0>0)sy*=1+SQ.jump*Math.min(1,-vy/A.jv0);                                       // rising stretch -> 1 at the apex
  else if(!g&&vy>0)sy*=1+Math.min(vy/17,1)*.1;                                                         // falling stretch
  if(A.dq>0){A.dq-=dt0;sy*=SQ.hurtSy}                                                                   // damage squash (1.3, 0.77) for 2 frames...
  if(st=='dodge')sy*=.87;
  sy=Math.max(.6,Math.min(1.45,sy));A.sy=sy;A.sx=1/sy;
  // ...then a stretch along the velocity vector once the stored knockback discharges (freeze over)
  const vt=st=='hurt'&&A.dq<=0&&dt>0&&!p.held?Math.min(spd/22,1)*SQ.vel:0;if(vt>0)A.va=Math.atan2(vy,vx);A.vk=damp(A.vk,vt,vt>A.vk?24:10,dt0);
  A.bob=-A.run*Math.abs(Math.sin(A.lp))*(legless(p)?9:2.5);   // one leg: the whole body hops
}

/* ---------- palettes, moving platforms, platform effects, gadgets, lobby indicator ---------- */
function mix(h,t,a){const n=parseInt(h.slice(1),16),m=parseInt(t.slice(1),16),f=k=>Math.round((n>>k&255)*(1-a)+(m>>k&255)*a);return'#'+((1<<24)+(f(16)<<16)+(f(8)<<8)+f(0)).toString(16).slice(1)}
function pcol(c,i){return i==1?mix(c,'#ffffff',.55):i==2?mix(c,'#000000',.45):i==3?'#'+(0xffffff-parseInt(c.slice(1),16)).toString(16).padStart(6,'0'):c} // palette 0 = normal, 1 = light + glow + filled head, 2 = dark
const bz=()=>MAPS[mapId].bz||[-250,W+250,-1e9];                                    // blast zone [left,right,top]
function movePl(){for(const s of PL)if(s.mv){const o=Math.sin(mt*s.mv.sp+s.mv.ph)*s.mv.a,nx=s.bx+(s.mv.ax=='x'?o:0),ny=s.by+(s.mv.ax=='y'?o:0);s.dx=nx-s.x;s.dy=ny-s.y;s.x=nx;s.y=ny}}
function platFx(s){const b=s.y+(s.pil?16:s.h||16);
  if(s.ice){ctx.fillStyle='#a5e3ff';for(let x=s.x+10;x<s.x+s.w-10;x+=26){ctx.beginPath();ctx.moveTo(x,b);ctx.lineTo(x+8,b);ctx.lineTo(x+4,b+8+(x*7)%9);ctx.fill()}}
  if(s.mv){ctx.fillStyle='#f59e0b';for(let x=s.x+6;x<s.x+s.w-10;x+=18)ctx.fillRect(x,s.y+7,9,4)}}
function drawG(g){ctx.save();ctx.translate(g.x,g.y);ctx.fillStyle='#475569';ctx.fillRect(-12,-12,24,12);ctx.fillStyle='#06b6d4';ctx.fillRect(-8,-18,16,6);
  ctx.strokeStyle='#cbd5e1';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(0,-15);ctx.lineTo(g.f*20,-15);ctx.stroke();ctx.fillStyle='#fff8';ctx.fillRect(-12,-24,24*Math.min(1,g.t/480),2);ctx.restore()}
/* DAMAGE GHOST health bars: when HP drops, a trail stays at the old value (yellow, ~20 frames), then drains to the real bar over 30 frames.
   Pure presentation: kept OUT of the simulation (keyed by player id, timed by real frames), so rollback, snapshots and replays never see it. */
const HUD_G=new Map(),HUD_HOLD=20,HUD_DRAIN=30;let hudT=0;
function hudGhost(p,r,dt){let g=HUD_G.get(p.id);
  if(!g||r>g.v+1e-6){g={v:r,from:r,hold:0,k:1,last:r};HUD_G.set(p.id,g)}                       // new fighter / healed / new round: snap up
  if(r<g.last-1e-6){g.from=g.v;g.hold=HUD_HOLD;g.k=0}                                          // took damage: (re)start the hold from where the ghost is
  g.last=r;
  if(g.hold>0)g.hold=Math.max(0,g.hold-dt);
  else if(g.k<1){g.k=Math.min(1,g.k+dt/HUD_DRAIN);const e=1-(1-g.k)*(1-g.k);g.v=g.from+(r-g.from)*e}
  else g.v=r;
  if(g.v<r)g.v=r;return g}
// 🔁 TAG HUD: one panel per team. Big row = the fighter on the field (HP with damage ghost + ult meter), small row = the partner
// (HP bar + BENCH / ASSIST / KO), header = team name, tag cooldown (TAG READY · key) and round pips.
function hudIcon(p,ix,iy,r){const a=artOf(p);ctx.save();ctx.beginPath();ctx.arc(ix,iy,r,0,7);const g=ctx.createRadialGradient(ix,iy,1,ix,iy,r);g.addColorStop(0,mix(rigShade(p.col,0),'#101532',.3));g.addColorStop(1,'#0b1020');   // circular portrait avatar
  ctx.fillStyle=g;ctx.fill();ctx.save();ctx.clip();ctx.drawImage(artSprite(a,p.col,p.pi,'bust',null,p.c&&p.c.head),ix-r*1.08,iy-r*1.08,r*2.16,r*2.16);ctx.restore();ctx.lineWidth=1.6;ctx.strokeStyle=p.col;ctx.beginPath();ctx.arc(ix,iy,r,0,7);ctx.stroke();ctx.restore()}
function tagKeyName(p){const c=p&&lobby.list[p.id]?lobby.list[p.id].ctrl:'';return c=='kb2'?key('tg','kb2'):/^pad/.test(c)?'RB':c=='ai'?'AI':key('tg')}
const ultKey=p=>TCH.on&&p===me?'READY':/^pad/.test(p.ctrl)?'X+B':p.ctrl=='kb'||p.ctrl=='kb1'||p.ctrl=='kb2'?keyUlt(p.ctrl=='kb2'?'kb2':'kb1'):'READY';
function drawTagHUD(dt){const pw=330,ph=88;
  for(let t=0;t<2;t++){const P=tagPoint(t)||players[2*t]||players[2*t+1];if(!P)continue;const B=mate(P),x=t?W-16-pw:16,y=8,tc=teamC(t);
    ctx.save();ctx.fillStyle='rgba(12,16,36,.78)';ctx.fillRect(x,y,pw,ph);ctx.strokeStyle=tc;ctx.lineWidth=2;ctx.strokeRect(x,y,pw,ph);ctx.fillStyle=tc;ctx.fillRect(x,y,pw,4);
    ctx.textBaseline='alphabetic';ctx.font='bold 11px system-ui';ctx.textAlign='left';ctx.fillStyle=tc;ctx.fillText('TEAM '+(t+1)+(me&&me.team===t?'  ▼ YOU':''),x+8,y+17);
    const cd=TG.cd[t]||0,full=cd<=0&&tagReady(B),cx=x+110,cw=pw-110-54;                                  // tag cooldown meter
    ctx.fillStyle='#000a';ctx.fillRect(cx,y+9,cw,9);ctx.fillStyle=full?(fr%30<15?'#7dd3fc':'#38bdf8'):'#0369a1';ctx.fillRect(cx,y+9,cw*(cd>0?1-cd/((TG.cm&&TG.cm[t])||TAG.acd):tagReady(B)?1:0),9);
    ctx.font='bold 9px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText(full?'TAG READY · '+tagKeyName(P):tagReady(B)?'TAG '+Math.ceil(cd/60)+'s':B&&B.ko?'PARTNER K.O.':B&&B.alive?'ASSISTING':'—',cx+cw/2,y+17);
    const w=wins[t]||0;for(let k=0;k<winNeed();k++){ctx.beginPath();ctx.arc(x+pw-14-k*16,y+13,5.5,0,7);if(k<w){ctx.fillStyle=tc;ctx.fill()}else{ctx.strokeStyle='#fff8';ctx.lineWidth=2;ctx.stroke()}}
    // big row: the fighter on the field
    const on=P.alive&&!P.ko,r=Math.max(0,Math.min(1,P.hp/P.mhp))||0,G=hudGhost(P,on?r:0,dt),u=(P.ult||0)/100;
    ctx.globalAlpha=on?1:.4;hudIcon(P,x+19,y+34,12.5);
    ctx.font='bold 13px system-ui';ctx.textAlign='left';ctx.fillStyle=P.col;ctx.fillText(P.name+' · '+P.c.n+(P===me?'  ★':''),x+38,y+41,pw-48);
    const hr=on?r:0;ctx.fillStyle='#000a';ctx.fillRect(x+8,y+48,pw-16,10);
    if(G.v>hr+.001){ctx.fillStyle=G.hold>0?(G.hold>HUD_HOLD-3?'#fff':'#fde047'):'#ef4444';ctx.fillRect(x+8+(pw-16)*hr,y+48,(pw-16)*(G.v-hr),10)}
    ctx.fillStyle=hpCol(hr,80,50);ctx.fillRect(x+8,y+48,(pw-16)*hr,10);
    ctx.fillStyle='#000a';ctx.fillRect(x+8,y+61,pw-110,5);ctx.fillStyle=u>=1?(fr%20<10?'#fff':'#facc15'):'#a16207';ctx.fillRect(x+8,y+61,(pw-110)*u,5);
    ctx.font='9px system-ui';ctx.fillStyle=u>=1?'#facc15':'#fffa';ctx.fillText(u>=1?'ULT · '+ultKey(P):'ULT '+Math.round(u*100)+'%',x+pw-98,y+66,90);
    // small row: the partner
    if(B){const br=Math.max(0,Math.min(1,B.hp/B.mhp))||0,st=B.ko?'K.O.':B.alive?'ASSIST':'BENCH';ctx.globalAlpha=B.ko?.4:.9;hudIcon(B,x+15,y+77,9.5);
      ctx.font='bold 10px system-ui';ctx.textAlign='left';ctx.fillStyle=B.col;ctx.fillText(B.c.n,x+29,y+82,68);
      ctx.fillStyle='#000a';ctx.fillRect(x+100,y+74,pw-160,7);ctx.fillStyle=B.ko?'#475569':hpCol(br,70,45);ctx.fillRect(x+100,y+74,(pw-160)*(B.ko?0:br),7);
      ctx.font='bold 9px system-ui';ctx.fillStyle=B.ko?'#f87171':B.alive?'#fde047':'#94a3b8';ctx.fillText(st,x+pw-52,y+82)}
    ctx.restore()}}
function drawHUD(){ // up to 4 panels: class swatch + name, health (with damage ghost), ultimate meter, win pips
  if(TG.on){const now=performance.now(),dt=hudT?Math.min(6,Math.max(0,(now-hudT)/(1000/60))):1;hudT=now;drawTagHUD(dt);
    ctx.font='bold 14px system-ui';ctx.fillStyle='#fff';ctx.textAlign='center';ctx.fillText('ROUND '+rn+'  ·  first to '+winNeed()+'',W/2,30);ctx.font='bold 12px system-ui';ctx.fillStyle='#7dd3fc';ctx.fillText('🔁 TAG 2v2  ·  tap Tag to switch, mid-attack = ASSIST',W/2,50);return}
  const n=players.length,pw=Math.min(268,(W-32-(n-1)*8)/n),now=performance.now(),dt=hudT?Math.min(6,Math.max(0,(now-hudT)/(1000/60))):1;hudT=now;   // dt in 60 Hz frames
  if(HUD_G.size>16)for(const k of HUD_G.keys())if(!players.some(p=>p.id===k))HUD_G.delete(k);   // forget fighters that left
  players.forEach((p,i)=>{
    const x=n==2?(i?W-16-pw:16):16+i*(W-32-pw)/Math.max(1,n-1),y=8,r=Math.max(0,Math.min(1,p.hp/p.mhp))||0,u=(p.ult||0)/100,G=hudGhost(p,r,dt);
    ctx.save();ctx.globalAlpha=p.alive?1:.4;const isIt=chIt(p)&&!CH.done;
    ctx.fillStyle=isIt?'rgba(60,6,14,.85)':'rgba(12,16,36,.72)';ctx.fillRect(x,y,pw,56);ctx.strokeStyle=isIt?(fr%30<15?'#ef4444':'#fca5a5'):p.col;ctx.lineWidth=isIt?3:2;ctx.strokeRect(x,y,pw,56);
    if(isIt){ctx.save();ctx.font='900 12px system-ui';ctx.textAlign='center';ctx.fillStyle='#ef4444';ctx.fillRect(x+pw-46,y+5,40,17);ctx.fillStyle='#fff';ctx.fillText('😈 IT',x+pw-26,y+18);ctx.restore()}   // 🏃 Chaser Tag badge (where the win pips go)
    if(TM()){ctx.fillStyle=teamC(p.team);ctx.fillRect(x,y,pw,4)}
    hudIcon(p,x+16,y+13.5,12);                                                                       // mini circular portrait
    ctx.font='bold 13px system-ui';ctx.textAlign='left';ctx.fillStyle=p.col;ctx.fillText(p.name+' · '+p.c.n+(p.ttl?', '+p.ttl:'')+(p===me?'  ▼ YOU':'')+(p.pi?' ✦':''),x+34,y+18,pw-34-(!solo&&!story.on?48:8));
    ctx.fillStyle='#000a';ctx.fillRect(x+8,y+24,pw-16,10);
    if(G.v>r+.001){ctx.fillStyle=G.hold>0?(G.hold>HUD_HOLD-3?'#fff':'#fde047'):'#ef4444';ctx.fillRect(x+8+(pw-16)*r,y+24,(pw-16)*(G.v-r),10)}   // damage ghost (white blink -> yellow -> red drain)
    ctx.fillStyle=hpCol(r,80,50);ctx.fillRect(x+8,y+24,(pw-16)*r,10);
    ctx.fillStyle='#000a';ctx.fillRect(x+8,y+38,pw-90,7);ctx.fillStyle=u>=1?(fr%20<10?'#fff':'#facc15'):'#a16207';ctx.fillRect(x+8,y+38,(pw-90)*u,7);
    ctx.font='10px system-ui';ctx.fillStyle=u>=1?'#facc15':'#fffa';ctx.fillText(u>=1?'ULT · '+ultKey(p):'ULT '+Math.round(u*100)+'%',x+pw-78,y+45,72);
    if(!solo&&!story.on&&!CH.on&&!GNT.on&&!COOP.on){const w=wins[unit(p)]||0;for(let k=0;k<winNeed();k++){ctx.beginPath();ctx.arc(x+pw-18-k*18,y+14,6,0,7);if(k<w){ctx.fillStyle=p.col;ctx.fill()}else{ctx.strokeStyle='#fff8';ctx.lineWidth=2;ctx.stroke()}}}
    ctx.restore()});
  ctx.font='bold 14px system-ui';ctx.fillStyle='#fff';ctx.textAlign='center';
  if(CH.on)return;                                                                                // 🏃 Chaser Tag: chScreen draws the timer in that spot
  if(TUT.on)return;                                                                               // the tutorial card sits in that spot
  ctx.fillText(story.on?'CHAPTER '+(story.stage+1)+' / '+STORY.length+'  ·  '+STORY[story.stage].t.toUpperCase()+(story.asl?'  ·  ASSIST '+story.asl:''):solo?'TRAINING MODE  ·  Esc to leave':COOP.on?COOP.hud:GNT.on?gntHud():'ROUND '+rn+'  ·  first to '+winNeed()+''+(TM()?'  ·  2v2':n>2?'  ·  free-for-all':''),W/2,86)}
