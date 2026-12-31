/* ===================== 🔁 2v2 TAG MODE =====================
   players[2t] = team t's point fighter, players[2t+1] = its partner. A BENCHED fighter has alive:false + bn:1, so every existing
   "alive" test (hits, AI targets, camera, drawing, hazards, round end) ignores it; it keeps its HP / meter and slowly recovers HP.
   ko:1 = knocked out for the rest of the round. The Tag press (L / Num3 / gamepad RB) comes from the point fighter's controller, or
   from the bench player when a teammate controls the partner:
     - TAG-IN  : the partner jumps in where the point fighter stood (brief invulnerability + entry burst that shoves enemies away),
                 the point fighter goes to the bench. Team cooldown TAG.cd.
     - ASSIST  : pressed WHILE the point fighter is attacking: the partner leaps in behind, fires its signature Special (K) once and
                 leaps back out (it can be hit while it is on the field). Team cooldown TAG.acd.
     - KO      : a knocked-out point fighter is replaced by the partner at once (no cooldown). A team is out when both are down.
   DETERMINISM: everything is decided from the recorded inputs (bit 9 = tag press), seeded rnd() (AI only) and state that lives in every
   rollback snapshot / replay (TG.cd, p.bn, p.ko, p.ast). Bench fighters' human inputs are still read every tick, so the replay
   recording and the rollback misprediction check see one complete input stream per fighter. */
const TAG={cd:240,acd:300,inv:24,burst:130,bdmg:5,regen:60,aIn:8,aMax:75,aOut:16};
const mate=p=>players[p.id^1];
const tagPoint=t=>{const a=players[2*t],b=players[2*t+1];return a&&a.alive&&!a.ast?a:b&&b.alive&&!b.ast?b:null};   // the fighter in control
const tagReady=p=>!!p&&!p.ko&&p.hp>0&&!p.alive&&!!p.bn;                                                           // on the bench, able to come in
function tagSpawn(){ // spawn(): point fighters on the two main spawns, partners on the bench
  TG.cd=[0,0];TG.cm=[TAG.cd,TAG.cd];if(!TG.on)return;const M=MAPS[mapId];   // cm = length of the running cooldown (HUD meter)
  players.forEach(p=>{p.team=p.id>>1;p.ast=null;p.ko=0;
    if(p.id&1){p.alive=false;p.bn=1}
    else{const s=M.sp[p.team]||M.sp[0];p.bn=0;p.x=p.tx=s[0];p.y=p.ty=s[1];p.f=s[0]<600?1:-1}})}
function tagBench(p){ // leave the field (keeps HP, meter, held chaos weapon)
  p.alive=false;p.bn=1;p.ast=null;p.atk=null;p.us=null;p.sv=null;p.sw=null;p.held=null;p.rk=null;p.ice=0;p.dash=0;p.dg=0;p.stun=0;p.par=0;p.blk=0;p.an=0;
  p.vx=p.vy=0;p.ex=p.ey=0;p.cbN=0;p.lau=0;p.ff=0;p.ai=null;
  if(RR.b&&RR.b.id===p.id){const m=mate(p);if(m&&m.alive)RR.b.id=m.id}}                    // 💣 the hot potato stays with the team
