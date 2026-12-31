/* ===================== PARTY HYPE & RIVALRY (versus matches: online, local party, replays) =====================
   PH lives in the SIMULATION (it is part of every rollback snapshot), because the Bounty changes the sim (killer's meter -> 100%).
   Session carry-over between matches = {lw: last round's winner unit (Golden Crown), su/sn: streak unit / length}. It travels with the
   match start: the host sends it in 'go', replays store it in their header, local play keeps its own. Reset at the main menu or when
   the line-up changes. Per-match stats (per player id): dmg dealt, gh = perfect parries + air-dodges, air = frames airborne after a
   launch, dive = deaths to the void / lava, cl = rounds won under 20 HP, bty = bounties claimed. */
let PH={lw:-1,su:-1,sn:0,sig:'',st:[]},MF=null;   // MF = match-point finisher camera punch / impact frame (presentation, real time)
const phOn=()=>!SPORT&&!solo&&!COOP.on&&!story.on&&!roster.on&&players.length>1;
const phCarry=()=>({lw:PH.lw,su:PH.su,sn:PH.sn,sig:PH.sig,ft:BO});
const phSt=id=>PH.st[id]||(PH.st[id]={dmg:0,gh:0,air:0,dive:0,cl:0,bty:0});
const phSig=list=>(chaseMode?'C':tagMode?'G':teamMode?'T':'F')+list.map(s=>s.own+':'+s.ctrl).join(',');
const phFor=list=>PH.sig===phSig(list)?phCarry():{lw:-1,su:-1,sn:0,ft:BO};                                // host: the carry-over it sends in 'go'
function phBegin(list,ph){const sig=phSig(list);
  const c=ph&&typeof ph=='object'?ph:(PH.sig===sig?phCarry():null);
  PH={ft:(c?c.ft:localMode&&!GNT.on?BO:2)==3?3:2,lw:c?c.lw|0:-1,su:c?c.su|0:-1,sn:c?c.sn|0:0,tw:c&&c.tw>=0&&c.tw<LAWS.length?c.tw|0:-1,sig,st:list.map(()=>({dmg:0,gh:0,air:0,dive:0,cl:0,bty:0}))}}
function phHit(t,aid,d,x,y){if(solo)trnHit(t,d);t.lha=aid;t.lhf=fr;t.lhx=x;t.lhy=y;if(d>0&&aid!=null&&aid!==t.id&&players[aid])phSt(aid).dmg+=d}
function phTick(){if(!phOn())return;for(const p of players)if(p.alive&&p.lau){if(p.g&&p.stun<=0)p.lau=0;else if(!p.g)phSt(p.id).air++}}
function phDeath(p){if(!phOn())return;
  if(p.hp>0||p.lv>0||p.inc)phSt(p.id).dive++;                                                               // rang out / fell / lava finished them
  if(PH.sn>=2&&unit(p)===PH.su&&p.lha!=null&&fr-(p.lhf||0)<=300){const k=players[p.lha];             // BOUNTY: KO the streak leader
    if(k&&k.alive&&unit(k)!==unit(p)){k.ult=100;phSt(k.id).bty++;num(k.x,k.y-150,'💰 BOUNTY CLAIMED! ULT 100%','#facc15',1);burst(k.x,k.y-60,'#facc15',22);snd('bounty')}}}
function phRound(w){if(!phOn())return;
  if(w>=0)for(const p of players)if(p.alive&&unit(p)===w&&p.hp<20)phSt(p.id).cl++;                  // won the round on fumes
  if(w>=0&&w===PH.su)PH.sn++;else{PH.su=w;PH.sn=w>=0?1:0}PH.lw=w;
  if(PH.sn>=2)for(const p of players)if(unit(p)===w)num(p.x,p.y-165,'🔥 STREAK x'+PH.sn+' · BOUNTY ON!','#fb7185',1)}
