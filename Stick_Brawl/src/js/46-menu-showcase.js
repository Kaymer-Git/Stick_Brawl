/* ===================== MENU SHOWCASE: 2D "Matrix Slow-Mo Clash", Cyan Hero vs Crimson Rival (6 s loop, see showcase()) =====================
   Drawn in scene units (ground y = 0, centre x = 0) with the sStick 2-bone IK figures, scaled to fit the .stage band and CLIPPED to it. */
let menuGY=252,menuTop=146;   // canvas y of the band's floor line (fighters' feet) and of the band's top edge (both re-measured by fitMenu)
function fitMenu(){ // keeps the whole menu inside the 16:9 container (scales it down only if it would overflow) and aligns the showcase with the .stage band
  try{const mi=document.querySelector('.mi'),mc=document.querySelector('.mc'),wr=$('wrap').getBoundingClientRect();if(!mi||!mc||!wr.height)return;
    mi.style.transform='';const cs=getComputedStyle(mc),avail=mc.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom),need=mi.offsetHeight;
    if(need>avail)mi.style.transform='scale('+(avail/need)+')';
    const st=document.querySelector('.stage').getBoundingClientRect();menuGY=(st.bottom-wr.top)/wr.height*H-10;menuTop=(st.top-wr.top)/wr.height*H}catch(e){}}
