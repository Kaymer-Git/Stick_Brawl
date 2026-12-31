/* ---------- solo training: local dummy (stationary, or fights back) ---------- */
/* ---------- AI fighters (solo dummy, local-party fillers): they are normal players that produce an INPUT every step ---------- */
function resp(p){const a=roster.on?ROSTER_POS[p.id]:MAPS[mapId].sp[p.id];p.x=a[0];p.y=a[1];p.vx=p.vy=0;p.hp=p.mhp;p.stun=0;p.dash=0;p.atk=null;p.sh=0;p.par=0;p.lv=60;p.ai=null;p.cd1=p.cd2=0;p.us=null;p.held=null;p.sv=null;p.sw=null;p.cbN=0;p.ice=0;p.rk=null;p.wp=null;p.lau=0;p.sk=0;p.gb=p.carry=p.swinging=p.brc=0;if(p.gm!=null){p.gm=GUARD.max;p.gd=p.gdc=p.brk=p.gbk=0}resetLimbs(p)}
/* ===== AI TUNING ===== */
const AI_DMG=.8,    // AI damage multiplier (AI hits a bit softer than a human)
      AI_REACT=.75; // chance it reacts to an incoming attack
// Is there a platform under x, with its top between y-3 and y+drop? (edge safety / landing checks)
function sup(x,y,drop){if(SD.on&&(x<SD.L+45||x>SD.R-45))return false;return PL.some(s=>!s.gone&&x>s.x+3&&x<s.x+s.w-3&&s.y>=y-3&&s.y-y<=drop)}
function gIdx(q){const i=PL.findIndex(s=>!s.gone&&q.x+8>s.x&&q.x-8<s.x+s.w&&Math.abs(q.y-s.y)<3);if(i>=0)q.gi=i;return q.gi||0}   // platform a fighter stands on (works for remote ones too)
function aiReact(p,A,fw){ // AI DEFENCE: block, back-dash, or jump out of the way
  const r=rnd(),away=-fw;
  if(p.parry&&A.thr==1&&!p.cd2&&p.stun<=0&&r<p.parry&&p.c.sp.par){fire(p,1);return}                // Master Duelist: parry the incoming melee (then counters)
  if(A.thr==2&&r<.6&&p.g)A.ev={t:34,dir:0,jump:1,h:1};                                 // projectile: hop over it
  else if(r<.45){if(p.gm!=null){A.gd=24;p.gdc=9}else p.blk=22}                                                               // block
  else if(p.g&&r<.75&&sup(p.x+away*70,p.y,0))A.ev={t:10,dir:away};                      // back-step (only if it stays on the platform)
  else if(p.g)A.ev={t:34,dir:sup(p.x+away*120,p.y,0)?away:0,jump:1,h:1};                // jump away
  else if(p.gm!=null){A.gd=20;p.gdc=9}else p.blk=18}                                    // (gdc: the CPU's late guard is never a lucky perfect one)
function aiPick(p,ad,reach,AT,S){ // AI ATTACK: choose by distance. 2 = ultimate, 1 = special, 0 = basic, -1 = nothing
  const cl=p.kc;let k=-1;
  if(p.ult>=100&&ad<300)return 2;
  if(p.wp&&!(p.wcd>0)&&ad<(p.wp.k==1?650:p.wp.k==2?240:420))return 1;                     // chaos weapon in hand: use it
  if(!p.cd2){
    if(cl=='ninja'&&ad>130&&ad<300&&sup(p.x+p.f*150,p.y,0))k=1;                         // dash in from afar
    else if(cl=='tank'&&ad<120)k=1;                                                     // slam when close
    else if(cl=='brawler'&&ad<80)k=1;                                                   // uppercut when close
    else if(cl=='reaper'&&ad>110&&ad<260&&sup(p.x+p.f*220,p.y,0))k=1;                   // shadow dash through you
    else if(cl=='monk'&&ad>150&&ad<450)k=1;                                             // chi blast
    else if(cl=='engineer'&&ad>100&&ad<380&&!gad.some(g=>g.o===p.id&&!g.pre))k=1;      // deploy turret (pre-deployed story turrets don't count)
    else if(cl=='ranger'&&ad>170)k=1;                                                   // power arrow from range
    else if(cl=='mage'&&ad>200&&ad<340&&sup(p.x+p.f*S.tp,p.y,0))k=1;                    // teleport + shockwave (only onto solid ground)
    else if(cl=='grappler'&&ad<95)k=1;                                                  // go for the grab when close
    else if(cl=='pyro'&&ad>110&&ad<300&&!fires.some(f=>f.o===p.id))k=1;                 // lob a flask
    else if(cl=='valkyrie'&&ad<90)k=1;                                                  // shield bash when close
    else if(cl=='samurai'&&ad>55&&ad<205&&sup(p.x+p.f*165,p.y,0))k=1;                   // draw through you
    else if(cl=='pirate'&&ad>120&&ad<340)k=1;                                           // harpoon from range, then the cutlass
    else if(cl=='shadow'&&(balV<2?ad>150&&ad<300:ad<72||ad<300&&p.g&&!sup(p.x-p.f*110,p.y,0)&&sup(p.x+p.f*110,p.y,0)))k=1;   // close: rising slash; back to the edge: swap places
  }
  if(k<0&&!p.cd1&&(AT.proj?ad>(AT.rg?30:90)&&ad<(AT.rg||520):ad<=reach*.95))k=0;
  return k}
