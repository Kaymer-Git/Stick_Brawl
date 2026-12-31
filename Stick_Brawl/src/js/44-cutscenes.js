/* ===================== STORY CUTSCENES: 3.6-4.2 s animated intro before every chapter =====================
   Flow: intro card -(Space/click)-> storyStart() spawns the fighters -> state 'cut' -> cutEnd() -> 'count' (countdown) -> 'play'.
   During 'cut' nothing is simulated: cutTick() (60 Hz, from step()) poses the REAL fighters (so every class keeps its own look and animation:
   falling = jump pose, p.dg = slide/dash pose, p.an = attack swing), the camera is locked to the full screen, the HUD is replaced by a
   letterbox + gold chapter title. Space / Enter / click skips. cutEnd() snaps everyone to their start spots (c.home) and starts the countdown. */
let cut=null;   // {s: stage index, t: frame, home: [[x,y,f] per fighter], ...per-scene data}
const cEase=t=>t<0?0:t>1?1:t*t*(3-2*t),cq=(t,a,b)=>Math.min(1,Math.max(0,(t-a)/(b-a)));
function cMove(p,x,y,f){p.vx=x-p.x;p.x=x;p.y=y;if(f)p.f=f}                                    // vx = per-step delta => run animation when walking
function cPuff(x,y,col,n){for(let i=0;i<n;i++){const a=Math.random()*6.28,v=1+Math.random()*3.5;
  pt.push({x:x+(Math.random()-.5)*34,y:y-8-Math.random()*36,vx:Math.cos(a)*v,vy:Math.sin(a)*v*.6-1.6,t:22+(Math.random()*18|0),c:col})}fx.push({x,y:y-30,r:50,t:14})}
function cDrop(p,h,t,t0,t1,col){                                                               // fall from above the screen onto the home spot
  if(t<t0)cMove(p,h[0],-220);else if(t<t1){const q=(t-t0)/(t1-t0);cMove(p,h[0],lerp(-220,h[1],q*q))}else cMove(p,h[0],h[1]);
  if(t==t1){cPuff(h[0],h[1],col,24);snd('dodge');shake=Math.max(shake,5)}}
function cDebris(n,y0,up,cols){for(let i=0;i<n;i++)pt.push(up?{x:y0.x+(Math.random()-.5)*160,y:y0.y-6,vx:(Math.random()-.5)*9,vy:-4-Math.random()*8,t:40+(Math.random()*20|0),c:cols[i%cols.length]}
  :{x:Math.random()*W,y:-10+Math.random()*80,vx:(Math.random()-.5),vy:1+Math.random()*2.5,t:40+(Math.random()*20|0),c:cols[i%cols.length]})}