// ---- visuals (called from drawP) ----
function phCrown(c,hx,hy,r,col){const t=fr*.06,y=hy-r-9+Math.sin(t)*2.2,w=r*.95;c.save();c.translate(hx,y);c.rotate(Math.sin(t*.7)*.08);
  c.shadowColor='#facc15';c.shadowBlur=14;c.fillStyle='#fbbf24';c.strokeStyle='#fff7cc';c.lineWidth=1.2;c.beginPath();
  c.moveTo(-w,4);c.lineTo(-w,-3);c.lineTo(-w*.5,1);c.lineTo(0,-7);c.lineTo(w*.5,1);c.lineTo(w,-3);c.lineTo(w,4);c.closePath();c.fill();c.stroke();
  c.shadowBlur=6;c.fillStyle='#f43f5e';c.beginPath();c.arc(0,0,1.8,0,7);c.fill();c.fillStyle='#38bdf8';c.beginPath();c.arc(-w*.55,2,1.3,0,7);c.arc(w*.55,2,1.3,0,7);c.fill();
  c.fillStyle='#fff';c.globalAlpha*=.8+.2*Math.sin(t*3);c.beginPath();c.arc(-w,-3,1.2,0,7);c.arc(0,-7,1.4,0,7);c.arc(w,-3,1.2,0,7);c.fill();c.restore()}
function phStreakAura(x,y,sz,n){const pu=.5+.5*Math.sin(fr*.2),R=(34+pu*5)*sz,cy=y-42*sz;ctx.save();ctx.globalCompositeOperation='lighter';
  const g=ctx.createRadialGradient(x,cy,6*sz,x,cy,R*1.6);g.addColorStop(0,'rgba(255,80,160,.28)');g.addColorStop(.55,'rgba(255,120,40,.14)');g.addColorStop(1,'rgba(255,60,0,0)');
  ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(x,cy,R,R*1.55,0,0,7);ctx.fill();
  for(let i=0;i<5+Math.min(n,5);i++){const ph=fr*.13+i*1.9,fx2=x+Math.sin(ph*1.3+i)*18*sz,fh=(26+14*Math.sin(ph*1.7)+4*n)*sz,b=y-4*sz;   // neon flame tongues
    ctx.globalAlpha=.45;ctx.fillStyle=i%2?'#fb7185':'#fb923c';ctx.shadowColor=i%2?'#f472b6':'#f97316';ctx.shadowBlur=12;
    ctx.beginPath();ctx.moveTo(fx2-6*sz,b);ctx.quadraticCurveTo(fx2+Math.sin(ph*2)*5*sz,b-fh*1.5,fx2+6*sz,b);ctx.fill()}
  ctx.restore()}
function phBadge(x,y,n){ctx.save();ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  const s1='🔥 STREAK x'+n,w1=ctx.measureText(s1).width+12,w2=ctx.measureText('BOUNTY').width+12,tot=w1+w2+4,x0=x-tot/2,pu=.6+.4*Math.sin(fr*.25);
  ctx.fillStyle='#000b';ctx.fillRect(x0,y-8,tot,16);ctx.fillStyle='#f97316';ctx.globalAlpha=.85;ctx.fillRect(x0,y-8,w1,16);
  ctx.globalAlpha=pu;ctx.fillStyle='#dc2626';ctx.fillRect(x0+w1+4,y-8,w2,16);ctx.globalAlpha=1;
  ctx.fillStyle='#fff';ctx.fillText(s1,x0+w1/2,y+.5);ctx.fillStyle='#fef08a';ctx.fillText('BOUNTY',x0+w1+4+w2/2,y+.5);ctx.restore()}
// ---- match-point impact frame: golden shockwave (world space) + inverted frame / flash (screen space) ----
function mfWorld(){if(!MF)return;const t=MF.t;if(t>1.1)return;ctx.save();ctx.lineCap='round';ctx.globalCompositeOperation='lighter';
  for(const[d,wd,c]of[[0,14,'#fde68a'],[.08,8,'#f59e0b'],[.2,4,'#fff7cc']]){const k=Math.max(0,(t-d)/.9);if(k<=0||k>=1)continue;
    ctx.globalAlpha=1-k;ctx.strokeStyle=c;ctx.lineWidth=wd*(1-k)+1;
    ctx.beginPath();ctx.arc(MF.x,MF.y,20+430*(1-Math.pow(1-k,3)),0,7);glowStroke(ctx,'#fbbf24',26);ctx.stroke()}   // shockwave ring 20 -> 450 px
  const k=Math.min(1,t/.5);if(k<1){ctx.globalAlpha=1-k;ctx.strokeStyle='#fde68a';ctx.lineWidth=3;ctx.beginPath();       // explosive gold rays
    for(let i=0;i<18;i++){const a=i*.349+.17*Math.sin(i*7.3),r0=20+160*k,r1=r0+60+50*Math.sin(i*3.1);ctx.moveTo(MF.x+Math.cos(a)*r0,MF.y+Math.sin(a)*r0);ctx.lineTo(MF.x+Math.cos(a)*r1,MF.y+Math.sin(a)*r1)}ctx.stroke()}
  ctx.restore()}