function tagEnter(n,x,y,f,why){ // partner n enters the field at (x, y feet); why = 'tag' | 'assist' | 'ko'
  n.alive=true;n.bn=0;n.ko=0;n.ast=null;n.ai=null;n.x=n.tx=x;n.y=n.ty=y;n.f=f;n.vx=0;n.vy=why=='ko'?2:-7;n.g=0;n.jl=Math.max(0,n.c.jumps-1);
  n.stun=0;n.atk=null;n.us=null;n.sv=null;n.sw=null;n.held=null;n.dash=0;n.dg=0;n.wl=0;n.wk=0;n.ff=0;n.jh=0;n.cy=0;n.dr=0;n.an=0;n.sk=0;
  n.inv=Math.max(n.inv||0,why=='assist'?8:TAG.inv);n.lv=Math.max(n.lv||0,30);agClear(n.A);
  fx.push({x,y:y-40,r:70,t:16});burst(x,y-40,n.col,18);shake=Math.max(shake,7);snd(why=='assist'?'assist':'tagin',why);
  num(x,y-130,why=='assist'?'⚡ ASSIST!':why=='ko'?'↻ '+String(n.c.n).toUpperCase()+' IN!':'🔁 TAG IN!',why=='assist'?'#fde047':'#7dd3fc',1);
  if(why!='assist'&&state=='play')for(const t of enemies(n))                                   // ENTRY BURST: shove nearby enemies away
    if(Math.abs(t.x-x)<TAG.burst&&Math.abs(t.y-y)<110)dealHit(n,t,TAG.bdmg,(Math.sign(t.x-x)||f)*10,-7)}
function tagSwap(o,n,t){const x=o.x,y=o.y,f=o.f;tagEnter(n,x,y,f,'tag');tagBench(o);TG.cd[t]=TG.cm[t]=TAG.cd}
function tagAssist(o,n,t){const e=near(o),f=e?(Math.sign(e.x-o.x)||o.f):o.f;                 // leap in from behind the point fighter, facing the action
  tagEnter(n,o.x-f*70,o.y-60,f,'assist');n.ast={t:0,out:-1};TG.cd[t]=TG.cm[t]=TAG.acd}
function astTick(p){ // assist script; true = the partner left the field this tick
  const a=p.ast;a.t++;
  if(a.t==TAG.aIn){if(state=='play'&&p.stun<=0&&!p.held&&!(p.ice>0)){const e=near(p);if(e)p.f=Math.sign(e.x-p.x)||p.f;p.cd2=0;p.par=0;fire(p,1);p.ba=p.bs=0}else a.out=a.t}   // signature Special
  const busy=!!(p.atk||p.dash>0||p.sw||p.par>0||p.us||p.stun>0);
  if(a.out<0&&a.t>TAG.aIn&&(!busy||a.t>=TAG.aMax)){a.out=a.t;p.vy=-12;p.vx=-p.f*5;p.atk=null;p.par=0;p.sw=null;p.dash=0}   // leap back out
  if(a.out>=0){p.inv=Math.max(p.inv,2);if(a.t-a.out>=TAG.aOut){burst(p.x,p.y-40,p.col,10);tagBench(p);return true}}
  return false}
function tagKO(p){ // a fighter was knocked out (step's death check / a player who left)
  const wasAst=!!p.ast;p.ko=1;p.bn=0;p.ast=null;const m=mate(p);if(!m||m.ko)return;
  if(m.alive&&m.ast){m.ast=null;return}                                                         // the assisting partner simply stays in
  if(!wasAst&&tagReady(m)){const s=MAPS[mapId].sp[p.team]||MAPS[mapId].sp[0];tagEnter(m,s[0],s[1]-160,s[0]<600?1:-1,'ko')}}