addEventListener('resize',fitMenu);setTimeout(fitMenu,0);
try{document.fonts&&document.fonts.ready.then(fitMenu)}catch(e){}                                  // web fonts change text metrics: refit once they arrive
try{if(window.ResizeObserver){const mi=document.querySelector('.mi');if(mi)new ResizeObserver(()=>requestAnimationFrame(fitMenu)).observe(mi)}}catch(e){}   // e.g. the room code appearing
const ez=t=>t<0?0:t>1?1:t*t*(3-2*t);
// Pose-driven stickman. Body frame: origin = hip, +x = forward, +y = down. P: col, glow, head (fill), eye, cr (crouch), lift, rot (+ = tipped backward),
// lean, hd = [front hand, back hand], ft = [front foot, back foot] (targets, 2-bone IK), bl = blade alpha, ba = blade angle, a = alpha, flash. Returns the blade tip in scene coords.
// MENU RIG STATE: one per showcase slot (0 = left fighter, 1 = right). Springs + cloth chains advance with the real frame time (scDT);
// they are reset whenever the matchup changes or time jumps, so the showcase still cannot drift or accumulate anything.
function scRigNew(){return{lx:null,lv:0,lcr:null,spx:0,spv:0,spc:0,spcv:0,eW:0,chB:chNew(CLOTH.nodes),chS:chNew(CLOTH.nodes),chC:chNew(CLOTH.nodes)}}
const SC_RIG=[scRigNew(),scRigNew()];let scDT=0,scLT=null,scSeg=-1,scT=0;
function scRigReset(){for(const r of SC_RIG){r.lx=null;r.lv=0;r.lcr=null;r.spx=r.spv=r.spc=r.spcv=r.eW=0;r.chB.ok=r.chS.ok=r.chC.ok=0}}
function sStick(c,x,f,P){
  const art=ART[P.cls]||ART.doodle,AP=art.P,dh=AP.hip-32,dT=AP.T-18,hy=-32-dh+(P.cr||0)-(P.lift||0),L=P.lean||0,   // choreography is written for the standard rig: dh / dT adapt it to this class's legs and torso
    col=P.flash?'#fff':P.col,r=-(P.rot||0),cs=Math.cos(r),sn=Math.sin(r),
    S=P.id!=null?SC_RIG[P.id]:null,live=S&&!P.ro&&scDT>0,R=RIG,s=P.lw?P.lw/4:AP.s*1.05;
  // ---- inertia (live slot only): chest spring kicked by the fighter's acceleration / crouch speed ----
  if(live){if(S.lx!=null&&Math.abs(x-S.lx)>40){S.lx=null;S.lv=0;S.chB.ok=S.chS.ok=S.chC.ok=0}                 // teleport (blink): no fake whiplash
    const v=S.lx==null?0:(x-S.lx)/scDT;if(S.lx!=null)S.spv-=f*(v-S.lv)*.2;S.lv=v;S.lx=x;
    const cr=P.cr||0;if(S.lcr!=null)S.spcv+=(cr-S.lcr)*16;S.lcr=cr;
    const n=Math.ceil(scDT*120),h=scDT/n;for(let i=0;i<n;i++){S.spv+=(-170*S.spx-8.5*S.spv)*h;S.spx+=S.spv*h;S.spcv+=(-260*S.spc-15*S.spcv)*h;S.spc+=S.spcv*h}
    S.spx=Math.max(-9,Math.min(9,S.spx));S.spc=Math.max(-4,Math.min(6,S.spc));S.eW=damp(S.eW,P.hit?1:0,P.hit?20:4,scDT)}
  // ---- skeleton in body space (origin = hip, +x = facing): pelvis, bowed spine, ribcage, half-stabilised head ----
  const foc=Math.min(1,Math.abs(L)/18),tw=Math.max(-1,Math.min(1,(P.hd[0][0]-P.hd[1][0]-10)/22)),spx=S?S.spx:0,spc=S?S.spc:0;
  const cX=L*.75+spx,cY=-19-dT+spc;let ux=cX,uy=cY;{const l=Math.hypot(ux,uy)||1;ux/=l;uy/=l}
  const arch=Math.max(-3,Math.min(3,-L*.12))+(P.hit?-2.5:0);
  R.f=1;R.head=null;R.sc=s;R.hr=AP.hr*.95;R.tip=P.tip||0;R.px=0;R.py=0;R.cx=cX;R.cy=cY;R.mx=cX/2-uy*arch;R.my=cY/2+ux*arch;
  {let hx=ux*.55,hy2=uy*.55-.45;const l=Math.hypot(hx,hy2)||1;hx/=l;hy2/=l;R.nx=cX+hx*5;R.ny=cY+hy2*5;R.hx=cX+hx*(AP.nk-3);R.hy=cY+hy2*(AP.nk-3)}
  const gy=scG(P.cr||0)+dh,air=(P.lift||0)>1||Math.abs(P.rot||0)>.2;
  for(let i=0;i<2;i++){const G=R.leg[i],F=P.ft[i],rx=(i?-1:1)*AP.hpW*.22;G.on=1;G.stump=0;G.rx=rx;G.ry=0;
    legIK(IKO,rx,0,F[0],F[1]+dh,AP.th,AP.sh,1);G.jx=IKO[0];G.jy=IKO[1];G.ex=IKO[2];G.ey=IKO[3];
    const up=gy-F[1]-dh;G.pf=air?.45:up>2?Math.min(.55,up*.045):0;G.tb=up>2&&!air?G.pf*.9:G.pf*.3}            // lifted foot: toe down, toe joint bends
  for(let j=0;j<2;j++){const G=R.arm[j],H=P.hd[j],sx=cX+(j?-1:1)*(AP.shW*.12+2.5*tw*Math.min(s,1.4)),sy=cY+(j?1:0);G.on=1;G.stump=0;G.rx=sx;G.ry=sy;
    ik2(IKO,sx,sy,H[0]+spx,H[1]-dT+spc,AP.up-1.5,AP.fo-1.5,.7);const dl=Math.hypot(IKO[2]-IKO[0],IKO[3]-IKO[1])||1;
    G.jx=IKO[0];G.jy=IKO[1];G.ex=IKO[2];G.ey=IKO[3];G.dx=(IKO[2]-IKO[0])/dl;G.dy=(IKO[3]-IKO[1])/dl;
    G.fist=!j&&art.weapon?1:P.hit?0:P.fi!=null?P.fi:foc>.35?1:.3}
  R.foc=foc;R.wide=S?S.eW:0;R.flare=Math.max(0,Math.min(1,((P.orb||0)-.45)*1.8))+Math.max(0,((P.eg||1)-1)*.4);
  // ---- cloth chains (scene space, drawn behind the body) ----
  c.save();c.globalAlpha=P.a==null?1:P.a;
  if(P.lw){c.translate(x,hy);c.scale(f,1);c.rotate(r);c.fillStyle=col;c.shadowColor=P.glow;c.shadowBlur=14;c.beginPath();rigLeg(c,R.leg[1],1,s,AP);rigArm(c,R.arm[1],s,AP);rigBody(c,R,AP);rigLeg(c,R.leg[0],1,s,AP);rigArm(c,R.arm[0],s,AP);c.moveTo(R.hx+R.hr+3,R.hy);c.arc(R.hx,R.hy,R.hr+3,0,7);c.fill();c.restore();return null}   // armour glow: the bare silhouette
  const K=artSet(art,P.col,0,scT);K.flash=P.flash?1:0;if(P.flash)K.bcol='#fff';K.blur=14;K.gcol=P.glow;K.noEye=P.eye?0:1;K.iw=P.gr!=null||P.fi!=null?.6:.3;K.aw=foc;
  K.wp=P.bl>0?'hand':0;K.wb=art.weapon=='scythe'&&P.gr?1:0;K.wa=K.wa2=P.ba||0;K.gr=P.gr||0;K.wx=R.arm[0].ex;K.wy=R.arm[0].ey;K.orb=P.orb||0;K.fire=P.fire||0;K.show=1;if(P.cls=='ninja')K.len=30;
  if(S&&!P.ro){tmI();tmT(x,hy);tmS(f,1);tmR(r);const wd=rigWind(scT+P.id*1.7);
    for(const[d,C,q]of[[art.cloth.c,S.chC,1],[art.cloth.s,S.chS,.6],[art.cloth.b,S.chB,1]]){if(!d)continue;clothAt(R,d);if(live||!C.ok)chStep(C,tmX(CA[0],CA[1]),tmY(CA[0],CA[1]),d.seg*.95,d.grav||(q<1?540:240),wd*q,scDT,f);clothDraw(c,C,d,0,1,K)}}
  c.translate(x,hy);c.scale(f,1);c.rotate(r);artFig(c,R,K);let tip=null;
  if(P.bl>0){const a=P.ba||0,l=(WTIP[art.weapon]||0)-K.gr,ex=K.wx+Math.cos(a)*l,ey=K.wy+Math.sin(a)*l;tip=[x+f*(ex*cs-ey*sn),hy+ex*sn+ey*cs]}                  // weapon tip in scene coords (energy effects)
  c.restore();return tip}