function mfScreen(){if(!MF)return;const t=MF.t;MF.t+=RT;
  caScreen(t);                                                                               // radial chromatic aberration (peaks on frame 3)
  if(noFlash()){}else if(t<CLX.inv){ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='difference';ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);   // INVERTED impact frame
    ctx.globalCompositeOperation='saturation';ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);ctx.restore()}                                       // ...stripped to a stark silhouette
  else if(t<.3){ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=(.3-t)/.25*.7;ctx.fillStyle='#fff4c2';ctx.fillRect(0,0,W,H);ctx.restore()}   // golden flash
  if(t>1.4)MF=null}
// RADIAL CHROMATIC ABERRATION: the frame is split into R / G / B copies; red is scaled up and blue down about the impact's screen point,
// so fringes grow toward the edges. Strength rises to its peak on frame 3 (t = 0.05 s) and fades out by CLX.caEnd. Three cached buffers;
// the red and blue copies only show as fringes, so they are made at half size: a quarter of the pixels to copy. Off on Low graphics.
// The battle canvas is transparent over the separate background layer, so every channel buffer is masked back to the frame's alpha.
let caR=null,caG=null,caB=null;
function caBuf(k){const c=document.createElement('canvas');c.width=Math.ceil(cv.width*k);c.height=Math.ceil(cv.height*k);return c}
function caScreen(t){if(GFX.low||t>=CLX.caEnd||SET.shake=='off'||noFlash())return;const pk=.05,a=t<pk?t/pk:Math.pow(1-(t-pk)/(CLX.caEnd-pk),2);if(a<.02)return;
  if(!caG||caG.width!==cv.width||caG.height!==cv.height){caR=caBuf(.5);caG=caBuf(1);caB=caBuf(.5)}
  const sx=cv.width/W,ox=((MF.x-CAM.x)*CAM.z+W/2)*sx,oy=((MF.y-CAM.y)*CAM.z+H/2)*sx,s=CLX.caMax*a/(Math.max(W,H)/2);
  const w=cv.width,h=cv.height,g=caG.getContext('2d');g.globalCompositeOperation='copy';g.drawImage(cv,0,0);   // caG = the untouched frame
  const only=(c,src,col,cw,ch)=>{c.globalCompositeOperation='multiply';c.fillStyle=col;c.fillRect(0,0,cw,ch);
    c.globalCompositeOperation='destination-in';c.drawImage(src,0,0,cw,ch)};                                    // one colour channel; keeps the original alpha (transparent stays transparent)
  for(const[b,col]of[[caR,'#f00'],[caB,'#00f']]){const c=b.getContext('2d');c.globalCompositeOperation='copy';c.drawImage(caG,0,0,b.width,b.height);only(c,caG,col,b.width,b.height)}
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;only(ctx,caG,'#0f0',w,h);                        // green stays in place
  ctx.globalCompositeOperation='lighter';
  for(const[b,k]of[[caR,1+s],[caB,1-s]]){ctx.setTransform(k,0,0,k,ox*(1-k),oy*(1-k));ctx.drawImage(b,0,0,w,h)}
  ctx.restore()}
