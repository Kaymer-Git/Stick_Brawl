/* ---------- drawing ---------- */
/* ===== FIGHTER POSES: guard stance -> wind-up -> snap -> recovery, jump tuck / fall extend, landing absorb ===== */
// Front-hand path of an attack. u = swing progress 0..1 (real time), wu = fraction spent winding up.
//  windup: hand pulls back past the shoulder | strike: snaps out with an ease-out-back (the elbow "snap") | recovery: eases back to guard.
// Writes into the AH scratch (no allocation): read AH[0], AH[1] right away.
const AH=new Float64Array(2),SM=new Float64Array(2),IKO=new Float64Array(4);
const ahE=t=>t*t*(3-2*t),ahB=t=>1+2.7*Math.pow(t-1,3)+1.7*Math.pow(t-1,2),ahC=t=>1-Math.pow(1-t,3);   // smoothstep / ease-out-back / ease-out-cubic
// Hand path of a strike, u = swing progress 0..1: guard -> ANTICIPATION (coil back, smoothstep) -> REACH (ease-out-back, the snap)
// -> CONTACT HOLD (hu = share of u held at full extension, ~2 frames) -> RECOVERY (ease-out-cubic back to guard)
function atkHand(u,wu,x,by,f,k,hu){
  const Gx=x+f*16,Gy=by-64,Bx=x-f*12,By=by-50,Sx=x+f*(k?24:38),Sy=by-(k?68:52);
  const s1=wu,s2=wu+(1-wu)*.35,s3=Math.min(.95,s2+(hu||0));let t;
  if(u<s1){t=ahE(u/s1);AH[0]=lerp(Gx,Bx,t);AH[1]=lerp(Gy,By,t)}
  else if(u<s2){t=ahB((u-s1)/(s2-s1));AH[0]=lerp(Bx,Sx,t);AH[1]=lerp(By,Sy,t)}
  else if(u<s3){AH[0]=Sx;AH[1]=Sy}
  else{t=ahC((u-s3)/(1-s3));AH[0]=lerp(Sx,Gx,t);AH[1]=lerp(Sy,Gy,t)}
  return AH}
/* ===================== FIGHT BIOMECHANICS =====================
   Everything here is presentation (p.A): closed-form curves of the swing clock, never read by the sim. The only sim-side addition is the
   impact tag p.hz (1 head, 2 body, 3 legs) + p.hd (world direction of the blow), written by impact(); gameplay never reads them.
   KINETIC CHAIN, q = (v - s1) / (s2 - s1) = forward-stroke time (0 = end of the coil, 1 = contact), S = smoothstep:
     foot(q) = S((q + .35) / .55)   rear heel peels off, ball planted      hip(q) = S(q / .5)          pelvis yaw 20-35 deg, done at half stroke
     shoulder(q) = S((q - .22) / .5)  drives along the strike line          snap(q) = S((q - .7) / .3)  the elbow only opens in the last 30 %
     reach = hip · (.25 · shoulder + .75 · snap)                            the fist cannot travel without the hips behind it
   ATK: arm 0 = lead / weapon hand, 1 = rear hand. pw = power 0..1. y = impact height above the feet, one per punch of a string.
   coil / hit = fist relative to the striking shoulder (x = forward), ctl = control point of an arced blow (null = straight line). */
const BIO={hipMin:.349,hipMax:.611,shYaw:.785,hipW:6,shW:9,hip0:.236,sh0:.111,com:[5,11],drop:[2.5,7],lean:[.16,.38],heel:.95,sig:75,whiff:4/60,snapRate:1.8,head:19};
const ATK={
  jab:  {arm:0,pw:.35,y:[62],coil:[4,0],hit:[37,-9],step:4},
  cross:{arm:1,pw:1,  y:[62],coil:[2,-1],hit:[37.5,-6],step:7},
  combo:{arm:0,pw:.5, y:[62,44],coil:[4,0],hit:[37,-8],hit2:[37,6],step:4,alt:1},      // 1-2: jab to the head, rear cross to the liver
  palm: {arm:0,pw:.45,y:[60,44,62],coil:[4,0],hit:[36,-7],hit2:[36,5],step:3,alt:1},
  upper:{arm:1,pw:1,  y:[66],coil:[6,17],ctl:[27,12],hit:[17,-33],step:5,rise:1},       // dips under, then the legs drive the fist up
  thrust:{arm:0,pw:.7,y:[46],coil:[-1,0],hit:[38,1],step:13},                          // fencing lunge
  hook: {arm:0,pw:.8, y:[62],coil:[-9,-12],ctl:[12,-34],hit:[33,-7],step:6},
  line: {arm:0,pw:.9, y:[62],coil:[-13,-3],ctl:[14,-20],hit:[37,-8],step:7},
  sweep:{arm:0,pw:.8, y:[16],coil:[-10,-4],ctl:[12,20],hit:[34,13],step:6},
  slam: {arm:0,pw:1,  y:[8], coil:[-3,-30],ctl:[22,-34],hit:[24,27],step:3,low:6},      // low profile: hips + knees fold, the head stays over them
  bash: {arm:1,pw:.8, y:[48],coil:[4,1],hit:[33,1],step:8},
  shot: {arm:0,pw:.3, y:[48],coil:[7,-2],hit:[37,-2],step:2}};
const ATK_OF={ninja:['jab','thrust'],tank:['cross','slam'],ranger:['shot','shot'],mage:['shot','shot'],duelist:['thrust','shot'],brawler:['combo','upper'],
  reaper:['sweep','thrust'],engineer:['hook','shot'],monk:['palm','cross'],grappler:['line','thrust'],pyro:['shot','hook'],valkyrie:['thrust','bash'],shadow:['jab','jab'],samurai:['line','thrust'],pirate:['hook','shot']};
const atkOf=(p,k)=>SPORT?(SPORT=='volley'?(k==1?ATK.hook:ATK.upper):ATK.jab):p.mv&&MV_POSE[p.mv]?(p.mv!='th'&&!p.bos&&mvOf(p,p.mv).proj?ATK.shot:ATK[MV_POSE[p.mv]]):ATK[(ATK_OF[k==1?p.kc:p.jc]||ATK_OF.shadow)[k==1?1:0]],bS=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
// SIM side: which part of the victim was hit? Relative height of the contact: > 54 head, > 24 body, else legs (body = 80 px tall)
function hitZone(t,a,m){let y=m.hy==null?null:m.hy;
  if(y==null&&m.pid!=null){const q=projs.find(q=>q.id==m.pid);if(q)y=q.y}
  if(y==null&&a&&a!==t&&a.atk&&(a.k===0||a.k===1)){const Y=atkOf(a,a.k).y,h=a.atk.h&&a.atk.h[t.id];y=a.y-Y[Math.max(0,(h?h.n:1)-1)%Y.length]*(a.sz||1)}
  if(y==null)return m.ky<=-12?3:2;                                                      // blasts / ultimates: a steep launch takes the legs, the rest folds the body
  const r=(t.y-y)/(t.sz||1);return r>54?1:r>24?2:3}
function atkContacts(a){let n=a.hit?1:0;if(a.h)for(const k in a.h)n+=a.h[k].n;if(a.ph)for(const k in a.ph)n+=a.ph[k].n;return n}
// PRESENTATION: chain signals of the current swing. Advances the fast-forward to contact and the whiff timer, then eases every signal at the
// same rate (order preserved), in real time so the strike still completes inside the hit-stop.
function bioTick(A,p,st,dt,dt0,g){const s1=A.wu,s2=s1+(1-s1)*.35,D=st=='attack'&&p.k!=2?atkOf(p,p.k):null;
  if(D){const a=p.atk;A.sn=D.alt&&a&&a.d.hits?a.d.hits:D.alt?A.sn||1:1;const sd=A.dur/A.sn;
    if(a){A.seen=1;const c=atkContacts(a);if(c>A.cn){A.con=1;A.snap=1}A.cn=c}
    let i=Math.min(A.sn-1,A.t/sd|0);
    if(A.snap){const t1=(i+s1)*sd,t2=(i+s2)*sd;                                         // CONTACT: hitboxes are live from the first tick, so the stroke is fast-forwarded to
      if(A.t<t1)A.t=t1;if(A.t>=t2){if(A.t-t2<.07)A.t=t2;A.snap=0}                       // full extension during the freeze: the attacker is braced ON the target
      else if(dt===0)A.t=Math.min(t2,A.t+dt0*BIO.snapRate);if(dt>0&&A.t>=t1)A.snap=0}
    A.u=Math.min(1,A.t/A.dur);i=Math.min(A.sn-1,A.t/sd|0);A.v=Math.min(1,A.t/sd-i);A.sd=sd;A.sg=i;A.D=D;A.arm=D.alt?(D.arm+i)%2:D.arm;A.pw=D.pw;
    if(A.seen&&!a&&!A.con&&!A.wd){A.wd=1;if(D.pw>=.7||A.wu>.3||(A.k?p.c.sp:p.c.atk).whiff)A.wf=BIO.whiff}}   // the hitbox expired on nothing: WHIFF
  else{if(st=='hurt'||A.con)A.wf=0;A.snap=0;A.v=-1}
  let f=0,h=0,sh=0,e=0,c=0,b=0;
  if(D){const v=A.v,q=(v-s1)/(s2-s1),s3=Math.min(.95,s2+SMEAR.hold/A.sd),k=v>s3?1-bS((v-s3)/(1-s3)):1;
    f=bS((q+.35)/.55)*k;h=bS(q/.5)*k;sh=bS((q-.22)/.5)*k;e=bS((q-.7)/.3)*k;c=v<s1?bS(v/s1):1-bS(q/.5);b=1}
  if(A.wf>0){A.wf-=dt;f=1}                                                             // momentum still pulls over the front foot
  const r=BIO.sig,sg=A.arm?-1:1;A.gf=damp(A.gf,g?1:0,20,dt);const G=.4+.6*A.gf;         // no ground under the foot = weaker drive
  A.bf=damp(A.bf,f*A.gf,r,dt0);A.bh=damp(A.bh,h,r,dt0);A.bs=damp(A.bs,sh,r,dt0);A.be=damp(A.be,e,r,dt0);A.bc=damp(A.bc,c,r,dt0);A.gd=damp(A.gd,b,60,dt0);
  A.hy=damp(A.hy,sg*lerp(BIO.hipMin,BIO.hipMax,A.pw)*h*G,r,dt0);                          // pelvis yaw (signed: + lead side drives, - rear side drives)
  A.sy2=damp(A.sy2,BIO.shYaw*(sg*sh-.35*sg*c*A.pw),r,dt0);                               // shoulder line counter-rotates: coils back, then drives through
  A.ob=damp(A.ob,A.wf>0?1:0,A.wf>0?45:14,dt);
  const low=D&&D.low||0,rise=D&&D.rise||0,dr=rise?9*c-2.5*h:lerp(BIO.drop[0],BIO.drop[1],A.pw)*Math.max(h,.55*c*A.pw)+low*Math.max(h,c*.4);
  A.dr=damp(A.dr,D?dr*G:0,D?r:14,dt0);
  A.cm=damp(A.cm,D?lerp(BIO.com[0],BIO.com[1],A.pw)*h*G-3*c*A.pw:0,D?r:16,dt0);          // CoM: loads the rear leg, then over the lead knee
  A.ln=damp(A.ln,D?(rise?-.10*h+.16*c:lerp(BIO.lean[0],BIO.lean[1],A.pw)*sh-.10*c*A.pw)*A.gf:0,D?r:16,dt0);
  A.sl=damp(A.sl,h*(A.pw>=.6?1:.4),r,dt0);                                              // head slips off the centreline while the hips fire
  A.stp=damp(A.stp,D?D.step*h*A.gf:A.stp*(A.ob>.05?1:0),D?r:16,dt0);
  // HIT REACTION: P = the struck segment (peaks inside the hit-stop), Q = the rest of the body dragged after it (starts when the freeze ends)
  if(p.hjT!=null&&p.hjT!==A.rS){A.rS=p.hjT;A.rt=st=='hurt'&&!p.held&&!(p.ice>0)?0:9;A.rz=p.hz||2;A.rd=p.hd||-p.f;A.ra=(p.blk>0?.4:1)*((p.hjN||0)>=8?1:(p.hjN||0)>=4?.8:.6)}
  if(p.held||p.ice>0)A.rt=9;
  A.rt=dt===0?Math.max(A.rt,Math.min(.05,A.rt+dt0)):A.rt+dt;const T=A.rt,rel=1-bS((T-.17)/.28);
  A.rP=T<.5?A.ra*bS(T/.035)*rel:0;A.rQ=T<.5?A.ra*bS((T-.05)/.07)*rel:0}
// fist position along the forward stroke, E = reach 0..1 (straight line, or a quadratic arc), relative to the shoulder stored in STK
const STK={x:0,y:0,f:1,D:ATK.jab,h:ATK.jab.hit};
function strikePt(E){const D=STK.D,C=D.coil,h=STK.h,q=D.ctl,i=1-E;let a,b;
  if(q){a=i*i*C[0]+2*i*E*q[0]+E*E*h[0];b=i*i*C[1]+2*i*E*q[1]+E*E*h[1]}else{a=lerp(C[0],h[0],E);b=lerp(C[1],h[1],E)}
  AH[0]=STK.x+STK.f*a;AH[1]=STK.y+b;return AH}
const reachOf=q=>bS(q/.5)*(.25*bS((q-.22)/.5)+.75*bS((q-.7)/.3));
/* ---- SMEAR FRAME: a crescent swept along the strike's hand path (body space, drawn under the fighter) ----
   Head = the hand (clamped at full reach), tail = the anticipation pose; the arc spans the whole 200-300% stretch of the snap.
   Alpha gradient tail -> head, plus an additive emissive core. Holds through contact (and hit-stop: the swing clock is frozen),
   then the tail catches up with the head during the ease-out recovery and it vanishes. Pure presentation, zero allocation per frame
   except the canvas gradient. */
const SMR=new Float64Array(2*12),SMEAR={n:12,w:16,hold:2/60,rec:7/60,a:.9};
function smearDraw(c,A,x,by,f,col,sz,kick){
  if(A.u<0||A.k==2)return;const s1=A.wu,s2=s1+(1-s1)*.35,U=kick?A.u:A.v,tS=(U-s2)*(kick?A.dur:A.sd);if(U<s1)return;
  const hu=Math.min(1,(U-s1)/(s2-s1)),fade=tS<=SMEAR.hold?0:Math.min(1,(tS-SMEAR.hold)/SMEAR.rec);if(fade>=1||hu<.08)return;
  const n=SMEAR.n,t0=hu*fade;                                                                            // tail position along the reach (0 = coil, 1 = full reach)
  for(let i=0;i<n;i++){const q=t0+(hu-t0)*i/(n-1);if(kick)atkHand(s1+q*(s2-s1),A.wu,x,by,f,A.k,0);else strikePt(reachOf(q));SMR[2*i]=AH[0];SMR[2*i+1]=AH[1]}
  const w=SMEAR.w*sz*(kick?1:.75+.5*A.pw)*(1-fade*.6);
  c.save();c.globalAlpha*=(1-fade)*SMEAR.a;
  const gr=c.createLinearGradient(SMR[0],SMR[1],SMR[2*n-2],SMR[2*n-1]);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(.55,col);gr.addColorStop(1,'#fff');
  // edges offset along the path NORMAL (always bulging upward in body space): a straight jab gives a teardrop streak, an arc a crescent
  const nrm=i=>{const a=Math.max(0,i-1),b=Math.min(n-1,i+1);let tx=SMR[2*b]-SMR[2*a],ty=SMR[2*b+1]-SMR[2*a+1];const l=Math.hypot(tx,ty)||1;tx/=l;ty/=l;
    let nx=-ty,ny=tx;if(ny>0){nx=-nx;ny=-ny}SM[0]=nx;SM[1]=ny};
  for(let pass=0;pass<2;pass++){c.save();if(pass){c.globalCompositeOperation='lighter';c.fillStyle='#fff';c.globalAlpha*=.75}else c.fillStyle=gr;c.beginPath();
    const ww=pass?w*.3:w;
    for(let i=0;i<n;i++){const k=i/(n-1),e=ww*Math.sin(1.5708*k)*(kick||k<.7?1:1-.8*Math.pow((k-.7)/.3,2));nrm(i);const ox=SMR[2*i]+SM[0]*e,oy=SMR[2*i+1]+SM[1]*e;i?c.lineTo(ox,oy):c.moveTo(ox,oy)}   // outer edge: thin tail -> fat head
    for(let i=n-1;i>=0;i--){const k=i/(n-1),e=ww*.45*k*(kick||k<.7?1:1-.8*Math.pow((k-.7)/.3,2));nrm(i);c.lineTo(SMR[2*i]-SM[0]*e,SMR[2*i+1]-SM[1]*e)}                                         // inner edge
    c.closePath();c.fill();c.restore()}
  c.restore()}
// IK TARGET SMOOTHING: every hand / foot target is eased (damp, frame-rate independent) in body-relative space, so switching between
// run cycle, air tuck, landing dip and attack poses never pops a joint. Relative space = moving / teleporting bodies never drag their limbs.
// Mirror copies (gm) reuse the real body's smoothed values instead of advancing them a second time. Result in the SM scratch.
const KL=['L0','L1'],KH=['H0','H1'];
function ikSmooth(A,gm,key,ox,oy,tx,ty,rate){const S=A.ikS||(A.ikS={});let s=S[key];
  if(!s){s=S[key]=new Float64Array(2);s[0]=tx-ox;s[1]=ty-oy}
  else if(!gm){s[0]=damp(s[0],tx-ox,rate,DT);s[1]=damp(s[1],ty-oy,rate,DT)}
  SM[0]=ox+s[0];SM[1]=oy+s[1];return SM}
// two-bone IK into a preallocated output (same maths as ik())
function ik2(o,sx,sy,tx,ty,l1,l2,bend){const dx=tx-sx,dy=ty-sy,d=Math.hypot(dx,dy)||.001,ux=dx/d,uy=dy/d,dc=Math.min(d,l1+l2-.01),
  a=(l1*l1-l2*l2+dc*dc)/(2*dc),h=Math.sqrt(Math.max(l1*l1-a*a,0));o[0]=sx+ux*a-uy*h*bend;o[1]=sy+uy*a+ux*h*bend;o[2]=sx+ux*dc;o[3]=sy+uy*dc;return o}

/* LEG IK = ik2() with an anatomical knee. A knee is a hinge: seen from the side it only ever points to the FRONT of the thigh (the pole side), never behind it.
   f = facing (its sign picks the pole side; between -1 and 1 while a fighter turns round). KNEE.min / max = limits of the flexion angle in degrees:
   the leg never locks dead straight (no hyperextension) and the heel never goes through the thigh. Every rig solves its legs here. */
const KNEE={min:4,max:148},KNEEC=[Math.cos(KNEE.max*Math.PI/180),Math.cos(KNEE.min*Math.PI/180)];
function legIK(o,hx,hy,fx,fy,l1,l2,f){const dx=fx-hx,dy=fy-hy,d=Math.hypot(dx,dy),s2=l1*l1+l2*l2,p2=2*l1*l2,dc=Math.max(Math.sqrt(s2+p2*KNEEC[0]),Math.min(Math.sqrt(s2+p2*KNEEC[1]),d)),ux=d>.01?dx/d:0,uy=d>.01?dy/d:1,
  a=(l1*l1-l2*l2+dc*dc)/(2*dc),h=Math.sqrt(Math.max(l1*l1-a*a,0))*(f<-1?-1:f>1?1:f);o[0]=hx+ux*a+uy*h;o[1]=hy+uy*a-ux*h;o[2]=hx+ux*dc;o[3]=hy+uy*dc;return o}

/* ===================== ARTICULATED RIG — shared by the battle fighters (drawP) and the menu showcase (sStick) =====================
   Skeleton: pelvis bone + ribcage bone joined by a flexible spine joint (bends / compresses / twists), neck, head with a reactive visor,
   tapered limbs (thick thigh / biceps -> sleek shin / forearm) with lighter joint caps, articulated feet (heel + ball + bending toe),
   hands that clench into fists. Secondary motion: headband tail + belt sash = 3-segment Verlet spring chains in world space.
   EVERYTHING here is preallocated: drawing a fighter allocates nothing per frame (shade colours are cached once per body colour). */
const RIG_SHADE=[[new Map(),'#000000',.38],[new Map(),'#ffffff',.45],[new Map(),'#ffffff',.78],[new Map(),'#ffffff',.6],[new Map(),'#000000',.5],   // 0 far limbs, 1 joint caps, 2 eyes, 3 headband, 4 sash
  [new Map(),'#000000',.62],[new Map(),'#05070f',.84],[new Map(),'#ffffff',.28],[new Map(),'#000000',.2],[new Map(),'#000000',.12]];                     // 5 cloth folds, 6 face, 7 highlight, 8 spare, 9 far joints
function rigShade(col,k){if(typeof col!='string'||col.length!=7||col.charCodeAt(0)!=35)return col;const S=RIG_SHADE[k];let s=S[0].get(col);if(s===undefined){s=mix(col,S[1],S[2]);S[0].set(col,s)}return s}
function rigLimb(){return{on:1,stump:0,rx:0,ry:0,jx:0,jy:0,ex:0,ey:0,dx:1,dy:0,fist:0,pf:0,tb:0}}
function rigNew(){return{f:1,sc:1,px:0,py:0,mx:0,my:0,cx:0,cy:0,nx:0,ny:0,hx:0,hy:0,hr:10,arm:[rigLimb(),rigLimb()],leg:[rigLimb(),rigLimb()],foc:0,wide:0,flare:0,eye:null,tip:0,head:null}}
const RIG=rigNew();
// 2D affine scratch that mirrors the canvas transforms applied to a body (local pose -> world), for the world-space spring chains
const RTM=new Float64Array(6);
function tmI(){RTM[0]=1;RTM[1]=0;RTM[2]=0;RTM[3]=1;RTM[4]=0;RTM[5]=0}
function tmT(x,y){RTM[4]+=RTM[0]*x+RTM[2]*y;RTM[5]+=RTM[1]*x+RTM[3]*y}
function tmR(a){const c=Math.cos(a),s=Math.sin(a),a0=RTM[0],b0=RTM[1],c0=RTM[2],d0=RTM[3];RTM[0]=a0*c+c0*s;RTM[1]=b0*c+d0*s;RTM[2]=c0*c-a0*s;RTM[3]=d0*c-b0*s}
function tmS(x,y){RTM[0]*=x;RTM[1]*=x;RTM[2]*=y;RTM[3]*=y}
const tmX=(x,y)=>RTM[0]*x+RTM[2]*y+RTM[4],tmY=(x,y)=>RTM[1]*x+RTM[3]*y+RTM[5];
// tapered capsule (two end discs + tangent-ish quad), added to the current path. All sub-paths share one winding -> one nonzero fill.
function rCap(c,x0,y0,r0,x1,y1,r1){const dx=x1-x0,dy=y1-y0,d=Math.hypot(dx,dy)||1e-3,nx=-dy/d,ny=dx/d;
  c.moveTo(x0-nx*r0,y0-ny*r0);c.lineTo(x1-nx*r1,y1-ny*r1);c.lineTo(x1+nx*r1,y1+ny*r1);c.lineTo(x0+nx*r0,y0+ny*r0);c.closePath();
  c.moveTo(x0+r0,y0);c.arc(x0,y0,r0,0,6.2832);c.moveTo(x1+r1,y1);c.arc(x1,y1,r1,0,6.2832)}
/* ---------- limbs: tapered capsules, thickness and hand size from art.P ---------- */
function rigLeg(c,L,f,s,P){const k=P?P.thK:1;
  if(L.stump){rCap(c,L.rx,L.ry,3*s*k,L.jx,L.jy,2.4*s);return}
  if(!L.on)return;
  rCap(c,L.rx,L.ry,3.1*s*k,L.jx,L.jy,2.1*s);rCap(c,L.jx,L.jy,2*s,L.ex,L.ey,1.25*s);                  // thigh (thick) -> shin (sleek)
  const p1=L.pf,p2=L.pf-L.tb,z=Math.min(s,1.45),dx=f*Math.cos(p1),dy=Math.sin(p1),bx=L.ex+dx*5*z,by=L.ey+dy*5*z;        // foot pitch (+ = toe down), toe bends back up on push-off
  rCap(c,L.ex-dx*2.2*z,L.ey-dy*2.2*z+.6*z,1.5*z,bx,by,1.45*z);                                         // heel -> ball
  rCap(c,bx,by,1.35*z,bx+f*Math.cos(p2)*3*z,by+Math.sin(p2)*3*z,.9*z)}                                 // toe segment
