/* ===================== GRANDMASTER FINALE: the honorable ending of Story Mode =====================
   Chapter 10 won -> storyCheck() calls finStart() instead of the KO card. state 'fin' (nothing is simulated):
     1. HONOR (in the Titan's arena): the Titan staggers and drops to one knee, head bowed; the hero walks up; two lines of dialogue;
        the Titan rises ("Stand tall"), both salute and bow.
     2. HALL OF CHAMPIONS: sunset arena with drifting petals and embers. Every earlier chapter boss stands in silent salute on the tiers,
        the Titan at the right; the hero walks to the centre pedestal and gives the traditional two-hand bow (fist in palm) to both sides,
        and the whole hall bows back.
     3. Grandmaster Ascension screen (#sres): campaign stats on a scroll + the permanent Grandmaster Aura unlock (localStorage, per hero class).
   Every figure is drawn from POSE keyframes (feet-relative joints, facing right) blended with lerpPose(), in the same stroke style as drawP.
   Space / Enter / Esc / click skips to the Ascension screen. */
const AURA_KEY='stickbrawl.aura.v1';
function auraList(){try{const a=JSON.parse(localStorage.getItem(AURA_KEY)||'[]');return Array.isArray(a)?a:[]}catch(e){return[]}}
function auraHas(c){return auraList().includes(c)}
function auraUnlock(c){const a=auraList();if(!a.includes(c)){a.push(c);try{localStorage.setItem(AURA_KEY,JSON.stringify(a))}catch(e){}}}
const POSE={
 sit:    {raw:1,fist:.3,h:[0,-58],n:[0,-44],p:[0,-16],k1:[18,-5],f1:[-9,-1],k2:[-18,-5],f2:[9,-1],e1:[14,-26],a1:[17,-10],e2:[-14,-26],a2:[-17,-10]},                                         // meditating, legs crossed
 dash:   {h:[17,-57],n:[11,-48],p:[-2,-27],k1:[14,-22],f1:[17,-3],k2:[-9,-15],f2:[-25,-9],e1:[21,-38],a1:[33,-46],e2:[-3,-38],a2:[-14,-32]},                                                   // sprinting silhouette: afterimages, clones
 // h head centre, n neck/shoulders, p hip, k knee, f foot, e elbow, a hand (1 = front side, 2 = back side)
 stand:  {h:[0,-69],n:[0,-55],p:[0,-32],k1:[4,-16],f1:[7,0],k2:[-4,-16],f2:[-7,0],e1:[7,-41],a1:[9,-28],e2:[-6,-41],a2:[-8,-28]},
 salute: {h:[0,-69],n:[0,-55],p:[0,-32],k1:[2,-16],f1:[4,0],k2:[-2,-16],f2:[-4,0],e1:[11,-42],a1:[16,-49],e2:[9,-45],a2:[15,-52]},   // right fist pressed into the open left palm
 bow:    {h:[23,-58],n:[11,-50],p:[-3,-32],k1:[1,-16],f1:[4,0],k2:[-3,-16],f2:[-4,0],e1:[17,-38],a1:[22,-44],e2:[15,-40],a2:[21,-46]},  // ~35° bow, hands stay joined
 kneel:  {h:[17,-47],n:[8,-40],p:[-2,-21],k1:[14,-21],f1:[17,0],k2:[-7,-2],f2:[-24,-1],e1:[16,-29],a1:[16,-20],e2:[6,-24],a2:[9,-2]},  // one knee down, head bowed, fist on the floor
 stagger:{h:[-8,-66],n:[-6,-53],p:[-2,-31],k1:[6,-15],f1:[12,0],k2:[-6,-15],f2:[-12,0],e1:[-14,-42],a1:[-20,-30],e2:[4,-38],a2:[2,-24]}};
function lerpPose(A,B,t){const o={};for(const k in A)o[k]=[lerp(A[k][0],B[k][0],t),lerp(A[k][1],B[k][1],t)];return o}
function walkPose(ph){const s=Math.sin(ph),c=Math.cos(ph),o=lerpPose(POSE.stand,POSE.stand,0);
  o.f1=[s*12,-Math.max(0,c)*6];o.k1=[s*6+3,-16-Math.max(0,c)*3];o.f2=[-s*12,-Math.max(0,-c)*6];o.k2=[-s*6+3,-16-Math.max(0,-c)*3];
  o.a1=[-s*9+2,-28];o.e1=[-s*4+3,-41];o.a2=[s*9-2,-28];o.e2=[s*4-3,-41];const b=Math.abs(c)*1.5;for(const k of['h','n','p','e1','a1','e2','a2'])o[k][1]-=b;return o}