/* ===== MENU SHOWCASE "ARCADE SHOWCASE RELAY" (3 matchups x 4 s = 12 s loop) — a PURE FUNCTION OF TIME =====
   1  Ninja vs Valkyrie : dash strike (speed lines + afterimages) -> spear deflection (impact frame) -> backflip, spear lunge
   2  Tank vs Grappler  : leaping hammer SLAM (screen shake, floor shockwave, cracks, debris) -> armoured brace -> grab, lift, hurl
   3  Mage vs Pyro      : flame slide across the grid (burning trail) -> mage teleports behind -> shockwave blows the pyro away
   Each matchup fades in from / out to beams of light at the same two spots, so the hand-off (and the 12 s wrap) never jumps.
   Nothing is stored between frames: poses, trails, sparks, flames, debris and shake are all recomputed from the loop time,
   so a skipped or slow frame cannot leave stale state, and nothing can grow. Every radius goes through R0() (canvas throws
   on a negative radius); the whole draw sits inside save / try / catch / finally / restore: the menu can never freeze. */
const R0=v=>v>0&&isFinite(v)?v:0;
const scH=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};          // stable pseudo-random 0..1 per index
const scK=(u,a,b)=>Math.min(1,Math.max(0,(u-a)/(b-a))),scL=(a,b,q)=>a+(b-a)*q;
const scE=q=>q*q*(3-2*q),scO2=q=>1-(1-q)*(1-q),scO3=q=>1-(1-q)*(1-q)*(1-q);
const scWin=(v,a,b,c,d)=>Math.min(scK(v,a,b),1-scK(v,c,d));                                 // 0 -> 1 (a..b) ... 1 -> 0 (c..d)
function scMix(A,B,q){const o={};for(const n in B){const a=A[n],b=B[n];
  o[n]=Array.isArray(b)?b.map((p,i)=>[scL(a[i][0],p[0],q),scL(a[i][1],p[1],q)]):typeof b=='number'?scL(a==null?0:a,b,q):b}return o}
// pose kit (body frame: origin = hip, +x = facing, +y = down; the feet stand at y = 32 - crouch)
const scG=cr=>32-cr,
  scPz=(cr,lean,hd,ba,ft)=>({cr,lean,rot:0,lift:0,bl:1,ba,gr:0,tip:0,ko:0,ft:ft||[[12,scG(cr)],[-11,scG(cr)]],hd}),
  scWalk=(P,ph,amp)=>{const g=scG(P.cr);return{...P,ft:[[P.ft[0][0]+amp*Math.sin(ph),g-Math.max(0,Math.cos(ph))*amp*.6],[P.ft[1][0]-amp*Math.sin(ph),g-Math.max(0,-Math.cos(ph))*amp*.6]]}},
  scRun=ph=>({gr:0,tip:0,ko:0,cr:5,lean:10,rot:0,lift:0,bl:1,ba:2.6,ft:[[14*Math.sin(ph),scG(5)-Math.max(0,Math.cos(ph))*10],[-14*Math.sin(ph),scG(5)-Math.max(0,-Math.cos(ph))*10]],hd:[[-12,-6],[8-12*Math.sin(ph),-12]]}),
  scFlip=(q,lift)=>({gr:0,tip:0,ko:0,cr:0,lean:2,rot:6.283*q,lift,bl:1,ba:1.9,ft:[[12,12],[2,16]],hd:[[18,-8],[-4,-14]]}),
  scUp=P=>({...P,rot:0}),                                                                       // a finished flip (rot 2pi) == upright
  scLand=scPz(16,7,[[22,-12],[6,-12]],.5,[[14,16],[-12,16]]),
  scB=(v,p)=>1.6*Math.sin(v*3.3+p);                                                             // breathing
const SC_CL={
  ninja:   {n:'NINJA',   col:'#3b9cff',glow:'#60a5fa',eye:'#e0f2fe',bc:'#e0f2fe',bg:'#38bdf8',wp:'katana'},
  valkyrie:{n:'VALKYRIE',col:'#2dd4bf',glow:'#14b8a6',eye:'#ffffff',bc:'#f0fdfa',bg:'#5eead4',wp:'spear'},
  tank:    {n:'TANK',    col:'#ef4444',glow:'#f87171',eye:'#fde68a',bc:'#cbd5e1',bg:'#94a3b8',wp:'hammer'},
  grappler:{n:'GRAPPLER',col:'#d9a066',glow:'#b8864b',eye:'#ffffff',bc:'#fbbf24',bg:'#f59e0b',wp:'fist'},
  mage:    {n:'MAGE',    col:'#a855f7',glow:'#c084fc',eye:'#f5d0fe',bc:'#f5d0fe',bg:'#e879f9',wp:'staff'},
  pyro:    {n:'PYRO',    col:'#f43f5e',glow:'#fb7185',eye:'#fef08a',bc:'#fdba74',bg:'#fb923c',wp:'torch'}};