function rigArm(c,A,s,P){const k=P?P.foK:1,hk=P?P.haK:1,fn=P?P.fin:1;
  if(A.stump){rCap(c,A.rx,A.ry,2.5*s,A.jx,A.jy,2*s);return}
  if(!A.on)return;
  rCap(c,A.rx,A.ry,2.6*s,A.jx,A.jy,1.8*s*Math.sqrt(k));rCap(c,A.jx,A.jy,1.7*s*k,A.ex,A.ey,1.15*s*k);     // biceps -> forearm
  const fs=A.fist,z=Math.min(s,1.6);
  if(fs>.5){const r=(2.3+.6*fs)*z*hk;c.moveTo(A.ex+A.dx*1.2*z+r,A.ey+A.dy*1.2*z);c.arc(A.ex+A.dx*1.2*z,A.ey+A.dy*1.2*z,r,0,6.2832)}   // clenched fist
  else{const sp=(.5-fs)*1.4,w=z*hk;rCap(c,A.ex,A.ey,1.4*w,A.ex+A.dx*2.4*w,A.ey+A.dy*2.4*w,1.25*w);      // open hand: palm + splayed fingers + thumb
    for(let i=0;i<4;i++){const an=i==3?-sp*1.6:(i-1)*sp*.62,ca=Math.cos(an),sa=Math.sin(an),l=(i==3?3.6:5.4)*w*fn;rCap(c,A.ex+A.dx*w,A.ey+A.dy*w,.85*w,A.ex+(A.dx*ca-A.dy*sa)*l,A.ey+(A.dy*ca+A.dx*sa)*l,.5*w)}}}
function rigCap(c,L,r){if(L.on&&!L.stump){c.moveTo(L.jx+r,L.jy);c.arc(L.jx,L.jy,r,0,6.2832)}}
function rigBody(c,R,P){const s=R.sc;                                                   // torso silhouette: pelvis, flexible spine, ribcage, shoulders, neck
  rCap(c,R.px,R.py,3.2*s*Math.sqrt(P.waist),R.mx,R.my,2.3*s*P.waist);rCap(c,R.mx,R.my,2.3*s*P.waist,R.cx,R.cy,3.5*s*P.k);rCap(c,R.cx,R.cy,1.8*s,R.nx,R.ny,1.4*s);
  if(P.shW>9){const a=R.arm;rCap(c,a[0].rx,a[0].ry,3*s,a[1].rx,a[1].ry,3*s)}}

/* ---------- colours ---------- */
const AK={art:null,col:'#fff',bcol:'#fff',gcol:'#fff',pi:0,flash:0,far:0,blur:0,t:0,iw:1,aw:0,wa:0,gr:0,wk:null,wp:'hand',pull:0,fire:0,orb:0,eye:null,ghost:0,k:1};
const ACOL=new Map();
function aCo(K,h){if(K.flash)return'#fff';const own=h.charCodeAt(0)==64,key=(own?h+K.col:h+K.pi)+(K.far?'f':'');let v=ACOL.get(key);   // '@m' / '@n' = the body colour / its shade n; accents follow the alt palettes
  if(!v){v=own?h=='@m'?K.col:rigShade(K.col,+h.slice(1)):pcol(h,K.pi);if(K.far&&v.length==7)v=mix(v,'#000000',.38);if(ACOL.size>900)ACOL.clear();ACOL.set(key,v)}return v}
const aLn=(c,x0,y0,x1,y1,col,w)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke()};
const aDot=(c,x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,6.2832);c.fill()};
const aPoly=(c,col,...q)=>{c.fillStyle=col;c.beginPath();c.moveTo(q[0],q[1]);for(let i=2;i<q.length;i+=2)c.lineTo(q[i],q[i+1]);c.closePath();c.fill()};
const aGlow=(c,x,y,r,col,a)=>{const g=c.globalAlpha,o=c.globalCompositeOperation;c.globalCompositeOperation='lighter';c.fillStyle=col;c.globalAlpha=g*a*.35;c.beginPath();c.arc(x,y,r,0,6.2832);c.fill();c.globalAlpha=g*a*.5;c.beginPath();c.arc(x,y,r*.6,0,6.2832);c.fill();c.globalAlpha=g;c.globalCompositeOperation=o};   // cheap glow (no shadowBlur)
// local frames: x = the way the fighter faces, y = down
const atHead=(c,R,fn)=>{c.save();c.translate(R.hx,R.hy);c.scale(R.f||.01,1);c.rotate(-R.tip);fn(R.hr);c.restore()};
const atChest=(c,R,fn)=>{c.save();c.translate(R.cx,R.cy);c.scale(R.f||.01,1);c.rotate(Math.atan2((R.cx-R.px)*(R.f<0?-1:1),R.py-R.cy));fn();c.restore()};
const atHip=(c,R,fn)=>{c.save();c.translate(R.px,R.py);c.scale(R.f||.01,1);c.rotate(Math.atan2((R.cx-R.px)*(R.f<0?-1:1),R.py-R.cy)*.5);fn();c.restore()};
const segPt=(L,q,k)=>k?[L.jx+(L.ex-L.jx)*q,L.jy+(L.ey-L.jy)*q]:[L.rx+(L.jx-L.rx)*q,L.ry+(L.jy-L.ry)*q];
const segCap=(c,L,q0,q1,r0,r1,col)=>{const a=segPt(L,q0,1),b=segPt(L,q1,1);c.fillStyle=col;c.beginPath();rCap(c,a[0],a[1],r0,b[0],b[1],r1);c.fill()};   // sleeve on the forearm / shin
const segBands=(c,L,qs,w,col,lw)=>{const dx=L.ex-L.jx,dy=L.ey-L.jy,d=Math.hypot(dx,dy)||1,nx=-dy/d*w,ny=dx/d*w;c.strokeStyle=col;c.lineWidth=lw;c.beginPath();for(const q of qs){const a=segPt(L,q,1);c.moveTo(a[0]-nx,a[1]-ny);c.lineTo(a[0]+nx+dx/d,a[1]+ny+dy/d)}c.stroke()};

/* ===== GEAR: accessory routines. back = behind the body · arm / leg = on each limb (i 0 near, 1 far) · body = over the torso · head = in head space
   (x forward, y down, r = head radius) · front = over everything. hat = px the piece rises above the head centre (crown position) ===== */