// keyframe track: [[t, poseName], ...] -> blended pose at time t (smoothstep between keys)
function track(K,t){if(t<=K[0][0])return POSE[K[0][1]];for(let i=1;i<K.length;i++)if(t<K[i][0]){const q=cEase((t-K[i-1][0])/(K[i][0]-K[i-1][0]));return lerpPose(POSE[K[i-1][1]],POSE[K[i][1]],q)}return POSE[K[K.length-1][1]]}
function drawPose(o){const s=o.sz||1;ctx.save();ctx.globalAlpha=o.a==null?1:o.a;ctx.translate(o.x,o.y);ctx.scale((o.f||1)*s,s);                              // any class in any keyframe pose, weapon slung on the back
  drawFig(ctx,o.art||ART.doodle,o.col,{pose:o.pose,t:performance.now()/1000+(o.ph||0),pi:o.pi,glow:o.glow,gcol:o.glowCol,head:o.head});ctx.restore()}

const FIN={ // timeline (frames, 60 per second)
  walk:[40,100],d1:[100,290],d2:[300,470],out:[585,630],hall:630,
  hWalk:[40,220],hHop:[220,240],end:[680,720]};          // hall times are relative to FIN.hall
let FIN_TALK=[];   // [[name, line, colour] x2]: the campaign's final boss, then the hero (STORIES[cls].fin)
let fin=null;
function finBoss(){const S=STORY[STORY.length-1],f=S.foes[0],o=f.o||{},cls=f.cls=='self'?story.cls:f.cls;   // how the final boss looks in the finale
  return{name:f.name,cls,col:f.col||C[cls].col,sz:o.sz||1,art:C[cls].art,head:C[cls].head}}
function finStart(){ // final chapter won: replaces the KO card
  const h=me||players[0],T=players.find(p=>p.team==1),B=finBoss(),M=storyMeta(story.cls);
  FIN_TALK=[[B.name.toUpperCase(),M.fin[0],'#e9d5ff'],[C[story.cls].n.toUpperCase(),M.fin[1],'#fde68a']];
  const tx=Math.max(420,Math.min(780,T?T.x:720)),side=h.x<tx?-1:1,fy=floorAt(tx),cl=v=>Math.max(280,Math.min(920,v));
  fin={t:0,hall:0,side,y:fy>H?500:fy,B,
    titan:{x:tx,col:B.col,sz:Math.max(1.2,B.sz),art:B.art,head:B.head,f:side},
    hero:{x0:cl(tx+side*270),x1:cl(tx+side*175),x:cl(tx+side*270),col:h.col,pi:h.pi,art:artOf(h),head:h.c.head,f:-side,name:h.c.n}};
  players.forEach(p=>p.cutHide=1);projs=[];ents=[];fires=[];gad=[];props=[];stageProps=[];slowT=0;crate=null;
  koFlash=Math.max(koFlash,1);state='fin'}
function finHallInit(){const B=[];
  STORY.slice(0,-1).forEach(S=>S.foes.forEach(f=>{if(f.cls=='self'||(f.o&&f.o.sz))return;B.push({cls:f.cls,col:f.col||C[f.cls].col,art:C[f.cls].art,ph:B.length*.7})}));   // every chapter boss (not the mirror clone, not the Titan)
  const L=B.filter((b,i)=>i%2==0),R=B.filter((b,i)=>i%2==1),per=4;
  const place=(arr,sgn)=>arr.forEach((b,i)=>{const tier=i<per?1:2,j=i%per;b.tier=tier;b.y=tier==1?490:445;b.x=600+sgn*(150+j*105+(tier==2?52:0));b.f=-sgn;b.sz=tier==1?.95:.85;b.a=tier==1?1:.82});
  place(L,-1);place(R,1);
  fin.boss=B.sort((a,b)=>b.tier-a.tier);
  fin.em=Array.from({length:70},(_,i)=>({x:Math.random()*W,y:Math.random()*H,k:i%3?0:1,r:1+Math.random()*2.2,ph:Math.random()*6.3,v:.4+Math.random()*.8}));   // k 0 = petal (falls), 1 = ember (rises)
  fin.hero.x=-30;fin.hero.f=1;fin.hall=1;
  tone(98,2.4,'sine',.2,0);tone(147,2,'sine',.08,0,.05);tone(196,1.6,'sine',.06,0,.1)}            // temple gong