// ---- post-match accolades (#res) ----
function phAccolades(mw){const el=$('acc');if(!el)return;if(!phOn()){el.innerHTML='';return}
  const P=players.filter(Boolean),S=p=>phSt(p.id),best=f=>{let m=0;for(const p of P)m=Math.max(m,f(p));return m>0?P.filter(p=>f(p)===m):[]};
  const A=new Map(P.map(p=>[p,[]])),give=(ps,ic,n,v)=>{for(const p of ps)A.get(p).push([ic,n,v(p)])};
  give(P.filter(p=>mw>=0&&unit(p)===mw),'🏆','MVP',()=>'won the match');
  give(best(p=>S(p).dmg),'💥','The Heavy Hitter',p=>S(p).dmg+' damage dealt');
  give(best(p=>S(p).gh),'💨','Ghost',p=>S(p).gh+' perfect parries / dodges');
  give(best(p=>S(p).air),'🚀','Space Cadet',p=>(S(p).air/60).toFixed(1)+' s airborne after launches');
  give(best(p=>S(p).dive),'🕳️','Stage Diver',p=>S(p).dive+' void / lava deaths');
  give(P.filter(p=>S(p).cl>0),'⏱️','Clutch King',p=>S(p).cl+' round'+(S(p).cl>1?'s':'')+' won under 20 HP');
  give(P.filter(p=>S(p).bty>0),'💰','Bounty Hunter',p=>S(p).bty+' bount'+(S(p).bty>1?'ies':'y')+' claimed');
  el.innerHTML=P.map(p=>{const a=A.get(p);return'<div class="acard" style="--c:'+p.col+'"><div class="an">'+esc(p.name)+' <small>'+esc(p.c.n)+'</small></div>'+
    (a.length?a.map(([i,n,v])=>'<div class="aw"><b>'+i+' '+n+'</b><span>'+esc(v)+'</span></div>').join(''):'<div class="aw"><b>🎈 Good Sport</b><span>showed up, had fun</span></div>')+'</div>'}).join('')}
function skid(A,s){A.sqv+=1.2;for(let i=0;i<5;i++)pt.push({x:A.rx-s*4+(Math.random()-.5)*10,y:A.ry-2,vx:-s*(1.5+Math.random()*2.5),vy:-.4-Math.random()*1.1,t:12+(Math.random()*8|0),c:'#d6d3d1'})}
/* ===================== STICK LIMB DISMEMBERMENT =====================
   Limbs: a0 = lead arm (the attacking / weapon arm), a1 = rear arm, lg = rear leg. p.lm = attached flags, p.lh = limb health.
   The VICTIM's client decides (applyHit -> limbHit): every solid hit wears down a random limb; a heavy hit (dmg >= 12 or big knockback),
   dropping below 50% HP, or a limb at 0 => the weakest limb flies off as a physics prop (bounces, rests on platforms, rides moving ones).
   Effects: lose the lead arm -> the rear arm attacks (and carries the weapon); no arms -> attacks become kicks; lose the leg -> hop on one foot,
   slower run, lower jumps. Step over your own limb to snap it back on. A limb lost in the abyss regrows after DISM.regrow frames.
   Sync: 'lmb' message spawns the prop on other clients; the state message carries a 3-bit mask (lb) so every client draws the same body. */
const DISM={on:true,limbHp:30,cd:90,pickup:28,arm:40,regrow:240,jump:.78,spd:.85};   // limb HP, frames between severs, pickup radius, pickup delay, abyss regrow, one-leg jump / speed multipliers
const LIMBS=['a0','a1','lg'],LM_FULL={a0:1,a1:1,lg:1};
let props=[];                                                                            // severed limbs lying around
const lmOf=p=>p.lm||(p.lm={a0:1,a1:1,lg:1}),lhOf=p=>p.lh||(p.lh={a0:DISM.limbHp,a1:DISM.limbHp,lg:DISM.limbHp}),legless=p=>!!(p.lm&&!p.lm.lg);
const lmBits=p=>{const m=lmOf(p);return(m.a0?0:1)|(m.a1?0:2)|(m.lg?0:4)};
function lmSet(p,b){if(b==null)return;const m=lmOf(p);m.a0=b&1?0:1;m.a1=b&2?0:1;m.lg=b&4?0:1}
function limbHit(t,d,kx,hp0){ // victim side
  if(!DISM.on||d<=0||t.hp<=0)return;const m=lmOf(t),h=lhOf(t),on=LIMBS.filter(k=>m[k]);if(!on.length)return;
  const k=on[rnd()*on.length|0];h[k]-=d;
  const heavy=d>=12||Math.abs(kx)>=14,half=hp0>=t.mhp/2&&t.hp<t.mhp/2;
  if((heavy||half||h[k]<=0)&&!(t.dmCd>0))sever(t,on.reduce((a,b)=>h[b]<h[a]?b:a),Math.sign(kx)||-t.f,1)}   // the weakest limb goes