function tagStep(){ // replaces the fighters' upd() loop in step() while Tag Mode runs
  const play=state=='play',IN=[];
  for(const p of players){if(!isLoc(p))continue;
    if(p.alive&&!p.ast)IN[p.id]=play?inputFor(p):ZERO;
    else if(play&&!p.ko&&p.ctrl!='ai')IN[p.id]=inputFor(p)}                                   // bench / assisting: stream still read, only a bench Tag press counts
  for(let t=0;t<2;t++){const P=tagPoint(t);if(play&&TG.cd[t]>0)TG.cd[t]--;if(!P||!play)continue;
    const B=mate(P),kp=IN[P.id],kb=B&&IN[B.id];let req=0;                                        // 1 = tag in, 2 = assist
    if(kp&&kp.tag)req=(P.atk||P.an>0)?2:1;
    else if(kb&&kb.tag&&B.bn)req=1;                                                             // the bench player asks to come in
    else if(P.ctrl=='ai'&&TG.cd[t]<=0&&tagReady(B)){const r=rnd();                               // AI teams tag out when hurt, assist now and then
      if(P.hp<P.mhp*.35&&B.hp>P.hp+15&&r<.03)req=1;else if((P.atk||P.an>0)&&r<.006)req=2}
    if(!req||TG.cd[t]>0||!tagReady(B))continue;
    if(P.stun>0||P.held||P.ice>0||P.us||P.rk||P.sw||P.dg>0)continue;                            // never out of hit-stun, grabs, ice, ultimates, swaps, dodges
    if(req==2)tagAssist(P,B,t);else tagSwap(P,B,t)}
  for(const p of players)if(isLoc(p)&&p.alive){
    if(p.ast){if(astTick(p))continue;upd(p,ZERO)}else upd(p,IN[p.id]||ZERO)}
  for(const p of players)if(p.bn&&!p.alive&&!p.ko){if(p.cd1>0)p.cd1--;if(p.cd2>0)p.cd2--;if(p.dgcd>0)p.dgcd--;   // the bench recovers: cooldowns + 1 HP/s
    if(play&&fr%TAG.regen==0&&p.hp>0&&p.hp<p.mhp)p.hp=Math.min(p.mhp,p.hp+1)}}
/* ===================== 🏃 CHASER TAG (playground tag on a clock) =====================
   One fighter is IT. Any hit the IT lands (melee, projectile, fire, ultimate, grab) passes IT to the victim, except a hit that was
   dodged / parried / shielded, and except on the previous IT during the anti-tagback window (CH.cd). Falling out or reaching 0 HP is
   not a KO: you respawn (IT stays IT). When CH.t reaches 0 the IT explodes and everyone else wins.
   Everything that decides the outcome lives in CH (snapshot + hash) and only uses the seeded rnd(): rollback- and replay-safe.
   Sudden death and the 💣 Hot Potato law are off in this mode (they would fight the IT rule). */
function chSpawn(){if(!CH.on)return;const n=players.length;
  CH={on:1,t:CHASE.t,it:players[rnd()*n|0].id,prev:-1,cd:0,lt:-999,tt:players.map(()=>0),tg:players.map(()=>0),done:0,left:0,bt:0,bx:0,by:0}}
const chIt=p=>CH.on&&p&&p.id===CH.it;
function chHit(t,aid){                                                 // called by applyHit once a hit really connects
  if(!CH.on||CH.done||state!='play'||aid!==CH.it||!t||t.id===aid||!t.alive)return;
  if(CH.cd>0&&t.id===CH.prev)return;                                   // anti-tagback: the new IT can't tag the one who just tagged them
  chPass(aid,t.id)}
function chPass(from,to){const t=players[to];if(!t)return;
  CH.prev=from;CH.it=to;CH.cd=CHASE.cd;CH.lt=fr;if(CH.tg[from]!=null)CH.tg[from]++;
  num(t.x,t.y-200,"😈 YOU'RE IT!",'#f87171',1);                        // (the TAGGED! RUN! banner + SAFE ring mark the one who escaped)
  burst(t.x,t.y-60,'#ef4444',18);burst(t.x,t.y-60,'#fde047',8);fx.push({x:t.x,y:t.y-50,r:70,t:15});shake=Math.max(shake,7);snd('chtag')}
function chFall(p){                                                    // KO / ring-out = respawn with brief invulnerability (IT stays IT)
  phDeath(p);burst(p.x,Math.min(p.y,H-20)-40,p.col,14);snd('ko');resp(p);p.inv=CHASE.inv;num(p.x,p.y-110,chIt(p)?'😈 STILL IT!':'RESPAWN','#fff',1)}