const GEAR={
 headband:{head(c,K,r){c.strokeStyle=aCo(K,K.art.cloth.b?K.art.cloth.b.col:'@3');c.lineWidth=2.3;c.beginPath();c.moveTo(-r*hsec(K.head,-.42),-r*.42);c.lineTo(r*hsec(K.head,-.62),-r*.62);c.stroke()}},
 belt:{body(c,R,K){atHip(c,R,()=>aLn(c,-3.8*R.sc,.5,3.8*R.sc,-.4,aCo(K,'@4'),2.4))}},
 // --- Ninja
 wrapMask:{head(c,K,r){c.fillStyle=aCo(K,'@0');c.beginPath();c.arc(0,0,r*1.04,0,6.2832);c.fill();aPoly(c,aCo(K,'#0b1020'),-r*.1,-r*.42,r*.98,-r*.5,r*1.02,r*.1,r*.1,r*.16);
   c.strokeStyle=aCo(K,'@5');c.lineWidth=1.1;c.beginPath();c.moveTo(-r*.7,r*.1);c.quadraticCurveTo(r*.2,r*.5,r*.95,r*.38);c.moveTo(-r*.5,r*.6);c.quadraticCurveTo(r*.1,r*.8,r*.7,r*.7);c.moveTo(-r*.8,-r*.75);c.quadraticCurveTo(0,-r*.75,r*.6,-r*.9);c.stroke();
   aLn(c,-r*1,-r*.44,r*.92,-r*.66,aCo(K,'#dc2626'),2.9);aPoly(c,aCo(K,'#cbd5e1'),r*.25,-r*.82,r*.8,-r*.88,r*.84,-r*.5,r*.3,-r*.42);aDot(c,-r*.98,-r*.42,1.9,aCo(K,'#dc2626'))}},
 backDaggers:{back(c,R,K){atHip(c,R,()=>{for(let i=K.wk=='dagger'&&K.aw>.3?1:0;i<2;i++){c.save();c.translate(-3-i*2.5,-3+i*2.5);c.rotate(-2.5+i*.85);aLn(c,-5,0,1,0,aCo(K,'#7f1d1d'),2.6);aLn(c,1,-2.4,1,2.4,aCo(K,'#fbbf24'),1.6);c.strokeStyle=aCo(K,'#e2e8f0');c.lineWidth=2.5;c.beginPath();c.moveTo(2,0);c.quadraticCurveTo(10,-1,16,-5);c.stroke();c.restore()}})}},
 splitToe:{leg(c,L,K,i,s){segBands(c,L,[.35,.55,.75],1.9*s,aCo(K,'@3'),1.1)},arm(c,L,K,j,s){segBands(c,L,[.35,.6,.85],1.7*s,aCo(K,'@3'),1)}},
 // --- Brawler
 hoodCowl:{hat:14,back(c,R,K){atHead(c,R,r=>{c.fillStyle=aCo(K,'@0');c.beginPath();c.moveTo(r*.7,-r*1.05);c.quadraticCurveTo(-r*.4,-r*1.95,-r*1.35,-r*.9);c.quadraticCurveTo(-r*1.85,r*.2,-r*1.15,r*1.45);c.lineTo(r*.55,r*1.35);c.closePath();c.fill()})},
  head(c,K,r){c.strokeStyle=aCo(K,'@m');c.fillStyle=aCo(K,'@0');c.lineWidth=2.6;c.beginPath();c.moveTo(r*.72,-r*.98);c.quadraticCurveTo(-r*.35,-r*1.75,-r*1.15,-r*.8);c.quadraticCurveTo(-r*1.5,r*.3,-r*.95,r*1.3);c.quadraticCurveTo(-r*.5,r*.9,-r*.35,0);c.quadraticCurveTo(-r*.2,-r*.7,r*.72,-r*.98);c.closePath();c.fill();c.stroke()}},
 hoodPocket:{body(c,R,K){atChest(c,R,()=>{c.strokeStyle=aCo(K,'@0');c.lineWidth=1.3;c.beginPath();c.moveTo(-2,R.py-R.cy-9);c.lineTo(4.5,R.py-R.cy-9);c.lineTo(6,R.py-R.cy-3);c.stroke();aLn(c,1.5,-4,2.5,7,aCo(K,'@0'),1.2)})}},
 handWraps:{arm(c,L,K,j,s){segCap(c,L,.18,1,1.75*s*1.3,1.4*s*1.4,aCo(K,'#fef3c7'));segBands(c,L,[.3,.5,.7,.9],2.2*s,aCo(K,'#c2a878'),1);const x=L.ex+L.dx*1.5,y=L.ey+L.dy*1.5,r=3.9*s;aDot(c,x,y,r,aCo(K,'#fffbeb'));
   c.fillStyle=aCo(K,'#fdba74');c.beginPath();for(let i=-1;i<=1;i++){const a=Math.atan2(L.dy,L.dx)+i*.62,ca=Math.cos(a),sa=Math.sin(a);c.moveTo(x+ca*(r+4.2),y+sa*(r+4.2));c.lineTo(x+ca*r*.8-sa*1.7,y+sa*r*.8+ca*1.7);c.lineTo(x+ca*r*.8+sa*1.7,y+sa*r*.8-ca*1.7);c.closePath()}c.fill();
   aGlow(c,x+L.dx*r,y+L.dy*r,6+3*K.aw,'#fb923c',.5+.6*K.aw)}},
 tapedBoots:{leg(c,L,K,i,s){segCap(c,L,.42,1,2*s,1.7*s,aCo(K,'#292524'));segBands(c,L,[.5,.68,.86],2*s,aCo(K,'#fef3c7'),1.2);footCap(c,L,K,1.95*Math.min(s,1.3),'#292524')}},
 // --- Reaper
 hornCowl:{hat:19,head(c,K,r){const h=aCo(K,'#e7e5e4');c.fillStyle=h;for(const[x,k]of[[-.62,.86],[.2,1]]){c.beginPath();c.moveTo(r*(x-.2),-r*.75);c.quadraticCurveTo(r*(x-.85)*k,-r*1.7,r*(x+.05),-r*2.3*k);c.quadraticCurveTo(r*(x-.25),-r*1.5,r*(x+.34),-r*.85);c.closePath();c.fill()}
   c.fillStyle=aCo(K,'#1e2433');c.strokeStyle=aCo(K,'@m');c.lineWidth=1.5;c.beginPath();c.moveTo(r*.92,-r*.72);c.quadraticCurveTo(0,-r*1.65,-r*1.2,-r*.85);c.quadraticCurveTo(-r*1.7,r*.1,-r*1.35,r*1.7);c.lineTo(-r*.9,r*1.15);c.lineTo(-r*.62,r*1.85);c.lineTo(-r*.25,r*1.15);c.lineTo(r*.12,r*1.6);c.quadraticCurveTo(0,r*.3,r*.05,-r*.2);c.quadraticCurveTo(r*.3,-r*.65,r*.92,-r*.72);c.closePath();c.fill();c.stroke()}},
 ribs:{body(c,R,K){atChest(c,R,()=>{c.strokeStyle=aCo(K,'#475569');c.lineWidth=1.1;c.beginPath();for(let i=0;i<3;i++){c.moveTo(-2,2+i*3.6);c.quadraticCurveTo(3,1+i*3.6,3,4+i*3.6)}c.stroke()})}},
 // --- Valkyrie
 wingHelm:{hat:20,head(c,K,r){const fl=Math.sin(K.t*2.4)*.07,w=(x,a,k)=>{c.save();c.translate(x,-r*.45);c.rotate(a+fl*k);for(let i=0;i<4;i++){c.fillStyle=aCo(K,i%2?'#fde68a':'#f59e0b');c.beginPath();c.moveTo(0,i*1.7);c.quadraticCurveTo(-r*(.7-.08*i),-r*(1.1-.22*i),-r*(1.5-.12*i),-r*(1.55-.5*i));c.quadraticCurveTo(-r*(.95-.1*i),-r*(.5-.2*i),0,3+i*1.7);c.closePath();c.fill()}c.restore()};
   K.far=1;w(r*.25,.5,1.4);K.far=0;c.fillStyle=aCo(K,'#fbbf24');c.beginPath();c.arc(0,-r*.12,r*1.1,Math.PI*.98,Math.PI*2.02);c.lineTo(r*1.12,r*.02);c.lineTo(-r*1.1,r*.1);c.closePath();c.fill();
   aPoly(c,aCo(K,'#fef3c7'),r*.72,-r*.62,r*1.12,-r*.2,r*1.05,r*.38,r*.86,r*.05);aPoly(c,aCo(K,'#b45309'),-r*1.06,-r*.06,-r*.35,-r*.04,-r*.42,r*.72,-r*.8,r*.62);w(-r*.35,-.05,1)}},
 kilt:{body(c,R,K){const f=R.f<0?-1:1,L=R.leg,w=4.6*R.sc,y0=R.py-2,ln=13.5,u=(L[0].jx-R.px)*f,v=L[1].on&&!L[1].stump?(L[1].jx-R.px)*f:-4,a=Math.min(-w-2.5,u-2,v-2),b=Math.max(w+2.5,u+3,v+3),X=q=>R.px+f*q;   // pleats follow the knees
   for(let i=0;i<6;i++){const q0=i/6,q1=(i+1)/6,sw=Math.sin(K.t*3+i)*1.1,h=y0+ln+(i%2)*2;aPoly(c,aCo(K,i%2?'#f0fdfa':'@m'),X(-w+2*w*q0),y0,X(-w+2*w*q1),y0,X(a+(b-a)*q1+sw),h,X(a+(b-a)*q0+sw),h)}
   atHip(c,R,()=>{aLn(c,-w-.6,-2.4,w+.6,-2.8,aCo(K,'#fbbf24'),3);aDot(c,w*.6,-2.6,2.2,aCo(K,'#fef3c7'))})}},
 breastplate:{body(c,R,K){atChest(c,R,()=>{c.fillStyle=aCo(K,'#fbbf24');c.beginPath();c.moveTo(-3.8,-4.5);c.lineTo(5.6,-3.6);c.quadraticCurveTo(7.4,2,3.4,7);c.lineTo(-2.6,7);c.closePath();c.fill();aLn(c,-1,1.5,5.4,1,aCo(K,'#b45309'),1.1)})}},
 greaves:{leg(c,L,K,i,s){segCap(c,L,.12,.95,2.35*s,1.7*s,aCo(K,'#fbbf24'));segBands(c,L,[.3,.75],2.1*s,aCo(K,'#b45309'),1);footCap(c,L,K,1.7*s,'#fbbf24')}},
 roundShield:{front(c,R,K){const A=R.arm[1];if(!A.on||A.stump)return;const x=A.ex+(R.f||.01)*2,y=A.ey,r=10.5+4*K.bash;c.save();c.translate(x,y);c.scale(.8,1);aDot(c,0,0,r,aCo(K,'#0f766e'));c.strokeStyle=aCo(K,'#fde68a');c.lineWidth=2;c.beginPath();c.arc(0,0,r-1,0,6.2832);c.stroke();c.strokeStyle=aCo(K,'#5eead4');c.lineWidth=1.3;c.beginPath();for(let i=0;i<4;i++){const a=i*1.5708+.785;c.moveTo(Math.cos(a)*3,Math.sin(a)*3);c.lineTo(Math.cos(a)*(r-2.5),Math.sin(a)*(r-2.5))}c.stroke();aDot(c,0,0,3.1,aCo(K,'#fde68a'));if(K.bash>.05)aGlow(c,0,0,r*1.5,'#5eead4',K.bash);c.restore()}},
 // --- Tank
 bucketHelm:{hat:17,head(c,K,r){const q=r*1.12;c.fillStyle=aCo(K,'#94a3b8');c.beginPath();c.moveTo(-q*1.12,-q*.78);c.quadraticCurveTo(0,-q*1.3,q*.92,-q*.86);c.lineTo(q,q*.95);c.lineTo(q*.4,q*1.18);c.lineTo(-q*1.06,q*1.02);c.closePath();c.fill();
   aPoly(c,aCo(K,'#64748b'),-q*1.12,-q*.78,-q*.4,-q*1.02,-q*.48,q*1.1,-q*1.06,q*1.02);aPoly(c,aCo(K,'@m'),-q*.2,-q*1.02,q*.12,-q*1.05,q*.12,-q*.52,-q*.2,-q*.5);
   aPoly(c,aCo(K,'#0b0f1c'),-q*.3,-q*.42,q*1.03,-q*.42,q*1.05,-q*.02,-q*.3,-q*.02);c.fillStyle=aCo(K,'#1e293b');for(let i=0;i<3;i++){aDot(c,q*(.35+i*.24),q*.42,1.2,aCo(K,'#1e293b'));aDot(c,q*(.35+i*.24),q*.72,1.2,aCo(K,'#1e293b'))}
   for(const[x,y]of[[-.72,-.66],[-.72,.82],[.8,-.66]])aDot(c,q*x,q*y,1.3,aCo(K,'#e2e8f0'))}},
 pauldrons:{arm(c,L,K,j,s){const x=L.rx,y=L.ry-1,r=4.9*Math.min(s,1.9),f=K.f<0?-1:1;c.save();c.translate(x,y);c.scale(f,1);c.rotate(j?-.2:.12);c.fillStyle=aCo(K,'#94a3b8');c.beginPath();c.arc(0,1.5,r,Math.PI*1.02,Math.PI*1.98);c.lineTo(r*.95,r*.55);c.lineTo(-r*.95,r*.55);c.closePath();c.fill();c.fillStyle=aCo(K,'@m');c.fillRect(-r*.95,r*.3,r*1.9,r*.36);
   for(const q of[-.55,0,.55])aDot(c,q*r,-r*.18-(q?0:r*.22),1.25,aCo(K,'#e2e8f0'));c.restore()}},
 chestCore:{body(c,R,K){atChest(c,R,()=>{const u=.7+.3*Math.sin(K.t*3);aDot(c,3,3.5,8.6,aCo(K,'#64748b'));aDot(c,3,3.5,6.4,aCo(K,'#1e293b'));aDot(c,3,3.5,4.6,aCo(K,'#fbbf24'));aDot(c,3,3.5,1.9,aCo(K,'#fef9c3'));aGlow(c,3,3.5,10,'#f59e0b',u)})}},
 chainBelt:{body(c,R,K){atHip(c,R,()=>{const w=4*R.sc;c.strokeStyle=aCo(K,'#cbd5e1');c.lineWidth=1.7;for(let i=0;i<5;i++){c.beginPath();c.ellipse(-w+i*w*.5,Math.sin(i/4*Math.PI)*3-1,w*.3,1.9,i%2?.5:-.2,0,6.2832);c.stroke()}})}},
 sabatons:{leg(c,L,K,i,s){segCap(c,L,.1,1,2.2*s,1.75*s,aCo(K,'#64748b'));aDot(c,L.jx,L.jy,2.5*s,aCo(K,'#94a3b8'));footCap(c,L,K,3.1,'#64748b')},arm(c,L,K,j,s){segCap(c,L,.15,.95,1.9*s,1.65*s,aCo(K,'#64748b'));segBands(c,L,[.3,.8],1.9*s,aCo(K,'#cbd5e1'),1.2)}},
 // --- Grappler
 luchaMask:{hat:20,head(c,K,r){const g='#fbbf24';c.fillStyle=aCo(K,g);for(const[x,k]of[[-.45,.8],[.35,1]]){c.beginPath();c.moveTo(r*(x-.3),-r*.72);c.quadraticCurveTo(r*(x-.35),-r*1.4*k,r*(x+.42),-r*1.75*k);c.quadraticCurveTo(r*(x+.08),-r*1.25,r*(x+.32),-r*.7);c.closePath();c.fill()}
   aDot(c,0,0,r*1.02,aCo(K,'@m'));c.fillStyle=aCo(K,'#7c2d12');c.beginPath();c.moveTo(-r*.95,-r*.35);c.quadraticCurveTo(-r*.2,-r*1.15,r*.2,-r);c.lineTo(-r*.05,-r*.2);c.lineTo(-r*.6,r*.1);c.lineTo(-r*.2,r*.98);c.quadraticCurveTo(-r*1.05,r*.6,-r*.95,-r*.35);c.fill();
   c.fillStyle=aCo(K,'#fef3c7');c.beginPath();c.moveTo(-r*.12,-r*.2);c.quadraticCurveTo(r*.2,-r*.78,r*.98,-r*.42);c.quadraticCurveTo(r*1.1,r*.1,r*.55,r*.2);c.quadraticCurveTo(r*.1,r*.3,-r*.12,-r*.2);c.fill();aPoly(c,aCo(K,'#1c1917'),0,-r*.13,r*.98,-r*.28,r*.96,r*.05,r*.25,r*.14);
   aPoly(c,aCo(K,'#1c1917'),r*.42,r*.45,r*.92,r*.36,r*.72,r*.72,r*.45,r*.7);aPoly(c,aCo(K,g),r*.25,-r*.98,r*.55,-r*.86,r*.42,-r*.5)}},
 champBelt:{body(c,R,K){atHip(c,R,()=>{const w=4.3*R.sc;aLn(c,-w,-1.5,w,-1.5,aCo(K,'#7f1d1d'),7);aLn(c,-w,-1.5,w,-1.5,aCo(K,'#b45309'),4.5);c.fillStyle=aCo(K,'#fbbf24');c.beginPath();c.ellipse(w*.45,-1.5,6.4,6,0,0,6.2832);c.fill();c.fillStyle=aCo(K,'#fef3c7');c.beginPath();c.ellipse(w*.45,-1.5,3.2,3,0,0,6.2832);c.fill();aDot(c,-w*.45,-1.5,2.8,aCo(K,'#fbbf24'))})}},
 kneeBraces:{leg(c,L,K,i,s){aDot(c,L.jx,L.jy,3.1*s,aCo(K,'#1c1917'));aDot(c,L.jx,L.jy,1.7*s,aCo(K,'#fbbf24'));segCap(c,L,.35,1,1.9*s,1.65*s,aCo(K,'#7c2d12'));segBands(c,L,[.45,.65,.85],1.8*s,aCo(K,'#fef3c7'),1.1);footCap(c,L,K,2.9,'#7c2d12')}},
 tapeWrists:{arm(c,L,K,j,s){segCap(c,L,.55,.95,1.55*s,1.45*s,aCo(K,'#fef3c7'));if(j<2){const a=segPt(L,.45,0);aDot(c,a[0],a[1],1.9*s,aCo(K,'#b45309'))}}},
 // --- Samurai
 kabuto:{hat:24,head(c,K,r){const g='#fbbf24',d='#2e2452';c.fillStyle=aCo(K,d);c.beginPath();c.moveTo(-r*.5,-r*.35);c.lineTo(-r*1.05,-r*.35);c.lineTo(-r*1.75,r*.75);c.lineTo(-r*.95,r*1.05);c.lineTo(-r*.35,r*.35);c.closePath();c.fill();
   c.strokeStyle=aCo(K,'#dc2626');c.lineWidth=1.5;c.beginPath();c.moveTo(-r*1.2,-r*.02);c.lineTo(-r*.5,r*.12);c.moveTo(-r*1.45,r*.4);c.lineTo(-r*.62,r*.58);c.stroke();                                  // neck guard with red lacing
   c.fillStyle=aCo(K,g);for(const[x,k]of[[-.12,.85],[.42,1]]){c.beginPath();c.moveTo(r*x,-r*.8);c.quadraticCurveTo(r*(x-.35),-r*1.7*k,r*(x+.25),-r*2.45*k);c.quadraticCurveTo(r*(x+.12),-r*1.6,r*(x+.42),-r*.85);c.closePath();c.fill()}   // crest
   c.fillStyle=aCo(K,d);c.beginPath();c.arc(0,-r*.2,r*1.12,Math.PI*1.0,Math.PI*2.0);c.closePath();c.fill();c.strokeStyle=aCo(K,'#5b4a8f');c.lineWidth=1.2;c.beginPath();for(const x of[-.5,0,.5]){c.moveTo(r*x,-r*.3);c.quadraticCurveTo(r*x*.8,-r*.9,r*x*.2,-r*1.28)}c.stroke();
   aPoly(c,aCo(K,'#dc2626'),-r*1.16,-r*.42,r*1.05,-r*.52,r*1.5,-r*.28,-r*1.16,-r*.16);aDot(c,r*.55,-r*.62,r*.2,aCo(K,g));
   aPoly(c,aCo(K,d),r*.25,r*.42,r*1.02,r*.3,r*.8,r*.9,r*.2,r*1.02);aLn(c,r*.45,r*.66,r*.85,r*.58,aCo(K,'#f8fafc'),1.4)}},
 lamellar:{body(c,R,K){atChest(c,R,()=>{const h=R.py-R.cy;c.fillStyle=aCo(K,'#2e2452');c.beginPath();c.moveTo(-4.8,-5);c.lineTo(5.6,-4.4);c.quadraticCurveTo(6.8,3,4.6,h-2);c.lineTo(-4.4,h-2);c.closePath();c.fill();c.strokeStyle=aCo(K,'#dc2626');c.lineWidth=1.4;c.beginPath();for(let i=0;i<3;i++){c.moveTo(-4.6,i*4.4);c.lineTo(5.6,i*4.4+.4)}c.stroke();aDot(c,2.4,-2,1.5,aCo(K,'#fbbf24'))});
   const f=R.f<0?-1:1,l=R.leg,w=5*R.sc,y=R.py-1,u=(l[0].jx-R.px)*f*.6,v=l[1].on&&!l[1].stump?(l[1].jx-R.px)*f*.6:-3;for(const[x,q]of[[-w*.55,v],[w*.55,u]]){const X=R.px+f*x,Y=R.px+f*(x+q*.55);aPoly(c,aCo(K,'#3d3170'),X-3.4,y,X+3.4,y,Y+4.6,y+10.5,Y-4.6,y+10.5);aLn(c,Y-4.2,y+7.4,Y+4.2,y+7.4,aCo(K,'#dc2626'),1.4)}   // hip plates follow the knees
   atHip(c,R,()=>aLn(c,-w,-1.4,w,-1.8,aCo(K,'#fbbf24'),2.6))},
  arm(c,L,K,j,s){const f=K.f<0?-1:1;c.save();c.translate(L.rx,L.ry-1);c.scale(f,1);c.rotate(j?-.12:.12);aPoly(c,aCo(K,'#2e2452'),-4.2,-3.4,4.2,-3.4,5,6.4,-5,6.4);for(const q of[0,3.4])aLn(c,-4.5,q,4.5,q,aCo(K,'#dc2626'),1.2);c.restore()}},
 suneate:{leg(c,L,K,i,s){segCap(c,L,.12,.95,2.2*s,1.65*s,aCo(K,'#2e2452'));segBands(c,L,[.3,.6],2*s,aCo(K,'#fbbf24'),1);footCap(c,L,K,1.7*s,'#f8fafc')},arm(c,L,K,j,s){segCap(c,L,.2,.92,1.9*s,1.6*s,aCo(K,'#2e2452'));segBands(c,L,[.4,.7],1.8*s,aCo(K,'#fbbf24'),1)}},
 // --- Pirate
 tricorn:{hat:17,head(c,K,r){const d=aCo(K,'#1e3a5f'),g=aCo(K,'#fbbf24');c.fillStyle=d;c.beginPath();c.moveTo(-r*.95,-r*.55);c.quadraticCurveTo(-r*.8,-r*1.5,0,-r*1.5);c.quadraticCurveTo(r*.8,-r*1.5,r*.9,-r*.6);c.closePath();c.fill();
   c.beginPath();c.moveTo(-r*1.95,-r*.98);c.quadraticCurveTo(-r*.9,-r*1.15,-r*.2,-r*1.42);c.quadraticCurveTo(r*.7,-r*1.3,r*1.75,-r*.62);c.quadraticCurveTo(r*.6,-r*.32,0,-r*.34);c.quadraticCurveTo(-r*1.1,-r*.36,-r*1.95,-r*.98);c.closePath();c.fill();
   c.strokeStyle=g;c.lineWidth=1.8;c.beginPath();c.moveTo(-r*1.9,-r*.98);c.quadraticCurveTo(-r*.9,-r*1.15,-r*.2,-r*1.42);c.quadraticCurveTo(r*.7,-r*1.3,r*1.72,-r*.64);c.stroke();
   const w=aCo(K,'#f8fafc');aDot(c,r*.42,-r*.84,r*.24,w);aPoly(c,w,r*.3,-r*.72,r*.54,-r*.72,r*.5,-r*.5,r*.34,-r*.5);aDot(c,r*.34,-r*.86,r*.07,d);aDot(c,r*.52,-r*.86,r*.07,d)}},
 pirateBeard:{head(c,K,r){const s=Math.sin(K.t*2)*.6;c.fillStyle=aCo(K,'#7c2d12');c.beginPath();c.moveTo(-r*.35,r*.3);c.quadraticCurveTo(r*.4,r*.62,r*1.02,r*.28);c.quadraticCurveTo(r*1.2,r*.95,r*.95,r*1.35+s);c.lineTo(r*.72,r*1.15);c.lineTo(r*.5,r*1.75+s);c.lineTo(r*.25,r*1.2);c.lineTo(0,r*1.4+s);c.quadraticCurveTo(-r*.4,r*1,-r*.35,r*.3);c.closePath();c.fill();aLn(c,r*.42,r*.5,r*.95,r*.44,aCo(K,'#1c1917'),1.5)}},
 seaCoat:{body(c,R,K){atChest(c,R,()=>{const h=R.py-R.cy;c.fillStyle=aCo(K,'#1e3a5f');c.beginPath();c.moveTo(-6,-5.5);c.lineTo(.5,-5);c.lineTo(-.5,h);c.lineTo(-6.4,h+1);c.closePath();c.fill();aPoly(c,aCo(K,'#1e3a5f'),4.6,-4.5,7.4,-2,6.4,h,4.6,h);aLn(c,.5,-5,-.5,h,aCo(K,'#fbbf24'),1.4);for(let i=0;i<3;i++)aDot(c,-2,1+i*5,1.1,aCo(K,'#fbbf24'))});
   atHip(c,R,()=>{const w=4.2*R.sc;aLn(c,-w,-1.5,w,-1.7,aCo(K,'#451a03'),4.4);c.strokeStyle=aCo(K,'#fbbf24');c.lineWidth=1.7;c.strokeRect(w*.1,-4,4.8,4.6)})},
  arm(c,L,K,j,s){segCap(c,L,.5,.95,2.1*s,2.2*s,aCo(K,'#1e3a5f'));segBands(c,L,[.84],2.4*s,aCo(K,'#fbbf24'),1.7)}},
 seaBoots:{leg(c,L,K,i,s){segCap(c,L,.28,1,2*s,1.6*s,aCo(K,'#292524'));segBands(c,L,[.3],2.5*s,aCo(K,'#57534e'),2.8);footCap(c,L,K,1.75*s,'#292524')}},
 hookHand:{arm(c,L,K,j,s){if(j!==1)return;const x=L.ex,y=L.ey,a=Math.atan2(L.dy,L.dx),f=K.f<0?-1:1;c.save();c.translate(x,y);c.rotate(a);c.scale(1,f);aDot(c,1.6,0,3.9*Math.min(s,1.4),aCo(K,'#451a03'));c.strokeStyle=aCo(K,'#e2e8f0');c.lineWidth=2.5;c.beginPath();c.moveTo(4,0);c.lineTo(8,0);c.arc(8,-4.6,4.6,Math.PI*.5,-Math.PI*.75,true);c.stroke();c.restore()}},
 // --- Duelist
 cavalier:{hat:17,head(c,K,r){const b=aCo(K,'#7f1d1d'),s=Math.sin(K.t*2.2)*.8;c.strokeStyle=aCo(K,'#fef9c3');c.lineCap='round';c.lineWidth=4.2;c.beginPath();c.moveTo(-r*.1,-r*1.05);c.quadraticCurveTo(-r*1.3,-r*2.35,-r*2.5,-r*1.35+s);c.stroke();c.lineWidth=2.4;c.strokeStyle=aCo(K,'#facc15');c.beginPath();c.moveTo(-r*.1,-r*1.05);c.quadraticCurveTo(-r*1.2,-r*2.1,-r*2.7,-r*1+s);c.stroke();
   c.fillStyle=b;c.beginPath();c.moveTo(-r*.95,-r*.6);c.quadraticCurveTo(-r*.95,-r*1.65,-r*.1,-r*1.55);c.quadraticCurveTo(r*.75,-r*1.6,r*.85,-r*.62);c.closePath();c.fill();c.beginPath();c.moveTo(-r*2,-r*.95);c.quadraticCurveTo(-r*.7,-r*.35,r*.6,-r*.55);c.quadraticCurveTo(r*1.5,-r*.72,r*1.95,-r*.42);c.quadraticCurveTo(r*1.1,-r*.18,0,-r*.24);c.quadraticCurveTo(-r*1.3,-r*.28,-r*2,-r*.95);c.closePath();c.fill();
   aLn(c,-r*.92,-r*.72,r*.82,-r*.78,aCo(K,'#facc15'),2.2);c.strokeStyle=aCo(K,'@m');c.lineWidth=1.5;c.beginPath();c.moveTo(r*.88,r*.45);c.quadraticCurveTo(r*1.2,r*.35,r*1.35,r*.12);c.moveTo(r*.75,r*.9);c.lineTo(r*.95,r*1.35);c.stroke()}},
 ruff:{body(c,R,K){atChest(c,R,()=>{c.fillStyle=aCo(K,'#fef9c3');c.beginPath();for(let i=0;i<4;i++){c.moveTo(-3.6+i*2.6+2,-7);c.arc(-3.6+i*2.6,-7,2,0,6.2832)}c.fill();aLn(c,-3,1,3.6,8,aCo(K,'#7f1d1d'),1.8)});atHip(c,R,()=>aLn(c,-3.6,-1,3.6,-1.6,aCo(K,'#7f1d1d'),2.6))}},
 tallBoots:{leg(c,L,K,i,s){segCap(c,L,.18,1,2.1*s,1.6*s,aCo(K,'#451a03'));segBands(c,L,[.2],2.7*s,aCo(K,'#92400e'),2.6);footCap(c,L,K,1.7*s,'#451a03')},arm(c,L,K,j,s){segCap(c,L,.6,1,2*s,1.4*s,aCo(K,'#fef9c3'))}},
 // --- Ranger
 scoutHood:{hat:15,head(c,K,r){c.fillStyle=aCo(K,'@0');c.strokeStyle=aCo(K,'@m');c.lineWidth=1.8;c.beginPath();c.moveTo(r*1.22,-r*.78);c.quadraticCurveTo(r*.2,-r*1.55,-r*.6,-r*1.42);c.quadraticCurveTo(-r*1.2,-r*1.5,-r*1.75,-r*1.2);c.quadraticCurveTo(-r*1.3,-r*.7,-r*1.3,0);c.quadraticCurveTo(-r*1.3,r*.9,-r*.75,r*1.45);c.lineTo(r*.35,r*1.3);c.quadraticCurveTo(-r*.2,r*.7,-r*.12,-r*.1);c.quadraticCurveTo(r*.1,-r*.62,r*1.22,-r*.78);c.closePath();c.fill();c.stroke()}},
 quiver:{back(c,R,K){atChest(c,R,()=>{c.save();c.translate(-7,3);c.rotate(-.5);for(let i=0;i<4;i++){const x=-2.7+i*1.8,y=-15-(i%2)*3;aLn(c,x,-8,x,y,aCo(K,'#d6a26a'),1.2);aPoly(c,aCo(K,i%2?'#fef3c7':'#f87171'),x,y-3.6,x+2,y+1,x,y+3,x-2,y+1)}aLn(c,0,-7,0,10,aCo(K,'#78350f'),7.4);aLn(c,-3.4,-6,3.4,-6,aCo(K,'#d6a26a'),2);aLn(c,-3.2,6,3.2,6,aCo(K,'#451a03'),1.6);c.restore()})}},
 strap:{body(c,R,K){atChest(c,R,()=>{aLn(c,-3.5,-5,4.2,10,aCo(K,'#78350f'),2.4);aDot(c,1.2,3.6,1.7,aCo(K,'#fbbf24'))});atHip(c,R,()=>aLn(c,-3.4,-1,3.4,-1.4,aCo(K,'#78350f'),2.4))}},
 bracer:{arm(c,L,K,j,s){segCap(c,L,.3,.88,2*s,1.75*s,aCo(K,j?'@0':'#78350f'));if(!j)segBands(c,L,[.4,.6,.78],2*s,aCo(K,'#d6a26a'),1)},leg(c,L,K,i,s){segCap(c,L,.4,1,2*s,1.6*s,aCo(K,'#78350f'));footCap(c,L,K,1.7*s,'#78350f')}},
 // --- Mage
 wizardHat:{hat:33,head(c,K,r){const s=Math.sin(K.t*1.8)*1.6;c.fillStyle=aCo(K,'@0');c.strokeStyle=aCo(K,'@m');c.lineWidth=1.8;c.beginPath();c.moveTo(-r*1.12,-r*.5);c.quadraticCurveTo(-r*.85,-r*1.7,-r*.5,-r*2.35);c.quadraticCurveTo(-r*.55,-r*3.1,-r*1.7,-r*2.75+s);c.quadraticCurveTo(-r*.9,-r*3.75,r*.05,-r*3);c.quadraticCurveTo(r*.45,-r*2.2,r*1.05,-r*.55);c.closePath();c.fill();c.stroke();
   c.fillStyle=aCo(K,'@m');c.beginPath();c.moveTo(-r*2.05,-r*.12);c.quadraticCurveTo(-r*.6,-r*1.05,r*.6,-r*.82);c.quadraticCurveTo(r*1.5,-r*.72,r*2.05,-r*.35);c.quadraticCurveTo(r*.9,-r*.42,0,-r*.36);c.quadraticCurveTo(-r*1.1,-r*.3,-r*2.05,-r*.12);c.closePath();c.fill();
   c.strokeStyle=aCo(K,'#fbbf24');c.lineWidth=2.6;c.beginPath();c.moveTo(-r*.98,-r*.92);c.quadraticCurveTo(0,-r*1.22,r*.88,-r*1.02);c.stroke();star(c,r*.28,-r*1.12,3.4,aCo(K,'#fef08a'));aDot(c,-r*1.7,-r*2.7+s,1.9,aCo(K,'#fef08a'))}},
 robe:{body(c,R,K){const f=R.f||.01,L=R.leg,x0=R.px,y0=R.py-3,s=R.sc,kx=(L[0].jx+(L[1].on&&!L[1].stump?L[1].jx:L[0].jx))/2,ky=Math.max(L[0].jy,L[1].on&&!L[1].stump?L[1].jy:0);c.fillStyle=aCo(K,'@0');c.beginPath();c.moveTo(x0-f*4*s,y0);c.lineTo(x0+f*4*s,y0);c.quadraticCurveTo(kx+f*10,ky-2,kx+f*8+Math.sin(K.t*2)*1.5,ky+5);c.lineTo(kx+f*3,ky+2);c.lineTo(kx-f*1,ky+8);c.lineTo(kx-f*5,ky+3);c.lineTo(kx-f*10-Math.sin(K.t*2.3)*1.5,ky+7);c.quadraticCurveTo(kx-f*8,ky-4,x0-f*4*s,y0);c.closePath();c.fill();atHip(c,R,()=>aLn(c,-3.4,-2.5,3.4,-2.8,aCo(K,'#fbbf24'),2.2))},
  arm(c,L,K,j,s){const a=segPt(L,.25,1),b=segPt(L,.86,1),nx=-(L.ey-L.jy),ny=L.ex-L.jx,d=Math.hypot(nx,ny)||1,u=ny<0?-1:1,px=nx/d*u,py=ny/d*u;aPoly(c,aCo(K,'@0'),a[0]-px*2,a[1]-py*2,b[0]-px*2,b[1]-py*2,b[0]+px*6.5,b[1]+py*6.5,a[0]+px*2,a[1]+py*2)}},   // wide sleeves
 spellbook:{back(c,R,K){const f=R.f||.01,x=R.cx-f*23,y=R.cy+7+Math.sin(K.t*1.7)*3;c.save();c.translate(x,y);c.scale(f<0?-1:1,1);c.rotate(-.18+Math.sin(K.t*1.1)*.08);aGlow(c,0,-2,15,'#c084fc',.55);aPoly(c,aCo(K,'#6b21a8'),-10,-5,0,-2,10,-5,10,6,0,9,-10,6);aPoly(c,aCo(K,'#faf5ff'),-8.6,-6,0,-3,0,6.5,-8.6,3.8);aPoly(c,aCo(K,'#e9d5ff'),8.6,-6,0,-3,0,6.5,8.6,3.8);
   c.strokeStyle=aCo(K,'#a855f7');c.lineWidth=1;c.beginPath();for(let i=0;i<3;i++){c.moveTo(-7,-3.2+i*2.7);c.lineTo(-2,-1.4+i*2.7);c.moveTo(7,-3.2+i*2.7);c.lineTo(2,-1.4+i*2.7)}c.stroke();c.restore()}},
 runes:{front(c,R,K){const q=Math.max(K.iw,K.aw);if(q<.04||K.sport)return;const a0=c.globalAlpha;c.save();c.globalCompositeOperation='lighter';c.strokeStyle='#d8b4fe';c.lineWidth=1.2;for(let j=0;j<2;j++){const A=R.arm[j];if(!A.on||A.stump)continue;const x=A.ex+A.dx*4,y=A.ey+A.dy*4,r=(j?6.5:8.5)*(1+.35*K.aw),w=K.t*(j?-1.7:1.4);c.globalAlpha=a0*q*(.6+.25*Math.sin(K.t*4+j));c.beginPath();c.ellipse(x,y,r*.62,r,0,0,6.2832);c.moveTo(x+r*.4,y);c.ellipse(x,y,r*.4,r*.65,0,0,6.2832);
   for(let i=0;i<3;i++){const u=w+i*2.094,v=w+(i+1)*2.094;c.moveTo(x+Math.cos(u)*r*.62,y+Math.sin(u)*r);c.lineTo(x+Math.cos(v)*r*.62,y+Math.sin(v)*r)}c.stroke()}c.restore()}},
 // --- Pyro
 gasMask:{hat:11,head(c,K,r){aDot(c,0,0,r*1.04,aCo(K,'#292524'));c.fillStyle=aCo(K,'@m');c.beginPath();c.arc(0,0,r*1.04,Math.PI*.95,Math.PI*1.75);c.lineTo(-r*.1,-r*.3);c.closePath();c.fill();aLn(c,-r,-r*.05,r*.4,-r*.15,aCo(K,'#57534e'),2.2);aLn(c,-r*.75,r*.68,r*.3,r*.42,aCo(K,'#57534e'),1.8);
   aPoly(c,aCo(K,'#44403c'),r*.35,r*.1,r*1.15,r*.2,r*1.4,r*.75,r*.95,r*1.15,r*.3,r*.9);for(const[x,y,k]of[[r*.28,r*1.02,1],[r*1.38,r*.92,0]]){aDot(c,x,y,r*.47,aCo(K,'#78716c'));aDot(c,x,y,r*.32,aCo(K,'#1c1917'));aDot(c,x,y,r*.2,aCo(K,'#fb923c'));aGlow(c,x,y,r*.6,'#f97316',.6+.5*K.aw)}}},
 fuelTanks:{back(c,R,K){atChest(c,R,()=>{for(let i=0;i<2;i++){const x=-13+i*6.8,y=i?-1:1.5,h=Math.sin(K.t*13+i*2.3),l=9+h*2.4+5*K.aw;c.save();c.translate(x,y);c.rotate(-.12);aLn(c,0,-6,0,9,aCo(K,i?'#dc2626':'#991b1b'),6.6);aLn(c,-3.2,1,3.2,1,aCo(K,'#fbbf24'),1.7);aLn(c,0,-10,0,-7,aCo(K,'#a8a29e'),3.4);
   c.fillStyle='#fb923c';c.beginPath();c.moveTo(-3,-11);c.quadraticCurveTo(-3.2+h,-11-l*.6,h*1.6,-11-l*1.35);c.quadraticCurveTo(3.4+h,-11-l*.5,3,-11);c.fill();c.fillStyle='#fef08a';c.beginPath();c.moveTo(-1.5,-11);c.quadraticCurveTo(h*.6,-11-l*.5,h,-11-l*.7);c.quadraticCurveTo(1.6,-11-l*.4,1.5,-11);c.fill();c.restore()}aLn(c,-8,10,2,12,aCo(K,'#57534e'),2)})}},
 fireGauntlet:{arm(c,L,K,j,s){if(j){segBands(c,L,[.7,.85],1.6*s,aCo(K,'#57534e'),1.5);return}segCap(c,L,.08,.98,3*s,2.7*s,aCo(K,'#44403c'));segBands(c,L,[.25,.5,.75],2.9*s,aCo(K,'#fb923c'),1.3);aDot(c,L.ex,L.ey,3.2*s,aCo(K,'#57534e'))},   // one oversized heat-proof glove
  leg(c,L,K,i,s){segCap(c,L,.5,1,2*s,1.8*s,aCo(K,'#292524'));footCap(c,L,K,2*s,'#292524')},body(c,R,K){atChest(c,R,()=>{aLn(c,-4,-3,3.6,8,aCo(K,'#57534e'),2.2);aLn(c,-4,6,4,5,aCo(K,'#57534e'),1.8)})}},
 // --- Engineer
 weldHelm:{hat:20,head(c,K,r){const hw=HFIT[K.head]?HFIT[K.head][0]:1;aLn(c,-r*hsec(K.head,-.35)/hw,-r*.35,r*hsec(K.head,-.68)/hw,-r*.68,aCo(K,'#f59e0b'),3);c.save();c.translate(-r*.05,-r*.5);c.rotate(-.62);c.fillStyle=aCo(K,'#475569');c.beginPath();c.moveTo(-r*.75,-r*.15);c.lineTo(-r*.6,-r*1.15);c.quadraticCurveTo(r*.5,-r*1.5,r*1.3,-r*1.05);c.lineTo(r*1.35,-r*.2);c.quadraticCurveTo(r*.3,-r*.42,-r*.75,-r*.15);c.closePath();c.fill();aPoly(c,aCo(K,'#0b1020'),r*.35,-r*1.08,r*1.08,-r*.98,r*1.1,-r*.5,r*.35,-r*.6);aPoly(c,aCo(K,'#22d3ee'),r*.48,-r*.98,r*.7,-r*.95,r*.55,-r*.68,r*.46,-r*.7);c.restore();aDot(c,-r*.28,-r*.35,r*.3,aCo(K,'#f59e0b'));aDot(c,-r*.28,-r*.35,r*.13,aCo(K,'#1e293b'));
   c.strokeStyle=aCo(K,'@m');c.lineWidth=1.6;c.beginPath();c.moveTo(r*.45,r*.55);c.lineTo(r*.88,r*.48);c.stroke()}},
 toolPack:{back(c,R,K){atChest(c,R,()=>{c.strokeStyle=aCo(K,'#cbd5e1');c.lineWidth=1.3;c.beginPath();c.moveTo(-13,-6);c.lineTo(-16,-23);c.moveTo(-8,-6);c.lineTo(-8.5,-17);c.stroke();const b=Math.sin(K.t*6)>0;aDot(c,-16,-23.5,2,b?'#f87171':aCo(K,'#7f1d1d'));if(b)aGlow(c,-16,-23.5,6,'#f87171',.9);aDot(c,-8.5,-17.5,1.7,aCo(K,'#fbbf24'));
   c.fillStyle=aCo(K,'#475569');c.beginPath();c.rect(-17,-7,13,20);c.fill();aLn(c,-17,-1,-4,-1,aCo(K,'#f59e0b'),2.2);aLn(c,-14,4,-7,4,aCo(K,'#94a3b8'),1.6);aLn(c,-14,8,-7,8,aCo(K,'#94a3b8'),1.6);aLn(c,-18.5,-4,-18.5,8,aCo(K,'#94a3b8'),2.6)})}},
 harness:{body(c,R,K){atChest(c,R,()=>{aLn(c,-3.6,-5,-2.6,13,aCo(K,'#78350f'),2.2);aLn(c,3.6,-4,2.6,13,aCo(K,'#78350f'),2.2);aLn(c,-4,3,4.4,3,aCo(K,'#78350f'),2);aDot(c,3.4,3,2,aCo(K,'#fbbf24'))})},arm(c,L,K,j,s){segCap(c,L,.55,1,1.9*s,1.75*s,aCo(K,'#92400e'))}},
 toolBelt:{body(c,R,K){atHip(c,R,()=>{const w=4.2*R.sc;aLn(c,-w,-1,w,-1.4,aCo(K,'#78350f'),4);c.fillStyle=aCo(K,'#92400e');c.fillRect(-w-1,0,5,6.5);c.fillRect(w-4,0,5,6);aLn(c,-w+1,-3.5,-w+1,1,aCo(K,'#cbd5e1'),1.5);aLn(c,-w+3,-4.5,-w+3,1,aCo(K,'#f87171'),1.5)})}},
 workBoots:{leg(c,L,K,i,s){segCap(c,L,.55,1,2.1*s,1.9*s,aCo(K,'#92400e'));footCap(c,L,K,2.2*s,'#92400e')}},
 // --- Monk
 monkHead:{head(c,K,r){aDot(c,0,0,r*1.02,aCo(K,'@m'));c.fillStyle=aCo(K,'@7');c.beginPath();c.arc(r*.1,-r*.25,r*.62,Math.PI*1.05,Math.PI*1.8);c.lineTo(r*.1,-r*.25);c.fill();for(let i=0;i<3;i++)aDot(c,r*(.18+i*.23),-r*(.78-i*.12),1.05,aCo(K,'#7c2d12'));c.strokeStyle=aCo(K,'@5');c.lineWidth=1.5;c.beginPath();c.arc(-r*.25,r*.08,r*.24,-1.9,1.9);c.stroke();c.beginPath();c.moveTo(r*.45,r*.55);c.quadraticCurveTo(r*.68,r*.62,r*.88,r*.45);c.stroke();aLn(c,-r*.97,-r*.3,-r*.97,-r*.32,aCo(K,'#fbbf24'),2)}},
 prayerBeads:{body(c,R,K){atChest(c,R,()=>{for(let i=0;i<11;i++){const a=i/11*6.2832+K.t*.25,x=1+Math.cos(a)*8.6,y=0+Math.sin(a)*6.8+Math.sin(K.t*2+i)*.6;aDot(c,x,y,i%4?2.05:2.8,aCo(K,i%4?'#b45309':'#fbbf24'))}})}},
 robeSash:{body(c,R,K){atChest(c,R,()=>{c.fillStyle=aCo(K,'#f59e0b');c.beginPath();c.moveTo(-4.6,-4.5);c.lineTo(-.5,-5);c.lineTo(5.2,10);c.lineTo(4,15);c.lineTo(-3.6,15);c.closePath();c.fill()});atHip(c,R,()=>{aLn(c,-4.4,-1,4.4,-1.4,aCo(K,'#dc2626'),4.4);aDot(c,-4,0,2.4,aCo(K,'#991b1b'))})}},
 ankleWraps:{leg(c,L,K,i,s){segBands(c,L,[.45,.58,.71,.84,.95],1.85*s,aCo(K,'#fef3c7'),1.5)},arm(c,L,K,j,s){segBands(c,L,[.45,.6,.75,.9],1.8*s,aCo(K,'#fef3c7'),1.4)}},
 chiAura:{front(c,R,K){const a0=c.globalAlpha,o=c.globalCompositeOperation;c.globalCompositeOperation='lighter';for(let j=0;j<2;j++){const A=R.arm[j];if(!A.on||A.stump)continue;for(let i=0;i<4;i++){const q=i/3,u=.5+.5*Math.sin(K.t*5-i*1.1+j);c.globalAlpha=a0*(.12+.1*u)*(1+.9*K.aw);c.fillStyle=i%2?'#fde047':'#f9a8d4';c.beginPath();c.arc(lerp(A.jx,A.ex+A.dx*4,q),lerp(A.jy,A.ey+A.dy*4,q),4.2+2.6*u+3*K.aw*q,0,6.2832);c.fill()}}c.globalAlpha=a0;c.globalCompositeOperation=o}},
 // --- Shadow
 smoke:{back(c,R,K){const a0=c.globalAlpha,f=R.f||.01;for(let i=0;i<14;i++){const L=i<8?R.leg[i%2]:R.arm[i%2];if(!L.on||L.stump)continue;const q=(K.t*.75+i*.137)%1,x=(i<8?L.ex:L.jx)-f*(3+q*17)+Math.sin(K.t*3+i*2)*2,y=(i<8?L.ey-1:L.jy)-q*(i<8?9:13);c.globalAlpha=a0*.34*(1-q);c.fillStyle=i%3?'#4c1d95':'#1e1b4b';c.beginPath();c.arc(x,y,2.6+q*5.4,0,6.2832);c.fill()}
   for(const d of[-1,1]){c.globalAlpha=a0*.22;c.save();c.translate(d*(2+Math.sin(K.t*6+d)),Math.sin(K.t*4+d)*1.2);c.fillStyle='#7c3aed';c.beginPath();rigLeg(c,R.leg[0],f,R.sc,K.art.P);rigLeg(c,R.leg[1],f,R.sc,K.art.P);rigBody(c,R,K.art.P);c.fill();c.restore()}c.globalAlpha=a0},
  leg(c,L,K,i,s){segCap(c,L,.4,1,1.8*s,1.5*s,aCo(K,'#312e81'))},arm(c,L,K,j,s){segCap(c,L,.4,.95,1.7*s,1.4*s,aCo(K,'#312e81'))}},
 spikeHair:{hat:16,head(c,K,r){c.fillStyle=aCo(K,'#312e81');c.beginPath();c.moveTo(r*.95,-r*.5);for(let i=0;i<6;i++){const a=-.75-i*.48,s=Math.sin(K.t*3.2+i*1.3)*.09,l=r*(1.5+.45*((i*3)%4)/3+(i==4?.3:0));c.lineTo(Math.cos(a-.36+s)*l,Math.sin(a-.36+s)*l);c.lineTo(Math.cos(a-.5)*r*.98,Math.sin(a-.5)*r*.98)}c.lineTo(-r*.95,r*.45);c.lineTo(-r*.15,-r*.3);c.closePath();c.fill()}},
 ragScarf:{head(c,K,r){c.fillStyle=aCo(K,'#1e1b4b');c.strokeStyle=aCo(K,'@m');c.lineWidth=1.2;c.beginPath();c.moveTo(-r*1.15,r*.05);c.quadraticCurveTo(0,r*.42,r*1.16,r*.14);c.quadraticCurveTo(r*1.3,r*.85,r*.6,r*1.4);c.quadraticCurveTo(-r*.5,r*1.75,-r*1.25,r*1.05);c.closePath();c.fill();c.stroke();c.beginPath();c.moveTo(-r*.9,r*.6);c.quadraticCurveTo(0,r*.9,r*1,r*.6);c.stroke()}},
 // --- Workshop bodies
 floatRings:{back(c,R,K){const a0=c.globalAlpha;c.strokeStyle=K.flash?'#fff':K.col;for(let i=0;i<3;i++){const q=(K.t*.6+i/3)%1;c.globalAlpha=a0*(1-q)*.6;c.lineWidth=1.8*(1-q)+.4;c.beginPath();c.ellipse(R.px,Math.max(R.leg[0].ey,R.py+20)+4+q*8,7+q*11,2+q*2.6,0,0,6.2832);c.stroke()}c.globalAlpha=a0}}};