function addProp(o,k,x,y,vx,vy,vr){props=props.filter(q=>!(q.o===o&&q.k===k));props.push({o,k,x,y,vx,vy,vr,rot:0,t:0,rest:null})}
function sever(t,k,dir,bc){const m=lmOf(t);if(!m[k])return;m[k]=0;t.dmCd=DISM.cd;
  const y=t.y-(k=='lg'?30:50)*(t.sz||1),vx=dir*(2+rnd()*2.2),vy=-5-rnd()*2.5,vr=(rnd()-.5)*.6;addProp(t.id,k,t.x,y,vx,vy,vr);
  burst(t.x,y,t.col,10);num(t.x,t.y-130,k=='lg'?'LEG OFF!':'ARM OFF!','#fca5a5',1);snd('block');
  if(bc)send({t:'lmb',id:t.id,k,x:t.x,y,vx,vy,vr})}
function reattach(p,k){lmOf(p)[k]=1;lhOf(p)[k]=DISM.limbHp*.6;props=props.filter(q=>!(q.o===p.id&&q.k===k));if(p.rg)delete p.rg[k];
  fx.push({x:p.x,y:p.y-45,r:42,t:12});burst(p.x,p.y-(k=='lg'?25:50),'#ffffff',12);num(p.x,p.y-130,'SNAP!','#a7f3d0',1);snd('pick');shake=Math.max(shake,3)}
function resetLimbs(p){p.lm=null;p.lh=null;p.rg=null;p.dmCd=0;props=props.filter(q=>q.o!==p.id)}
function updProps(){ // every client simulates the props; only the owner's client reattaches
  for(const q of props){const o=players[q.o];q.t++;
    if(!o||!o.alive||lmOf(o)[q.k]){q.dead=1;continue}                                      // reattached (local or via the synced mask) / owner gone
    if(!q.rest){q.vy=Math.min(q.vy+.5,16);const py=q.y;q.x+=q.vx;q.y+=q.vy;q.rot+=q.vr;
      if(q.vy>=0)for(const s of PL)if(!s.gone&&q.x>s.x&&q.x<s.x+s.w&&py<=s.y-2&&q.y>=s.y-3){q.y=s.y-3;q.vy*=-.38;q.vx*=.5;q.vr*=.5;   // bounce
        if(Math.abs(q.vy)<2.2){q.rest=s;q.vy=0;q.vr=0;q.rot=Math.round(q.rot/Math.PI)*Math.PI}break}}                      // settle flat
    else{const s=q.rest;q.vx*=.85;q.x+=q.vx+(s.mv?s.dx:0);q.y=s.y-3;if(q.x<s.x||q.x>s.x+s.w){q.rest=null;q.vy=0}}       // ride / slide off the edge
    if(isLoc(o)){
      if(q.y>H+200&&!q.lost){q.lost=1;(o.rg||(o.rg={}))[q.k]=DISM.regrow;num(o.x,o.y-130,'LIMB LOST','#fca5a5')}         // fell into the abyss: regrows later
      else if(!q.lost&&q.t>DISM.arm&&Math.abs(q.x-o.x)<DISM.pickup*(o.sz||1)&&q.y>o.y-75*(o.sz||1)&&q.y<o.y+14)reattach(o,q.k)}}
  props=props.filter(q=>!q.dead&&q.y<H+700)}