const CUTS={   // keyed by STORY[i].cut
 dojo:{ // DOJO: hero meditates; two ninjas drop from the top in smoke and draw their blades
  dur:220,
  init(P,c){P[0].cutHide=1},
  tick(P,t,c){const[h,a,b]=P;
    if(a)cDrop(a,c.home[1],t,40,68,'#9ca3af');if(b)cDrop(b,c.home[2],t,62,90,'#9ca3af');
    if(t==118&&a){a.an=12;a.k=0;snd('sw')}if(t==132&&b){b.an=12;b.k=0;snd('sw')}
    if(t==172){h.cutHide=0;cPuff(h.x,h.y,'#fde68a',10)}},                                     // the hero rises from meditation
  world(P,t,c){const h=P[0];if(!h.cutHide)return;const x=h.x,y=h.y-3-Math.sin(t*.08)*3;       // meditation pose + chi glow
    ctx.save();ctx.globalAlpha=.25+.12*Math.sin(t*.1);ctx.fillStyle='#fde68a';ctx.beginPath();ctx.arc(x,y-34,44+4*Math.sin(t*.1),0,7);ctx.fill();ctx.globalAlpha=1;
    ctx.restore();drawPose({x,y,f:h.f,col:h.col,pi:h.pi,art:artOf(h),head:h.c.head,sz:h.sz,glow:10,pose:POSE.sit})}},
 lava:{ // LAVA: the screen shakes as the lava rises; Pyro slides in over the right ledge leaving flame patches, then hops down
  dur:220,
  init(P,c){c.lv=H+60;if(P[1])cMove(P[1],1260,400,-1)},
  tick(P,t,c){const p=P[1],hm=c.home[1];
    c.lv=lerp(H+60,LAVA,cEase(cq(t,0,110)));if(t<110){shake=Math.max(shake,5);if(t%36==0)snd('thud')}
    if(!p)return;
    if(t<100)cMove(p,1260,400,-1);
    else if(t<150){const x=lerp(1260,905,cEase(cq(t,100,150)));p.dg=1;cMove(p,x,400,-1);
      if(t%5==0&&x<1135)fires.push({id:'cut'+t,o:p.id,x,y:400,pi:0,w:44,t:240,cd:0})}       // flame trail (visual only, cleared at cutEnd)
    else if(t<172){const q=cq(t,150,172);p.dg=0;cMove(p,lerp(905,hm[0],q),lerp(400,hm[1],q)-Math.sin(Math.PI*q)*70,-1)}
    else{cMove(p,hm[0],hm[1],-1);if(t==172){fires.push({id:'cutl',o:p.id,x:hm[0]+20,y:hm[1],pi:0,w:60,t:240,cd:0});cPuff(hm[0],hm[1],'#fb923c',12)}}
    if(t==186){p.an=12;p.k=0;snd('sp','pyro');burst(p.x-34,p.y-50,'#fb923c',16)}}},
 mirror:{ // MIRROR: the hero walks in; a dark clone rises out of the hero's shadow, steps out and dashes to the far side
  dur:230,
  init(P,c){const H0=c.home[0],s=PL.find(q=>H0[0]>=q.x&&H0[0]<=q.x+q.w&&Math.abs(q.y-H0[1])<6);   // walk in from the left edge of the hero's own platform
    c.x0=s?Math.max(s.x+20,H0[0]-260):H0[0];cMove(P[0],c.x0,H0[1],1);if(P[1]){P[1].cutHide=1;P[1].cutA=0}},
  tick(P,t,c){const h=P[0],p=P[1],H0=c.home[0];
    if(t<75)cMove(h,lerp(c.x0,H0[0],t/75),H0[1],1);else cMove(h,H0[0],H0[1],1);
    if(!p)return;
    if(t==95){p.cutHide=0;burst(h.x,h.y-10,'#7c3aed',16);snd('dodge')}
    if(t<170){p.cutA=cEase(cq(t,95,135));cMove(p,h.x+46*cEase(cq(t,112,150)),h.y,-1);c.sx=p.x}   // steps out of the hero, facing them
    else if(t<205){const q=cEase(cq(t,170,205)),hm=c.home[1];p.dg=1;cMove(p,lerp(c.sx,hm[0],q),lerp(h.y,hm[1],q)-Math.sin(Math.PI*q)*110,-1)}
    else{p.dg=0;cMove(p,c.home[1][0],c.home[1][1],-1);if(t==205)burst(p.x,p.y-30,'#7c3aed',14)}},
  world(P,t,c){const h=P[0],k=t<70?0:t<105?cq(t,70,105):t<175?1:1-cq(t,175,200);if(k<=0)return;   // the hero's shadow spreads into a dark pool
    ctx.save();ctx.fillStyle='rgba(30,0,60,'+(.75*k)+')';ctx.shadowColor='#7c3aed';ctx.shadowBlur=18;ctx.beginPath();ctx.ellipse(h.x+20*k,h.y+2,16+40*k,5+5*k,0,0,7);ctx.fill();ctx.restore()}},
 heavy:{ // HEAVY SLAM: the Tank leaps in over the gap and slams the floor; the Grappler crashes down onto the high left ledge and flexes
  dur:230,
  init(P,c){if(P[1])cMove(P[1],1320,360,-1)},
  tick(P,t,c){const tk=P[1],r=P[2];
    if(tk){const hm=c.home[1];
      if(t<20)cMove(tk,1320,360,-1);
      else if(t<70){const q=cq(t,20,70);cMove(tk,lerp(1320,hm[0],q),lerp(360,hm[1],q)-Math.sin(Math.PI*q)*230,-1)}
      else cMove(tk,hm[0],hm[1],-1);
      if(t==70){shake=16;snd('hit',1);cPuff(hm[0],hm[1],'#a8a29e',24)}
      if(t==88){tk.an=12;tk.k=1;snd('sp','tank')}
      if(t==96){shake=14;snd('thud');fx.push({x:tk.x,y:tk.y,r:200,t:15});cDebris(18,{x:tk.x,y:tk.y},1,['#a8a29e','#78716c'])}}
    if(r){cDrop(r,c.home[2],t,108,134,'#a8a29e');if(t==134){shake=Math.max(shake,12);snd('thud')}if(t==158){r.an=12;r.k=0;snd('sw')}}}},
 titan:{ // THE TITAN: three heavy quakes with bass thuds, then the Titan slams down in rock debris and roars with a purple aura
  dur:250,
  init(P,c){if(P[1]){P[1].cutHide=1;cMove(P[1],c.home[1][0],-400,-1)}},
  tick(P,t,c){const p=P[1];
    if(t==20||t==62||t==104){shake=20;snd('thud');cDebris(16,null,0,['#94a3b8','#cbd5e1','#64748b'])}
    if(!p)return;const hm=c.home[1];
    if(t<132)cMove(p,hm[0],-400,-1);
    else if(t<156){if(t==132)p.cutHide=0;const q=cq(t,132,156);cMove(p,hm[0],lerp(-400,hm[1],q*q),-1)}
    else cMove(p,hm[0],hm[1],-1);
    if(t==156){shake=32;snd('thud');snd('hit',1);fx.push({x:p.x,y:p.y,r:260,t:15});cDebris(44,{x:p.x,y:p.y},1,['#78716c','#a8a29e','#d6d3d1']);p.an=12;p.k=1}
    if(t==170){tone(70,.9,'sawtooth',.2,-30);noise(.8,.35,220)}                                        // roar
    if(t>170&&t<220)shake=Math.max(shake,6)},
  world(P,t,c){const p=P[1];if(!p||t<168)return;const sz=p.sz||1,x=p.x,y=p.y-40*sz;               // roar: purple shock rings + aura
    ctx.save();ctx.strokeStyle=p.col;ctx.shadowColor=p.col;ctx.shadowBlur=24;                       // rings in the boss's own colour
    for(let i=0;i<3;i++){const q=((t-168)/36+i/3)%1;ctx.globalAlpha=(1-q)*.8;ctx.lineWidth=8*(1-q)+2;ctx.beginPath();ctx.arc(x,y,40+q*260,0,7);ctx.stroke()}
    ctx.globalAlpha=.2;ctx.fillStyle=p.col;ctx.beginPath();ctx.arc(x,y,90+8*Math.sin(t*.3),0,7);ctx.fill();ctx.restore()}},
 street:{ // STREET BRAWL: the Brawler cracks his knuckles on the right ledge, hops down and throws a 1-2; the Monk flips down onto the left ledge in a chi burst
  dur:220,
  init(P,c){if(P[1])cMove(P[1],1060,380,-1)},
  tick(P,t,c){const b=P[1],m=P[2];
    if(b){const hm=c.home[1];
      if(t<40){cMove(b,1060,380,-1);if(t==14){b.an=12;b.k=0}}
      else if(t<70)cMove(b,lerp(1060,890,cq(t,40,70)),380,-1);
      else if(t<90){const q=cq(t,70,90);cMove(b,lerp(890,hm[0],q),lerp(380,hm[1],q)-Math.sin(Math.PI*q)*60,-1)}
      else cMove(b,hm[0],hm[1],-1);
      if(t==90){cPuff(hm[0],hm[1],'#fdba74',14);shake=Math.max(shake,6)}
      if(t==112||t==128){b.an=12;b.k=0;snd('sw')}}
    if(m){cDrop(m,c.home[2],t,56,84,'#f9a8d4');if(t==140){m.an=12;m.k=1;snd('sp','monk');burst(m.x+16,m.y-50,'#f9a8d4',18);fx.push({x:m.x,y:m.y-45,r:60,t:14})}}}},
 frozen:{ // FROZEN PINNACLE: snow drifts down; the Valkyrie dives in at 45 degrees from the upper right, lands in an ice burst and twirls her spear
  dur:220,
  init(P,c){if(P[1]){P[1].cutHide=1;cMove(P[1],1260,-160,-1)}},
  tick(P,t,c){const v=P[1];if(!v)return;const hm=c.home[1];
    if(t<44)cMove(v,1260,-160,-1);
    else if(t<84){if(t==44)v.cutHide=0;const q=cq(t,44,84);v.dg=1;cMove(v,lerp(1260,hm[0],q),lerp(-160,hm[1],q),-1)}
    else{v.dg=0;cMove(v,hm[0],hm[1],-1)}
    if(t==84){shake=14;snd('hit',1);fx.push({x:v.x,y:v.y,r:120,t:15});cDebris(26,{x:v.x,y:v.y},1,['#e0f2fe','#bae6fd','#7dd3fc'])}
    if(t==116){v.an=12;v.k=0;snd('sw')}if(t==140){v.an=12;v.k=1;snd('sp','valkyrie')}},
  world(P,t,c){ctx.save();ctx.fillStyle='#f0f9ff';                                                   // falling snow
    for(let i=0;i<70;i++){const x=(i*173+Math.sin(t*.03+i)*30+t*.6)%W,y=((i*97)+t*(1.2+(i%5)*.35))%(H+20)-10;ctx.globalAlpha=.35+(i%4)*.15;ctx.beginPath();ctx.arc(x,y,1.2+(i%3),0,7);ctx.fill()}
    ctx.restore()}},
 shadow:{ // SHADOW REALM: the sky turns violet-dark; Shadow fades out of a smoke cloud, then the Reaper materialises on the middle pillar and sweeps his scythe
  dur:220,
  init(P,c){if(P[1]){P[1].cutHide=1;P[1].cutA=0}if(P[2])P[2].cutHide=1},
  tick(P,t,c){const s=P[1],r=P[2];
    if(s){if(t==50){s.cutHide=0;burst(s.x,s.y-40,'#7c3aed',22);cPuff(s.x,s.y,'#4c1d95',18);snd('dodge')}s.cutA=cEase(cq(t,50,90));if(t==120){s.an=12;s.k=0;snd('sw')}}
    if(r){if(t==110){r.cutHide=0;fx.push({x:r.x,y:r.y-40,r:70,t:15});burst(r.x,r.y-50,'#e2e8f0',22);snd('dodge')}if(t==136){r.an=12;r.k=0;snd('sw');shake=Math.max(shake,6)}}},
  world(P,t,c){const k=cEase(cq(t,0,40))*(1-cEase(cq(t,195,220)));if(k<=0)return;               // darkness + violet mist
    ctx.save();ctx.globalAlpha=.45*k;ctx.fillStyle='#14001f';ctx.fillRect(-600,-600,W+1200,H+1200);
    ctx.globalAlpha=.18*k;ctx.fillStyle='#7c3aed';for(let i=0;i<6;i++){ctx.beginPath();ctx.ellipse((i*230+t*.8)%(W+200)-100,520+Math.sin(t*.02+i)*30,160,40,0,0,7);ctx.fill()}ctx.restore()}},
 siege:{ // TURRET SIEGE: the Engineer signals, two turrets slam down onto the tower ledges, the Ranger drops onto the high ledge and draws the bow
  dur:230,
  init(P,c){if(P[2])c.home[2]=[895,270,-1];c.tur=gad.filter(g=>g.pre).map(g=>({g,y:g.y}));for(const q of c.tur)q.g.y=-120},   // the Ranger starts on the high right ledge
  tick(P,t,c){const e=P[1],r=P[2];
    if(e&&t==22){e.an=12;e.k=0;snd('sw')}
    c.tur.forEach((q,i)=>{const t0=40+i*28,t1=t0+22;if(t<t0)q.g.y=-120;else if(t<t1){const u=(t-t0)/(t1-t0);q.g.y=lerp(-120,q.y,u*u)}else q.g.y=q.y;
      if(t==t1){cPuff(q.g.x,q.y,'#67e8f9',12);snd('thud');shake=Math.max(shake,8)}});
    if(r){cDrop(r,c.home[2],t,112,138,'#bbf7d0');if(t==160){r.an=12;r.k=0;snd('sw')}if(t>160&&t<205&&r.an<4)r.an=4}},     // hold the drawn bow
  end(P,c){for(const q of c.tur)q.g.y=q.y}},                                                        // skipped: turrets in place
 duel:{ // MASTER DUELIST: rose petals fall; the Duelist appears in a golden glint, salutes with a thrust and raises a parry
  dur:220,
  init(P,c){if(P[1]){P[1].cutHide=1;P[1].cutA=0}},
  tick(P,t,c){const d=P[1];if(!d)return;
    if(t==26){d.cutHide=0;burst(d.x,d.y-45,'#fde047',24);fx.push({x:d.x,y:d.y-45,r:60,t:14});snd('dodge')}
    d.cutA=cEase(cq(t,26,60));
    if(t==96){d.an=12;d.k=0;snd('sw')}
    if(t==132){d.par=24;snd('block');burst(d.x-20,d.y-50,'#fde047',10)}},
  world(P,t,c){ctx.save();                                                                          // rose petals
    for(let i=0;i<34;i++){const x=(i*211+t*(.7+(i%3)*.3)+Math.sin(t*.04+i)*40)%(W+40)-20,y=((i*131)+t*(1+(i%4)*.3))%(H+20)-10,a=t*.05+i;
      ctx.globalAlpha=.75;ctx.fillStyle=i%3?'#f43f5e':'#fb7185';ctx.beginPath();ctx.ellipse(x,y,5,2.6,a,0,7);ctx.fill()}ctx.restore()}},
};
function cutStart(){const s=story.stage,S=CUTS[STORY[s].cut];
  cut={s,S,t:0,home:players.map(p=>[p.x,p.y,p.f])};state='cut';
  if(S&&S.init)S.init(players,cut);else cutEnd()}