function star(c,x,y,r,col){c.fillStyle=col;c.beginPath();for(let i=0;i<10;i++){const a=-1.5708+i*.62832,q=i%2?r*.45:r;c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}c.closePath();c.fill()}
function footCap(c,L,K,r,col){const f=K.f<0?-1:1,p=L.pf,dx=f*Math.cos(p),dy=Math.sin(p);c.fillStyle=aCo(K,col);c.beginPath();rCap(c,L.ex-dx*2.2,L.ey-dy*2.2,r,L.ex+dx*5.4,L.ey+dy*5.4+.3,r*.92);const q=p-L.tb;rCap(c,L.ex+dx*5.4,L.ey+dy*5.4+.3,r*.92,L.ex+dx*5.4+f*Math.cos(q)*3.2,L.ey+dy*5.4+Math.sin(q)*3.2+.3,r*.75);c.fill()}

/* ===== WEAPONS: hand at (0,0), +x = along the weapon, +y = its lower side when it points forward ===== */
const WEAPON={
 dagger(c,K){if(K.aw<.05&&!K.show)return;const a=c.globalAlpha;c.globalAlpha=a*Math.min(1,K.show?1:K.aw*2);aLn(c,-4,0,3,0,aCo(K,'#7f1d1d'),2.8);aLn(c,3.4,-3,3.4,3,aCo(K,'#fbbf24'),1.8);const l=K.len||20;c.fillStyle=aCo(K,'#e0f2fe');c.beginPath();c.moveTo(4,-1.9);c.quadraticCurveTo(l*.7,-3.4,l+3,-l*.22);c.quadraticCurveTo(l*.7,2.4,4,1.9);c.closePath();c.fill();c.globalAlpha=a},
 kunai(c,K){aLn(c,-4,0,4,0,aCo(K,'#312e81'),2.6);c.strokeStyle=aCo(K,'#a5b4fc');c.lineWidth=1.4;c.beginPath();c.arc(-6.2,0,2.1,0,6.2832);c.stroke();aPoly(c,aCo(K,'#c7d2fe'),4,0,8,-3.3,18,0,8,3.3);aLn(c,5,0,15,0,aCo(K,'#818cf8'),1)},
 hammer(c,K){aLn(c,-11,0,34,0,aCo(K,'#78350f'),4);aLn(c,-8,0,6,0,aCo(K,'#1c1917'),5);aDot(c,-11.5,0,3.2,aCo(K,'#94a3b8'));c.fillStyle=aCo(K,'#94a3b8');c.fillRect(30,-15,15,30);c.fillStyle=aCo(K,'#64748b');c.fillRect(30,3,15,12);c.fillStyle=aCo(K,'@m');c.fillRect(30,-4,15,8);c.fillStyle=aCo(K,'#cbd5e1');c.fillRect(28.5,-17,18,5);c.fillRect(28.5,12,18,5);for(const y of[-9,9])aDot(c,37.5,y,1.5,aCo(K,'#1e293b'))},
 scythe(c,K){c.strokeStyle=aCo(K,'#57534e');c.lineWidth=3.2;c.beginPath();c.moveTo(-32,2);c.quadraticCurveTo(8,-4,50,1);c.stroke();for(const x of[-14,4])aLn(c,x,-2.4,x+2,2.4,aCo(K,'#e2e8f0'),2.2);
  c.fillStyle=aCo(K,'#e2e8f0');c.beginPath();c.moveTo(45,-4);c.quadraticCurveTo(66,4,58,27);c.quadraticCurveTo(54,37,42,44);c.quadraticCurveTo(52,30,50,20);c.quadraticCurveTo(48,9,44,4);c.closePath();c.fill();c.strokeStyle=aCo(K,'#ffffff');c.lineWidth=1.1;c.beginPath();c.moveTo(56,6);c.quadraticCurveTo(63,20,48,38);c.stroke();aPoly(c,aCo(K,'#94a3b8'),43,-3,50,-12,52,-1);aDot(c,47,0,3,aCo(K,'#475569'))},
 spear(c,K){aLn(c,-24,0,55,0,aCo(K,'#e2e8f0'),2.9);aLn(c,-5,0,9,0,aCo(K,'#0f766e'),3.9);aDot(c,-24.5,0,2.6,aCo(K,'#fbbf24'));aPoly(c,aCo(K,'#fbbf24'),51,0,55,-6,59,0,55,6);aPoly(c,aCo(K,'#fef9c3'),55,-3.6,71,0,55,3.6,58,0);aGlow(c,63,0,9+5*K.aw,'#5eead4',.8+.5*K.aw)},
 bow(c,K){const p=K.pull*11;c.strokeStyle=aCo(K,'#92400e');c.lineWidth=3.2;c.beginPath();c.moveTo(-5,-26);c.quadraticCurveTo(1,-24,2.5,-16);c.quadraticCurveTo(7,-8,1,0);c.quadraticCurveTo(7,8,2.5,16);c.quadraticCurveTo(1,24,-5,26);c.stroke();c.strokeStyle=aCo(K,'@m');c.lineWidth=1.3;c.beginPath();c.moveTo(2.8,-15);c.quadraticCurveTo(6.4,-8,1.6,0);c.quadraticCurveTo(6.4,8,2.8,15);c.stroke();aLn(c,1,-4,1,4,aCo(K,'#451a03'),4.6);
  c.strokeStyle=aCo(K,'#f1f5f9');c.lineWidth=1;c.beginPath();c.moveTo(-5,-26);c.lineTo(-6-p,0);c.lineTo(-5,26);c.stroke();if(K.pull>.15){aLn(c,-6-p,0,16,0,aCo(K,'#d6a26a'),1.6);aPoly(c,aCo(K,'#e2e8f0'),22,0,14,-3,14,3)}},
 staff(c,K){c.strokeStyle=aCo(K,'#7c4a21');c.lineWidth=3;c.beginPath();c.moveTo(-32,1);c.quadraticCurveTo(6,-3,44,0);c.stroke();c.strokeStyle=aCo(K,'#fbbf24');c.lineWidth=2;c.beginPath();c.moveTo(43,0);c.quadraticCurveTo(46,-9,56,-7);c.moveTo(43,0);c.quadraticCurveTo(46,9,56,7);c.stroke();const o=K.orb;aGlow(c,54,0,11+13*o,'#c084fc',.9+.6*o);aPoly(c,aCo(K,'#e9d5ff'),47-o,0,54,-5-3*o,62+3*o,0,54,5+3*o);aPoly(c,aCo(K,'#c084fc'),47-o,0,54,5+3*o,62+3*o,0,55,1.5)},
 rapier(c,K){aLn(c,-7,0,2,0,aCo(K,'#451a03'),2.6);aDot(c,-7.5,0,2.1,aCo(K,'#fbbf24'));c.strokeStyle=aCo(K,'#fbbf24');c.lineWidth=1.5;c.beginPath();c.arc(1.5,0,4.6,-2.2,2.2);c.moveTo(-6,1);c.quadraticCurveTo(-1,8,4,3);c.moveTo(2.5,-6);c.quadraticCurveTo(5,-1,2.5,6);c.stroke();aPoly(c,aCo(K,'#fef9c3'),4,-1.4,46,0,4,1.4);if(K.aw>.1)aGlow(c,45,0,5,'#fde047',K.aw)},
 wrench(c,K){aLn(c,-6,0,22,0,aCo(K,'#64748b'),4.4);aLn(c,-6,0,6,0,aCo(K,'#dc2626'),5.2);aLn(c,9,-4,20,-4,aCo(K,'#f59e0b'),3);aDot(c,21,-4,2,aCo(K,'#cbd5e1'));c.strokeStyle=aCo(K,'#cbd5e1');c.lineWidth=5;c.lineCap='butt';c.beginPath();c.arc(29,0,7,.62,5.66);c.stroke();c.lineCap='round';aDot(c,22.5,0,2,aCo(K,'#1e293b'))},
 torch(c,K){aLn(c,-8,2,-3,8,aCo(K,'#44403c'),3.4);aLn(c,-6,0,15,0,aCo(K,'#78716c'),6);aLn(c,2,0,9,0,aCo(K,'#dc2626'),6.4);aLn(c,15,0,24,0,aCo(K,'#44403c'),4.2);aLn(c,23,-3.6,23,3.6,aCo(K,'#a8a29e'),2.4);aLn(c,8,5,21,3.6,aCo(K,'#57534e'),1.7);const h=Math.sin(K.t*17),l=5+h*1.2+9*K.aw;aPoly(c,'#fb923c',24,-2.4,24+l*1.6,h,24,2.4);aPoly(c,'#fef08a',24,-1.2,24+l*.9,h*.5,24,1.2);aGlow(c,27,0,7+8*K.aw,'#f97316',.8);
  if(K.fire>0){const o=c.globalCompositeOperation,a=c.globalAlpha;c.globalCompositeOperation='lighter';for(let i=0;i<8;i++){const k=i/7,x=24+(6+54*K.fire)*k,w=R0((2.5+9*K.fire*k)*(1+.25*Math.sin(K.t*40+i*1.7)));c.globalAlpha=a*(1-k*.75)*.8;c.fillStyle=k<.3?'#fff7cc':k<.6?'#fdba74':'#f43f5e';c.beginPath();c.arc(x,Math.sin(K.t*31+i)*2.5*k,w,0,6.2832);c.fill()}c.globalAlpha=a;c.globalCompositeOperation=o}},
 katana(c,K){aLn(c,-10,.4,5,0,aCo(K,'#1f1a38'),3.2);c.strokeStyle=aCo(K,'#fbbf24');c.lineWidth=1;c.beginPath();for(const x of[-8,-5,-2,1]){c.moveTo(x-1,-1.4);c.lineTo(x+1,1.6)}c.stroke();aLn(c,5.6,-3.6,5.6,3.6,aCo(K,'#fbbf24'),2.3);
  c.fillStyle=aCo(K,'#f1f5f9');c.beginPath();c.moveTo(6.5,1.8);c.quadraticCurveTo(30,3,50,-5.2);c.quadraticCurveTo(30,-1.4,6.5,-1.8);c.closePath();c.fill();aLn(c,8,.9,38,-.6,aCo(K,'#94a3b8'),.8);if(K.aw>.1)aGlow(c,46,-3,7,'#f5d0fe',K.aw)},
 cutlass(c,K){aLn(c,-7,0,3,0,aCo(K,'#451a03'),3.4);c.strokeStyle=aCo(K,'#fbbf24');c.lineWidth=2;c.beginPath();c.moveTo(-7,1);c.quadraticCurveTo(-3,9,5,4);c.moveTo(4,-4);c.lineTo(4,5);c.stroke();c.fillStyle=aCo(K,'#cbd5e1');c.beginPath();c.moveTo(5,2.6);c.quadraticCurveTo(24,7,39,-6);c.quadraticCurveTo(33,-5.5,29,-3.6);c.quadraticCurveTo(18,-1,5,-2.4);c.closePath();c.fill();aLn(c,8,1.8,24,1.9,aCo(K,'#f8fafc'),1)},
 doodle(c){const D=DOODLE;if(!D)return;const s=DOODLE_INFO[D.type][2]/D.len;c.save();c.scale(s,s);c.rotate(-D.ang);c.shadowColor=D.col||'#e5e7eb';c.shadowBlur=6;c.drawImage(D.img,-D.gx,-D.gy);c.restore()}};
const WTIP={dagger:23,hammer:38,scythe:50,spear:69,staff:54,rapier:46,wrench:32,torch:24,kunai:18,bow:4,katana:49,cutlass:38};
function drawWeapon(c,K,x,y,a){c.save();c.translate(x,y);c.scale(K.f||.01,1);c.rotate(a);if(K.gr)c.translate(-K.gr,0);c.lineCap=c.lineJoin='round';WEAPON[K.wk](c,K);c.restore()}

