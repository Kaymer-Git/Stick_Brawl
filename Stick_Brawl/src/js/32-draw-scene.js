function draw(){sportFx();if(sportSplit())sportDraw();else draw1();mystDraw()}
function draw1(){
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H);
  if(state=='fin'&&fin&&fin.hall){finHall();return}                                         // finale: Hall of Champions (own scene)
  if(shake>.5){const sa=shake*(SHAKE_MUL[SET.shake]??1);if(sa>.3)ctx.translate((Math.random()-.5)*sa,(Math.random()-.5)*sa);shake*=Math.pow(.85,DT*60)}   // Settings: full / reduced / off // frame-rate independent decay
  hsFlush();                                                                                  // hit sparks queued during a hit-stop pop when it ends
  const camOn=players.length>0;if(camOn){players.forEach(p=>animate(p,DT));updCam();ctx.save();applyCam();raceLayers();sportBack()} // CAMERA: everything until ctx.restore() below is world-space
  const M=MAPS[mapId];
  if(M.bz&&tightBz(M)){ctx.fillStyle='rgba(255,60,60,.12)';ctx.fillRect(M.bz[0]-3000,-1500,3000,H+3000);ctx.fillRect(M.bz[1],-1500,3000,H+3000)} // tight blast zones shown in red
  if(M.lava&&players.length){const LV=state=='cut'&&cut&&cut.lv!=null?cut.lv:lavaY();   // the cutscene can raise the lava
    const g=ctx.createLinearGradient(0,LV-30,0,H+60);g.addColorStop(0,'#ffb347');g.addColorStop(.3,'#ff5a1f');g.addColorStop(1,'#7a1200');
    ctx.fillStyle='rgba(255,110,30,.16)';ctx.fillRect(-1700,LV-70,W+3400,70);ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-1700,H+900);
    for(let x=-1700;x<=W+1700;x+=20)ctx.lineTo(x,LV-6+Math.sin(x*.03+fr*.06)*5);ctx.lineTo(W+1700,H+900);ctx.fill()}
  for(const z0 of M.lz||[]){const z=SD.lv?{x:z0.x,w:z0.w,y:z0.y-SD.lv,h:z0.h+SD.lv}:z0,g=ctx.createLinearGradient(0,z.y,0,z.y+z.h);g.addColorStop(0,'#ffb347');g.addColorStop(.4,'#ff5a1f');g.addColorStop(1,'#7a1200');   // custom lava zones
    ctx.fillStyle='rgba(255,110,30,.16)';ctx.fillRect(z.x,z.y-30,z.w,30);ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(z.x,z.y+z.h);
    for(let x=z.x;x<=z.x+z.w;x+=10)ctx.lineTo(x,z.y+Math.sin(x*.05+fr*.08)*3);ctx.lineTo(z.x+z.w,z.y+z.h);ctx.fill()}
  const ICE3=rrLaw()==3;
  const envVis=players.length>0&&chaosOn();if(envVis)envFx(M);                              // 🧱 stage-damage visuals only during a match
  for(let pi=0;pi<PL.length;pi++){const s0=PL[pi],s=s0.mv&&s0.px!=null?{...s0,x:s0.px+(s0.x-s0.px)*alpha,y:s0.py+(s0.y-s0.py)*alpha}:s0; // interpolated moving platforms
    if(envVis&&s0.gone>0){plGhost(s0);continue}                                              // shattered: nothing solid, ghost while it reforms
    ctx.fillStyle=M.col;if(s.pil)ctx.fillRect(s.x+22,s.y,s.w-44,s.h);
    ctx.fillRect(s.x,s.y,s.w,s.pil?16:s.h||16);ctx.fillStyle=M.top;ctx.fillRect(s.x,s.y,s.w,4);platFx(s);
    if(envVis&&s0.cr){if(s0.hp<s0.cr)plCracks(s0,pi);else{ctx.fillStyle='rgba(249,115,22,.55)';for(let x=s.x+8;x<s.x+s.w-8;x+=22)ctx.fillRect(x,s.y+4,10,2)}}   // cracks / "crumbly" seam hint
    if(ICE3){ctx.fillStyle='rgba(186,230,253,.55)';ctx.fillRect(s.x,s.y,s.w,s.pil?16:s.h||16);ctx.fillStyle='#f0f9ff';ctx.fillRect(s.x,s.y,s.w,3);ctx.fillStyle='rgba(255,255,255,.7)';const o=(fr*2)%(s.w+60)-30;ctx.fillRect(s.x+Math.max(0,o),s.y+5,Math.max(0,Math.min(26,s.w-o)),2)}}   // ⛸️ hyper-ice glaze
  if(players.length)sportFront();
  drawPads(M);                                                                               // ⏫ jump pads
  if(!players.length)return;
  propFx();if(envVis){drawHazards();drawDebris();drawLevers()}drawProps(ctx,alpha);                                       // 🌋 flood / 🌪️ wind, 🧱 debris, 🕹️ levers
  if(crate)drawC(crate);for(const w of wpn)drawW(w);fires.forEach(drawF);gad.forEach(drawG);ents.forEach(drawEnt);
  players.forEach(p=>{if(p.alive&&p.sw){const t=players[p.sw.tid];if(t&&t.alive){const pr=1-Math.max(0,p.sw.t)/SWAP.wind;     // Shadow swap telegraph: purple tether
    ctx.save();ctx.strokeStyle='#a855f7';ctx.shadowColor='#c084fc';ctx.shadowBlur=14;ctx.lineWidth=2+pr*4;ctx.globalAlpha=.4+.5*pr;ctx.setLineDash([10,8]);ctx.lineDashOffset=-fr*2;
    ctx.beginPath();ctx.moveTo(p.x,p.y-45);ctx.quadraticCurveTo((p.x+t.x)/2,Math.min(p.y,t.y)-90,t.x,t.y-45);ctx.stroke();
    ctx.setLineDash([]);ctx.beginPath();ctx.arc(t.x,t.y-45,14+10*(1-pr),0,7);ctx.stroke();ctx.restore()}}});
  props.forEach(drawProp);                                                                   // severed limbs
  if(state=='cut'&&cut)cutWorld();
  if(state=='fin'&&fin)finWorld();                                                           // finale: kneeling Titan + hero                                                           // cutscene effects behind the fighters
  chAura();                                                                                  // 🏃 Chaser Tag: red aura behind the IT
  if(SPORT=='race'&&raceState)raceBlit();
  else players.forEach(p=>{if(!p.alive||p.cutHide)return;if(p.cutA!=null){ctx.save();ctx.globalAlpha=p.cutA;drawP(p,p===me);ctx.restore()}else drawP(p,p===me)});
  ents.forEach(e=>{if(e.k=='mirror'&&e.alive&&players[e.o]&&players[e.o].alive)drawP(players[e.o],false,e.dx)});          // Hall of Mirrors copies
  drawVolleyBall();drawSoccerBall();drawPropFx();sdWorld();rrWorld();chWorld();                                                              // sudden-death laser barriers, hot-potato bomb, Chaser Tag skull / explosion
  if(state!='cut'&&state!='fin')players.forEach(p=>{if(p.alive&&p.y<-5){ctx.strokeStyle='#ef4444';ctx.lineWidth=4;ctx.globalAlpha=.6;ctx.beginPath();ctx.ellipse(p.x,floorAt(p.x),40,9,0,0,7);ctx.stroke();ctx.globalAlpha=1}}); // meteor landing marker
  players.forEach(p=>{if(p.alive&&p.cbN>=2&&fr-p.cbT<=45){const a=fr-p.cbT,pop=Math.min(1,a/6),sz=20+Math.min(p.cbN,10)*2.5;   // COMBO COUNTER over the victim
    ctx.globalAlpha=a>30?(45-a)/15:1;ctx.font='bold '+Math.round(sz*(.7+.3*pop))+'px system-ui';ctx.textAlign='center';ctx.lineWidth=5;ctx.strokeStyle='#000c';
    ctx.fillStyle='hsl('+Math.max(0,50-p.cbN*8)+',100%,60%)';ctx.strokeText(p.cbN+' HITS!',p.x,p.y-150);ctx.fillText(p.cbN+' HITS!',p.x,p.y-150);ctx.globalAlpha=1}});
  guardDraw();emoDraw();teamMarks();if(dbg)debugBoxes();   // <-- players[] draw loop
  for(const q0 of projs){const q={...q0,x:q0.px==null?q0.x:q0.px+(q0.x-q0.px)*alpha}; // interpolated projectile
    if(q.frz){ctx.save();ctx.globalCompositeOperation='lighter';ctx.shadowColor='#22d3ee';ctx.shadowBlur=16;const d=Math.sign(q.vx);   // freeze beam
      gline(q.x-d*34,q.y,q.x+d*6,q.y,'rgba(103,232,249,.55)',9);gline(q.x-d*30,q.y,q.x+d*6,q.y,'#ecfeff',3);ctx.fillStyle='#ecfeff';ctx.beginPath();ctx.arc(q.x+d*6,q.y,4,0,7);ctx.fill();ctx.restore();continue}
    if(q.bmr){ctx.save();ctx.translate(q.x,q.y);ctx.rotate(q.rot);ctx.shadowColor='#a78bfa';ctx.shadowBlur=14;ctx.strokeStyle='#c4b5fd';ctx.lineWidth=3.5;ctx.lineCap='round';   // spinning scythe
      for(let i=0;i<2;i++){ctx.rotate(Math.PI);ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(14,-4,20,10);ctx.stroke()}ctx.fillStyle='#e2e8f0';ctx.beginPath();ctx.arc(0,0,3,0,7);ctx.fill();ctx.restore();continue}
    if(q.mol){ctx.fillStyle='#f97316';ctx.strokeStyle='#fde68a';ctx.lineWidth=2;ctx.beginPath();ctx.arc(q.x,q.y,8,0,7);ctx.fill();ctx.stroke();continue}
    if(q.fl){const u=Math.max(0,1-q.life/18);   // Fire Rain (40) and reflected flames (80) live longer than 18: a negative radius would throw
      ctx.globalAlpha=Math.max(.2,1-u*.6);ctx.fillStyle=u<.5?'#fde047':'#fb923c';ctx.beginPath();ctx.arc(q.x,q.y,7+u*9,0,7);ctx.fill();ctx.globalAlpha=1;continue}
    if(q.chi){ctx.fillStyle='#f9a8d4';ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(q.x,q.y,q.chi==2?32:15,0,7);ctx.fill();ctx.stroke();continue}
    if(q.hook){const o=players[q.o],d=Math.sign(q.vx)||1,hx=o?anim(o).rx+(q.reflected?0:o.f*18):q.x,hy=o?anim(o).ry-48:q.y;                                    // Harpoon: chain from the Pirate to the hook
      ctx.strokeStyle='#94a3b8';ctx.lineWidth=3;ctx.setLineDash([7,5]);ctx.beginPath();ctx.moveTo(hx,hy);ctx.lineTo(q.x-d*8,q.y);ctx.stroke();ctx.setLineDash([]);ctx.strokeStyle='#e2e8f0';ctx.lineWidth=4;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(q.x-d*10,q.y);ctx.lineTo(q.x+d*8,q.y);ctx.moveTo(q.x-d*3,q.y-10);ctx.quadraticCurveTo(q.x+d*13,q.y-10,q.x+d*13,q.y);ctx.quadraticCurveTo(q.x+d*13,q.y+10,q.x-d*3,q.y+10);ctx.stroke();continue}
    if(q.keg){ctx.save();ctx.translate(q.x,q.y);ctx.rotate(q.life*.22*Math.sign(q.vx));ctx.fillStyle='#92400e';ctx.beginPath();ctx.ellipse(0,0,10,13,0,0,7);ctx.fill();ctx.fillStyle='#fbbf24';ctx.fillRect(-10,-6,20,3);ctx.fillRect(-10,4,20,3);ctx.fillStyle=q.life%6<3?'#fef08a':'#f97316';ctx.beginPath();ctx.arc(0,-16,4,0,7);ctx.fill();ctx.restore();continue}
    if(q.spl){ctx.fillStyle='#c084fc';ctx.strokeStyle='#f3e8ff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(q.x,q.y,11,0,7);ctx.fill();ctx.stroke();continue}
    ctx.strokeStyle=q.big?'#facc15':'#bbf7d0';ctx.lineWidth=q.big?5:3;
    const ang=Math.atan2(q.vy||0,q.vx),ax=Math.cos(ang)*14,ay=Math.sin(ang)*14;   // arrows tilt with their drop
    ctx.beginPath();ctx.moveTo(q.x-ax,q.y-ay);ctx.lineTo(q.x+ax,q.y+ay);ctx.stroke();
  }
  for(const e of fx){const u=e.t/15;ctx.strokeStyle=ctx.fillStyle='#c084fc';ctx.lineWidth=4;ctx.beginPath();ctx.arc(e.x,e.y,e.r*Math.max(0,1.1-u*.6),0,7);
    ctx.globalAlpha=u*.8;ctx.stroke();ctx.globalAlpha=u*.25;ctx.fill();ctx.globalAlpha=1}
  for(const o of pt){ctx.globalAlpha=Math.min(1,o.t/12);ctx.fillStyle=o.c;ctx.fillRect(o.x-2,o.y-2,4,4)}
  ctx.globalAlpha=1;ctx.textAlign='center';
  for(const o of nums){ctx.globalAlpha=Math.min(1,o.t/20);ctx.font=(o.big?'bold 30px':'bold 22px')+' system-ui';
    ctx.lineWidth=4;ctx.strokeStyle='#000b';ctx.strokeText(o.s,o.x,o.y);ctx.fillStyle=o.c;ctx.fillText(o.s,o.x,o.y)}
  ctx.globalAlpha=1;
  if(koFx){koFx.t+=RT;const q=koFx.t/.55;                                                   // KO shockwave: animates in real time, so it keeps expanding through the freeze
    if(q>=1)koFx=null;else{ctx.save();ctx.lineCap='round';ctx.shadowColor='#fde68a';ctx.shadowBlur=22;
      for(const[d,w,c]of[[0,10,'#fff'],[.18,5,'#fbbf24']]){const k=Math.max(0,(q-d)/(1-d));if(k<=0)continue;ctx.globalAlpha=1-k;ctx.strokeStyle=c;ctx.lineWidth=w*(1-k)+1;
        ctx.beginPath();ctx.arc(koFx.x,koFx.y,20+300*(1-Math.pow(1-k,3)),0,7);ctx.stroke()}ctx.restore()}}
  mfWorld();                                                                                 // match-point golden shockwave
  ctx.restore(); // end of camera transform: HUD below is screen-space
  if(SPLIT&&!sportCompose())return;                                                          // 🏁 local race split screen
  drawOffScreenRadar();                                                                      // 🔍 fighters outside the camera
  mfScreen();                                                                                // match-point inverted impact frame + gold flash
  if(state=='cut'&&cut){cutOverlay();return}
  if(state=='fin'&&fin){finOverlay();return}                                                 // cutscene: letterbox + gold title instead of the HUD
  if(roster.on){drawShout();return}                                                          // Roster & Moves demo: the overlay is the HUD
  if(SPORT)sportHUD();else drawHUD();bossHud();trnDraw();drawShout();sdScreen();rrScreen();chScreen();
  ctx.fillStyle='#fff';ctx.textAlign='center';
  if(state=='count'){ctx.font='bold 56px system-ui';ctx.fillText(SPORT?(SPORT=='race'&&players.length>1?SPN.race+' · ROUND '+rn:SPORT=='race'?'⏱ TIME TRIAL':SPN[SPORT].toUpperCase()):solo?'TRAINING':story.on?'STAGE '+(story.stage+1):CH.on?'🏃 CHASER TAG':COOP.on?COOP.ttl:GNT.on?(GNT.mode=='run'?(RUN&&RUN.node?NODE[RUN.node.k][1].toUpperCase():''):'FIGHT '+(GNT.i+1)):'ROUND '+rn,W/2,H/2-120);ctx.font='bold 100px system-ui';ctx.fillText(Math.ceil(cnt/60),W/2,H/2-30)}
  else if(fm>0){ctx.font='bold 90px system-ui';ctx.fillText(SPORT?'GO!':'FIGHT!',W/2,H/2-40)}
  else if(state=='ko'&&slowT<=0){ctx.font='bold 100px system-ui';ctx.fillText(koTxt,W/2,H/2-40)}
  ctx.font='13px system-ui';ctx.fillStyle='#fff7';ctx.textAlign='left';
  ctx.fillText(SPORT?sportHint():TCH.on?'':keyMove()+' move · '+key('u')+' jump (wall-kick) · '+key('dn')+'+Jump drop · '+key('dg')+(movesOn()?' guard / air-dodge · ':' air-dodge · ')+key('a')+' attack · '+key('s')+' special · '+keyUlt()+' ULT'+(TG.on?' · '+key('tg')+' tag (mid-attack = assist)':'')+(CH.on?' · IT: land any hit to pass it on':'')+(stageProps.some(q=>q.k=='barrel')?' · '+key('dn')+'+'+key('a')+' lift barrel, '+key('a')+' throw':'')+' · ` debug',14,H-12);
  if(koFlash>0&&noFlash())koFlash=0;if(koFlash>0){ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=Math.min(1,koFlash)*.75;ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;koFlash-=RT/.16}   // KO white flash (~0.16 s)
}
function pip(x,y,on,col){ctx.beginPath();ctx.arc(x,y,9,0,7);if(on){ctx.fillStyle=col;ctx.fill()}else{ctx.strokeStyle='#fff8';ctx.lineWidth=2;ctx.stroke()}}
function drawC(c){ctx.save();ctx.translate(c.x,c.y);
  if(c.y<c.ty){ctx.fillStyle='#e2e8f0';ctx.beginPath();ctx.arc(0,-48,22,Math.PI,0);ctx.fill();ctx.strokeStyle='#e2e8f0';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(-22,-48);ctx.lineTo(-12,-24);ctx.moveTo(22,-48);ctx.lineTo(12,-24);ctx.stroke()}
  ctx.fillStyle='#b45309';ctx.fillRect(-13,-26,26,26);ctx.strokeStyle='#fbbf24';ctx.lineWidth=3;ctx.strokeRect(-13,-26,26,26);
  ctx.fillStyle='#fde68a';ctx.font='bold 16px system-ui';ctx.textAlign='center';ctx.fillText('?',0,-7);ctx.restore()}