function cutTick(){const c=cut,S=c.S;c.t++;
  for(const p of players){if(p.an>0)p.an--;if(p.par>0)p.par--}
  S.tick(players,c.t,c);
  if(c.t>=S.dur)cutEnd()}
function cutEnd(){if(!cut)return;const c=cut;cut=null;if(c.S.end)c.S.end(players,c);
  players.forEach((p,i)=>{const h=c.home[i];p.x=p.px=p.tx=h[0];p.y=p.py=p.ty=h[1];p.f=h[2];p.vx=p.vy=0;p.dg=0;p.an=0;p.par=0;p.cutHide=0;p.cutA=null;agClear(p.A)});
  fires=[];pt=[];state='count';cnt=150;fm=0}                                                    // -> countdown, then the match
function cutWorld(){const S=cut.S;if(S.world)S.world(players,cut.t+alpha,cut)}
function cutOverlay(){ // screen-space: letterbox bars, gold chapter title, skip hint (drawn without the screen shake)
  const c=cut,S=c.S,t=c.t+alpha,st=STORY[c.s],lb=72*cEase(Math.min(t/14,(S.dur-t)/14));
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#000';ctx.fillRect(0,0,W,lb);ctx.fillRect(0,H-lb,W,lb);
  const a=cEase(cq(t,16,38))*(1-cEase(cq(t,S.dur-18,S.dur)));if(a<=0)return;
  ctx.save();ctx.globalAlpha=a;ctx.textAlign='center';
  ctx.font='600 19px Georgia,"Times New Roman",serif';ctx.fillStyle='#fde68a';ctx.shadowColor='#000';ctx.shadowBlur=8;
  ctx.fillText(('CHAPTER '+(c.s+1)+' OF '+STORY.length).split('').join(String.fromCharCode(8202)),W/2,138);
  const w=170*cEase(cq(t,20,50));ctx.strokeStyle='#d4a017';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(W/2-w-90,132);ctx.lineTo(W/2-120,132);ctx.moveTo(W/2+120,132);ctx.lineTo(W/2+w+90,132);ctx.stroke();
  const g=ctx.createLinearGradient(0,180,0,236);g.addColorStop(0,'#fffbe0');g.addColorStop(.45,'#facc15');g.addColorStop(1,'#b45309');
  const sc=1+.08*(1-cEase(cq(t,16,52)));ctx.translate(W/2,222);ctx.scale(sc,sc);
  ctx.font='italic 900 70px Georgia,"Times New Roman",serif';ctx.shadowColor='#f59e0b';ctx.shadowBlur=26;ctx.fillStyle=g;ctx.fillText(st.t.toUpperCase(),0,0);
  ctx.shadowBlur=0;ctx.lineWidth=1.5;ctx.strokeStyle='rgba(255,240,200,.65)';ctx.strokeText(st.t.toUpperCase(),0,0);ctx.restore();
  if(lb>20){ctx.font='13px system-ui';ctx.textAlign='right';ctx.fillStyle='rgba(255,255,255,.55)';ctx.fillText('SPACE / CLICK  ›  skip',W-24,H-lb/2+5)}}