/* ROUTE: after 4 s without a hit the CPU searches the way over all platforms (breadth first) instead of looking one jump ahead.
   A moving platform counts with its whole range; the CPU walks to the edge and waits until it comes close. K = input with the next move. */
const ROUTE_T=240;
function aiRoute(p,K,A,cur,tg,hm,hr,sp){
  const R=s=>s.mv&&s.mv.ax=='x'?[s.bx-s.mv.a,s.bx+s.w+s.mv.a]:[s.x,s.x+s.w],Y=s=>s.mv&&s.mv.ax=='y'?[s.by-s.mv.a,s.by+s.mv.a]:[s.y,s.y];
  const a0=PL.indexOf(cur),b0=PL.indexOf(tg),from=new Array(PL.length).fill(-1),Q=[a0];from[a0]=a0;
  for(let h=0;h<Q.length&&from[b0]<0;h++){const c=PL[Q[h]],cr=R(c),cy=Y(c);PL.forEach((s,j)=>{if(s.gone||from[j]>=0)return;const g=R(s);
    if(cy[0]-Y(s)[1]<=hm&&Math.max(0,g[0]-cr[1],cr[0]-g[1])<=hr*.8){from[j]=Q[h];Q.push(j)}})}
  if(from[b0]<0||a0==b0)return null;let j=b0;while(from[j]!==a0)j=from[j];const n=PL[j];
  const sx=Math.max(cur.x+8,Math.min(cur.x+cur.w-8,n.x+n.w/2)),gap=Math.max(0,n.x-sx,sx-(n.x+n.w)),d=Math.sign(n.x+n.w/2-sx);
  if(Math.abs(p.x-sx)>sp+6){if(sx>p.x)K.r=1;else K.l=1;return K}
  if(cur.y-n.y>hm||gap>hr*.8||gap>40&&(n.dx||0)*d>0)return K;                                    // out of reach for now: wait for it
  if(n.y>cur.y+8&&!cur.sd&&!gap)K.dn=1;K.jump=1;A.jt=n;return K}