function finTick(){const F=fin;F.t++;const t=F.t;
  if(!F.hall){
    if(t==64){const T=F.titan;snd('thud');shake=Math.max(shake,8);cPuff(T.x-T.f*28,F.y,'#cbd5e1',18)}      // the knee hits the floor
    if(t==FIN.d1[0]||t==FIN.d2[0])tone(660,.09,'triangle',.05);
    if(t==540)[523,659,784].forEach((f,i)=>tone(f,.5,'triangle',.06,0,i*.12));
    const H0=F.hero;H0.x=t<FIN.walk[0]?H0.x0:t<FIN.walk[1]?lerp(H0.x0,H0.x1,cEase(cq(t,FIN.walk[0],FIN.walk[1]))):H0.x1;
    if(t>=FIN.out[1])finHallInit();return}
  const u=t-FIN.hall,h=F.hero;
  if(u<FIN.hWalk[0])h.x=-30;else if(u<FIN.hWalk[1])h.x=lerp(-30,560,(u-FIN.hWalk[0])/(FIN.hWalk[1]-FIN.hWalk[0]));
  else if(u<FIN.hHop[1])h.x=lerp(560,600,cq(u,FIN.hHop[0],FIN.hHop[1]));else h.x=600;
  if(u==390)h.f=-1;
  if(u==300||u==420)[392,523,659].forEach((f,i)=>tone(f,.6,'triangle',.06,0,i*.1));                 // bow chimes
  for(const e of F.em){e.ph+=.03;if(e.k){e.y-=e.v*.9;e.x+=Math.sin(e.ph)*.4}else{e.y+=e.v;e.x+=.5+Math.sin(e.ph)*.8}
    if(e.y<-10){e.y=H+10;e.x=Math.random()*W}if(e.y>H+10){e.y=-10;e.x=Math.random()*W}if(e.x>W+10)e.x=-10}
  if(u>=FIN.end[1])finEnd()}
function finEnd(){if(!fin)return;fin=null;auraUnlock(story.cls);storyEnd(1)}
// ---- phase 1: drawn inside the normal arena (camera locked) ----
function finWorld(){const F=fin,t=F.t+alpha,T=F.titan,h=F.hero;
  drawPose({x:T.x,y:F.y,f:T.f,col:T.col,sz:T.sz,art:T.art,head:T.head,glow:14,glowCol:T.col,
    pose:track([[0,'stand'],[14,'stagger'],[30,'stagger'],[64,'kneel'],[470,'kneel'],[515,'stand'],[535,'salute'],[545,'salute'],[575,'bow']],t)});
  const walking=t>=FIN.walk[0]&&t<FIN.walk[1];
  drawPose({x:h.x,y:F.y,f:h.f,col:h.col,pi:h.pi,art:h.art,head:h.head,glow:10,
    pose:walking?walkPose(h.x*.09):track([[0,'stand'],[310,'stand'],[340,'salute'],[545,'salute'],[575,'bow']],t)})}
function finText(s,x,y,font,fill,glow){ctx.font=font;ctx.fillStyle=fill;ctx.shadowColor=glow||'#000';ctx.shadowBlur=glow?22:8;ctx.fillText(s,x,y);ctx.shadowBlur=0}
function finOverlay(){const F=fin,t=F.t+alpha;ctx.setTransform(1,0,0,1,0,0);
  const lb=64*cEase(t/20);ctx.fillStyle='#000';ctx.fillRect(0,0,W,lb);ctx.fillRect(0,H-lb,W,lb);
  FIN_TALK.forEach((L,i)=>{const[a,b]=i?FIN.d2:FIN.d1;if(t<a||t>b)return;const al=Math.min(1,(t-a)/10,(b-t)/10),n=Math.floor((t-a)*.9);
    ctx.save();ctx.globalAlpha=al;ctx.fillStyle='rgba(8,6,18,.78)';ctx.strokeStyle='rgba(212,160,23,.7)';ctx.lineWidth=2;
    ctx.beginPath();ctx.roundRect?ctx.roundRect(170,H-178,W-340,92,12):ctx.rect(170,H-178,W-340,92);ctx.fill();ctx.stroke();
    ctx.textAlign='left';finText(L[0],196,H-146,'700 17px Georgia,"Times New Roman",serif',L[2]);
    finText((n<L[1].length?L[1].slice(0,n):L[1]),196,H-112,'italic 24px Georgia,"Times New Roman",serif','#fff');ctx.restore()});
  ctx.textAlign='right';ctx.font='13px system-ui';ctx.fillStyle='rgba(255,255,255,.5)';ctx.fillText('SPACE / CLICK  ›  skip',W-24,H-lb/2+5);
  const fo=cq(t,FIN.out[0],FIN.out[1]);if(fo>0){ctx.fillStyle='rgba(0,0,0,'+fo+')';ctx.fillRect(0,0,W,H)}}