/* ===== EYES (head space): foc = narrows on attacks, wide = opens when hit, flare = Ultimate lens flare ===== */
const EYE={
 visor(c,r,R,o,w){c.beginPath();c.ellipse(r*(.46+.06*R.foc),-r*.12,Math.max(.7,r*(.34+.1*R.foc+.12*w)),Math.max(.7,r*(.17*(1-.55*R.foc)+.2*w)),0,0,6.2832);c.fill()},
 slit(c,r,R,o,w){const h=r*(.13+.22*w-.03*R.foc);c.beginPath();c.moveTo(r*.12,-r*.12);c.lineTo(r*1,-r*.3-h*.5);c.lineTo(r*.98,-r*.2+h*.8);c.lineTo(r*.3,h-r*.08);c.closePath();c.fill()},
 rect(c,r,R,o,w){c.save();c.translate(r*.42,-r*.2);c.rotate(.3+.12*R.foc);c.beginPath();const h=r*(.26+.25*w-.06*R.foc);c.rect(-r*.32,-h/2,r*.82,h);c.fill();c.restore()},
 socket(c,r,R,K,w){const a0=c.globalAlpha;for(let i=0;i<5;i++){const q=(K.t*.9+i*.2)%1;c.globalAlpha=a0*(1-q)*.6;c.beginPath();c.arc(r*.4-q*r*1.8,-r*.18-q*r*.9+Math.sin(K.t*5+i*2)*1.4,Math.max(.4,r*.17*(1-q*.6)),0,6.2832);c.fill()}c.globalAlpha=a0;for(const x of[.26,.74]){c.beginPath();c.ellipse(r*x,-r*.14,r*(.17+.08*w),r*(.25+.14*w-.07*R.foc),.25,0,6.2832);c.fill()}},
 flare(c,r,R,K,w){c.beginPath();c.ellipse(r*.55,-r*.02,r*(.4+.08*R.foc),r*(.15+.2*w),0,0,6.2832);c.fill();const q=.75+.25*Math.sin(K.t*3),a0=c.globalAlpha;c.globalAlpha=a0*.75*q;c.beginPath();c.moveTo(r*(-.1-.5*R.foc),-r*.02);c.lineTo(r*.6,-r*.13);c.lineTo(r*(1.7+.7*R.foc),-r*.02);c.lineTo(r*.6,r*.09);c.closePath();c.fill();c.globalAlpha=a0},
 furnace(c,r,R,K,w){const q=r*1.12,u=.85+.15*Math.sin(K.t*11);c.globalAlpha*=u;c.beginPath();c.rect(-q*.2,-q*(.33+.04*w),q*1.2,q*(.21+.08*w));c.fill();c.globalAlpha/=u;c.shadowBlur=0;c.fillStyle='#fef9c3';c.beginPath();c.rect(q*.25,-q*.28,q*.6,q*.1);c.fill();c.strokeStyle=aCo(K,'#334155');c.lineWidth=1.9;c.beginPath();for(let i=0;i<4;i++){const x=q*(.02+i*.29);c.moveTo(x,-q*.44);c.lineTo(x,0)}c.stroke()},
 dot(c,r,R,o,w){const k=.15+.09*R.foc+.08*w+.04*o.aw;for(const x of[.3,.76]){c.beginPath();c.arc(r*x,-r*.07,r*k,0,6.2832);c.fill()}},
 monocle(c,r,R,K,w){aDot(c,r*.86,-r*.08,Math.max(.8,r*.1),c.fillStyle);c.strokeStyle=aCo(K,'#fbbf24');c.lineWidth=1.7;c.beginPath();c.arc(r*.42,-r*.02,r*(.31+.06*w),0,6.2832);c.stroke();c.globalAlpha*=.75;c.beginPath();c.arc(r*.42,-r*.02,r*.23,0,6.2832);c.fill();c.globalAlpha/=.75;c.shadowBlur=0;c.lineWidth=.9;c.beginPath();c.moveTo(r*.3,r*.26);c.quadraticCurveTo(r*.05,r*.8,-r*.4,r*.75);c.stroke();const g=Math.max(0,Math.sin(K.t*1.7))**12+R.foc;if(g>.05){c.strokeStyle='#fffbe0';c.lineWidth=1.3;const l=r*.75*Math.min(1,g);c.beginPath();c.moveTo(r*.42-l,-r*.1);c.lineTo(r*.42+l,-r*.1);c.moveTo(r*.42,-r*.1-l);c.lineTo(r*.42,-r*.1+l);c.stroke()}},
 crosshair(c,r,R,K,w){const x=r*.5,y=-r*.12,q=r*(.29+.1*w-.05*R.foc);c.strokeStyle=c.fillStyle;c.lineWidth=1.3;c.beginPath();c.arc(x,y,q,0,6.2832);for(let i=0;i<4;i++){const a=i*1.5708+R.foc*.785;c.moveTo(x+Math.cos(a)*q*.6,y+Math.sin(a)*q*.6);c.lineTo(x+Math.cos(a)*q*1.65,y+Math.sin(a)*q*1.65)}c.stroke();aDot(c,x,y,r*.1,'#ffffff')},
 dual_dot(c,r,R,K,w){const a0=c.globalAlpha;for(let i=4;i>=0;i--){c.globalAlpha=a0*(i?.32-.06*i:1);for(const x of[.24,.72]){c.beginPath();c.arc(r*x-i*r*.24,-r*.02+Math.sin(K.t*3-i*.7)*i*.45,r*(.17+.07*w+.05*R.foc)*(1-i*.13),0,6.2832);c.fill()}}c.globalAlpha=a0},
 goggle(c,r,R,K,w){const k=K.aw,e=c.fillStyle;for(const x of[.14,.8]){c.shadowBlur=0;aDot(c,r*x,-r*.16,r*.37,aCo(K,'#a8a29e'));c.shadowBlur=8+14*k;aDot(c,r*x,-r*.16,r*(.27+.03*w),k>.4?'#fef9c3':e);c.shadowBlur=0;aDot(c,r*(x+.04),-r*.1,r*.13,k>.4?'#ffffff':'#f97316')}},
 lens(c,r,R,K,w){const e=c.fillStyle;aDot(c,r*.55,-r*.05,r*.42,aCo(K,'#334155'));c.fillStyle=e;c.beginPath();c.arc(r*.55,-r*.05,r*(.3+.05*w),0,6.2832);c.fill();c.shadowBlur=0;aDot(c,r*.55,-r*.05,r*(.14-.05*R.foc),'#083344');aDot(c,r*.44,-r*.16,r*.07,'#ffffff');aDot(c,r*.02,-r*.02,Math.max(.8,r*.1),Math.sin(K.t*5)>-.4?'#f87171':'#7f1d1d')},
 closed(c,r,R,K,w){const o=Math.max(R.foc,w,R.flare);if(o<.3){c.strokeStyle=c.fillStyle;c.lineWidth=1.7;c.beginPath();for(const x of[.28,.76]){c.moveTo(r*(x-.17),-r*.1);c.quadraticCurveTo(r*x,r*.1,r*(x+.17),-r*.1)}c.stroke()}else for(const x of[.28,.76]){c.beginPath();c.ellipse(r*x,-r*.06,r*.19,r*.17*o,0,0,6.2832);c.fill()}},
 patch(c,r,R,K,w){c.beginPath();c.ellipse(r*.78,-r*.06,r*(.17+.06*w),r*(.2+.1*w-.05*R.foc),0,0,6.2832);c.fill();c.shadowBlur=0;const d=aCo(K,'#0b1020');aLn(c,-r*.95,-r*.2,r*.95,-r*.36,d,1.6);aPoly(c,d,-r*.02,-r*.32,r*.52,-r*.36,r*.5,r*.02,r*.24,r*.22,0,r*.02)},
 cat(c,r,R,K,w){c.translate(r*.05,r*.03);c.scale(1.22,1.45);for(const x of[.2,.72]){c.beginPath();c.moveTo(r*(x-.2),-r*.32);c.quadraticCurveTo(r*(x+.12),-r*(.42+.15*w),r*(x+.27),-r*.02);c.quadraticCurveTo(r*(x+.02),r*(.08+.12*w),r*(x-.2),-r*.32);c.fill()}c.shadowBlur=0;c.fillStyle='#14001f';for(const x of[.23,.75]){c.beginPath();c.ellipse(r*x,-r*.17,r*.035+r*.05*w,r*.12,.1,0,6.2832);c.fill()}}};
function drawEyes(c,R,K,r){const E=K.art.eyes,col=K.eye||aCo(K,E.col);if(K.noEye)return;c.fillStyle=c.shadowColor=col;c.shadowBlur=7+9*R.foc+22*R.flare;(EYE[E.type]||EYE.visor)(c,r,R,K,R.wide);c.shadowBlur=0;
  if(R.flare>.03){const q=R.flare,a0=c.globalAlpha,x=r*.5,y=-r*.1;c.globalCompositeOperation='lighter';c.fillStyle=c.strokeStyle=col;c.globalAlpha=a0*.35*q;c.beginPath();c.arc(x,y,3+6*q,0,6.2832);c.fill();c.globalAlpha=a0*q;c.lineWidth=1.3;c.beginPath();c.moveTo(x-(4+28*q),y);c.lineTo(x+4+16*q,y);c.moveTo(x,y-7*q);c.lineTo(x,y+7*q);c.stroke();c.globalCompositeOperation='source-over';c.globalAlpha=a0}}

/* ===== THE FIGHTER: K = AK (see artSet), R = solved skeleton. Everything that shows a fighter ends up here ===== */
function artSet(art,col,pi,t){const K=AK;K.art=art;K.col=K.bcol=K.gcol=col;K.pi=pi||0;K.flash=K.far=K.blur=K.aw=K.pull=K.fire=K.orb=K.gr=K.bash=K.noEye=K.show=K.len=K.sport=K.wb=0;K.iw=1;K.t=t||0;K.eye=null;K.wk=art.weapon||null;K.wp='hand';K.wa=0;K.wx=K.wy=0;K.head=null;return K}
function headPathC(c,h,x,y,r){if(h=='square')c.rect(x-r*.9,y-r*.9,r*1.8,r*1.8);
  else if(h=='tri'){c.moveTo(x,y-r*1.25);c.lineTo(x+r*1.15,y+r*.85);c.lineTo(x-r*1.15,y+r*.85);c.closePath()}
  else if(h=='diamond'){c.moveTo(x,y-r*1.3);c.lineTo(x+r*1.05,y);c.lineTo(x,y+r*1.3);c.lineTo(x-r*1.05,y);c.closePath()}
  else{c.moveTo(x+r,y);c.arc(x,y,r,0,7)}}
function artRig(R,art){const P=art.P;R.sc=P.s;R.hr=P.hr;R.head=null}
/* Workshop head shapes: hsec = half width of the head at height y (both in head radii). Bands, eyes, hats and cloth anchors are fitted to it. HFIT = [hat width, hat height, hat shift, eye scale, eye shift] */
const HSEC={square:()=>.9,tri:y=>Math.max(.1,1.15*(y+1.25)/2.1),diamond:y=>Math.max(.1,1.05*(1-Math.abs(y)/1.3))},hsec=(h,y)=>HSEC[h]?HSEC[h](y)+.12:Math.sqrt(Math.max(.02,1-y*y))+.04,
  HFIT={square:[1.14,1.06,-.06,.94,0],tri:[.9,.95,-.06,.7,.24],diamond:[.95,.98,-.04,.84,.05]};
function artFig(c,R,K){const s=R.sc,f=K.f=R.f,P=K.art.P,G=K.art.accessories,A=R.arm,L=R.leg,run=(k,...a)=>{for(let i=0;i<G.length;i++){const g=GEAR[G[i]];if(g&&g[k])g[k](c,...a)}};
  c.lineCap=c.lineJoin='round';c.shadowBlur=0;run('back',R,K);
  if(K.wk&&K.wp=='back'&&K.wk!='dagger'&&K.wk!='kunai')atChest(c,R,()=>{K.f=1;const g=K.gr;K.gr=0;K.show=1;drawWeapon(c,K,-6,6,-2.1);K.show=0;K.gr=g;K.f=f});                                         // slung across the back: carrying, hanging, bowing, meditating
  if(K.wk&&K.wp=='hand'&&K.wb)drawWeapon(c,K,K.wx,K.wy,K.wa);                          // resting across the shoulders / hovering behind
  // far limbs (darker = depth)
  K.far=1;c.shadowColor=K.gcol;c.shadowBlur=K.blur;c.fillStyle=rigShade(K.bcol,0);c.beginPath();rigLeg(c,L[1],f,s,P);rigArm(c,A[1],s,P);c.fill();c.shadowBlur=0;
  c.fillStyle=K.flash?'#fff':rigShade(K.col,9);c.beginPath();rigCap(c,L[1],1.8*s);rigCap(c,A[1],1.5*s);c.fill();
  if(L[1].on&&!L[1].stump)run('leg',L[1],K,1,s);if(A[1].on&&!A[1].stump){run('arm',A[1],K,1,s);if(K.wk=='kunai'&&K.wp=='hand')drawWeapon(c,K,A[1].ex,A[1].ey,K.wa2)}K.far=0;
  // torso + near leg
  c.shadowBlur=K.blur;c.shadowColor=K.gcol;c.fillStyle=K.bcol;c.beginPath();rigBody(c,R,P);rigLeg(c,L[0],f,s,P);c.fill();c.shadowBlur=0;
  c.fillStyle=K.flash?'#fff':rigShade(K.col,1);c.beginPath();rigCap(c,L[0],1.9*s);c.moveTo(R.mx+1.4*s,R.my);c.arc(R.mx,R.my,1.4*s,0,6.2832);c.fill();
  if(L[0].on&&!L[0].stump)run('leg',L[0],K,0,s);run('body',R,K);
  // head: dark face so the eyes read, outline in the body colour, then headgear, then eyes
  c.shadowBlur=K.blur;c.shadowColor=K.gcol;c.strokeStyle=K.bcol;c.lineWidth=Math.min(5,3.6*Math.sqrt(s));c.beginPath();if(K.head&&K.head!='circle')headPathC(c,K.head,R.hx,R.hy,R.hr);else{c.moveTo(R.hx+R.hr,R.hy);c.arc(R.hx,R.hy,R.hr,0,7)}
  c.fillStyle=K.pi>0&&!K.flash?rigShade(K.col,0):rigShade(K.col,6);c.fill();c.stroke();c.shadowBlur=0;
  atHead(c,R,r=>{for(let i=0;i<G.length;i++){const g=GEAR[G[i]];if(!g||!g.head)continue;const q=HFIT[K.head];if(q&&G[i]!='headband'){c.save();c.translate(0,q[2]*r);c.scale(q[0],q[1]);g.head(c,K,r);c.restore()}else g.head(c,K,r)}
    const q=HFIT[K.head];if(q){c.save();c.translate(0,q[4]*r);c.scale(q[3],q[3]);drawEyes(c,R,K,r);c.restore()}else drawEyes(c,R,K,r)});c.lineCap=c.lineJoin='round';
  // near arm holding the weapon
  if(K.wk&&K.wp=='hand'&&!K.wb)drawWeapon(c,K,K.wx,K.wy,K.wa);
  c.shadowBlur=K.blur;c.shadowColor=K.gcol;c.fillStyle=K.bcol;c.beginPath();rigArm(c,A[0],s,P);c.fill();c.shadowBlur=0;
  if(A[0].on&&!A[0].stump){c.fillStyle=K.flash?'#fff':rigShade(K.col,1);c.beginPath();rigCap(c,A[0],1.6*s);c.fill();run('arm',A[0],K,0,s)}
  run('front',R,K)}
const artHat=art=>{let h=0;for(const n of art.accessories)h=Math.max(h,GEAR[n]&&GEAR[n].hat||0);return Math.max(h,art.P.hr)};   // px above the head centre: where a crown may sit

/* ---- cloth: three Verlet chains per fighter (b head / neck, s belt, c back). Anchor -> CA scratch ---- */
const CA=new Float64Array(2);
function clothAt(R,d){const f=R.f;if(d.at=='h'){const q=HFIT[R.head];CA[0]=R.hx+f*R.hr*(q?d.y>-1?-hsec(R.head,d.y)+.04:d.x*q[0]:d.x);CA[1]=R.hy+R.hr*d.y}else if(d.at=='n'){CA[0]=R.nx+f*d.x;CA[1]=R.ny+d.y}else if(d.at=='c'){CA[0]=R.cx+f*d.x;CA[1]=R.cy+d.y}else{CA[0]=R.px+f*d.x*R.sc;CA[1]=R.py+d.y*R.sc}return CA}
function clothDraw(c,C,d,od,z,K){if(!C.ok)return;const col=aCo(K,d.col);c.fillStyle=col;
  if(!d.cape){chDraw(c,C,od,d.r0*z,d.r1*z,col);
    if(d.twin)chDraw(c,C,od,d.r0*z*.85,d.r1*z*.85,col,K.t,z);return}
  const m=chSpline(C),e=m-1;spNorm(m);for(let i=0;i<m;i++){const w=(d.r0+(d.r1-d.r0)*i/e)*z;SNX[i]*=w;SNY[i]*=w}                        // cape / scarf: a ribbon that widens towards a ragged hem
  c.beginPath();for(let i=0;i<m;i++)c.lineTo(SPX[i]+SNX[i]+od,SPY[i]+SNY[i]);const tx=SNY[e],ty=-SNX[e],l=Math.hypot(tx,ty)||1;
  if(d.ragged)for(let k=1;k<8;k++){const q=1-k/4,o=(k%2?d.ragged*(1+.3*Math.sin(K.t*6+k*2)):-d.ragged*.5)*z;c.lineTo(SPX[e]+SNX[e]*q+tx/l*o+od,SPY[e]+SNY[e]*q+ty/l*o)}
  for(let i=e;i>=0;i--)c.lineTo(SPX[i]-SNX[i]+od,SPY[i]-SNY[i]);c.closePath();c.fill();c.strokeStyle=K.flash?'#fff':rigShade(K.col,0);c.lineWidth=1.1*z;c.beginPath();for(const q of[-.35,.4])for(let i=3;i<m;i++)i==3?c.moveTo(SPX[i]+SNX[i]*q+od,SPY[i]+SNY[i]*q):c.lineTo(SPX[i]+SNX[i]*q+od,SPY[i]+SNY[i]*q);c.stroke()}

/* ===== SIGNATURE STANCES: idle targets at time t, relative to the chest (hands) and the floor under the body (feet) ===== */
const SV={ko:0,cr:0,px:0,cx:0,cy:0,lean:0,tip:0,h:[[0,0],[0,0]],f:[[0,0,0],[0,0,0]],wa:0,gr:0,fi:[0,0]};
/* VICTORY POSES: targets in the same space as SV (hands from the chest, feet from the floor), blended in by VPS.k. Presentation only: animate() raises p.A.vk1 when the fight is won. */
const VPS={id:'',k:0,t:0},VPOSE={
 cheer:t=>{const b=Math.abs(Math.sin(t*5.2));return{cr:3-9*b,ln:-.06,tip:-.16,h:[[11,-33-5*b],[-10,-31-5*b]],f:[[9,-5*b,.5*b],[-9,-5*b,.5*b]],wa:-1.45,fi:[1,1]}},
 bow:t=>{const q=Math.min(1,.5+.5*Math.sin(t*1.5-1.2)+.15);return{cr:0,ln:.95*q,tip:.45*q,h:[[7,21],[-3,20]],f:[[4,0,0],[-4,0,0]],wa:1.35,fi:[1,.3]}},
 flex:t=>{const b=Math.sin(t*3.2);return{cr:4+1.5*b,ln:-.05,tip:-.12,cx:2*b,h:[[20,-19-2*b],[-19,-20+2*b]],f:[[14,0,0],[-14,0,0]],wa:-1.9,fi:[1,1]}},
 dance:t=>{const b=Math.sin(t*5.6),q=Math.sin(t*2.8);return{cr:4+3*Math.abs(b),ln:.16*q,tip:-.1*q,px:5*q,cx:9*q,h:[[14+6*b,-14-17*b],[-14+6*b,-14+17*b]],f:[[10,-4*Math.max(0,b),.4*Math.max(0,b)],[-10,-4*Math.max(0,-b),.4*Math.max(0,-b)]],wa:-1.1-.6*b,fi:[1,1]}},
 point:t=>{const b=Math.sin(t*2.4);return{cr:3,ln:.1,tip:-.05,h:[[35,-9+1.4*b],[-8,16]],f:[[15,0,0],[-11,0,0]],wa:-.12+.05*b,fi:[1,1]}},
 lotus:t=>{const b=Math.sin(t*1.7);return{cr:-27-3*b,ln:0,tip:.06,h:[[15,9+b],[-15,9+b]],f:[[-8,-47-3*b,.4],[4,-44-3*b,.4]],ko:1,wa:-1.57,fi:[0,0]}}};
function vposeMix(){const q=VPOSE[VPS.id]&&VPOSE[VPS.id](VPS.t),k=Math.min(1,VPS.k);if(!q)return;const m=(a,b)=>a+((b||0)-a)*k;SV.cr=m(SV.cr,q.cr);SV.lean=m(SV.lean,q.ln);SV.tip=m(SV.tip,q.tip);SV.px=m(SV.px,q.px);SV.cx=m(SV.cx,q.cx);SV.cy=m(SV.cy,0);SV.ko=m(SV.ko,q.ko);SV.wa=angL(SV.wa,q.wa,k);SV.gr*=1-k;
  for(let i=0;i<2;i++){SV.fi[i]=m(SV.fi[i],q.fi[i]);for(let j=0;j<2;j++)SV.h[i][j]=m(SV.h[i][j],q.h[i][j]);for(let j=0;j<3;j++)SV.f[i][j]=m(SV.f[i][j],q.f[i][j])}}
function stanceEval(a,t){const S=a.stance,h=SV.h,f=SV.f,F=S.feet,s=Math.sin;SV.cr=S.crouch;SV.ko=S.kneeOut;SV.px=SV.cx=SV.cy=0;SV.lean=S.spineAngle;SV.tip=S.tip;SV.wa=S.weaponAngle;SV.gr=S.grip;SV.fi[0]=S.fist[0];SV.fi[1]=S.fist[1];
  h[0][0]=S.leadHandPose[0];h[0][1]=S.leadHandPose[1];h[1][0]=S.rearHandPose[0];h[1][1]=S.rearHandPose[1];
  for(let i=0;i<2;i++){f[i][0]=F?F[i][0]:i?-S.stanceW:S.stanceW;f[i][1]=F?F[i][1]:0;f[i][2]=F?F[i][2]:0}
  switch(S.motion){
  case'stalk':{const b=s(t*2.1);SV.cr+=b*1.4;SV.cx+=1.5*s(t*1.05);h[0][0]+=2*s(t*1.6);h[0][1]+=2*s(t*2.1+1);SV.lean+=.03*b;break}                               // Ninja: predatory sway
  case'bob':{const b=s(t*4.6);SV.px+=1.6*b;SV.cx+=4.2*b;SV.cr+=2.4*Math.abs(b);SV.tip-=.05*b;f[0][1]-=Math.max(0,s(t*4.6))*1.6;f[1][1]-=Math.max(0,-s(t*4.6))*1.6;break}   // Brawler: peek-a-boo weave
  case'hover':{const b=s(t*1.9);SV.cr+=2.6*b;f[0][1]+=2.4*b-1;f[1][1]+=2.4*s(t*1.9-.6)-1;f[0][0]+=1.5*s(t*1.2);SV.tip+=.06*s(t*.9);SV.wa+=.03*b;break}          // Reaper: feet barely brush the floor
  case'float':{const b=s(t*1.7);SV.cr+=3*b;f[0][1]+=2.5*s(t*1.7-.5);f[1][1]+=2.5*s(t*1.7-.8);for(let j=0;j<2;j++){const q=t*2.3+j*Math.PI;h[j][0]+=4*Math.cos(q);h[j][1]+=5*s(q)}break}   // Mage: hands weave the runes
  case'noble':SV.cy+=.8*s(t*1.8);SV.tip+=.03*s(t*.8);break;                                                                                                  // Valkyrie: at attention
  case'anchor':{const b=s(t*1.5);SV.cy+=1.3*b;SV.tip-=.04*b;break}                                                                                             // Tank: only the furnace breathes (hands stay on the grounded hammer)
  case'prowl':{const b=s(t*3.4);SV.px+=2*b;SV.cx+=2.4*b;SV.cr+=1.8*Math.abs(s(t*3.4));f[0][1]-=Math.max(0,b)*3.5;f[1][1]-=Math.max(0,-b)*3.5;h[0][0]+=3*s(t*2.6);h[0][1]+=2.5*s(t*3.4);h[1][0]+=3*s(t*2.6+2);h[1][1]+=2.5*s(t*3.4+2);SV.fi[0]=.22+.22*s(t*2.6);SV.fi[1]=.22+.22*s(t*2.6+2);break}   // Grappler: grasping hands
  case'fence':{const b=s(t*3.6);SV.cr+=.9*b;SV.px+=1.6*s(t*1.8);SV.cx+=1.6*s(t*1.8);SV.wa+=.07*s(t*3.1);h[0][1]+=1.2*b;break}                                 // Duelist: point circles
  case'sway':{const b=s(t*1.6);SV.px+=1.5*b;SV.cx+=3*b;SV.lean+=.03*b;SV.tip-=.05*b;SV.wa+=.06*s(t*1.6+.8);h[1][0]-=1.5*b;break}                                    // Pirate: still on deck
  case'easy':SV.cy+=.7*s(t*1.9);SV.wa+=.03*s(t*1.1);SV.tip+=.05*s(t*.7);h[0][1]+=.8*s(t*1.9);break;                                                           // Ranger
  case'twitch':{const q=Math.floor(t*9),j=k=>{const x=Math.sin(q*127.1+k*311.7)*43758.5453;return x-Math.floor(x)-.5},b=s(t*5.2);SV.px+=2.6*b;SV.cx+=2.2*b+j(1)*1.6;SV.cr+=1.6*Math.abs(b);SV.tip+=j(2)*.16;h[0][1]+=j(3)*2.4;SV.wa+=j(4)*.12;f[0][1]-=Math.max(0,b)*3;f[1][1]-=Math.max(0,-b)*3;break}   // Pyro: erratic
  case'tinker':SV.cy+=.7*s(t*1.7);f[0][2]=-.35+.22*Math.max(0,s(t*6))*(s(t*.9)>0?1:0);SV.wa+=.04*s(t*1.3);break;                                                // Engineer: taps a foot
  case'crane':{const b=s(t*1.5);SV.px+=1.1*b;SV.cx-=.8*b;f[0][1]+=1.4*b;h[0][1]+=1.8*b;break}                                                                  // Monk: one-legged balance
  case'flicker':{const b=s(t*7.3)*s(t*2.1);SV.px+=1.6*b;SV.cx+=3*s(t*5.1)*s(t*1.7+1);SV.cr+=1.1*s(t*2.9);h[0][0]+=1.6*s(t*3.7);h[1][0]+=1.6*s(t*3.1);break}}    // Shadow: never quite still
  if(VPS.k>.001)vposeMix();
  return SV}