const PLIMB=rigLimb();
function drawProp(q){const o=players[q.o];if(!o)return;const sz=o.sz||1,a=artOf(o),P=a.P,s=P.s,G=PLIMB,lg=q.k=='lg',pu=q.rest?.5+.5*Math.sin(fr*.15):0,K=artSet(a,o.col,o.pi,fr/60);   // a severed limb keeps its owner's build, glove or boot
  ctx.save();ctx.translate(q.x,q.y);ctx.rotate(q.rot);ctx.scale(sz,sz);ctx.lineCap=ctx.lineJoin='round';K.f=1;G.on=1;G.stump=0;
  G.rx=lg?-P.th:-P.up;G.ry=0;G.jx=0;G.jy=lg?2.5:-3;G.ex=lg?P.sh-1:P.fo-2;G.ey=0;{const d=Math.hypot(G.ex,G.ey-G.jy)||1;G.dx=G.ex/d;G.dy=(G.ey-G.jy)/d}G.pf=-1.4;G.tb=0;G.fist=.2;
  if(q.rest){ctx.shadowColor='#fff';ctx.shadowBlur=6+8*pu}                                   // resting limbs glow: "pick me up"
  ctx.fillStyle=o.col;ctx.beginPath();if(lg)rigLeg(ctx,G,1,s,P);else rigArm(ctx,G,s,P);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle=rigShade(o.col,1);ctx.beginPath();rigCap(ctx,G,1.7*s);ctx.fill();
  for(const n of a.accessories){const g=GEAR[n];if(lg?g.leg:g.arm)g[lg?'leg':'arm'](ctx,G,K,q.k=='a1'?1:0,s)}ctx.restore()}
const DODGE={frames:9,speed:10.5,cd:70};         // air dodge: invulnerable frames, dash speed (px/frame), cooldown (frames)
const WALL={slide:2.2,kick:1.6,lock:9};          // wall slide max fall speed, kick-off speed (x class speed), frames of locked air control
const CAM={padX:340,padY:220,min:.52,max:1.35,posRate:6,zoomRate:4,enabled:true,on:0,x:W/2,y:H/2,z:1}; // camera: padding (world px), zoom limits, smoothing speeds
// Side faces of SOLID platforms (sd) that have thickness. Pillars: the narrow body under the cap.
function wallOf(s){if(!s.sd)return null;
  if(s.pil)return{x0:s.x+22,x1:s.x+s.w-22,y0:s.y+16,y1:s.y+s.h};
  return(s.h||16)>16?{x0:s.x,x1:s.x+s.w,y0:s.y,y1:s.y+s.h}:null}
// LINE OF SIGHT: solid bodies that block attacks / projectiles. Only SOLID platforms (sd) count: their whole slab (h, default 16),
// pillars = cap + narrow body. Thin drop-through platforms (no sd) never block. Inset 2px so a line grazing a floor's top edge passes.
function solidRects(s){if(!s.sd)return[];const r=[];
  if(s.pil){r.push([s.x,s.y,s.x+s.w,s.y+16],[s.x+22,s.y+16,s.x+s.w-22,s.y+s.h])}else r.push([s.x,s.y,s.x+s.w,s.y+(s.h||16)]);
  return r.map(q=>[q[0]+2,q[1]+2,q[2]-2,q[3]-2])}
// -> null when the segment (x1,y1)-(x2,y2) is clear, else the first point {x,y} where it enters a solid body (Liang-Barsky clip)
function wallBetween(x1,y1,x2,y2){const dx=x2-x1,dy=y2-y1;let best=null;
  for(const s of PL)for(const[a,b,c,d]of solidRects(s)){let t0=0,t1=1,ok=true;
    for(const[p,q]of[[-dx,x1-a],[dx,c-x1],[-dy,y1-b],[dy,d-y1]]){
      if(p==0){if(q<0){ok=false;break}continue}const r=q/p;
      if(p<0){if(r>t1){ok=false;break}if(r>t0)t0=r}else{if(r<t0){ok=false;break}if(r<t1)t1=r}}
    if(ok&&(!best||t0<best.t))best={t:t0,x:x1+dx*t0,y:y1+dy*t0}}
  return best}