for(const k in SC_CL)SC_CL[k].cls=k;
const SC_SEG=4,SC_LOOP=12,SC_HOME=205;
// signature stance of a class as a relay pose (hip frame of the standard rig; sStick adapts it to the class's bones)
const scSt=(k,ba)=>{const S=stanceEval(ART[k],scT),T=ART[k].P.T,cr=4+S.cr,L=(T*Math.sin(S.lean)+S.cx)/.75,F=S.f;return{cr,lean:L,rot:0,lift:0,bl:1,ba:ba==null?S.wa:ba,gr:ba==null?S.gr:0,tip:S.tip,ko:S.ko,ft:[[F[0][0],32-cr+F[0][1]],[F[1][0],32-cr+F[1][1]]],hd:[[L*.75+S.h[0][0],-19+S.h[0][1]],[L*.75+S.h[1][0],-19+S.h[1][1]]]}};
// ---- 1. NINJA vs VALKYRIE ----
const nIdle=b=>scSt('ninja',-.55),
  nDash=scPz(14,24,[[30,-14],[-18,-6]],-.1,[[28,18],[-26,18]]),
  nSlash=scPz(12,16,[[30,-26],[-14,-10]],-.95,[[24,20],[-22,20]]),
  vIdle=b=>scSt('valkyrie'),
  vGuard=scPz(9,6,[[22,-18],[4,-14]],-.22,[[16,23],[-14,23]]),
  vDeflect=scPz(10,-2,[[16,-28],[2,-20]],-.9),
  vThrust=scPz(12,16,[[34,-16],[16,-14]],-.06,[[24,20],[-20,20]]);
const SC_M1={c:['ninja','valkyrie'],
  imp:[{t:.78,x:-4,y:-38,big:1,col:'#7df9ff'}],shake:[{t:.78,A:4,d:.25}],
  at(v){const b1=scB(v,0),b2=scB(v,1.3);let A,B;
    if(v<.35)A={x:-SC_HOME,P:nIdle(b1)};
    else if(v<.75)A={x:scL(-SC_HOME,-60,scO3(scK(v,.35,.75))),P:scMix(nIdle(b1),nDash,scK(v,.35,.43))};          // DASH STRIKE
    else if(v<.95)A={x:-60-10*scO2(scK(v,.78,.95)),P:scMix(nDash,nSlash,scK(v,.75,.79))};                         // blade meets spear
    else if(v<1.85){const q=scK(v,.95,1.85);A={x:scL(-70,-SC_HOME,scO2(q)),P:scMix(nSlash,scFlip(q,30*Math.sin(Math.PI*q)),scK(v,.95,1.02))}}   // backflip
    else A={x:-SC_HOME,P:scMix(scMix(scUp(scFlip(1,0)),scLand,scK(v,1.85,1.92)),nIdle(b1),scE(scK(v,1.92,2.45)))};
    if(v<.35)B={x:SC_HOME,P:vIdle(b2)};
    else if(v<.72){const q=scK(v,.35,.72);B={x:scL(SC_HOME,62,scO2(q)),P:scWalk(scMix(vIdle(b2),vGuard,scK(v,.35,.6)),(v-.35)*22,6*scK(v,.35,.42)*(1-scK(v,.62,.72)))}}
    else if(v<.78)B={x:62,P:vGuard};
    else if(v<1)B={x:62+8*scO2(scK(v,.78,.9)),P:scMix(vGuard,vDeflect,scK(v,.78,.86))};                           // DEFLECT (spear sweeps up)
    else if(v<1.3){const q=scK(v,1,1.12);B={x:scL(70,36,scO2(q)),P:scMix(vDeflect,vThrust,q)}}                   // follow-up lunge
    else if(v<1.7)B={x:36,P:scMix(vThrust,vIdle(b2),scE(scK(v,1.3,1.7)))};
    else if(v<2.6){const q=scK(v,1.7,2.6);B={x:scL(36,SC_HOME,scE(q)),P:scWalk(vIdle(b2),(v-1.7)*16,5*Math.sin(Math.PI*q))}}
    else B={x:SC_HOME,P:vIdle(b2)};
    return[A,B]}};
// ---- 2. TANK vs GRAPPLER ----
const tIdle=b=>scSt('tank'),
  tWind=scPz(16,-4,[[-2,-40],[4,-36]],-2.2,[[14,16],[-13,16]]),
  tAir=l=>({gr:0,tip:0,ko:0,cr:0,lean:6,rot:0,lift:l,bl:1,ba:-3,ft:[[14,14],[-8,18]],hd:[[-2,-28],[4,-25]]}),
  tSlam=scPz(20,22,[[30,-4],[22,-2]],.3,[[22,12],[-22,12]]),
  tCurl=(rot,lift)=>({gr:0,tip:0,ko:0,cr:0,lean:2,rot,lift,bl:1,ba:1.9,ft:[[12,12],[2,16]],hd:[[18,-8],[-4,-14]]}),
  gIdle=b=>scSt('grappler'),
  gRun=ph=>({...scRun(ph),hd:[[18-4*Math.sin(ph),-26],[10+4*Math.sin(ph),-30]],ba:0}),
  gBrace=scPz(14,10,[[14,-30],[12,-36]],0,[[16,18],[-16,18]]),
  gGrab=scPz(12,14,[[32,-30],[28,-18]],0,[[22,20],[-20,20]]),
  gLift=scPz(10,-8,[[4,-50],[-4,-48]],0,[[14,22],[-14,22]]),
  gThrow=scPz(14,18,[[30,-22],[22,-16]],0,[[22,18],[-20,18]]);