function chQuit(p){                                                    // a player left the online match
  const al=players.filter(q=>q.alive);if(al.length<2){chOver(1);return}
  if(p.id===CH.it){const v=al[rnd()*al.length|0];CH.it=v.id;CH.prev=-1;CH.cd=0;CH.lt=fr;num(v.x,v.y-150,"😈 YOU'RE IT!",'#f87171',1)}}
function chOver(left){if(CH.done)return;CH.done=1;CH.left=left?1:0;CH.bt=0;state='ko';
  if(left){kc=90;koTxt='MATCH OVER';return}
  const h=players[CH.it];kc=170;koTxt='';                             // the comic starburst (chWorld) is the caption
  if(h){CH.bx=h.x;CH.by=h.y-50;h.alive=false;h.us=null;h.held=null;
    for(const q of players)if(q!==h&&q.alive){const dx=q.x-h.x,d=Math.hypot(dx,q.y-h.y);if(d<380){q.vx=(Math.sign(dx)||1)*(16-d/30);q.vy=-12+d/40;q.stun=40}}   // the blast flings the survivors
    for(const c of['#fde047','#fb923c','#ef4444','#f8fafc'])burst(h.x,h.y-50,c,30);fx.push({x:h.x,y:h.y-50,r:200,t:15});
    shake=Math.max(shake,34);koFlash=1;snd('kaboom');
    if(chaosOn())for(const s of PL)if(s.cr&&!s.gone&&h.x+220>s.x&&h.x-220<s.x+s.w&&Math.abs(s.y-h.y)<220)plShatter(s)}}   // 🧱 KA-BOOM levels nearby crumbly platforms outright
function chTick(){if(!CH.on||CH.done)return;                          // state 'play' only
  CH.t--;if(CH.cd>0)CH.cd--;if(CH.tt[CH.it]!=null)CH.tt[CH.it]++;
  if(CH.t>0&&CH.t<=600&&CH.t%60==0){const s=CH.t/60;snd('chtick',s);if(s<=3)snd('chsiren',s)}   // last 10 s: rising tick, last 3 s: + siren
  if(players.filter(q=>q.alive).length<2)chOver(1);
  else if(CH.t<=0)chOver(0)}
// AI: the IT hunts the nearest legal target; everyone else runs from the IT (jumping over it when cornered, shoving it if it gets close)
function chAi(p,K,A){const it=players[CH.it];if(!it||!it.alive||p.id===CH.it)return null;
  const dx=p.x-it.x,ad=Math.abs(dx),X=MX();if(ad>480||Math.abs(p.y-it.y)>260)return null;   // IT far away: normal AI (scuffle with the other runners)
  let dir=Math.sign(dx)||1;if(p.x+dir*140<X[0]+40||p.x+dir*140>X[1]-40){dir=-dir;A.cj=1}  // cornered: turn around and vault the chaser
  if(dir>0)K.r=1;else K.l=1;p.f=dir;
  if(p.g&&(A.cj||(ad<130&&rnd()<.2))){K.jump=1;A.cj=0}
  if(!p.g&&p.vy>1.5&&p.jl>0&&ad<170)K.jump=1;
  if(!p.g&&ad<110&&p.dg<=0&&p.dgcd<=0&&rnd()<.08)K.dodge=1;
  if(p.g&&ad<75&&rnd()<.3){p.f=-dir;K.l=K.r=0;K.a=1}                  // shove the chaser away
  return K}
const chTargets=p=>{const e=enemies(p);if(!CH.on)return e;                   // runners never walk up to the IT; the IT skips its tagback-protected victim
  if(p.id!==CH.it)return e.filter(q=>q.id!==CH.it);const f=e.filter(q=>!(CH.cd>0&&q.id===CH.prev));return f.length?f:e};