function wallSpark(x,y){for(let i=0;i<8;i++)pt.push({x,y,vx:(Math.random()-.5)*7,vy:-1-Math.random()*4,t:10+(Math.random()*8|0),c:Math.random()<.5?'#fde68a':'#fff'})}
// Pushes a body out of solid walls and returns the side it touches: +1 = wall on its right, -1 = wall on its left, 0 = none.
function wallPush(p){let side=0;
  for(const s of PL){const w=s.wall;if(!w)continue;
    if(p.y>w.y0+4&&p.y-60<w.y1){                                  // beside the wall (feet below its top edge, so not standing on it)
      if(p.x+8>w.x0&&p.x-8<w.x1){if(p.x<(w.x0+w.x1)/2){p.x=w.x0-8;side=1;if(p.vx>0)p.vx=0}else{p.x=w.x1+8;side=-1;if(p.vx<0)p.vx=0}}
      else if(Math.abs(p.x+8-w.x0)<=1.5)side=1;else if(Math.abs(p.x-8-w.x1)<=1.5)side=-1}}
  return side}
/* ---- AFTERIMAGES: fixed ring buffer of AG.max slots per fighter (typed arrays allocated once in anim(): zero GC while running) ----
   Spawned every AG.every seconds while dashing / air-dodging / moving faster than AG.th x run speed (and for the real Shadow's
   mirror trail). Each copy freezes the silhouette's pose (x, y, facing, lean, squash, run phase), lives AG.life s, alpha 0.6 -> 0,
   drawn additively in the fighter's own hue (lightened once per colour and cached). Presentation only. */
const AG={max:16,every:.035,life:.3,a0:.6,th:1.7};
function agNew(){const n=AG.max;return{x:new Float32Array(n),y:new Float32Array(n),f:new Float32Array(n),tl:new Float32Array(n),sy:new Float32Array(n),
  lp:new Float32Array(n),t:new Float32Array(n),l:new Float32Array(n),c:new Uint8Array(n),h:0,acc:0,acc2:0,col:'',hue:''}}
function agClear(A){if(A&&A.ag){A.ag.t.fill(0)}}
function agPush(A,life,c){const G=A.ag,i=G.h;G.h=(i+1)%AG.max;G.x[i]=A.rx;G.y[i]=A.ry;G.f[i]=A.face;G.tl[i]=A.tilt;G.sy[i]=A.sy;G.lp[i]=A.lp;G.t[i]=life;G.l[i]=life;G.c[i]=c}
function agTick(A,p,dt,vx){const G=A.ag;for(let i=0;i<AG.max;i++)if(G.t[i]>0)G.t[i]=Math.max(0,G.t[i]-dt);
  const fast=p.dash>0||p.dg>0||Math.abs(vx)>(p.c.spd||5)*AG.th;
  if(fast&&p.alive){if((G.acc+=dt)>=AG.every){G.acc=0;agPush(A,AG.life,0)}}else G.acc=AG.every;                  // first copy spawns immediately
  if(p.uc=='shadow'&&ents.some(e=>e.k=='mirror'&&e.o===p.id&&e.alive)&&(G.acc2+=dt)>.06){G.acc2=0;agPush(A,.35,1)}}   // real Shadow: dark violet trail while mirrors are out
function agDraw(A,p){const G=A.ag;if(!G)return;let any=0;for(let i=0;i<AG.max;i++)if(G.t[i]>0){any=1;break}if(!any)return;
  if(G.col!==p.col){G.col=p.col;G.hue=mix(p.col,'#ffffff',.25)}
  const sz=p.sz||1,a=artOf(p);ctx.save();ctx.globalCompositeOperation='lighter';
  for(let k=1;k<=AG.max;k++){const i=(G.h-k+AG.max)%AG.max,t=G.t[i];if(t<=0)continue;      // newest first
    const f=G.f[i]>=0?1:-1,s=G.sy[i]||1;ctx.globalAlpha=AG.a0*.62*t/G.l[i];ctx.save();ctx.translate(G.x[i],G.y[i]);ctx.rotate(G.tl[i]);ctx.scale(f*sz/s,sz*s);
    drawSprite(ctx,artSprite(a,p.col,p.pi,'dash',G.c[i]?'#4c1d95':G.hue,p.c.head));ctx.restore()}                                                    // the fighter's own silhouette, cached as a sprite
  ctx.restore()}