// AI BRAIN: defence -> attack -> movement (spacing + platform navigation with edge safety). Returns the input object.
function aiInput(p){if(SPORT)return sportAi(p);if(p.bos)return bossThink(p);
  const K={l:0,r:0,u:0,dn:0,a:0,s:0,dg:0,jump:0,dodge:0},A=p.ai||(p.ai={}),ts=chTargets(p);
  if(stageProps.length&&ts.length&&!(solo&&aiMode==0)){const R=aiProps(p,K,ts);if(R)return R}   // 🛢️ throw barrels, leave bars, run from fuses
  if(CH.on){if(CH.done)return K;const R=chAi(p,K,A);if(R)return R}                         // 🏃 Chaser Tag: runners flee the IT
  if(LEVERS.length){const R=aiFlood(p,K);if(R)return R}                                     // 🌋 lever flood: get above the lava first
  const mode=solo?aiMode:2;if(!ts.length||mode==0)return K;                                // mode 0 = stationary sandbag (solo only)
  const t=ts.reduce((b,q)=>Math.abs(q.x-p.x)<Math.abs(b.x-p.x)?q:b),c=p.c,AT=c.atk,S=c.sp,sp=c.spd,gv=(c.gv||.6)*(rrLaw()==0?.5:1),air=c.air||1;
  const dx=t.x-p.x,ad=Math.abs(dx),dy=t.y-p.y,fw=Math.sign(dx)||p.f;p.f=fw;   // AI always faces its target (a moving AI is turned by upd())
  if(mode==1){ // GUARD / EVADE dummy: never attacks or walks; practises blocking, hopping and air-dodging
    if(A.rc>0)A.rc--;
    const threat=(t.an>8&&ad<(t.k?260:150)&&t.f==-fw)||projs.some(q=>q.o!==p.id&&Math.sign(q.vx)==Math.sign(p.x-q.x)&&Math.abs(q.x-p.x)<300&&Math.abs(q.y-(p.y-50))<80);
    if(p.g){if(threat&&!(A.rc>0)){A.rc=45;if(rnd()<.5)p.blk=26;else K.jump=1}}     // grounded: block, or hop (then air-dodge)
    else if(threat&&p.dg<=0&&p.dgcd<=0){K.dodge=1;if(fw>0)K.l=1;else K.r=1}                // airborne: air-dodge away from the attacker
    return K}
  const hm=c.jv*c.jv/(2*gv)*(c.jumps>1?1.8:1)-5,hr=sp*air*2*Math.abs(c.jv)/gv*.7;      // max climbable height / jump distance
  const cur=PL[gIdx(p)],tg=PL[gIdx(t)],ranged=!!AT.proj,reach=ranged?0:AT.off+AT.w/2+16;
  if(A.rc>0)A.rc--;if(A.pause>0)A.pause--;if(p.g)A.jt=null;
  if(balV>=2){const h=p.hp+t.hp;if(A.lh==null||Math.abs(A.lh-h)>=2){A.lh=h;A.nh=0}else A.nh=(A.nh|0)+1}
  if(A.gd>0){A.gd--;K.dg=1;return K}{const R=aiAdapt(p,K,A,t,ad,dy);if(R)return R}      // 🛡 guarding / 🧠 an answer to a habit
  if(p.g&&A.ev&&A.ev.h&&A.ev.t<33)A.ev=null;
  // --- 1) DEFENCE: spot an attack or incoming projectile, react after 7-12 frames ---
  if(A.rt>0){if(--A.rt==0)aiReact(p,A,fw)}
  else if(!(A.rc>0)&&p.g){
    const melee=t.an>8&&ad<(t.k?230:135)&&t.f==-fw,
          proj=projs.some(q=>q.o!==p.id&&Math.sign(q.vx)==Math.sign(p.x-q.x)&&Math.abs(q.x-p.x)<270&&Math.abs(q.y-(p.y-50))<70);
    if((melee||proj)&&rnd()<(p.parry&&melee?.95:(p.aggr<1?AI_REACT*p.aggr:AI_REACT/(p.aggr||1))*(p.rct||1))){A.rt=p.parry&&melee?2+(rnd()*3|0):7+(rnd()*6|0);A.rc=p.parry?30:50;A.thr=proj?2:1}   // parry AI reacts in 2-4f
  }
  if(p.blk>0)return K;                                                                    // blocking: stand still
  if(A.ev&&A.ev.t>0){A.ev.t--;if(A.ev.dir>0)K.r=1;else if(A.ev.dir<0)K.l=1;if(A.ev.jump){K.jump=1;A.ev.jump=0}return K} // committed dodge / hop
  if(!p.g){ // airborne: steer toward the platform we jumped for, double-jump if falling short
    if(A.jt){const m=A.jt.x+A.jt.w/2;if(Math.abs(m-p.x)>12){if(m>p.x)K.r=1;else K.l=1}if(p.vy>1&&p.y>A.jt.y+8&&p.jl>0)K.jump=1}
    if(p.gm!=null&&p.vy>4&&p.jl<=0&&!p.cd2&&!p.asu&&p.stun<=0&&!p.wp&&!sup(p.x,p.y,500))K.u=K.s=1;       // last resort: the rising special
    else if(balV>=2&&p.gm!=null&&!A.pause&&p.stun<=0&&!p.wp&&!(t.inv>0)&&state=='play'&&!p.wl){const q=rnd(),V=mvOf(p,'sa');                // air attacks: from above, side by side, or an air special
      if(!p.cd1&&ad<48&&dy>25&&dy<115&&sup(p.x,p.y,400)&&q<.3)K.dn=K.a=1;else if(!p.cd1&&ad<72&&Math.abs(dy)<55&&q<.35)K.a=1;
      else if(!p.cd2&&q>.93&&sup(p.x+fw*60,p.y,400)&&(V.proj?ad>70&&ad<330&&dy>-30&&dy<150:ad<85&&Math.abs(dy)<70))K.s=1;
      if(K.a||K.s)A.pause=Math.round((12+(rnd()*18|0))/(p.aggr||1))}
    return K}
  // --- 2) ATTACK by distance (J = basic, K = special, J+K = ultimate) ---
  if(!A.pause&&Math.abs(dy)<80){const k=aiPick(p,ad,reach,AT,S);
    if(k>=0){if(k==2)K.a=K.s=1;else if(k==1)K.s=1;else K.a=1;
      if(p.gm!=null&&k<2&&!p.wp){const q=rnd();if(k==0&&!AT.proj&&dy<-34)K.u=1;else if(k==0&&!AT.proj&&q<.16||k==1&&q<.28&&ad<95&&mvOf(p,'sd').w)K.dn=1}   // directional moves
      if(balV>=2&&k==1&&p.kc=='shadow'&&p.gm!=null&&!p.wp&&ad<72){K.dn=0;K.u=1}
      A.pause=Math.round((10+(rnd()*25|0))*(balV>=2&&k==0?Math.min(1,Math.max(.45,AT.cd/32)):1)/(p.aggr||1));return K}}   // fast fighters keep their pace
  // --- 3) MOVEMENT: plan a route if the target is on another platform ---
  let gx=t.x,jmp=0,drp=0,via=null,dir=0;
  if(balV>=2&&A.nh>ROUTE_T&&tg!==cur){if(t.ctrl=='ai'&&(A.nh/150|0)%2==(p.id&1))return K;                 // two CPUs take turns, or they jump past each other forever
    const R=aiRoute(p,K,A,cur,tg,hm,hr,sp);if(R)return R}
  if(tg!==cur){
    if(tg.y<cur.y-8){                                       // target is higher: find a platform we can jump onto
      let bs=1e9;
      for(const s of PL){if(s.gone||s===cur||s.y>=cur.y-8||cur.y-s.y>hm)continue;
        const sx=Math.max(cur.x+6,Math.min(cur.x+cur.w-6,s.x+s.w/2)),gap=Math.max(0,s.x-sx,sx-(s.x+s.w));
        if(gap>hr)continue;
        const sc=Math.abs(s.y-tg.y)*1.5+Math.abs(s.x+s.w/2-t.x)*.3+Math.abs(sx-p.x)*.1;
        if(sc<bs){bs=sc;via=s;gx=sx}}
      if(via&&Math.abs(p.x-gx)<sp+14)jmp=1;
    }else{
      const lower=tg.y>cur.y+8,R=tg.x>cur.x;
      if(lower&&!cur.sd&&Math.abs(dx)<260&&sup(p.x,p.y+6,420))drp=1;                       // target is lower: drop through (only if something solid is below)
      else if(!(lower&&sup(R?cur.x+cur.w+10:cur.x-10,cur.y+6,420))){                        // (lower and a platform below the edge: just walk off)
        const gap=R?tg.x-(cur.x+cur.w):cur.x-(tg.x+tg.w);                                   // same height / across a void: edge, then jump the gap
        if(gap<=hr){via=tg;gx=R?cur.x+cur.w-6:cur.x+6;if(Math.abs(p.x-gx)<sp+14)jmp=1}
        else{let bs=Math.abs(cur.x+cur.w/2-t.x);                                             // too wide: hop via a higher platform nearer the target (sky pillars, moving platforms)
          for(const s of PL){if(s.gone||s===cur||s===tg||s.y>=cur.y-8||cur.y-s.y>hm)continue;
            const sx=Math.max(cur.x+6,Math.min(cur.x+cur.w-6,s.x+s.w/2)),g2=Math.max(0,s.x-sx,sx-(s.x+s.w));if(g2>hr)continue;
            const sc=Math.abs(s.x+s.w/2-t.x);if(sc<bs){bs=sc;via=s;gx=sx}}
          if(via&&Math.abs(p.x-gx)<sp+14)jmp=1}}
    }
  }
  if(jmp){K.jump=1;A.jt=via;return K}
  if(drp){K.dn=1;K.jump=1;return K}
  const near=tg===cur||Math.abs(dy)<70;
  if(via)dir=Math.abs(gx-p.x)>6?Math.sign(gx-p.x):0;
  else if(!near)dir=fw;
  else if(ranged)dir=ad<(AT.rg?AT.rg*.5:200)?-fw:ad>(AT.rg?AT.rg*.85:340)?fw:0;               // shooters keep their distance
  else dir=ad>reach*.8?fw:0;                                // melee fighters close in
  if(dir){const nx=p.x+dir*(sp+3);if(!(sup(nx,p.y,0)||(tg.y>cur.y+8&&sup(nx,p.y+6,420))))dir=0}   // EDGE SAFETY
  if(A.px==null)A.px=p.x;
  if(dir&&Math.abs(p.x-A.px)<.3){if((A.stk=(A.stk|0)+1)>30){A.stk=0;K.jump=1;dir=0}}else A.stk=0;   // ANTI-STUCK
  A.px=p.x;if(dir>0)K.r=1;else if(dir<0)K.l=1;
  return K}