// ---- drawing ----
function chAura(){if(!CH.on||CH.done)return;const p=players[CH.it];if(!p||!p.alive)return;   // behind the fighters: pulsing red warning aura
  const a=anim(p),sz=p.sz||1,x=a.rx,y=a.ry-48*sz,pu=.5+.5*Math.sin(fr*.22),late=CH.t<=600,r=(78+pu*18+(late?12:0))*sz;
  ctx.save();ctx.globalCompositeOperation='lighter';const g=ctx.createRadialGradient(x,y,6,x,y,r);
  g.addColorStop(0,'rgba(255,60,60,'+(.42+pu*.2)+')');g.addColorStop(.55,'rgba(220,20,40,'+(.22+pu*.12)+')');g.addColorStop(1,'rgba(160,0,20,0)');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();
  ctx.strokeStyle='rgba(255,70,70,'+(.55+pu*.35)+')';ctx.shadowColor='#ff2244';ctx.shadowBlur=18;ctx.lineWidth=3;
  ctx.beginPath();ctx.ellipse(x,a.ry+2,(46+pu*10)*sz,10*sz,0,0,7);ctx.stroke();ctx.restore()}
function chSkull(x,y,s){ctx.save();ctx.translate(x,y);ctx.scale(s,s);               // neon skull with flames
  ctx.globalCompositeOperation='lighter';
  for(let i=0;i<5;i++){const k=i-2,h=18+6*Math.sin(fr*.4+i*1.7);ctx.fillStyle=i%2?'rgba(255,140,40,.75)':'rgba(255,50,50,.8)';
    ctx.beginPath();ctx.moveTo(k*7-6,-4);ctx.quadraticCurveTo(k*7-4,-12-h*.6,k*7+Math.sin(fr*.3+i)*3,-14-h);ctx.quadraticCurveTo(k*7+4,-12-h*.6,k*7+6,-4);ctx.fill()}
  ctx.globalCompositeOperation='source-over';ctx.shadowColor='#ff1f3d';ctx.shadowBlur=22;
  ctx.fillStyle='#ff2d4a';ctx.beginPath();ctx.arc(0,0,15,Math.PI*.92,Math.PI*2.08);ctx.lineTo(9,14);ctx.lineTo(-9,14);ctx.closePath();ctx.fill();
  ctx.shadowBlur=0;ctx.fillStyle='#fecdd3';ctx.beginPath();ctx.arc(0,-1,12,Math.PI*.95,Math.PI*2.05);ctx.lineTo(7,11);ctx.lineTo(-7,11);ctx.closePath();ctx.fill();
  ctx.fillStyle='#1a0006';ctx.beginPath();ctx.ellipse(-5,1,4,4.6,0,0,7);ctx.ellipse(5,1,4,4.6,0,0,7);ctx.fill();
  ctx.beginPath();ctx.moveTo(0,5);ctx.lineTo(-2,9);ctx.lineTo(2,9);ctx.fill();ctx.fillRect(-5,11,2,3);ctx.fillRect(-1,11,2,3);ctx.fillRect(3,11,2,3);
  ctx.fillStyle='#ff4d6d';ctx.beginPath();ctx.arc(-5,1.5,1.6,0,7);ctx.arc(5,1.5,1.6,0,7);ctx.fill();ctx.restore()}