// DEBUG (backtick): green = hurtbox (the box every melee test uses: x+-16, 80 tall; cyan while invulnerable), red = active attack hitboxes
function debugBoxes(){ctx.lineWidth=2;
  for(const p of players){if(!p.alive)continue;
    ctx.strokeStyle=(p.dg>0||p.dgg>0)?'#38bdf8':'#22c55e';ctx.strokeRect(p.x-16,p.y-80,32,80);
    const D=p.atk?p.atk.d:(p.ctrl=='remote'&&p.an>0?(p.k?p.c.sp:p.c.atk):null);   // local: real active frames; remote: approximated from its attack animation
    if(D&&D.w){ctx.strokeStyle='#ef4444';ctx.strokeRect(p.x+p.f*D.off-D.w/2,p.y-40+(D.oy||0)-D.h/2,D.w,D.h)}}
  ctx.strokeStyle='#ef4444';for(const q of projs){ctx.strokeRect(q.x-12,q.y-8,24,16);if(q.spl){ctx.beginPath();ctx.arc(q.x,q.y,q.spl,0,7);ctx.stroke()}}
  for(const q of stageProps)if(q.k!='bar'&&(q.k!='barrel'||q.active)){ctx.strokeStyle=q.hazardActive?'#ef4444':'#facc15';ctx.beginPath();ctx.arc(q.x,q.y,q.radius||PROP.r,0,7);ctx.stroke()}}
// DYNAMIC CAMERA: follows the midpoint of both fighters; zoom = how much of the world is needed to keep both in view with padding
function updCam(){ // fit EVERY living fighter (padding around the group); the slow-mo finish punches in on the victim
  const L=players.filter(p=>p.alive);let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  for(const p of(L.length?L:players)){if(p.us&&p.us.k=='meteor'&&p.us.t>8)continue;const a=anim(p);x0=Math.min(x0,a.rx);x1=Math.max(x1,a.rx);y0=Math.min(y0,a.ry);y1=Math.max(y1,a.ry)}
  if(x0>1e8){x0=x1=W/2;y0=y1=H/2}
  if(SD.on&&phOn()){x0=Math.min(x0,SD.L-30+CAM.padX*.6);x1=Math.max(x1,SD.R+30-CAM.padX*.6)}   // sudden death: keep both laser barriers in frame
  let tx=W/2,ty=H/2,tz=1;
  if(CAM.enabled&&state!='cut'&&state!='fin'){tx=(x0+x1)/2;ty=(y0+y1)/2-40;tz=Math.max(CAM.min,Math.min(CAM.max,Math.min(W/(x1-x0+2*CAM.padX),H/(y1-y0+2*CAM.padY))))}
  if(SPORT)[tx,ty,tz]=sportCam();
  if(slowT>0&&slowTgt){const a=anim(slowTgt);tx=a.rx;ty=a.ry-40;tz=1.8}
  const mfp=MF&&MF.t<CLX.inv+CLX.hold;if(mfp){tx=MF.x;ty=MF.y;tz=MF.z||CLX.zoom}            // CLIMAX zoom punch: snap in, hold 100 ms on the impact, then damp back (CLX.ret)
  if(roster.on){const r=$('rstage').getBoundingClientRect(),w=$('wrap').getBoundingClientRect(),sx=w.width?((r.left+r.right)/2-w.left)/w.width*W:W/2;tz=1.8;tx=525-(sx-W/2)/tz;ty=400}
  if(!CAM.on){CAM.on=1;CAM.x=tx;CAM.y=ty;CAM.z=tz}
  else{const mr=MF&&MF.t<1,r=mfp?40:mr?CLX.ret:slowT>0?12:CAM.posRate;CAM.x=damp(CAM.x,tx,r,RT);CAM.y=damp(CAM.y,ty,r,RT);CAM.z=damp(CAM.z,tz,mfp?40:mr?CLX.ret:slowT>0?8:CAM.zoomRate,RT)}}
function applyCam(){ctx.translate(W/2,H/2);ctx.scale(CAM.z,CAM.z);ctx.translate(-CAM.x,-CAM.y)}