function leaveSolo(){if(roster.on){closeRoster();return}solo=0;localMode=0;story.on=0;players=[];me=null;state='menu';shoutFx=null;const r=retTo;retTo=null;show(r||'menu');if(r=='forge')archDraw();$('st').textContent=''}
addEventListener('keydown',e=>{if(e.key=='Escape'&&story.on&&state=='intro')toSelect();                  // story chapter card -> back to the story fighter select
  else if(e.key=='Escape'&&(solo||localMode||(story.on&&state=='sel'))&&!REP.on)leaveSolo();else if(e.key=='Escape'&&$('forge').classList.contains('on'))show('menu')});
$('tb').onclick=()=>{if(peer){peer.destroy();peer=null}conn=null;conns=[];host=true;cid=0;solo=1;localMode=0;story.on=0;$('code').textContent='';$('st').textContent='';toSelect()};
$('lb').onclick=()=>{sportMode='';sportCpu=0;if(peer){peer.destroy();peer=null}conn=null;conns=[];host=true;cid=0;solo=0;localMode=1;story.on=0;$('code').textContent='';$('st').textContent='';toSelect()};
$('ai').onclick=()=>{aiMode=(aiMode+1)%3;updDm()};   // cycles: sandbag -> guard/evade -> fights back

/* ---------- menu: copy invite link, input, button sounds, animated background ---------- */
function copy(t){const f=()=>{const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();try{document.execCommand('copy')}catch(e){}a.remove()};
  try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).catch(f);return}}catch(e){}f()}   // async API (no unhandled rejection) -> legacy fallback