const SC_M2={c:['tank','grappler'],
  imp:[{t:1,x:-1,y:-4,big:1,col:'#fca5a5',floor:1},{t:1.4,x:-56,y:-44,big:0,col:'#fde68a'}],
  shake:[{t:1,A:9,d:.5},{t:2.3,A:4,d:.3}],dust:[{t:.55,x:-SC_HOME},{t:1,x:-62},{t:2.3,x:-SC_HOME}],
  at(v){const b1=scB(v,.4),b2=scB(v,2);let A,B;
    if(v<.3)A={x:-SC_HOME,P:tIdle(b1)};
    else if(v<.55)A={x:-SC_HOME,P:scMix(tIdle(b1),tWind,scE(scK(v,.3,.55)))};                                   // crouch, hammer back
    else if(v<1){const q=scK(v,.55,1);A={x:scL(-SC_HOME,-62,q),P:scMix(scMix(tWind,tAir(16*Math.sin(Math.PI*q)),scK(v,.55,.65)),tSlam,scK(v,.9,1))}}   // leap + overhead swing
    else if(v<1.4)A={x:-62,P:tSlam};                                                                              // SLAM
    else if(v<1.75){const e=scE(scK(v,1.4,1.75));A={x:scL(-62,-36,e),P:scMix(tSlam,tCurl(Math.PI/2*e,28*e),scK(v,1.4,1.5)),hit:1}}   // grabbed + lifted
    else if(v<2.3){const q=scK(v,1.75,2.3);A={x:scL(-36,-SC_HOME,q),P:tCurl(Math.PI/2+1.5*Math.PI*q,28*(1-q*q)+10*Math.sin(Math.PI*q)),hit:1}}   // hurled
    else A={x:-SC_HOME,P:scMix(scMix(tCurl(0,0),scLand,scK(v,2.3,2.37)),tIdle(b1),scE(scK(v,2.37,2.9)))};
    if(v<.3)B={x:SC_HOME,P:gIdle(b2)};
    else if(v<.95)B={x:scL(SC_HOME,22,scO2(scK(v,.3,.95))),P:scMix(scMix(gIdle(b2),gRun((v-.3)*15),scK(v,.3,.4)),gBrace,scK(v,.82,.95))};
    else if(v<1.32)B={x:22+8*scO2(scK(v,1,1.12)),P:gBrace};                                                         // ARMOUR absorbs the slam
    else if(v<1.42){const q=scK(v,1.32,1.42);B={x:scL(30,-26,scE(q)),P:scMix(gBrace,gGrab,q)}}                    // GRAB counter
    else if(v<1.75)B={x:-26,P:scMix(gGrab,gLift,scE(scK(v,1.42,1.7)))};
    else if(v<2.05)B={x:-26,P:scMix(gLift,gThrow,scK(v,1.75,1.86))};
    else if(v<2.4)B={x:-26,P:scMix(gThrow,gIdle(b2),scE(scK(v,2.05,2.4)))};
    else if(v<3.3){const q=scK(v,2.4,3.3);B={x:scL(-26,SC_HOME,scE(q)),P:scWalk(gIdle(b2),(v-2.4)*17,6*Math.sin(Math.PI*q))}}
    else B={x:SC_HOME,P:gIdle(b2)};
    B.armor=scWin(v,.95,1,1.3,1.45)*(.6+.4*Math.sin(v*40));
    return[A,B]},
  back(v){const dt=v-1;if(dt<0||dt>1)return;                                                            // floor cracks from the slam
    const q=scK(dt,0,.12),fade=1-scK(dt,.5,1);bx.strokeStyle='#fca5a5';bx.shadowColor='#ef4444';bx.shadowBlur=10;bx.lineWidth=2;bx.globalAlpha=.85*fade;bx.beginPath();
    for(let i=0;i<7;i++){const dir=i%2?1:-1,len=(40+110*scH(i+50))*q;let px=-1,py=0;bx.moveTo(px,py);
      for(let s=1;s<=4;s++){px=-1+dir*len*s/4;py=(scH(i*7+s)-.5)*7*s/4;bx.lineTo(px,py)}}
    bx.stroke();bx.shadowBlur=0;bx.globalAlpha=1},
  front(v){const dt=v-1;if(dt<0||dt>.9)return;bx.fillStyle='#a8a29e';                                  // debris chunks (ballistic, pure)
    for(let i=0;i<12;i++){const vx=(scH(i+60)-.5)*380,vy=-(160+220*scH(i+70)),x=-1+vx*dt,y=vy*dt+450*dt*dt;if(y>0)continue;
      bx.globalAlpha=1-dt/.9;bx.save();bx.translate(x,y);bx.rotate(dt*12*(scH(i+80)-.5));const z=2+3*scH(i+90);bx.fillRect(-z,-z,2*z,2*z);bx.restore()}
    bx.globalAlpha=1}};
// ---- 3. MAGE vs PYRO ----
const mIdle=b=>scSt('mage',-1.45),
  mCast=scPz(8,-4,[[18,-30],[-12,-22]],-1.0),
  mPush=scPz(10,12,[[28,-24],[-10,-14]],-.35,[[18,22],[-16,22]]),
  pIdle=b=>scSt('pyro'),
  pSlide={gr:0,tip:0,ko:0,cr:20,lean:-14,rot:0,lift:0,bl:1,ba:-.12,ft:[[30,12],[-6,12]],hd:[[20,-14],[-14,-6]]};