const angL=(a,b,k)=>{let d=(b-a)%6.2832;if(d>3.1416)d-=6.2832;else if(d<-3.1416)d+=6.2832;return a+d*k};

/* ===== STAND-ALONE FIGURE (no simulation behind it): previews, portraits, clones, afterimages, cutscene and finale actors. Feet at (0,0), facing +x ===== */
const RIGX=rigNew(),IKX=new Float64Array(4);
function rigLimbX(G,rx,ry,tx,ty,l1,l2,b){ik2(IKX,rx,ry,tx,ty,l1,l2,b);G.on=1;G.stump=0;G.rx=rx;G.ry=ry;G.jx=IKX[0];G.jy=IKX[1];G.ex=IKX[2];G.ey=IKX[3];const d=Math.hypot(G.ex-G.jx,G.ey-G.jy)||1;G.dx=(G.ex-G.jx)/d;G.dy=(G.ey-G.jy)/d}
function rigLegX(G,rx,ry,tx,ty,l1,l2){legIK(IKX,rx,ry,tx,ty,l1,l2,1);G.on=1;G.stump=0;G.rx=rx;G.ry=ry;G.jx=IKX[0];G.jy=IKX[1];G.ex=IKX[2];G.ey=IKX[3];const d=Math.hypot(G.ex-G.jx,G.ey-G.jy)||1;G.dx=(G.ex-G.jx)/d;G.dy=(G.ey-G.jy)/d}
function rigStance(R,a,t,k){const P=a.P,S=stanceEval(a,t);k=k||0;artRig(R,a);R.f=1;                                        // k = 0..1 strike blend (hero card)
  const by=(4+S.cr)*(1-k)+5*k,ln=S.lean+(.3-S.lean)*k,px=S.px-1*(1-k)+4*k,py=by-P.hip,cx=px+S.cx*(1-k)+P.T*Math.sin(ln),cy=py-P.T*Math.cos(ln)+S.cy;
  R.px=px;R.py=py;R.cx=cx;R.cy=cy;const ux=(cx-px)/P.T,uy=(cy-py)/P.T;R.mx=(px+cx)/2-uy*-.6;R.my=(py+cy)/2;let hx=ux*.55,hy=uy*.55-.45;const l=Math.hypot(hx,hy)||1;hx/=l;hy/=l;R.nx=cx+hx*P.nk*.32;R.ny=cy+hy*P.nk*.32;R.hx=cx+hx*P.nk;R.hy=cy+hy*P.nk;R.tip=S.tip*(1-k);
  for(let i=0;i<2;i++){const G=R.leg[i],F=S.f[i];rigLegX(G,px+(i?-1:1)*P.hpW*.234,py,lerp(F[0],i?-13:17,k),lerp(F[1],0,k),P.th,P.sh);G.pf=lerp(F[2],i?.55:0,k);G.tb=G.pf*.6}
  for(let j=0;j<2;j++){const G=R.arm[j],H=S.h[j],q=j?0:k;rigLimbX(G,cx+(j?-1:1)*P.shW*.111*3,cy+(j?1:0),cx+lerp(H[0],j?6:37,k),cy+lerp(H[1],j?-9:-7,k),P.up,P.fo,.7);G.fist=lerp(S.fi[j],1,k)}
  R.foc=k;R.wide=0;R.flare=0}
// finale / cutscene keyframe pose (POSE joints, standard rig) -> any class's proportions. raw = keep the drawn knees (sitting)
function rigPose(R,a,Q){const P=a.P,up=Math.max(0,Math.min(1,-Q.p[1]/32)),dh=(P.hip-32)*up;artRig(R,a);R.f=1;const px=Q.p[0],py=Q.p[1]-dh;let ux=Q.n[0]-Q.p[0],uy=Q.n[1]-Q.p[1];const l=Math.hypot(ux,uy)||1;ux/=l;uy/=l;
  R.px=px;R.py=py;R.cx=px+ux*P.T;R.cy=py+uy*P.T;R.mx=(px+R.cx)/2;R.my=(py+R.cy)/2;let hx=Q.h[0]-Q.n[0],hy=Q.h[1]-Q.n[1];const m=Math.hypot(hx,hy)||1;hx/=m;hy/=m;R.nx=R.cx+hx*P.nk*.32;R.ny=R.cy+hy*P.nk*.32;R.hx=R.cx+hx*P.nk;R.hy=R.cy+hy*P.nk;R.tip=Math.max(-.6,Math.min(.4,-(ux*1.0+hx*.35)));
  const sd=(rx,ry,t,j)=>((t[0]-rx)*(j[1]-ry)-(t[1]-ry)*(j[0]-rx))<0?-1:1,ox=R.cx-(Q.p[0]+ux*18),oy=R.cy-(Q.p[1]+uy*18);
  for(let i=0;i<2;i++){const G=R.leg[i],F=Q[i?'f2':'f1'],K=Q[i?'k2':'k1'],rx=px+(i?-1:1)*P.hpW*.234;rigLegX(G,rx,py,F[0],F[1],P.th,P.sh);if(Q.raw){G.jx=K[0];G.jy=K[1];G.ex=F[0];G.ey=F[1]}G.pf=K[1]>-5&&!Q.raw?1.1:Math.min(.6,Math.max(0,-F[1]*.05));G.tb=G.pf*.8}
  for(let j=0;j<2;j++){const G=R.arm[j],H=Q[j?'a2':'a1'],E=Q[j?'e2':'e1'],low=H[1]>-8?0:1,tx=H[0]+ox*low,ty=H[1]+oy*low;rigLimbX(G,R.cx+(j?-1:1)*P.shW*.333,R.cy+(j?1:0),tx,ty,P.up,P.fo,sd(Q.n[0],Q.n[1],H,E)*.7);G.fist=Q.fist==null?1:Q.fist}
  R.foc=R.wide=R.flare=0}
function clothRest(C,x,y,seg,t,ph,lie){C.ok=1;C.x[0]=x;C.y[0]=y;for(let i=1;i<C.n;i++){const a=lie+Math.sin(t*2.2-i*.75+ph)*.22;C.x[i]=C.x[i-1]-Math.cos(a)*seg;C.y[i]=C.y[i-1]+Math.sin(a)*seg}}
// o: pose (POSE object, or none = signature stance), t, pi, k (strike), glow, wp ('hand' / 'back' / 0), head (Workshop shape), bust (px: portrait framed on the head), weapon, flash
function drawFig(c,art,col,o){o=o||{};const R=RIGX,t=o.t||0,K=artSet(art,col,o.pi,t);if(o.pose)rigPose(R,art,o.pose);else rigStance(R,art,t,o.k);R.head=o.head||null;
  c.save();if(o.bust){const z=o.bust/42;c.translate(o.bust*.5,o.bust*.64);c.scale(z,z);c.translate(-R.hx-(o.bustX||0),-R.hy)}
  K.head=o.head||null;K.blur=o.glow||0;K.gcol=o.gcol||(o.pi==1?'#fff':col);K.iw=o.pose?0:1-(o.k||0);K.aw=o.k||0;if(o.weapon)K.wk=o.weapon;K.wp=o.wp===undefined?(o.pose?'back':'hand'):o.wp;const S=art.stance,A=R.arm[0];K.wx=A.ex;K.wy=A.ey;
  K.wa=angL(o.weapon=='doodle'&&art.weapon!='doodle'?-.7:SV.wa,Math.atan2(A.dy,A.dx),K.aw);K.wa2=S.weaponAngle;K.gr=o.pose?0:SV.gr*(1-K.aw);K.pull=K.aw;K.wb=(K.wk=='scythe'||K.wk=='staff')&&K.iw>.5?1:0;
  if(K.wk=='staff'&&!o.pose)staffFloat(R,K,K.iw);
  const W=art.cloth;for(const n of['c','s','b']){const d=W[n];if(!d)continue;clothAt(R,d);clothRest(CHX[n],CA[0],CA[1],d.seg,t,n=='s'?1:0,d.at=='h'?.55:n=='s'?1.35:d.grav<200?.5:1.2);clothDraw(c,CHX[n],d,0,1,K)}
  artFig(c,R,K);c.restore()}
function staffFloat(R,K,q){if(q<=0)return;const f=R.f;K.wx=lerp(K.wx,R.cx-f*13,q);K.wy=lerp(K.wy,R.cy+3+Math.sin(K.t*1.7+1)*2.4,q);K.wa=angL(K.wa,-1.68,q)}                    // idle Mage: hands are busy with the runes, the staff hovers behind

/* ---------- sprites: one cached canvas per fighter look (portraits, thumbnails, afterimages, clones) ---------- */
const SPR=new Map();
function artSprite(art,col,pi,kind,flat,head){const key=art.id+'|'+col+'|'+(pi||0)+'|'+kind+'|'+(flat||'')+'|'+(head||'');let v=SPR.get(key);if(v)return v;
  const bust=kind=='bust',q=document.createElement('canvas'),g=q.getContext('2d');q.width=bust?128:360;q.height=bust?128:300;
  if(bust)g.drawImage(FIG3.bust(art,col,pi||0,head,128),0,0);else{g.translate(170,250);g.scale(2,2);drawFig(g,art,col,{pi,pose:POSE[kind],t:.4,wp:'hand',head})}
  if(flat){g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-in';g.fillStyle=flat;g.fillRect(0,0,q.width,q.height)}
  if(SPR.size>160)SPR.clear();SPR.set(key,q);return q}
const drawSprite=(c,q)=>c.drawImage(q,-85,-125,180,150);                               // body sprites are 2x, feet at (170,250)
const BGU=new Map();
function artBg(k,col,pi,o){if(!ARTOK||!k||!k.art)return'background:'+col;const key=k.art.id+'|'+col+'|'+(pi||0)+'|'+(k.head||'');let u=BGU.get(key);           // CSS background: the fighter's portrait (class swatches, lobby badges, foe cards)
  if(!u){u=artSprite(k.art,col,pi,'bust',null,k.head).toDataURL();if(BGU.size>90)BGU.clear();BGU.set(key,u)}return'background:#0b1028 url('+u+') center/cover;box-shadow:inset 0 0 0 .08em '+col+(o||'')}
const artOf=p=>p.c&&p.c.art||ART[p.jc]||ART.doodle;

/* ---------- live dolls: animated previews inside the menus (select card, Class Alchemist, Doodle Armory) ---------- */
function doll(id,k,col,pi,now,o){const v=$(id);if(!v||!v.offsetParent||!k||!k.art)return;const r=Math.min(2,window.devicePixelRatio||1),w=Math.round(v.clientWidth*r),h=Math.round(v.clientHeight*r);if(!w||!h)return;if(v.width!=w||v.height!=h){v.width=w;v.height=h}
  const c=v.getContext('2d'),t=now/1000,z=h/132;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);const g=c.createRadialGradient(w/2,h*.55,4,w/2,h*.55,h*.8);g.addColorStop(0,mix(col,'#101532',.62));g.addColorStop(1,'rgba(16,21,50,0)');c.fillStyle=g;c.fillRect(0,0,w,h);
  c.translate(w/2-4*z,h-10*z);c.scale(z,z);c.strokeStyle=col;c.globalAlpha=.6;c.lineWidth=1.3;c.beginPath();c.ellipse(0,1,40,6,0,0,7);c.stroke();c.globalAlpha=.35;c.fillStyle='#000';c.beginPath();c.ellipse(0,1,22,4,0,0,7);c.fill();c.globalAlpha=1;
  const u=(t%4.2-3.4)/.8,q=u<=0?0:u<.22?ez(u/.22):u<.5?1:1-ez((u-.5)/.5);drawFig(c,k.art,col,Object.assign({t,pi,k:q,head:k.head,glow:4},o))}                    // every 4 s: a strike