addEventListener('keydown',e=>{if(state=='cut'&&cut&&cut.t>12&&!e.repeat&&(e.code=='Space'||e.code=='Enter'||e.code=='Escape')){e.preventDefault();cutEnd()}});
addEventListener('pointerdown',()=>{if(state=='cut'&&cut&&cut.t>12)cutEnd()});                   // t > 12: the press that started the stage can't also skip it
function storyCheck(){ // called every step while a stage is being played
  const pa=players.some(p=>p.team==0&&p.alive),ea=players.some(p=>p.team==1&&p.alive);if(story.cs)story.cs.f++;
  if(!ea){const last=story.stage>=STORY.length-1,st=story.st||(story.st={dmg:0,pd:0}),cs=story.cs||{dmg:0,pd:0,f:0};   // bank this chapter's stats
    st.dmg+=cs.dmg;st.pd+=cs.pd;if(last)story.ft=cs.f;story.res='win';story.fails=0;story.asl=0;   // cleared: the assist resets
    if(last){if(me)story.ult=me.ult;saveCleared();finStart();return}                            // FINAL: the honorable finale replaces the KO card
    state='ko';kc=100;koTxt='STAGE CLEAR!';snd('win');bgmJingle('win');
    if(me)story.ult=me.ult;saveCleared();                                                       // AUTO-SAVE: next chapter (the hero is fully healed when it starts)
    if(me)num(me.x,me.y-130,story.stage<STORY.length-1?'PROGRESS SAVED':'CAMPAIGN COMPLETE','#4ade80',1)}
  else if(!pa){story.res='lose';story.fails=(story.fails||0)+1;state='ko';kc=100;koTxt='DEFEATED';snd('ko');bgmJingle('lose')}}