const scSlideX=q=>SC_HOME-315*scO2(q);                                                          // pyro slide: 205 -> -110, decelerating
const SC_M3={c:['mage','pyro'],
  imp:[{t:1.05,x:-40,y:-50,big:1,col:'#e879f9'},{t:1.08,x:-108,y:-40,big:0,col:'#fda4af'}],shake:[{t:1.05,A:5,d:.3}],
  blink:[{t:.85,x:-SC_HOME},{t:1,x:-10},{t:2.3,x:-10},{t:2.42,x:SC_HOME}],dust:[{t:1.85,x:-SC_HOME}],
  at(v){const b1=scB(v,.7),b2=scB(v,2.4);let A,B;
    if(v<.3)A={x:-SC_HOME,P:mIdle(b1)};
    else if(v<.85)A={x:-SC_HOME,P:scMix(mIdle(b1),mCast,scE(scK(v,.3,.55)))};                                    // charge the orb
    else if(v<1)A={x:-SC_HOME,P:mCast,a:0};                                                                      // TELEPORT (gone)
    else if(v<1.05)A={x:-10,P:mCast};                                                                            // ...behind the pyro
    else if(v<1.5)A={x:-10,P:scMix(mCast,mPush,scK(v,1.05,1.1))};                                                // SHOCKWAVE
    else if(v<2.3)A={x:-10,P:scMix(mPush,mIdle(b1),scE(scK(v,1.5,1.9)))};
    else if(v<2.42)A={x:-10,P:mIdle(b1),a:0};                                                                    // blink back out
    else A={x:SC_HOME,P:mIdle(b1)};
    A.orb=v<.3?.15:v<.85?.15+.85*scK(v,.3,.8):v<1.05?1:1-.85*scK(v,1.05,1.3);
    if(v<.35)B={x:SC_HOME,P:pIdle(b2),fire:.15};
    else if(v<.95)B={x:scSlideX(scK(v,.35,.95)),P:scMix(pIdle(b2),pSlide,scK(v,.35,.42)),fire:.15+.85*scK(v,.35,.45),f:-1};   // FLAME SLIDE
    else if(v<1.08)B={x:-110,P:scMix(pSlide,pIdle(b2),scE(scK(v,.95,1.08))),fire:1-.85*scK(v,.95,1.05),f:v<1.02?-1:1};
    else if(v<1.85){const q=scK(v,1.08,1.85);B={x:scL(-110,-SC_HOME,scO2(q)),P:scMix(pIdle(b2),scFlip(q,26*Math.sin(Math.PI*q)),scK(v,1.08,1.14)),fire:0,f:1,hit:1}}   // blown away
    else B={x:-SC_HOME,P:scMix(scMix(scUp(scFlip(1,0)),scLand,scK(v,1.85,1.92)),pIdle(b2),scE(scK(v,1.92,2.45))),fire:.15*scK(v,2.2,2.5),f:1};
    return[A,B]},
  back(v){if(v<.35||v>2.3)return;bx.globalCompositeOperation='lighter';                                 // burning trail on the grid
    for(let i=0;i<16;i++){const x=195-300*i/15,tb=.35+.6*(1-Math.sqrt(Math.max(0,1-(SC_HOME-x)/315))),age=v-tb;if(age<=0||age>=1.2)continue;
      const h=24*Math.min(1,age/.08)*(1-Math.pow(age/1.2,1.5))*(.8+.2*Math.sin(v*30+i)),sw=Math.sin(v*17+i*2)*3,w=7;
      for(const[k,c,al]of[[1,'#f97316',.7],[.55,'#fde68a',.8]]){bx.globalAlpha=al;bx.fillStyle=c;bx.beginPath();bx.moveTo(x-w*k,0);
        bx.quadraticCurveTo(x-w*k*.6,-h*k*.5,x+sw*k,-h*k);bx.quadraticCurveTo(x+w*k*.6,-h*k*.5,x+w*k,0);bx.closePath();bx.fill()}}
    bx.globalCompositeOperation='source-over';bx.globalAlpha=1},
  front(v,tips){const T=tips[0],ch=scWin(v,.3,.45,.8,.85);if(!T||!(ch>0))return;                      // energy converging on the orb
    bx.fillStyle='#f5d0fe';bx.shadowColor='#e879f9';bx.shadowBlur=8;
    for(let i=0;i<12;i++){const p=(v*2.2+scH(i+100))%1,r=(1-p)*55,an=i*2.4+v*3;bx.globalAlpha=ch*p;bx.beginPath();bx.arc(T[0]+Math.cos(an)*r,T[1]+Math.sin(an)*r,R0(1+1.5*p),0,7);bx.fill()}
    bx.shadowBlur=0;bx.globalAlpha=1}};