function chWorld(){if(!CH.on)return;                                  // over the fighters: skull + IT tag, tagback shield, final explosion
  if(!CH.done){const p=players[CH.it];
    if(p&&p.alive){const a=anim(p),sz=p.sz||1,bob=Math.sin(fr*.15)*4,y=a.ry-196*sz+bob;chSkull(a.rx,y,1.35+.08*Math.sin(fr*.3));
      ctx.save();ctx.font='900 14px system-ui';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#000';ctx.strokeText('IT',a.rx,y+32);ctx.fillStyle='#ff6b81';ctx.fillText('IT',a.rx,y+32);ctx.restore()}
    const q=players[CH.prev];
    if(CH.cd>0&&q&&q.alive){const a=anim(q),k=CH.cd/CHASE.cd;ctx.save();ctx.strokeStyle='rgba(74,222,128,'+(.35+.5*k)+')';ctx.shadowColor='#4ade80';ctx.shadowBlur=14;ctx.lineWidth=3;
      ctx.beginPath();ctx.arc(a.rx,a.ry-50,58,-Math.PI/2,-Math.PI/2+Math.PI*2*k);ctx.stroke();ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.fillStyle='#bbf7d0';
      ctx.fillText('SAFE '+(CH.cd/60).toFixed(1),a.rx,a.ry+22);ctx.restore()}
    return}
  if(CH.left)return;const t=CH.bt,x=CH.bx,y=CH.by;if(t>150)return;    // cartoon explosion: fireball, shock rings, smoke puffs, starburst "KA-BOOM!"
  const k=Math.min(1,t/22),fade=t<100?1:1-(t-100)/50;
  ctx.save();ctx.globalAlpha=Math.max(0,fade);
  for(let i=0;i<10;i++){const an=i*0.628+.3,d=(40+90*k)*(1+.25*Math.sin(i*2.3)),r=(26+30*k)*(1-.25*(i%3));
    ctx.fillStyle=i%2?'#64748b':'#475569';ctx.beginPath();ctx.arc(x+Math.cos(an)*d,y+Math.sin(an)*d*.7-t*.4,r,0,7);ctx.fill()}
  const R=(60+120*k)*(t<30?1:1+.05*Math.sin(t*.5)),g=ctx.createRadialGradient(x,y,4,x,y,R);
  g.addColorStop(0,'#fffbe6');g.addColorStop(.3,'#fde047');g.addColorStop(.65,'#fb923c');g.addColorStop(1,'rgba(239,68,68,0)');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,R,0,7);ctx.fill();
  for(const[d,c,w]of[[0,'#fff',10],[8,'#fde047',6],[16,'#fb923c',4]]){const u=Math.max(0,(t-d)/50);if(u>0&&u<1){ctx.globalAlpha=(1-u)*fade;ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.arc(x,y,40+420*u,0,7);ctx.stroke()}}
  ctx.globalAlpha=Math.max(0,fade);const ps=t<14?.4+t/14*.75:1.15-.05*Math.min(1,(t-14)/20);
  ctx.translate(x,y-150);ctx.rotate(-.08);ctx.scale(ps,ps);ctx.beginPath();
  for(let i=0;i<24;i++){const an=i/24*Math.PI*2,r=i%2?62:104;ctx.lineTo(Math.cos(an)*r*1.6,Math.sin(an)*r)}ctx.closePath();
  ctx.fillStyle='#fde047';ctx.strokeStyle='#7c2d12';ctx.lineWidth=6;ctx.fill();ctx.stroke();
  ctx.font='900 46px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=8;ctx.strokeStyle='#7c2d12';ctx.strokeText('KA-BOOM!',0,2);ctx.fillStyle='#ef4444';ctx.fillText('KA-BOOM!',0,2);
  ctx.restore()}