function storyAfter(){if(story.res=='win'){if(story.stage>=STORY.length-1)storyEnd(1);else{story.stage++;storyIntro()}}else storyEnd(0)}
function storyEnd(win){state='over';$('sres').classList.toggle('asc',!!win);$('sscroll').innerHTML=win?grandScroll():'';   // win = GRANDMASTER ASCENSION
  $('srt').textContent=win?'GRANDMASTER ASCENSION':'DEFEATED';$('srt').className=win?'gm':'red';
  const na=Math.min(ASSIST_MAX,story.fails||0);                                                  // assist level the retry would use
  $('srs').textContent=win?storyMeta(story.cls).end:'Chapter '+(story.stage+1)+': '+STORY[story.stage].t+
    (na?'  ·  Assist '+na+' ready: +'+25*na+'% HP, +'+20*na+'% damage, -'+12*na+'% knockback, foes -'+10*na+'% HP':'');
  $('sr1').textContent=win?'Play Again':na?'↻ Retry with Assist '+na:'↻ Retry Chapter';
  $('sr3').style.display=!win&&na?'':'none';
  $('conf').innerHTML=win?Array.from({length:44},(_,i)=>'<span style="left:'+(i*2.3+Math.random()*2)+'%;animation-delay:'+(Math.random()*3).toFixed(2)+'s">'+['🌸','✦','🌸','✧'][i%4]+'</span>').join(''):'';
  show('sres');if(win)snd('fan')}
$('sr1').onclick=()=>{if(story.res=='win'&&story.stage>=STORY.length-1)newCampaign(story.cls);else storyRetry(Math.min(ASSIST_MAX,story.fails||0))}; // retry = restart the chapter instantly
$('sr3').onclick=()=>storyRetry(0);
function storyRetry(lv){story.asl=lv;story.hp=story.hpStart;story.ult=story.ultStart;storyStart()}
$('sr2').onclick=()=>leaveSolo();
$('sc').onclick=()=>{if(story.on&&state=='sel'&&$('sc').style.display!='none')continueCampaign()};   // only when a saved chapter exists                              // resume the saved chapter with the saved hero
$('sb').onclick=()=>{if(peer){peer.destroy();peer=null}conn=null;conns=[];host=true;cid=0;solo=0;localMode=0;story.on=1;$('code').textContent='';$('st').textContent='';toSelect()};
addEventListener('keydown',e=>{if(state=='intro'&&(e.code=='Space'||e.code=='Enter')){e.preventDefault();storyStart()}});
$('intro').onclick=()=>{if(state=='intro')storyStart()};