const SC_SHOWS=[SC_M1,SC_M2,SC_M3];
function scAt(M,v){const S=M.at(v);for(let i=0;i<2;i++){const o=S[i],e=S[1-i];if(o.a==null)o.a=1;if(o.f==null)o.f=e.x>=o.x?1:-1}return S}
function scStick(x,f,P){let r=null;bx.save();try{r=sStick(bx,x,f,P)}catch(e){}finally{bx.restore()}return r}   // one figure can never break the frame
function scFig(S,K,ex){return scStick(S.x,S.f,Object.assign({},S.P,{cls:K.cls,col:K.col,glow:K.glow,head:null,eye:K.eye,bc:K.bc,bg:K.bg,wp:K.wp,a:S.a,fire:S.fire||0,orb:S.orb||0,tm:S.tm||0,hit:S.hit||0},ex))}   // ex.id = rig slot (physics), ex.ro = read-only pass
function scStar(x,y,q,R,core){bx.globalAlpha=1-q;bx.strokeStyle='#fff';bx.shadowColor='#ffd29a';bx.shadowBlur=18;bx.lineWidth=3;bx.beginPath();
  for(let i=0;i<10;i++){const a=i*.628+q*2;bx.moveTo(x+Math.cos(a)*R*.3,y+Math.sin(a)*R*.24);bx.lineTo(x+Math.cos(a)*R,y+Math.sin(a)*R*.8)}bx.stroke();
  bx.fillStyle='#fff';bx.beginPath();bx.arc(x,y,R0(core),0,7);bx.fill();bx.shadowBlur=0;bx.globalAlpha=1}
function scDust(x,dt){const q=scK(dt,0,.55);if(!(q>0&&q<1))return;bx.fillStyle='#cbd5e1';
  for(let i=0;i<8;i++){const dir=i%2?1:-1;bx.globalAlpha=.42*(1-q);bx.beginPath();bx.arc(x+dir*(6+46*q*scH(i+20)),-3-10*q*scH(i+30),R0((3+3*scH(i))*(1+1.2*q)),0,7);bx.fill()}
  bx.globalAlpha=1}