// ---- phase 2: the Hall of Champions (whole screen, no camera) ----
function finMtn(col,base,amp,s){ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(0,H);for(let x=0;x<=W;x+=30)ctx.lineTo(x,base-amp*(.55+.3*Math.sin(x*.006+s)+.15*Math.sin(x*.021+s*3)));ctx.lineTo(W,H);ctx.fill()}
function finHall(){const F=fin,u=F.t-FIN.hall+alpha,h=F.hero;ctx.setTransform(1,0,0,1,0,0);
  let g=ctx.createLinearGradient(0,0,0,470);g.addColorStop(0,'#1e0b3a');g.addColorStop(.45,'#7a2a6a');g.addColorStop(.78,'#e8664a');g.addColorStop(1,'#ffc56b');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  ctx.save();ctx.shadowColor='#ffb347';ctx.shadowBlur=90;ctx.fillStyle='#ffd68a';ctx.beginPath();ctx.arc(600,395,100,0,7);ctx.fill();ctx.restore();   // setting sun
  finMtn('#8a3a5c',400,120,1.3);finMtn('#5b2347',430,90,4.1);finMtn('#3a1631',460,60,2.2);
  const tier=(y,x0,x1,c,top)=>{ctx.fillStyle=c;ctx.fillRect(x0,y,x1-x0,H-y);ctx.fillStyle=top;ctx.fillRect(x0,y,x1-x0,4)};
  tier(445,30,505,'#3b2230','#b07a45');tier(445,695,1170,'#3b2230','#b07a45');tier(490,20,520,'#4a2a2c','#c98d52');tier(490,680,1180,'#4a2a2c','#c98d52');
  ctx.fillStyle='#4a2c1c';ctx.fillRect(0,540,W,H-540);ctx.fillStyle='#d39a5a';ctx.fillRect(0,540,W,4);                      // wooden stage
  ctx.strokeStyle='rgba(0,0,0,.25)';ctx.lineWidth=1;ctx.beginPath();for(let y=560;y<H;y+=22){ctx.moveTo(0,y);ctx.lineTo(W,y)}ctx.stroke();
  for(const lx of[506,694]){ctx.fillStyle='#2a1610';ctx.fillRect(lx-3,380,6,160);const sw=Math.sin(u*.03+lx)*3;                 // lantern posts
    ctx.save();ctx.shadowColor='#ff7a3c';ctx.shadowBlur=28;ctx.fillStyle='#e0452c';ctx.beginPath();ctx.ellipse(lx+sw,372,13,18,0,0,7);ctx.fill();ctx.restore();
    ctx.fillStyle='#ffd27a';ctx.fillRect(lx+sw-6,368,12,8)}
  ctx.fillStyle='#6b6470';ctx.fillRect(520,524,160,16);ctx.fillStyle='#8d8693';ctx.fillRect(545,512,110,12);ctx.fillStyle='#c9b27a';ctx.fillRect(545,512,110,3);   // stone pedestal
  const bowK=[[0,'salute'],[400,'salute'],[440,'bow'],[470,'bow'],[500,'salute'],[510,'salute'],[540,'stand']];
  for(const b of F.boss)drawPose({x:b.x,y:b.y,f:b.f,col:b.col,sz:b.sz,art:b.art,ph:b.ph,a:b.a,glow:6,pose:track(bowK,u-(b.tier-1)*6)});
  const FB=F.B;drawPose({x:1100,y:540,f:-1,col:FB.col,sz:Math.min(1.6,Math.max(1.15,FB.sz*.8)),art:FB.art,head:FB.head,glow:12,glowCol:FB.col,pose:track(bowK,u-3)});   // the final boss, standing tall
  const onPed=u>=FIN.hHop[1],hop=u>=FIN.hHop[0]&&u<FIN.hHop[1],hy=onPed?512:hop?lerp(540,512,cq(u,FIN.hHop[0],FIN.hHop[1]))-Math.sin(Math.PI*cq(u,FIN.hHop[0],FIN.hHop[1]))*24:540;
  const walking=u>=FIN.hWalk[0]&&u<FIN.hWalk[1];
  if(onPed){ctx.save();ctx.globalAlpha=.25+.1*Math.sin(u*.08);ctx.fillStyle='#fde68a';ctx.beginPath();ctx.ellipse(600,470,56,80,0,0,7);ctx.fill();ctx.restore()}   // a halo of light on the champion
  drawPose({x:h.x,y:hy,f:h.f,col:h.col,pi:h.pi,art:h.art,head:h.head,glow:14,glowCol:'#fde68a',
    pose:walking?walkPose(h.x*.09):track([[0,'stand'],[250,'stand'],[280,'salute'],[320,'bow'],[350,'bow'],[380,'salute'],[400,'salute'],[430,'bow'],[470,'bow'],[500,'salute'],[510,'salute'],[540,'stand']],u)});
  ctx.save();for(const e of F.em){if(e.k){ctx.globalAlpha=.55+.35*Math.sin(e.ph*3);ctx.fillStyle='#ffd25a';ctx.shadowColor='#ffb020';ctx.shadowBlur=8;ctx.beginPath();ctx.arc(e.x,e.y,e.r,0,7);ctx.fill()}
    else{ctx.shadowBlur=0;ctx.globalAlpha=.8;ctx.fillStyle=e.r>2?'#fda4af':'#fbcfe8';ctx.beginPath();ctx.ellipse(e.x,e.y,e.r*2.2,e.r*1.1,e.ph,0,7);ctx.fill()}}ctx.restore();
  const lb=64;ctx.fillStyle='#000';ctx.fillRect(0,0,W,lb);ctx.fillRect(0,H-lb,W,lb);
  const cap=(s,sub,a,b)=>{const al=Math.min(cq(u,a,a+25),1-cq(u,b-25,b));if(al<=0)return;ctx.save();ctx.globalAlpha=al;ctx.textAlign='center';
    const gg=ctx.createLinearGradient(0,95,0,140);gg.addColorStop(0,'#fffbe0');gg.addColorStop(.5,'#facc15');gg.addColorStop(1,'#b45309');
    finText(s,W/2,138,'italic 900 46px Georgia,"Times New Roman",serif',gg,'#f59e0b');if(sub)finText(sub,W/2,172,'italic 19px Georgia,"Times New Roman",serif','#ffe8c2');ctx.restore()};
  const MT=storyMeta(story.cls).t;
  cap('HALL OF CHAMPIONS','Every rival of '+MT+' stands in silent salute.',20,210);
  cap(MT.toUpperCase()+' IS COMPLETE','The hall bows to its Grandmaster.',520,700);
  ctx.textAlign='right';ctx.font='13px system-ui';ctx.fillStyle='rgba(255,255,255,.5)';ctx.fillText('SPACE / CLICK  ›  skip',W-24,H-lb/2+5);
  const fd=Math.max(1-cq(u,0,40),cq(u,FIN.end[0],FIN.end[1]));if(fd>0){ctx.fillStyle='rgba(0,0,0,'+fd+')';ctx.fillRect(0,0,W,H)}}