function artDolls(now){if(!ARTOK)return;VPS.k=0;progDoll(now);if($('sel').classList.contains('on')){const c=hov||sel,k=C[c];if(k)doll('pvc',k,pcol(k.col,(ready||localMode)&&c==sel?curPi():0),(ready||localMode)&&c==sel?curPi():0,now)}
  else if($('forge').classList.contains('on')){if($('p-alch').classList.contains('on')&&EDIT){if(DOLLK.s!==(DOLLK.n=JSON.stringify(EDIT)+(DOODLE?DOODLE.id+DOODLE.len+DOODLE.col:0))){DOLLK.s=DOLLK.n;DOLLK.k=makeCustom(EDIT)}doll('adc',DOLLK.k,DOLLK.k.col,0,now)}
    else if($('p-doodle').classList.contains('on')){const k=C.custom||C.ninja,sv=DOODLE;if(DOLLK.d)try{DOODLE=DOLLK.d;doll('ddc',{art:ART.doodle,head:k.head},DOLLK.d.col&&/^#[0-9a-f]{6}$/i.test(k.col)?k.col:'#94a3b8',0,now,{weapon:'doodle'})}finally{DOODLE=sv}}}}
const DOLLK={s:'',n:'',k:null,d:null};
/* ---- spring chains (Verlet, world space, sub-stepped at 120 Hz, follow-the-leader length constraints) ---- */
function chNew(n){return{n,x:new Float64Array(n),y:new Float64Array(n),ox:new Float64Array(n),oy:new Float64Array(n),ok:0}}
function chStep(C,ax,ay,seg,grav,wind,dt,f){const n=C.n;
  if(!C.ok||!(dt>=0)||dt>.25||!isFinite(ax+ay)||Math.abs(ax-C.x[0])+Math.abs(ay-C.y[0])>220){                 // (re)lay the chain behind the anchor
    for(let i=0;i<n;i++){C.x[i]=C.ox[i]=ax-f*seg*.8*i;C.y[i]=C.oy[i]=ay+seg*.55*i}C.ok=isFinite(ax+ay)?1:0;return}
  // Verlet: x' = x + (x - x_prev)·d + a·h², d = CLOTH.damp per 1/60 s (rescaled to the sub-step), then CLOTH.iters Jakobsen relaxation
  // passes over the distance links (root pinned to the anchor, the inner nodes share each correction 50/50).
  const ns=dt>0?Math.min(6,Math.ceil(dt*120)):1,h=dt/ns,x0=C.x[0],y0=C.y[0],dr=Math.pow(CLOTH.damp,h*60),gx=wind*h*h,gy=grav*h*h;
  for(let s=1;s<=ns;s++){const k=s/ns;C.x[0]=C.ox[0]=x0+(ax-x0)*k;C.y[0]=C.oy[0]=y0+(ay-y0)*k;
    if(h>0)for(let i=1;i<n;i++){const vx=(C.x[i]-C.ox[i])*dr,vy=(C.y[i]-C.oy[i])*dr;C.ox[i]=C.x[i];C.oy[i]=C.y[i];C.x[i]+=vx+gx;C.y[i]+=vy+gy}
    for(let it=0;it<CLOTH.iters;it++)for(let i=1;i<n;i++){const dx=C.x[i]-C.x[i-1],dy=C.y[i]-C.y[i-1],d=Math.hypot(dx,dy)||1e-4,e=(d-seg)/d;
      if(i==1){C.x[i]-=dx*e;C.y[i]-=dy*e}else{C.x[i]-=dx*e*.5;C.y[i]-=dy*e*.5;C.x[i-1]+=dx*e*.5;C.y[i-1]+=dy*e*.5}}
    for(let i=1;i<n;i++){const dx=C.x[i]-C.x[i-1],dy=C.y[i]-C.y[i-1],d=Math.hypot(dx,dy)||1e-4;if(d>seg*1.15){const e=seg*1.15/d;C.x[i]=C.x[i-1]+dx*e;C.y[i]=C.y[i-1]+dy*e}}}}   // hard stretch cap (no rubber-banding)
function chWhip(C,dx,dy){if(!C.ok)return;for(let i=1;i<C.n;i++){C.ox[i]=C.x[i]-dx*i;C.oy[i]=C.y[i]-dy*i}}   // velocity kick (whips on strikes / hits)
/* the chain has 5 nodes; it is drawn through a Catmull-Rom spline (4 pieces per link) with a smooth outline, so no kinks show at the links */
const SPX=new Float64Array(40),SPY=new Float64Array(40),SNX=new Float64Array(40),SNY=new Float64Array(40);
function chSpline(C){const n=C.n,X=C.x,Y=C.y;let m=0;for(let i=0;i<n-1;i++){const a=i?i-1:0,d=i+2<n?i+2:n-1;for(let j=0;j<4;j++){const t=j/4,t2=t*t,t3=t2*t,w0=-t3+2*t2-t,w1=3*t3-5*t2+2,w2=-3*t3+4*t2+t,w3=t3-t2;SPX[m]=.5*(w0*X[a]+w1*X[i]+w2*X[i+1]+w3*X[d]);SPY[m++]=.5*(w0*Y[a]+w1*Y[i]+w2*Y[i+1]+w3*Y[d])}}SPX[m]=X[n-1];SPY[m++]=Y[n-1];return m}
function spNorm(m){for(let i=0;i<m;i++){const a=i?i-1:0,b=i<m-1?i+1:i,dx=SPX[b]-SPX[a],dy=SPY[b]-SPY[a],l=Math.hypot(dx,dy)||1;SNX[i]=-dy/l;SNY[i]=dx/l}}
function chDraw(c,C,ox,r0,r1,col,tw,tz){if(!C.ok)return;const m=chSpline(C);if(tw!=null)for(let i=0;i<m;i++){const a=i/(m-1);SPX[i]+=Math.sin(tw*4+a*4)*tz*a;SPY[i]+=a*(7+2*Math.sin(tw*5))*tz}spNorm(m);const w=i=>r0+(r1-r0)*i/(m-1),e=m-1;c.fillStyle=col;c.beginPath();   // tw = second tail: time for its flutter
  for(let i=0;i<m;i++)c.lineTo(SPX[i]+SNX[i]*w(i)+ox,SPY[i]+SNY[i]*w(i));for(let i=e;i>=0;i--)c.lineTo(SPX[i]-SNX[i]*w(i)+ox,SPY[i]-SNY[i]*w(i));c.closePath();c.fill();
  c.beginPath();c.arc(SPX[0]+ox,SPY[0],r0,0,6.2832);c.moveTo(SPX[e]+ox+r1,SPY[e]);c.arc(SPX[e]+ox,SPY[e],r1,0,6.2832);c.fill()}
const CLOTH={nodes:5,seg:8,damp:.92,iters:4,gust:40,r0:3,r1:1,kDash:2.6,kAtk:1.7,kHit:2.2};   // headband / sash: 5 nodes, 8px links, damping / frame, relaxation passes, gust amplitude, capsule taper, impulse kicks
const rigWind=t=>CLOTH.gust*Math.sin(2*t)+14*Math.sin(t*5.3+1.3);   // gust w(t) = 40·sin(2t) (+ a little flutter) px/s²
function gline(x0,y0,x1,y1,c,w){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke()}
const CHX={b:chNew(CLOTH.nodes),s:chNew(CLOTH.nodes),c:chNew(CLOTH.nodes)};                         // cloth of the stand-alone figures (drawFig)
const HG0=[0,0,1,0],HGF=[0,0,1,0];
function drawP(p,mine,dec){ // dec = x offset: draws a Hall-of-Mirrors copy (no HUD)
  const sz=p.sz||1,A=anim(p),gm=dec!=null,x=A.rx+(dec||0),y=A.ry,f=A.face,a=artOf(p),AP=a.P,iw=p.ice>0||p.held||p.stun>0?0:A.iw==null?1:A.iw,SS=(VPS.id=p.vp,VPS.k=p.vp&&!gm?A.vw||0:0,VPS.t=A.vt||0,stanceEval(a,A.clk)),by=y+A.crouch+iw*SS.cr,L=LIMB;   // a = the fighter's art, iw = how much of the signature stance shows (idle)
  if(!gm){
    let gp=null;for(const q of PL)if(!q.gone&&x>q.x-6&&x<q.x+q.w+6&&q.y>=y-3&&(!gp||q.y<gp.y))gp=q;if(SPORT=='soccer'&&gp&&gp.y==SB.fy)gp={y:sbGround(x)};   // ground shadow
    A.fl3=gp&&gp.y-y<200?Math.max(0,(gp.y-y)/sz):null;
    if(gp&&!model3D()){const h=Math.min((gp.y-y)/200,1);ctx.globalAlpha=.35*(1-h);ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(x,gp.y+2,18*sz*A.sx*(1-h*.5),4*sz*(1-h*.4),0,0,7);ctx.fill();ctx.globalAlpha=1}
    agDraw(A,p)}                                                                             // pooled dash / dodge afterimages
  if(p.gma&&!gm){ctx.save();const pu=.5+.5*Math.sin(fr*.15),R=(40+pu*6)*sz,cy=y-40*sz;            // GRANDMASTER AURA: golden glow, floor ring, rising flame tongues
    const g=ctx.createRadialGradient(x,cy,8*sz,x,cy,R*1.5);g.addColorStop(0,'rgba(255,230,140,.35)');g.addColorStop(.6,'rgba(250,190,40,.14)');g.addColorStop(1,'rgba(250,190,40,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(x,cy,R,R*1.5,0,0,7);ctx.fill();
    ctx.strokeStyle='#facc15';ctx.lineWidth=2;ctx.globalAlpha=.5+.3*pu;ctx.shadowColor='#facc15';ctx.shadowBlur=12;ctx.beginPath();ctx.ellipse(x,y+1,26*sz,6*sz,0,0,7);ctx.stroke();
    ctx.fillStyle='#fde68a';for(let i=0;i<3;i++){const ph=fr*.09+i*2.1,fx2=x+Math.sin(ph)*20*sz,fh=(30+12*Math.sin(ph*1.7))*sz;ctx.globalAlpha=.32;ctx.beginPath();ctx.moveTo(fx2-5*sz,y-10*sz);ctx.quadraticCurveTo(fx2,y-10*sz-fh*1.4,fx2+5*sz,y-10*sz);ctx.fill()}
    ctx.restore()}
  if(!gm&&phOn()&&PH.sn>=2&&unit(p)===PH.su)phStreakAura(x,y,sz,PH.sn);                     // WIN STREAK: fiery neon aura
  if(p.aura&&!gm){ctx.save();const pu=.5+.5*Math.sin(fr*.12);for(let i=3;i>=1;i--){ctx.globalAlpha=.07+.05*pu;ctx.fillStyle=p.col;ctx.beginPath();ctx.arc(x,y-40*sz,(46+i*16+pu*8)*sz,0,7);ctx.fill()}ctx.restore()}   // boss aura
  // ===================== POSE (body space; the canvas transform below adds lean, squash & stretch and tumble) =====================
  const R=RIG,ph=A.lp,m=A.dsc,u=A.u,jc=p.jc,wk=SPORT?null:doodleAll(p)?'doodle':a.weapon||null,hold=!!wk&&!p.wp,swF=!hold||wk=='dagger'||wk=='kunai'||(wk=='doodle'&&DOODLE&&DOODLE.type=='hammer')?1:0,
    s=AP.s,lm=p.lm||LM_FULL,hop=!lm.lg,kick=(!lm.a0&&!lm.a1||SPORT=='soccer'&&!gm)&&u>=0&&A.k!=2,ck=A.clk,tum=A.tum;
  R.f=f;artRig(R,a);R.head=p.c&&p.c.head||null;
  // SPINE: the hips lead (pelvis shift), the chest rides an inertia spring (lags on starts, overshoots on abrupt stops, snaps through
  // strikes), the spine joint bows (arch = coiled back in the wind-up, crunch on the strike or when hit) and compresses on impacts
  // CoM shift (A.cm) carries the whole trunk; the lean hinges at the hips. Deep crouch = hip hinge: pelvis back, chest forward, knees bend (IK).
  const hg=Math.max(0,A.crouch-5),ln=A.ln+.022*hg+.30*A.ob+iw*SS.lean,cm=A.cm+6*A.ob-.3*hg,P=A.rP,Q=A.rQ,rd=A.rd,rz=A.rz;
  let pX=x+f*(A.hs+cm+iw*SS.px),pY=by-AP.hip,cX=x+A.spx+f*(A.hs*.35+cm+AP.T*Math.sin(ln)+iw*SS.cx),cY=pY-AP.T+A.spc+AP.T*(1-Math.cos(ln))+iw*SS.cy,bow=0,hdx=f*A.sl*5.2+f*3*A.ob,hdy=A.sl*2.6;   // slip = (5.2, 2.6): |5.8| px
  R.tip=iw*SS.tip;
  if(P>.002||Q>.002){const fr1=rd===-f?1:-1;
    if(rz==1){hdx+=rd*11*P;hdy+=2.5*Q-1.5*P;cX+=rd*8*Q;pX+=rd*2*Q;R.tip=fr1*.75*P}                                   // HEAD: head first, chin up, chest dragged after it
    else if(rz==2){pX+=rd*9*P;pY+=3*P;cX-=rd*5*P;cY+=8*P;bow=rd*4*P;hdx-=rd*9*P;hdy+=9*P;R.tip=-fr1*.55*P}          // BODY: pelvis shot back, chest + head fold over it
    else{pX+=rd*3*P-rd*4*Q;pY+=13*Q;cX=lerp(cX,pX-rd*17,Q);cY=lerp(cY,pY-6,Q);hdx-=rd*6*Q;hdy+=9*Q}}                  // LEGS: swept out, pelvis drops, trunk goes flat
  let ux=cX-pX,uy=cY-pY;{const l=Math.hypot(ux,uy)||1;ux/=l;uy/=l}
  R.px=pX;R.py=pY;R.cx=cX;R.cy=cY;R.mx=(pX+cX)/2-uy*f*A.arch+bow;R.my=(pY+cY)/2+ux*f*A.arch;
  {let hx=ux*.55,hy=uy*.55-.45;const l=Math.hypot(hx,hy)||1;hx/=l;hy/=l;R.nx=cX+hx*.32*AP.nk;R.ny=cY+hy*.32*AP.nk;R.hx=cX+hx*AP.nk+A.hl+hdx;R.hy=cY+hy*AP.nk+Math.abs(A.hl)*.3+hdy;R.nx+=hdx*.35;R.ny+=hdy*.35}   // + head lag (trails the snap)   // head half-stabilised (keeps level)
  // ----- LEGS: hip dips with the crouch (bent knees). Air: ascending = knees tucked, falling = legs extended, toes pointed. -----
  // Feet: heel peels off on push-off while the toe stays planted (toe joint bends), toe lifts on the forward swing, lands flat.
  // DISMEMBERMENT: no rear leg -> a stump, the remaining foot stays under the body (the body hops via A.bob). No arms -> the lead leg kicks.
  for(let i=0;i<2;i++){const G=R.leg[i],rx=pX+f*(i?-1:1)*AP.hpW*Math.sin(BIO.hip0+A.hy);G.rx=rx;G.ry=pY;G.on=1;G.stump=0;
    if(i==1&&hop){G.stump=1;G.jx=rx-f*6;G.jy=pY+7;continue}                                                      // leg stump
    const q=ph+i*Math.PI,sq=Math.sin(q),cq=Math.cos(q),lift=Math.max(0,cq)*A.run*L.stepLift,
      push=A.run*Math.max(0,-sq)*ez((cq+.75)/1.05);
    let lx=x+f*sq*A.run*L.stride+(i?-1:1)*L.stance*(1-A.run),ly=y-lift-push*2.5,
      pf=push*.8-A.run*.35*Math.max(0,sq)*Math.max(0,cq),tb=cq<0?pf*.95:pf*.35;
    lx=lerp(lx,x+f*lerp(i?-7:11,i?-4:6,m),A.air);ly=lerp(ly,y-lerp(i?9:17,i?1:3,m),A.air);
    pf=lerp(pf,lerp(.25,.6,m),A.air);tb=lerp(tb,.15,A.air);
    if(iw>.001&&!hop){const F=SS.f[i];lx=lerp(lx,x+f*F[0],iw);ly=lerp(ly,y+F[1],iw);pf=lerp(pf,F[2],iw);tb=lerp(tb,F[2]*.6,iw)}                                       // signature stance: foot placement
    if(tum>.01){lx+=Math.sin(ck*15+i*2.4)*8*tum;ly+=Math.cos(ck*12+i)*7*tum}                                     // flailing while tumbling
    if(hop&&!i){lx=lerp(x+f*2,lx,A.air);ly=lerp(y,ly,A.air)}
    if(A.skA>.01){const k=A.skA;lx=lerp(lx,x+f*(i?-3:17),k);ly=lerp(ly,y,k);if(!i){pf=lerp(pf,-.35,k);tb=lerp(tb,0,k)}}               // SKID: front leg braced & planted, rear leg folded under the hip                                                     // single foot planted under the hip
    if(i&&A.bf>.01){const hp=BIO.heel*A.bf*(.55+.45*A.pw),l5=5*s;lx+=f*l5*(1-Math.cos(hp));ly-=l5*Math.sin(hp);pf=lerp(pf,hp,A.gf);tb=lerp(tb,hp,A.gf)}   // REAR FOOT PIVOT: ball planted, ankle = ball - 5s(cos, -sin)
    else if(!i)lx+=f*(A.stp+4*A.ob);                                                                              // lead foot steps in under the moving CoM
    if(rz==3&&P>.002){lx+=rd*(i?13:17)*P;ly-=(i?6:10)*P;pf=lerp(pf,-.3,P)}                                          // leg kick / sweep: both feet fly out
    if(SPORT=='soccer'&&SB.body&&A.air<1&&y>SB.fy-60)ly+=(sbGround(lx)-sbGround(x))*(1-A.air);                       // feet follow the slope of a ramp
    if(kick&&!i){atkHand(u,A.wu,x,by,f,A.k,SMEAR.hold/A.dur);lx=AH[0]+f*8;ly=AH[1]+26;pf=.3;tb=0}                                 // armless: kick along the punch path
    ikSmooth(A,gm,KL[i],x,y,lx,ly,(kick&&!i)||P>.05||A.bf>.05?MOVE.atkR:MOVE.legR);                                                 // no joint pops between run / air / landing
    legIK(IKO,rx,pY,SM[0],SM[1],AP.th,AP.sh,f*L.kneeBend);G.jx=IKO[0];G.jy=IKO[1];G.ex=IKO[2];G.ey=IKO[3];
    const F=A.pfs,fR=A.bf>.05?MOVE.atkR:26;if(!gm){F[i]=damp(F[i],pf,fR,DT);F[i+2]=damp(F[i+2],tb,fR,DT)}G.pf=F[i];G.tb=F[i+2]}
  // ----- ARMS: idle = guard. Run = swing. Air = tuck on the way up / spread to stabilise on the way down. Attack = wind-up -> snap -> recovery.
  // Shoulders sit on the chest and twist (lead shoulder coils back in the wind-up, drives through on the strike). Hands clench on attacks.
  // DISMEMBERMENT: role 0 = attacking / weapon arm (lead arm, or the rear arm if the lead one is gone), role 1 = guard arm (needs both arms)
  const tw=A.tw,ox=cX-x,oy=cY-(by-50);
  const atk=u>=0&&A.k!=2&&!kick&&A.D,sa=atk&&A.arm&&lm.a0&&lm.a1?1:0;                                               // sa = the arm that throws this blow
  for(let j=0;j<2;j++){const G=R.arm[j],sx=cX+f*(j?-1:1)*(AP.shW*Math.sin(BIO.sh0+A.sy2)+2.5*tw*Math.min(s,1.4)),sy=cY+(j?1:0);G.rx=sx;G.ry=sy;G.on=1;G.stump=0;
    if(j?!(lm.a0&&lm.a1):!(lm.a0||lm.a1)){G.on=0;G.stump=1;G.jx=sx+f*(j?-5:5);G.jy=sy+5;continue}             // shoulder stump
    const q=ph+(j?0:Math.PI),sw=(j?1:swF)*A.run;
    let hx=lerp(x+f*(j?3:16),x+f*Math.sin(q)*L.armSwing,sw),hy=lerp(by-(j?60:64),by-L.restY-L.armRaise*sw,sw);
    const ao=(j||swF)?A.air:A.air*.35,ak=A.asc/(A.asc+A.dsc+1e-3);
    hx=lerp(hx,lerp(x+f*(j?-21:23)+Math.sin(ck*4.2+j*2)*2.5,x+f*(j?4:10),ak),ao);hy=lerp(hy,lerp(by-(j?61:64),by-(j?53:57),ak),ao);
    if(iw>.001){hx=lerp(hx,x+f*SS.h[j][0],iw);hy=lerp(hy,by-50+SS.h[j][1],iw)}                                    // signature guard
    hx+=ox;hy+=oy;let gw=0;
    if(atk&&j===sa){const D=A.D,v=A.v,s1=A.wu,s2=s1+(1-s1)*.35,s3=Math.min(.95,s2+SMEAR.hold/A.sd);                  // STRIKING ARM
      STK.x=sx;STK.y=sy;STK.f=f;STK.D=D;STK.h=A.sg%2&&D.hit2?D.hit2:D.hit;
      if(v<s1){strikePt(0);const t=ahE(v/s1);hx=lerp(hx,AH[0],t);hy=lerp(hy,AH[1],t);gw=t}
      else if(v<s3){const q=Math.min(1,(v-s1)/(s2-s1));strikePt(reachOf(q));hx=AH[0];hy=AH[1];gw=1-bS((q-.7)/.3)}       // elbow on the ribs until the last 30 %
      else{strikePt(1);const t=ahC((v-s3)/(1-s3));hx=lerp(AH[0],hx,t);hy=lerp(AH[1],hy,t);gw=.6*bS(t*1.6-.6)*(1-t)}     // straight line back to the guard
      if(A.ob>.02){hx+=f*3*A.ob;hy+=7*A.ob}}
    else if(atk||A.gd>.02){const t=atk?1:A.gd;                                                                      // GUARD HAND: fist welded to the head
      hx=lerp(hx,R.hx+f*(j?6:8),t);hy=lerp(hy,R.hy+(j?8:-3),t);gw=t}                                                 //   rear hand = jaw, lead hand = temple with the forearm over the liver
    if(rz==2&&P>.02){hx=lerp(hx,pX+f*7,P*.75);hy=lerp(hy,pY-9,P*.75)}                                               // liver shot: the arms close over the stomach
    if(A.cast>.01){hx=lerp(hx,x+f*(j?-8:8),A.cast);hy=lerp(hy,by-88-AP.dy,A.cast)}                                    // ultimate cast: both arms raised
    if(tum>.01){hx+=Math.sin(ck*17+j*2.1)*10*tum;hy+=Math.cos(ck*13.5+j*1.3)*9*tum-7*tum}                       // flailing arms
    ikSmooth(A,gm,KH[j],x,by,hx,hy,atk&&j!==sa?110:u>=0||P>.05?MOVE.atkR:MOVE.armR);                                         // smooth hand targets (attacks stay snappy)
    ik2(IKO,sx,sy,SM[0],SM[1],AP.up,AP.fo,f*L.elbowBend);if(!gm)A.gw[j]=damp(A.gw[j],gw,60,DT);
    if(A.gw[j]>.01){const ex=cX+f*(j?4:6),ey=cY+(j?11:13),w=A.gw[j]*Math.max(0,Math.min(1,(28-Math.hypot(IKO[2]-ex,IKO[3]-ey))/7));IKO[0]=lerp(IKO[0],ex,w);IKO[1]=lerp(IKO[1],ey,w)}   // elbow tucked to the ribs (upper arm foreshortened)
    const dl=Math.hypot(IKO[2]-IKO[0],IKO[3]-IKO[1])||1;
    G.jx=IKO[0];G.jy=IKO[1];G.ex=IKO[2];G.ey=IKO[3];G.dx=(IKO[2]-IKO[0])/dl;G.dy=(IKO[3]-IKO[1])/dl;
    G.fist=(!j&&hold)||jc=='brawler'||wk=='kunai'?1:lerp(A.fs,SS.fi[j],iw)}
  // ----- VISOR: focus on attack, widen on hit, flare on Ultimate (the real Shadow glows violet while its mirrors are out) -----
  const shReal=jc=='shadow'&&!gm&&ents.some(e=>e.k=='mirror'&&e.o===p.id&&e.alive);
  R.foc=A.eF;R.wide=A.eW;R.flare=Math.max(A.eU,shReal?.35:0);
  // ----- body transform (mirrored into RTM so the cloth chains know where their anchors are in the world) -----
  tmI();
  if(p.held){tmT(x,y-40);tmR(Math.PI);tmT(-x,-(y-40))}
  else{if(A.vk>.005){const cy=y-40*sz;tmT(x,cy);tmR(A.va);tmS(1+A.vk,1/(1+A.vk));tmR(-A.va);tmT(-x,-cy)}if(A.rot){const cy=y-40*sz;tmT(x,cy);tmR(A.rot);tmT(-x,-cy)}tmT(x,y+A.bob);tmR(A.tilt);tmS(A.sx*sz,A.sy*sz);tmT(-x,-y)}
  const K=artSet(a,p.col,p.pi,ck),ba=gm?.55:(p.dg>0||p.inv>0?.5:1),AC=[a.cloth.c,a.cloth.s,a.cloth.b],CH=[A.chC,A.chS,A.chB];K.flash=!gm&&(p.stun>0&&!(p.fal>0)||A.flash>0)?1:0;
  for(let i=0;i<3;i++)if(AC[i]&&!CH[i])CH[i]=A[i?i==1?'chS':'chB':'chC']=chNew(CLOTH.nodes);
  if(!gm){const wd=rigWind(ck+(p.id|0)*1.7),cdt=hs>0&&players.length?0:DT;                                     // hit-stop: the cloth freezes with the rest of the frame
    for(let i=0;i<3;i++){const d=AC[i];if(!d)continue;clothAt(R,d);chStep(CH[i],tmX(CA[0],CA[1]),tmY(CA[0],CA[1]),d.seg*sz,d.grav||(i==1?540:240),i==1?wd*.6:wd,cdt,f)}
    if(A.whip&&cdt===DT){const w=A.whip,q=CLOTH;A.whip=0;   // impulse kicks (wait for the freeze to end): 1 = strike whip, 2 = dash / dodge burst, -1 = hit fling
      for(let i=0;i<3;i++){if(!AC[i])continue;const m=i==2?1:.7;if(w==2)chWhip(CH[i],-Math.sign(p.vx||f)*q.kDash*m,-.5*m);else if(w>0)chWhip(CH[i],-f*q.kAtk*m,-1.1*m);else chWhip(CH[i],Math.sign(p.vx||-f)*q.kHit*m,-1.4*m)}}}
  K.d3=model3D();ctx.save();ctx.globalAlpha=ba;for(let i=0;i<3;i++)if(AC[i]&&CH[i].ok)clothDraw(ctx,CH[i],AC[i],gm?dec:0,sz,K);ctx.restore();                          // capes, sashes and tails behind the body
  ctx.save();
  if(p.held){ctx.translate(x,y-40);ctx.rotate(Math.PI);ctx.translate(-x,-(y-40))}                      // piledriver victim hangs upside down
  else{if(A.vk>.005){const cy=y-40*sz;ctx.translate(x,cy);ctx.rotate(A.va);ctx.scale(1+A.vk,1/(1+A.vk));ctx.rotate(-A.va);ctx.translate(-x,-cy)}   // DAMAGE STRETCH along the knockback vector (world axis, area-preserving)
    if(A.rot){const cy=y-40*sz;ctx.translate(x,cy);ctx.rotate(A.rot);ctx.translate(-x,-cy)}           // knockback tumble about the body centre
    ctx.translate(x,y+A.bob);ctx.rotate(A.tilt);ctx.scale(A.sx*sz,A.sy*sz);ctx.translate(-x,-y)}           // lean + squash/stretch pivot at the feet
  ctx.globalAlpha=ba;ctx.lineCap='round';ctx.lineJoin='round';
  let blur=0,gcol=p.col;
  if(p.pi||gm){gcol=gm?'#fff':(p.pi==1?'#fff':p.col);blur=14}
  else if(p.glow||p.cls=='custom'){blur=p.glow?16+4*Math.sin(fr*.1):10}                                  // roster preview glow / custom neon
  if(!gm)smearDraw(ctx,A,x,by,f,p.col,1,kick);                                                               // SMEAR crescent behind the body
  // ----- weapon: rests in the signature stance, is carried on the move, follows the forearm on a strike -----
  const A0=R.arm[0];let H=HGF;                                                                           // armless: hand gear rides on the kicking foot
  if(A0.on){H=HG0;H[0]=A0.ex;H[1]=A0.ey;H[2]=A0.dx;H[3]=A0.dy}else{H[0]=R.leg[0].ex;H[1]=R.leg[0].ey-4;H[2]=f;H[3]=0}
  {const S=a.stance,aw=A.aw||0,dd=wk=='doodle'&&a.weapon!='doodle',sg=f<0?-1:1;K.wk=wk;K.wp=p.wp?0:p.carry||p.swinging?'back':'hand';K.iw=iw;K.aw=aw;K.head=p.c.head;K.sport=SPORT?1:0;
    K.wa=angL(dd?-.6:angL(S.carry,SS.wa,iw),Math.atan2(H[3],H[2]*sg),aw);if(A.cast>.01)K.wa=angL(K.wa,-1.57,A.cast);K.wa2=lerp(S.weaponAngle,Math.atan2(R.arm[1].dy,R.arm[1].dx*sg),aw*.5);
    K.gr=dd?0:SS.gr*iw;K.wx=H[0];K.wy=H[1];K.pull=wk=='bow'&&u>=0&&A.k!=2?Math.max(0,1-Math.max(0,A.v-A.wu)*7):0;K.orb=.25*iw+.8*aw+.6*A.cast;K.bash=p.k==1&&p.kc=='valkyrie'&&p.an>0?1:0;
    if(K.flash)K.bcol='#fff';K.blur=blur;K.gcol=gcol;K.eye=jc=='shadow'?(gm?'#ffffff':shReal?'#e9d5ff':null):null;                                  // mirror copies have plain white eyes, the real Shadow glows violet
    if(wk=='staff')staffFloat(R,K,iw*(1-A.cast));if(wk=='bow'&&aw>.01)K.wa=lerp(K.wa,.12*K.wa,aw);K.wb=(wk=='scythe'||wk=='staff')&&iw>.5&&A.cast<.2?1:0}
  if(!(K.d3&&!(wk=='doodle'&&!DOODLE)&&FIG3.battle(ctx,R,K,p,gm||p.held||A.rot?null:A.fl3)))artFig(ctx,R,K);const HX=R.hx,HY=R.hy;                      // 2D art, or the low-poly model (Settings > Fighter models)
  ctx.shadowBlur=0;ctx.globalAlpha=ba;
  if(p.wp)drawWpnHeld(p,H,f);                                                             // chaos weapon in hand
  if(phOn()&&PH.lw>=0&&unit(p)===PH.lw){ctx.globalAlpha=ba;phCrown(ctx,HX,HY,artHat(a))}   // GOLDEN CROWN: last round's winner
  if(p.par>0){ctx.strokeStyle='#fde047';ctx.lineWidth=5;const a=f>0?-1.1:Math.PI-1.1;ctx.beginPath();ctx.arc(x+f*20,by-48,32,a,a+2.2);ctx.stroke()}
  if(p.an>12&&p.k==1&&p.kc=='mage'&&!p.mv){const q=(p.an-12)/p.c.sp.wind,R=p.c.sp.w/2*(p.sz||1);   // BLINK TELEGRAPH: shockwave-sized ring at the destination, closing in for 5f
    ctx.globalAlpha=.95;ctx.strokeStyle='#e9d5ff';ctx.shadowColor='#a855f7';ctx.shadowBlur=16;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(x,by-40,R,R*.5,0,0,7);ctx.stroke();
    ctx.strokeStyle='#c084fc';ctx.lineWidth=5;ctx.beginPath();ctx.ellipse(x,by-40,R*(.25+.75*q),R*.5*(.25+.75*q),0,0,7);ctx.stroke();
    ctx.globalAlpha=.18;ctx.fillStyle='#a855f7';ctx.beginPath();ctx.ellipse(x,by-40,R,R*.5,0,0,7);ctx.fill();ctx.globalAlpha=1;ctx.shadowBlur=0}
  else if(p.an>12&&p.k!=2){ctx.globalAlpha=.9;ctx.strokeStyle='#fb7185';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,by-40,18+(p.an-12)*3,0,7);ctx.stroke();ctx.globalAlpha=1}   // WIND-UP TELL
  else if(p.an>0&&A.u>=0&&A.u<.75&&!SPORT){ // swing effects
    ctx.globalAlpha=Math.min(1,p.an/12);ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();
    const k=p.k,cl=k?p.kc:p.jc;
    if(k==2){ctx.strokeStyle='#facc15';ctx.lineWidth=6;ctx.arc(x,by-40,40+150*(1-p.an/16),0,7)}
    else if((cl=='tank'||cl=='mage')&&k)ctx.arc(x,y,20+120*(1-p.an/12),Math.PI,0);
    else if((cl=='ninja'||cl=='reaper')&&k){ctx.lineWidth=cl=='reaper'?7:3;ctx.moveTo(x-f*10,by-40);ctx.lineTo(x-f*(cl=='reaper'?120:70),by-40)}
    else if(cl=='brawler'&&k){ctx.moveTo(x+f*26,by-30);ctx.lineTo(x+f*26,by-100)}
    else if(cl=='grappler'&&k){ctx.lineWidth=5;ctx.arc(x+f*38,by-46,20,0,7)}
    else if(cl=='reaper'){const a=f>0?-1.2:Math.PI-1.2;ctx.arc(x+f*20,by-46,60,a,a+2.4)}
    else if(cl=='monk'&&k)ctx.arc(x+f*30,by-50,18,0,7);
    else if(cl=='valkyrie'&&k){ctx.lineWidth=5;ctx.strokeStyle='#5eead4';ctx.arc(x+f*34,by-46,26,f>0?-1.1:Math.PI-1.1,f>0?1.1:Math.PI+1.1)}
    else if(cl=='samurai'&&k){ctx.lineWidth=5;ctx.strokeStyle='#f5d0fe';ctx.moveTo(x-f*130,by-46);ctx.quadraticCurveTo(x,by-58,x+f*62,by-40)}
    else if((cl=='engineer'||cl=='shadow'||cl=='pirate')&&k){}
    else{const a=f>0?-1:Math.PI-1;ctx.arc(x+f*34,by-48,28,a,a+2)}
    ctx.stroke();ctx.globalAlpha=1}
  ctx.restore();
  if(p.ice>0)drawIce(x,y,sz,p.ice);                                                          // frozen solid
  if(p.rk){ctx.save();ctx.globalCompositeOperation='lighter';const d=p.rk.d,fl=1+.3*Math.sin(fr*1.3);   // rocket booster jet
    for(let i=0;i<6;i++){const k=i/5;ctx.globalAlpha=(1-k)*.8;ctx.fillStyle=k<.3?'#fff7cc':k<.6?'#fdba74':'#ef4444';ctx.beginPath();ctx.arc(x-d*(16+k*46*fl),y-40*sz+Math.sin(fr*.9+i)*3,(9-k*5)*sz*fl,0,7);ctx.fill()}ctx.restore()}
  if(gm)return;
  if((p.ult||0)>=100){ctx.strokeStyle='#facc15';ctx.lineWidth=3;ctx.globalAlpha=.4+.3*Math.sin(fr*.3);ctx.beginPath();ctx.arc(x,y-40,48,0,7);ctx.stroke();ctx.globalAlpha=1}
  if(dbg){ctx.fillStyle='#fff';ctx.font='11px system-ui';ctx.textAlign='center';ctx.fillText(A.st+' '+A.t.toFixed(1)+'s',x,y+16)}
  ctx.shadowBlur=0;
  if(p.sh>0){ctx.fillStyle='#67e8f9';ctx.strokeStyle='#a5f3fc';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y-40,52,0,7);
    ctx.globalAlpha=.15+.1*p.sh;ctx.fill();ctx.globalAlpha=.7;ctx.stroke();ctx.globalAlpha=1}
  if(p.sb>0){ctx.strokeStyle='#fde047';ctx.lineWidth=2;for(let i=0;i<3;i++){ctx.globalAlpha=.6-i*.18;ctx.beginPath();
    ctx.moveTo(x-f*(14+i*10),y-12-i*14);ctx.lineTo(x-f*(34+i*10),y-12-i*14);ctx.stroke()}ctx.globalAlpha=1}
  if(SPORT){sportPlate(p,x,y,mine);return}
  const bw=64+(sz-1)*40,bx=x-bw/2,byy=y-122*sz-(p.carry?46:0),r=Math.max(0,p.hp/p.mhp);
  ctx.fillStyle='#000a';ctx.fillRect(bx-1,byy-1,bw+2,10);
  ctx.fillStyle=hpCol(r,80,50);ctx.fillRect(bx,byy,bw*r,8);
  ctx.fillStyle='#000a';ctx.fillRect(bx-1,byy+10,bw+2,6);
  ctx.fillStyle=p.q>0?'#38bdf8':'#facc15';ctx.fillRect(bx,byy+11,bw*Math.max(0,1-p.q),4);
  ctx.fillStyle='#fff';ctx.font='12px system-ui';ctx.textAlign='center';
  ctx.fillText(p.name+' '+p.c.n+(mine?'  ▼ YOU':'')+(p.pi?' ✦':''),x,byy-5);
  if(phOn()&&PH.sn>=2&&unit(p)===PH.su)phBadge(x,byy-24,PH.sn);
  if(p.wp){const W0=WPN[p.wp.k],yy=byy-(phOn()&&PH.sn>=2&&unit(p)===PH.su?42:22);ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.fillStyle=W0.col;ctx.fillText(W0.ic+' '+W0.n+' x'+p.wp.n,x,yy)}
}
/* ---------- ultimate entities ---------- */
function floorAt(x){const s=PL.filter(q=>!q.gone&&x>q.x&&x<q.x+q.w).sort((a,b)=>a.y-b.y)[0];return s?s.y:H+20}
function drawEnt(e){
  ctx.save();ctx.lineCap='round';
  switch(e.k){
  case'zone':zoneDraw(e);break;
  case'clone':{const o=players[e.o],a=o?artOf(o):ART.ninja,col=o?o.col:C.ninja.col;                              // Shadow Clone Flurry: dashing copies of the caster
    for(let i=3;i>=0;i--){ctx.globalAlpha=i?.42/(i+1):.92;ctx.save();ctx.translate(e.x-e.dir*i*22,e.y);ctx.scale(e.dir,1);drawSprite(ctx,artSprite(a,col,o?o.pi:0,'dash',i?'#818cf8':null,o&&o.c.head));ctx.restore()}}
    ctx.globalAlpha=.9;ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(e.x+e.dir*8,e.y-78);ctx.lineTo(e.x+e.dir*46,e.y-18);ctx.stroke();break;
  case'wave':if(e.rock){ctx.fillStyle='#78716c';ctx.strokeStyle='#d6d3d1';ctx.lineWidth=2;for(let i=-1;i<=1;i++){const bx=e.x+i*16,h=34+14*Math.abs(Math.sin(e.tk*.3+i));
      ctx.beginPath();ctx.moveTo(bx-13,e.y);ctx.lineTo(bx-3,e.y-h);ctx.lineTo(bx+4,e.y-h*.7);ctx.lineTo(bx+13,e.y);ctx.closePath();ctx.fill();ctx.stroke()}}
    else for(let i=-2;i<=2;i++){const bx=e.x+i*12,h=36+22*Math.abs(Math.sin(e.tk*.35+i*1.3));ctx.fillStyle=i%2?'#fb923c':'#fbbf24';
      ctx.beginPath();ctx.moveTo(bx-9,e.y);ctx.quadraticCurveTo(bx-3,e.y-h*.6,bx,e.y-h);ctx.quadraticCurveTo(bx+3,e.y-h*.6,bx+9,e.y);ctx.fill()}break;
  case'rain':if(e.tk<25){const t=e.tk/25,fx2=lerp(e.sx,e.x,t),fy2=lerp(e.sy,-60,t);ctx.fillStyle='#fde047';ctx.shadowColor='#fde047';ctx.shadowBlur=18;ctx.beginPath();ctx.arc(fx2,fy2,8,0,7);ctx.fill()}
    else if(e.tk<268){ctx.fillStyle='rgba(250,204,21,.07)';ctx.fillRect(e.x-150,-300,300,H+400);ctx.strokeStyle='#fde68a';ctx.lineWidth=2;ctx.globalAlpha=.8;
      for(let i=0;i<20;i++){const ax=e.x-150+((i*89+e.tk*7)%300),ay=((e.tk*17+i*57)%760)-120;ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(ax+3,ay+18);ctx.stroke()}}break;
  case'hole':{const r=36+8*Math.sin(e.tk*.5);ctx.fillStyle='#0b0220';ctx.shadowColor='#a855f7';ctx.shadowBlur=30;ctx.beginPath();ctx.arc(e.x,e.y,r,0,7);ctx.fill();
    ctx.strokeStyle='#c084fc';ctx.lineWidth=3;for(let i=0;i<4;i++){const q=1-((e.tk*.03+i/4)%1);ctx.globalAlpha=1-q;ctx.beginPath();ctx.arc(e.x,e.y,30+q*270,0,7);ctx.stroke()}break}
  case'mark':{const t=players[e.tid];if(!t)break;const x=t.x,y=t.y-110+Math.sin(e.tk*.2)*4;ctx.fillStyle='#f1f5f9';ctx.beginPath();ctx.arc(x,y,13,0,7);ctx.fill();ctx.fillRect(x-7,y+8,14,8);
    ctx.fillStyle='#0f172a';ctx.beginPath();ctx.arc(x-5,y-1,3.5,0,7);ctx.arc(x+5,y-1,3.5,0,7);ctx.fill();
    ctx.strokeStyle='#f43f5e';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,20,-1.57,-1.57+6.28*e.tk/150);ctx.stroke();break}
  case'laser':{const ps=PL.filter(q=>e.x>q.x&&e.x<q.x+q.w),gy=ps.length?Math.max(...ps.map(q=>q.y)):H+60;   // the beam PIERCES every platform: it reaches the lowest floor (damage always hit the whole column)
    if(e.tk>=45&&e.tk<168)for(const q of ps)if(q.y<gy){ctx.save();ctx.fillStyle='#ecfeff';ctx.shadowColor='#22d3ee';ctx.shadowBlur=18;   // glowing burn-through where it crosses a platform
      ctx.beginPath();ctx.ellipse(e.x,q.y+2,16+4*Math.sin(e.tk*.7),4,0,0,7);ctx.fill();ctx.restore()}
    if(e.tk<45){ctx.strokeStyle='#f87171';ctx.lineWidth=2;ctx.setLineDash([8,8]);ctx.beginPath();ctx.moveTo(e.x,-400);ctx.lineTo(e.x,gy);ctx.stroke()}
    else if(e.tk<168){const w=36+4*Math.sin(e.tk);ctx.shadowColor='#22d3ee';ctx.shadowBlur=30;ctx.fillStyle='rgba(34,211,238,.35)';ctx.fillRect(e.x-w/2,-400,w,gy+400);
      ctx.fillStyle='#ecfeff';ctx.fillRect(e.x-w/5,-400,w*.4,gy+400);ctx.strokeStyle='#67e8f9';ctx.lineWidth=3;ctx.beginPath();ctx.arc(e.x,gy,22+8*Math.sin(e.tk*.6),Math.PI,0);ctx.stroke()}break}
  case'dragon':{ctx.shadowColor='#fbbf24';ctx.shadowBlur=24;
    for(let i=14;i>=0;i--){const px=e.x-e.dir*i*22,py=e.y+Math.sin(e.tk*.3-i*.6)*26;ctx.globalAlpha=1-i*.05;ctx.fillStyle=i%2?'#f59e0b':'#fde047';ctx.beginPath();ctx.arc(px,py,24-i*1.3,0,7);ctx.fill()}
    const hx=e.x,hy=e.y+Math.sin(e.tk*.3)*26;ctx.globalAlpha=1;ctx.fillStyle='#fef3c7';ctx.beginPath();ctx.arc(hx+e.dir*6,hy,22,0,7);ctx.fill();
    ctx.fillStyle='#7c2d12';ctx.beginPath();ctx.arc(hx+e.dir*14,hy-5,4,0,7);ctx.fill();ctx.strokeStyle='#fde047';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(hx+e.dir*26,hy);ctx.quadraticCurveTo(hx+e.dir*50,hy-16,hx+e.dir*64,hy+6);ctx.stroke();break}
  case'erupt':{const t=e.tk/40,h=170*Math.sin(Math.min(1,t*1.6)*Math.PI/2)*(1-t*.5);ctx.globalAlpha=1-t;
    for(let i=-2;i<=2;i++){ctx.fillStyle=i%2?'#f97316':'#fde047';ctx.beginPath();ctx.moveTo(e.x+i*14-10,e.y);ctx.quadraticCurveTo(e.x+i*14,e.y-h*(1-Math.abs(i)*.15),e.x+i*14+10,e.y);ctx.fill()}break}
  case'cut':{const t=players[e.tid];if(!t)break;const x=t.x,y=t.y-40,q=Math.min(1,e.tk/5),g=e.tk/26,a=-.5*e.dir;ctx.translate(x,y);ctx.rotate(a);ctx.strokeStyle='#fff';ctx.lineWidth=1.5+3*g*g;ctx.beginPath();ctx.moveTo(-64*e.dir,0);ctx.lineTo((-64+128*q)*e.dir,0);ctx.stroke();ctx.rotate(-a);   // the line stays on the target until the cut opens
    ctx.fillStyle='#f0abfc';for(let i=0;i<9;i++){const u=(g*1.3+i*.37)%1,r=18+44*hrand(i,3);ctx.globalAlpha=.9*(1-u);ctx.beginPath();ctx.ellipse(Math.cos(i*2.4)*r+u*14*e.dir,-34+Math.sin(i*2.4)*r*.6+u*62,4,2.2,i+e.tk*.12,0,7);ctx.fill()}break}
  case'ship':{const a=Math.min(1,e.tk/14,Math.max(0,190-e.tk)/40),b=Math.sin(e.tk*.07)*7;ctx.globalAlpha=a*.92;ctx.translate(e.x,e.y+b);ctx.scale(e.dir*.8,.8);ctx.rotate(Math.sin(e.tk*.07+1)*.03);ctx.lineJoin='round';   // Broadside: the ghost ship
    ctx.fillStyle='rgba(190,242,100,.16)';ctx.beginPath();ctx.ellipse(-6,-34,170,96,0,0,7);ctx.fill();
    ctx.fillStyle='#4d7c0f';for(const x of[-62,8,70])ctx.fillRect(x-3,-118,6,122);ctx.fillStyle='#d9f99d';for(const[x,w]of[[-62,30],[8,38],[70,28]])for(const[y,h]of[[-112,40],[-68,46]]){ctx.beginPath();ctx.moveTo(x-w,y);ctx.lineTo(x+w,y);ctx.quadraticCurveTo(x+w+16,y+h*.5,x+w-3,y+h);ctx.lineTo(x-w+5,y+h-6);ctx.lineTo(x-w*.5,y+h-13);ctx.quadraticCurveTo(x-w+12,y+h*.5,x-w,y);ctx.fill()}
    ctx.fillStyle='#365314';ctx.beginPath();ctx.moveTo(-122,-26);ctx.lineTo(-78,-20);ctx.lineTo(-70,-4);ctx.lineTo(98,-4);ctx.lineTo(150,-26);ctx.lineTo(112,24);ctx.quadraticCurveTo(100,38,70,38);ctx.lineTo(-88,38);ctx.quadraticCurveTo(-112,30,-122,-26);ctx.fill();ctx.fillStyle='#84cc16';ctx.fillRect(-104,2,208,4);
    for(let i=0;i<5;i++){const x=-76+i*36;ctx.fillStyle='#1a2e05';ctx.fillRect(x,12,16,13);ctx.fillStyle=(e.tk-i*12)%60<6&&e.tk>8?'#fef08a':'#a3e635';ctx.fillRect(x+4,16,8,5)}
    ctx.fillStyle='#1a2e05';ctx.beginPath();ctx.moveTo(8,-142);ctx.lineTo(46,-134);ctx.lineTo(8,-122);ctx.fill();break}
  case'ball':{ctx.globalAlpha=.4;ctx.strokeStyle='#bef264';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(e.x,e.y-e.vy*3.2);ctx.lineTo(e.x,e.y);ctx.stroke();ctx.globalAlpha=1;ctx.fillStyle='#1a2e05';ctx.strokeStyle='#bef264';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(e.x,e.y,10,0,7);ctx.fill();ctx.stroke();
    const gy=floorAt(e.x);if(gy<H&&gy>e.y){ctx.globalAlpha=.7;ctx.beginPath();ctx.ellipse(e.x,gy,34,6,0,0,7);ctx.stroke()}break}
  case'shock':{const t=e.tk/24;ctx.globalAlpha=1-t;ctx.strokeStyle='#fde68a';ctx.lineWidth=6;ctx.beginPath();ctx.ellipse(e.x,e.y,20+240*t,6+30*t,0,0,7);ctx.stroke();break}
  }
  ctx.restore()}
// ⏫ jump pad: base, coil spring, glowing top plate, rising chevrons. The spring pops up from p.pdc (sim state), so rollback / replays draw it right.
function drawPads(M){const P=M.pads;if(!P||!padsOn())return;
  for(let i=0;i<P.length;i++){const d=P[i],s0=PL[d.pi];if(!s0)continue;
    const mv=s0.mv&&s0.px!=null,sx=mv?s0.px+(s0.x-s0.px)*alpha:s0.x,sy=mv?s0.py+(s0.y-s0.py)*alpha:s0.y;   // ride the interpolated platform
    let k=0;for(const p of players)if(p.pdi===i&&p.pdc>0)k=Math.max(k,p.pdc/PAD.cd);
    const x=sx+d.o,w=d.w,cx=x+w/2,pu=.5+.5*Math.sin(fr*.12+i*2),hg=7+(k>0?Math.sin(k*Math.PI)*16:0),top=sy-hg;
    ctx.save();
    ctx.fillStyle='#1f2937';ctx.fillRect(x-3,sy-3,w+6,3);                                  // base plate
    ctx.strokeStyle='#cbd5e1';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cx-w*.3,sy-3);       // coil
    for(let j=1;j<=6;j++)ctx.lineTo(cx+(j%2?w*.3:-w*.3),sy-3-(hg-6)*j/6);ctx.stroke();
    ctx.shadowColor='#4ade80';ctx.shadowBlur=8+pu*8+k*16;ctx.fillStyle=k>0?'#bbf7d0':'#22c55e';ctx.fillRect(x,top-4,w,5);   // top plate
    ctx.shadowBlur=0;ctx.fillStyle='#fde047';for(let j=0;j<3;j++)ctx.fillRect(x+6+j*(w-16)/2,top-3,4,3);
    ctx.globalAlpha=.25+.35*pu+.4*k;ctx.strokeStyle='#86efac';ctx.lineWidth=3;ctx.lineJoin='round';   // chevrons drifting upward
    for(let c=0;c<2;c++){const cy=top-14-c*13-(fr*.5)%13;ctx.beginPath();ctx.moveTo(cx-9,cy+6);ctx.lineTo(cx,cy);ctx.lineTo(cx+9,cy+6);ctx.stroke()}
    ctx.restore()}}
/* ---- 🧱🕹️ Environmental Chaos: drawing (reads sim state, never writes it) ---- */
const hrand=(i,k)=>{const v=Math.sin(i*127.1+k*311.7)*43758.5453;return v-Math.floor(v)};   // stable per-platform "random" (same cracks every frame)
function envFx(M){ // reacts to state CHANGES: a fresh shatter spawns debris, a platform that just reformed sparkles
  for(const s of PL){if(!s.cr)continue;const g=s.gone||0,pg=s._pg||0;
    if(g>0&&pg==0&&g>(SPORT?RACE.regen:PLAT.regen)-30){                                                        // just shattered (the age check skips a rollback that "un-shatters")
      for(let k=0;k<16;k++)DEB.push({x:s.x+Math.random()*s.w,y:s.y+Math.random()*10,vx:(Math.random()-.5)*7,vy:-1-Math.random()*6,
        w:6+Math.random()*16,h:5+Math.random()*8,r:Math.random()*3,vr:(Math.random()-.5)*.5,t:2.2+Math.random(),c:k%3?M.col:M.top});
      for(let k=0;k<3;k++)burst(s.x+s.w*(k+.5)/3,s.y,k==1?'#fde68a':M.top,8)}
    else if(g==0&&pg>0&&pg<=3){burst(s.x+s.w/2,s.y,'#e0f2fe',14);fx.push({x:s.x+s.w/2,y:s.y,r:s.w*.55,t:12})}   // snapped solid
    s._pg=g}}
function plCracks(s,i){const d=s.cr-s.hp,L=s.x,w=s.w,y=s.y,h=s.h||16;ctx.save();ctx.lineCap='round';
  if(s.hp<=1){const pu=.5+.5*Math.sin(fr*.35+i);ctx.shadowColor='#fb923c';ctx.shadowBlur=8+8*pu;ctx.strokeStyle='rgba(253,186,116,'+(.65+.35*pu)+')';ctx.lineWidth=2.2}   // 1 HP: jagged glowing
  else{ctx.strokeStyle='rgba(15,23,42,.75)';ctx.lineWidth=1.4}                                // 2 HP: thin dark fractures
  const n=s.hp<=1?5:2*d;for(let k=0;k<n;k++){let x=L+w*(.1+.8*hrand(i,k)),yy=y;ctx.beginPath();ctx.moveTo(x,yy);
    const seg=s.hp<=1?4:2;for(let j=1;j<=seg;j++){x+=(hrand(i,k*7+j)-.5)*(s.hp<=1?22:12);yy=y+h*j/seg;ctx.lineTo(x,Math.min(y+h,yy))}ctx.stroke()}
  ctx.restore()}
function plGhost(s){const a=1-s.gone/PLAT.ghost;if(a<=0)return;                             // reforming: silhouette fades in over the last 1.5 s
  ctx.save();ctx.globalAlpha=a*.45*(.8+.2*Math.sin(fr*.6));ctx.fillStyle='#bae6fd';ctx.fillRect(s.x,s.y,s.w,s.h||16);
  ctx.globalAlpha=a*.9;ctx.strokeStyle='#e0f2fe';ctx.setLineDash([6,5]);ctx.lineDashOffset=-fr*.8;ctx.lineWidth=1.5;ctx.strokeRect(s.x,s.y,s.w,s.h||16);ctx.restore()}
function drawDebris(){if(!DEB.length)return;const k=Math.min(DT*60,3);                      // frame-time physics: bounce off intact platforms below
  for(const d of DEB){d.vy+=.45*k;const py=d.y;d.x+=d.vx*k;d.y+=d.vy*k;d.r+=d.vr*k;d.t-=DT;
    if(d.vy>0)for(const s of PL)if(!s.gone&&d.x>s.x&&d.x<s.x+s.w&&py<=s.y&&d.y>=s.y){d.y=s.y;d.vy*=-.42;d.vx*=.7;d.vr*=.6;if(d.vy>-1)d.vy=0;break}}
  for(let i=DEB.length-1;i>=0;i--)if(DEB[i].t<=0||DEB[i].y>H+500)DEB.splice(i,1);
  for(const d of DEB){ctx.save();ctx.globalAlpha=Math.min(1,d.t/.6);ctx.translate(d.x,d.y);ctx.rotate(d.r);ctx.fillStyle=d.c;ctx.fillRect(-d.w/2,-d.h/2,d.w,d.h);
    ctx.strokeStyle='rgba(0,0,0,.35)';ctx.lineWidth=1;ctx.strokeRect(-d.w/2,-d.h/2,d.w,d.h);ctx.restore()}}
function drawLevers(){LEVERS.forEach((L,j)=>{const tg=L.s?.75:-.75;LVA[j]=LVA[j]==null?tg:LVA[j]+(tg-LVA[j])*Math.min(1,DT*18);   // handle swings to its new side
  const a=LVA[j],x=L.x,y=L.y,ready=L.cd<=0,act=L.t>0,pu=.5+.5*Math.sin(fr*.25),hc=L.hz=='lava'?'#ef4444':'#38bdf8';ctx.save();
  ctx.fillStyle='#374151';ctx.fillRect(x-16,y-14,32,14);ctx.fillStyle='#1f2937';ctx.fillRect(x-17,y-3,34,3);   // housing
  ctx.fillStyle='#facc15';for(let k=0;k<4;k++)ctx.fillRect(x-14+k*8,y-12,4,6);                               // hazard stripes
  const hx=x+Math.sin(a)*34,hy=y-12-Math.cos(a)*34;ctx.strokeStyle='#9ca3af';ctx.lineWidth=4;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y-12);ctx.lineTo(hx,hy);ctx.stroke();
  ctx.fillStyle=hc;ctx.shadowColor=hc;ctx.shadowBlur=ready?10+pu*10:0;ctx.beginPath();ctx.arc(hx,hy,7,0,7);ctx.fill();ctx.shadowBlur=0;
  if(!ready){ctx.strokeStyle=act?'#f87171':'#64748b';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y-62,9,-Math.PI/2,-Math.PI/2+Math.PI*2*(1-L.cd/LEVER.cd));ctx.stroke()}   // cooldown ring
  else{ctx.globalAlpha=.45+.45*pu;ctx.fillStyle='#4ade80';ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.fillText(L.hz=='lava'?'🌋 HIT!':'🌪️ HIT!',x,y-58)}
  if(act){ctx.globalAlpha=.5+.5*Math.sin(fr*.5);ctx.fillStyle='#ef4444';ctx.beginPath();ctx.arc(x,y-7,3.5,0,7);ctx.fill()}   // beacon while the hazard runs
  ctx.restore()})}