let scWarned=0;
function showcase(t){
  bx.save();
  try{
    if(!isFinite(t))return;
    const u=((t%SC_LOOP)+SC_LOOP)%SC_LOOP,bh=menuGY+10-menuTop;if(!isFinite(bh)||bh<10)return;
    {const d=scLT==null?-1:t-scLT,sg=Math.floor(t/SC_SEG);scLT=t;scT=t;                              // rig physics clock: reset on a new matchup / time jump
      if(!(d>=0&&d<.25)||sg!==scSeg){scRigReset();scDT=0}else scDT=d;scSeg=sg}
    const mi=Math.min(2,Math.floor(u/SC_SEG)),v=u-mi*SC_SEG,M=SC_SHOWS[mi],K=[SC_CL[M.c[0]],SC_CL[M.c[1]]];
    const s=Math.max(.4,Math.min(1,(bh-4)/108)),S=scAt(M,v),S0=scAt(M,Math.max(0,v-.03));
    const m=scWin(v,0,.3,3.7,4);                                                                  // materialise / dematerialise
    bx.beginPath();bx.rect(0,menuTop,W,bh);bx.clip();                                             // strictly inside the .stage band
    let amp=0;for(const k of M.shake||[]){const d=v-k.t;if(d>=0&&d<k.d)amp+=k.A*(1-d/k.d)*(1-d/k.d)}  // screen vibration
    const IF=(M.imp||[]).some(I=>I.big&&v>=I.t&&v<I.t+2/60);                                      // 2-frame high-contrast impact frame
    if(IF){bx.globalAlpha=.8;bx.fillStyle='#000';bx.fillRect(0,menuTop,W,bh);bx.globalAlpha=1}
    bx.translate(W/2+amp*Math.sin(v*97),menuGY+amp*.5*Math.sin(v*131+1));bx.scale(s,s);bx.lineCap='round';
    bx.fillStyle='rgba(60,220,255,.14)';bx.beginPath();bx.ellipse(0,4,260,8,0,0,7);bx.fill();      // floor glow
    if(M.back)M.back(v);
    for(let i=0;i<2;i++){const F=S[i],l=F.P.lift||0;if(!(F.a*m>0))continue;                         // contact shadows (shrink in the air)
      bx.globalAlpha=F.a*m*Math.max(.2,1-l/45);bx.fillStyle='rgba(0,0,0,.35)';bx.beginPath();bx.ellipse(F.x,2,R0(20*(1-l/90)),4,0,0,7);bx.fill()}
    bx.globalAlpha=1;
    for(let i=0;i<2;i++){const F=S[i],dx=F.x-S0[i].x,spd=Math.abs(dx)/.03,a=Math.min(1,(spd-450)/450)*F.a*m;   // SPEED LINES + afterimages on dashes
      if(!(a>0)||S0[i].a<1||Math.abs(dx)>45)continue;const dir=Math.sign(dx),l=F.P.lift||0;
      bx.lineWidth=1.6;for(let j=0;j<9;j++){const y=-8-l-72*scH(j+7),x0=F.x-dir*(14+30*scH(j+2)+((v*700+scH(j+4)*200)%120)),len=50+90*scH(j);
        bx.globalAlpha=a*(.25+.5*scH(j+9));bx.strokeStyle=j%3?K[i].col:'#fff';bx.beginPath();bx.moveTo(x0,y);bx.lineTo(x0-dir*len,y);bx.stroke()}
      for(let k=3;k>=1;k--){const G=scAt(M,Math.max(0,v-k*.035))[i];if(G.a<1)continue;scFig(G,K[i],{a:a*.3*(1-k/4),eye:null,bl:.4,fire:0})}}
    bx.globalAlpha=1;
    const tips=[0,1].map(i=>{const F=S[i],a=F.a*m;if(!(a>0))return null;
      if(F.armor>0)scFig(F,K[i],{col:'#fde68a',glow:'#f59e0b',a:a*F.armor,lw:10,eye:null,bl:0,id:i,ro:1});    // armour glow (reads the rig springs, does not step them)
      return scFig(F,K[i],IF?{a,flash:1,bc:'#fff',id:i}:{a,id:i})});
    if(M.front)M.front(v,tips);
    for(const I of M.imp||[]){const dt=v-I.t;if(dt<0||dt>.5)continue;                              // impacts: rings + sparks + star
      for(let k=0;k<2;k++){const q=scK(dt,k*.05,.45+k*.05);if(!(q>0&&q<1))continue;
        bx.globalAlpha=(1-q)*(I.big?.9:.6);bx.strokeStyle=k?'#fff':I.col;bx.shadowColor=I.col;bx.shadowBlur=16;bx.lineWidth=(I.big?5:3)*(1-q)+.5;bx.beginPath();
        bx.ellipse(I.x,I.y,R0((I.big?20:10)+(I.big?300:120)*q),R0(I.floor?3+16*q:(I.big?14:8)+(I.big?130:60)*q),0,0,7);bx.stroke()}
      bx.shadowBlur=0;const sq=scK(dt,0,.38);
      if(sq<1){const n=I.big?18:10;bx.lineWidth=2.2;
        for(let i=0;i<n;i++){const an=I.floor?Math.PI+(i/(n-1))*Math.PI:i/n*6.283+scH(i)*.5,sp=(I.big?320:200)*(.6+.6*scH(i+3)),d0=sp*dt,yy=160*dt*dt,ca=Math.cos(an),sa=Math.sin(an),L=10+14*(1-sq);
          const x=I.x+ca*d0,y=I.y+sa*d0*.8+yy;bx.globalAlpha=1-sq;bx.strokeStyle=i%3?I.col:'#fff6d5';bx.beginPath();bx.moveTo(x,y);bx.lineTo(x-ca*L,y-sa*L*.8);bx.stroke()}}
      const st=scK(dt,0,.22);if(st<1)scStar(I.x,I.y,st,(I.big?30:16)+(I.big?60:30)*st,(I.big?14:8)*(1-st))}
    bx.globalAlpha=1;
    for(const D of M.dust||[])scDust(D.x,v-D.t);
    for(const B of M.blink||[]){const dt=v-B.t;if(dt<0||dt>=.35)continue;const q=dt/.35,c=K[0].col;      // teleport blink: beam + ring + shards
      bx.globalCompositeOperation='lighter';bx.globalAlpha=.6*(1-q);bx.fillStyle=c;const w=R0(26*(1-q));bx.fillRect(B.x-w/2,-118,w,118);
      bx.strokeStyle='#f5d0fe';bx.lineWidth=2.5;bx.beginPath();bx.ellipse(B.x,-42,R0(10+60*q),R0(14+40*q),0,0,7);bx.stroke();bx.beginPath();
      for(let i=0;i<10;i++){const an=i/10*6.283+scH(i+B.t)*.4,r0=8+70*q;bx.moveTo(B.x+Math.cos(an)*r0,-42+Math.sin(an)*r0*.7);bx.lineTo(B.x+Math.cos(an)*(r0+10),-42+Math.sin(an)*(r0+10)*.7)}
      bx.stroke();bx.globalCompositeOperation='source-over'}
    bx.globalAlpha=1;
    for(let i=0;i<2;i++){const F=S[i],q=4*m*(1-m);if(!(q>0))continue;                               // matchup hand-off beams
      bx.globalCompositeOperation='lighter';bx.globalAlpha=.7*q;bx.fillStyle=K[i].col;const w=6+22*(1-m);bx.fillRect(F.x-w/2,-125,w,125);
      bx.globalAlpha=.9*q;bx.fillStyle='#fff';bx.fillRect(F.x-1.5,-125,3,125);bx.globalCompositeOperation='source-over'}
    bx.globalAlpha=1;
    const ca=Math.max(scWin(v,.05,.3,.9,1.15),scWin(v,2.9,3.15,3.6,3.85));                           // matchup title card
    if(ca>0){const y=(menuTop-menuGY)/s+15,L=S[0].x<=S[1].x?0:1;bx.globalAlpha=ca;bx.textBaseline='middle';bx.font='700 15px Rajdhani, "Chakra Petch", sans-serif';
      bx.shadowBlur=10;bx.textAlign='right';bx.fillStyle=bx.shadowColor=K[L].col;bx.fillText(K[L].n,-16,y);
      bx.textAlign='left';bx.fillStyle=bx.shadowColor=K[1-L].col;bx.fillText(K[1-L].n,16,y);
      bx.textAlign='center';bx.fillStyle='#fff';bx.shadowColor='#fff';bx.fillText('VS',0,y);bx.shadowBlur=0;bx.globalAlpha=1}
  }catch(e){if(!scWarned){scWarned=1;console.warn('menu showcase: frame skipped',e)}}
  finally{bx.restore()}}