$('cp').onclick=()=>{const c=$('code').textContent.trim(),f=location.protocol=='file:',b=$('cp');
  if(!c){$('st').textContent='Create a room first: its code appears here.';return}                  // nothing to copy yet
  copy(f?c:location.href.split(/[?#]/)[0]+'?room='+c.toLowerCase());b.textContent=f?'✓ Code copied':'✓ Link copied!';
  if(f)$('st').textContent='Invite links work once the game is hosted online. For now, send the code.';
  clearTimeout(b.h);b.h=setTimeout(()=>b.textContent='Copy link',1600)};
$('in').oninput=function(){this.value=this.value.replace(/[^a-z0-9]/gi,'')};
$('in').onkeydown=e=>{if(e.key=='Enter'){e.preventDefault();$('jb').click()}};                     // same path as the Join button (story off)
const UI='button,.card,.map';
document.addEventListener('pointerover',e=>{const t=e.target.closest&&e.target.closest(UI);if(t&&!t.disabled&&!t.contains(e.relatedTarget))snd('hov')});
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest(UI);if(t&&!t.disabled)snd('clk')});
const bx=$('bg').getContext('2d'),em=[];
for(let i=0;i<70;i++)em.push({x:Math.random()*W,y:Math.random()*H,r:.8+Math.random()*2,v:.2+Math.random()*.7,p:Math.random()*6.28});
/* Menu backdrop, flat shapes only: sky, two rows of peaks, the dark disc with its turning ring (the fighters stand in front of it), floor wedges, drifting confetti. */
const BGP=[[0,150,170,'#33257a'],[150,120,130,'#2d206e'],[285,95,90,'#33257a'],[1200,150,190,'#33257a'],[1040,120,140,'#2d206e'],[905,95,95,'#33257a']],BGC=['#ff5a5f','#ffd23f','#35d6e6','#e58bff','#5ddb7e'];
function drawBg(t){
  if(bx.reset)bx.reset();else{bx.setTransform(1,0,0,1,0,0);bx.globalAlpha=1;bx.shadowBlur=0}   // fresh canvas state every frame: nothing can leak across frames
  const poly=(c,...p)=>{bx.fillStyle=c;bx.beginPath();for(let i=0;i<p.length;i+=2)bx.lineTo(p[i],p[i+1]);bx.fill()},hz=menuGY+4,cx=W/2,still=noFlash(),q=still?0:t*.00012;
  bx.fillStyle=thCol('#24195c');bx.fillRect(0,0,W,H);
  poly(thCol('#2b1f69'),0,0,430,0,170,hz,0,hz);poly(thCol('#2b1f69'),W,0,W-430,0,W-170,hz,W,hz);                        // slanted sky panels
  for(const[x,w,h,c]of BGP){poly(thCol(c),x-w,hz,x,hz-h,x+w,hz);poly(thCol('#1d1450'),x,hz-h,x+w,hz,x+w*.15,hz)}         // peaks: light side, dark side
  bx.save();bx.beginPath();bx.rect(0,0,W,hz);bx.clip();
  bx.fillStyle=thCol('#130c38');bx.beginPath();bx.arc(cx,hz-20,196,0,7);bx.fill();                                  // the disc
  bx.lineWidth=12;for(let i=0;i<5;i++){bx.strokeStyle=BGC[i];bx.beginPath();bx.arc(cx,hz-20,214,q+i*1.2566,q+i*1.2566+.9);bx.stroke()}bx.restore();
  bx.fillStyle=thCol('#1d1450');bx.fillRect(0,hz,W,H-hz);
  for(let i=-6;i<6;i+=2)poly(thCol('#231959'),cx+i*70,hz,cx+(i+1)*70,hz,cx+(i+1)*330,H,cx+i*330,H);                  // floor wedges
  bx.fillStyle='#ff5a5f';bx.fillRect(0,hz,W,4);
  showcase(t/1000);   // blade-clash showcase inside the .stage band (pure function of time)
  em.forEach((e,i)=>{if(i>25)return;if(!still){e.y-=e.v*.6;e.x+=Math.sin(t*.001+e.p)*.2}if(e.y<-12){e.y=H+12;e.x=Math.random()*W}
    const r=4+e.r*2.2;bx.save();bx.translate(e.x,e.y);bx.rotate(still?e.p:e.p+t*.0004*(i%2?1:-1));bx.globalAlpha=.5;bx.fillStyle=BGC[i%5];bx.beginPath();
    if(i%3==0){bx.moveTo(0,-r);bx.lineTo(r,r*.8);bx.lineTo(-r,r*.8)}else if(i%3==1)bx.rect(-r*.7,-r*.7,r*1.4,r*1.4);else bx.arc(0,0,r*.8,0,7);bx.fill();bx.restore()});
}
{const rm=new URLSearchParams(location.search).get('room');if(rm){$('in').value=rm.replace(/[^a-z0-9]/gi,'').slice(0,5);if(document.readyState=='complete')joinGame();else{let go=1;const f=()=>{if(go){go=0;joinGame()}};addEventListener('load',f);setTimeout(f,4000)}}} // invite link: auto-join