addEventListener('keydown',e=>{if(state=='fin'&&fin&&fin.t>30&&!e.repeat&&(e.code=='Space'||e.code=='Enter'||e.code=='Escape')){e.preventDefault();finEnd()}});
addEventListener('pointerdown',()=>{if(state=='fin'&&fin&&fin.t>30)finEnd()});
// ---- campaign stats (story only: one client simulates everything, so applyHit sees every hit) ----
function storyDmg(t,d,m){if(story.on&&story.cs&&t.team==1&&d>0){const a=players[m.aid];if(a&&a.team==0)story.cs.dmg+=Math.min(d,Math.max(0,t.hp+d))}}
function grandScroll(){const st=story.st||{dmg:0,pd:0},f=story.ft||0,mm=Math.floor(f/3600),ss=Math.floor(f/60)%60,k=C[story.cls];
  const row=(l,v)=>'<div class="sc-r"><span>'+l+'</span><i></i><b>'+v+'</b></div>';
  return'<div class="scroll"><div class="sc-h">✦ Scroll of '+esc(storyMeta(story.cls).t)+' ✦</div>'+row('Grandmaster',k?esc(k.n):'Hero')+
    row('Total Damage Dealt',Math.round(st.dmg).toLocaleString())+row('Perfect Parries / Dodges',st.pd)+row('Final Battle Duration',mm+':'+String(ss).padStart(2,'0'))+
    '<div class="sc-seal"><b>★ GRANDMASTER AURA UNLOCKED</b><br>'+(k?esc(k.n):'Your hero')+' now carries a golden aura into every battle.</div></div>'}