function chScreen(){if(!CH.on||state=='menu'||state=='over')return;    // big match timer + who's IT + TAGGED! alert
  const s=Math.max(0,Math.ceil(CH.t/60)),it=players[CH.it],mm=Math.floor(s/60)+':'+String(s%60).padStart(2,'0'),late=s<=10&&!CH.done,warn=s<=20;
  ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
  const pop=late&&CH.t%60>45?1+.18*((CH.t%60)-45)/15:1;ctx.translate(W/2,104);ctx.scale(pop,pop);
  ctx.fillStyle='rgba(12,16,36,.82)';ctx.strokeStyle=late?(fr%20<10?'#ef4444':'#fca5a5'):warn?'#fde047':'#f87171';ctx.lineWidth=3;
  ctx.beginPath();ctx.roundRect?ctx.roundRect(-82,-28,164,56,16):ctx.rect(-82,-28,164,56);ctx.fill();ctx.stroke();
  ctx.font='900 40px system-ui';ctx.fillStyle=late?'#ef4444':warn?'#fde047':'#fff';ctx.shadowColor=late?'#ef4444':'transparent';ctx.shadowBlur=late?16:0;ctx.fillText(mm,0,2);ctx.restore();
  ctx.save();ctx.textAlign='center';ctx.font='bold 14px system-ui';ctx.lineWidth=4;ctx.strokeStyle='#000b';
  const who=it?(it===me&&!localMode?'😈 YOU are IT: hit someone!':'😈 '+it.name+' ('+it.c.n+') is IT'):'';
  ctx.strokeText(who,W/2,150);ctx.fillStyle='#fca5a5';ctx.fillText(who,W/2,150);
  if(state=='count'){ctx.font='bold 22px system-ui';const s2=it?(it===me&&!localMode?"😈 YOU'RE IT! Catch someone before time runs out":'😈 '+it.name+' is IT: RUN!'):'';ctx.strokeText(s2,W/2,H/2+50);ctx.fillStyle='#fecaca';ctx.fillText(s2,W/2,H/2+50)}
  const a=fr-CH.lt;
  if(!CH.done&&a>=0&&a<80){const al=a<8?a/8:a>60?(80-a)/20:1,sc=1+.35*Math.max(0,1-a/10),mineIt=it===me&&!localMode,prv=players[CH.prev],escaped=prv&&prv===me&&!localMode;
    ctx.globalAlpha=al;ctx.translate(W/2,H/2-95);ctx.scale(sc,sc);ctx.font='900 54px system-ui';ctx.lineWidth=8;ctx.strokeStyle='#000';
    const t1=mineIt?"😈 YOU'RE IT!":'TAGGED! RUN!';ctx.strokeText(t1,0,0);ctx.fillStyle=mineIt?'#ef4444':escaped?'#4ade80':'#fde047';ctx.fillText(t1,0,0);
    ctx.font='bold 18px system-ui';ctx.lineWidth=5;const t2=(it?it.name+' is IT now':'')+(prv?'  ·  '+prv.name+' is safe for 1.5 s':'');ctx.strokeText(t2,0,36);ctx.fillStyle='#fff';ctx.fillText(t2,0,36)}
  ctx.restore()}
function chSummary(){if(!CH.on||!CH.tt)return'';                       // results screen: time spent as IT + tags made
  return'<div class="chs">🏃 Chaser Tag: '+players.map(p=>'<b style="color:'+p.col+'">'+p.name+'</b> '+((CH.tt[p.id]||0)/60).toFixed(1)+' s as IT, '+(CH.tg[p.id]||0)+' tag'+(CH.tg[p.id]==1?'':'s')).join('  ·  ')+'</div>'}
/* ---------- fire patches ---------- */
function addFire(f,bc){const mine=fires.filter(g=>g.o===f.o),cap=f.cap||4;if(mine.length>=cap)fires.splice(fires.indexOf(mine[0]),1);fires.push(f);if(bc)send({t:'fp',f})}
function drawF(f){const a=Math.min(1,f.t/30),n=Math.round(f.w/14);ctx.save();ctx.globalAlpha=a*.35;ctx.fillStyle='#ef4444';ctx.fillRect(f.x-f.w/2,f.y-4,f.w,4);ctx.globalAlpha=a*.9;
  for(let i=0;i<=n;i++){const x=f.x-f.w/2+i*f.w/n,h=16+10*Math.sin(fr*.3+i*1.7)+8*Math.sin(fr*.17+i*2.9);
    ctx.fillStyle=i%2?'#fb923c':'#fbbf24';ctx.beginPath();ctx.moveTo(x-8,f.y);ctx.quadraticCurveTo(x-3,f.y-h*.6,x,f.y-h);ctx.quadraticCurveTo(x+3,f.y-h*.6,x+8,f.y);ctx.fill()}
  ctx.restore()}