function drawHazards(){const X=MX(),x0=X[0]-400,span=X[1]-X[0]+800;
  const fy=floodY();if(fy!=null){const g=ctx.createLinearGradient(0,fy-20,0,fy+260);g.addColorStop(0,'#ffb347');g.addColorStop(.25,'#ff5a1f');g.addColorStop(1,'#5a0d00');
    ctx.fillStyle='rgba(255,120,40,.18)';ctx.fillRect(x0,fy-60,span,60);ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x0,H+900);
    for(let x=x0;x<=x0+span;x+=20)ctx.lineTo(x,fy+Math.sin(x*.035+fr*.08)*5);ctx.lineTo(x0+span,H+900);ctx.fill();
    for(let k=0;k<22;k++){const u=((fr*(.6+.2*(k%3))+k*53)%140)/140,sx=x0+(k*331%span),sy=fy-8-u*120;   // steam puffs
      ctx.globalAlpha=(1-u)*.28;ctx.fillStyle='#f1f5f9';ctx.beginPath();ctx.arc(sx+Math.sin(u*6+k)*10,sy,8+u*22,0,7);ctx.fill()}ctx.globalAlpha=1}
  const Wd=hzAct('wind');if(Wd){const k=hzK(Wd),d=Wd.dir;ctx.save();ctx.strokeStyle='#e0f2fe';ctx.lineCap='round';
    for(let i=0;i<46;i++){const sp=14+(i%5)*4,x=x0+((i*197+fr*sp*d)%span+span)%span,y=-420+((i*89)%(H+460))+Math.sin(fr*.05+i)*12,len=(40+(i%4)*25)*k;
      ctx.globalAlpha=(.12+.18*((i%3)/2))*k;ctx.lineWidth=1+(i%3);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-d*len,y);ctx.stroke()}ctx.restore()}}
