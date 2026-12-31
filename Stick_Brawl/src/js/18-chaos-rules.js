/* ===================== WILD CHAOS CRATES =====================
   A falling crate is broken by touching it or hitting it; it drops one of 3 chaos weapons (crate.b, chosen with the seeded rnd()).
   The weapon lies on the floor (wpn[], 10 s) until someone grabs it. While held, K (Special) uses the weapon instead.
   Everything is simulation state: crate, wpn[], p.wp / p.wcd / p.ice / p.rk and the weapon projectiles are all in every rollback
   snapshot and are re-simulated identically by replays.
     0 ❄️ Freeze Blaster  (3 shots): beam -> victim encased in ice for 2.5 s (no move / attack). Any hit on the cube = ICE SLIDE launch.
     1 🚀 Rocket Hammer   (1 use) : rocket dash across the screen, full super-armor, enemies hit fly with huge knockback.
     2 🪃 Boomerang Scythe (3 throws): spins out, pauses at max range, curves back to the thrower; hits on the way out AND back. */
const WPN=[{n:'Freeze Blaster',ic:'❄️',uses:3,col:'#67e8f9'},{n:'Rocket Hammer',ic:'🚀',uses:1,col:'#fb923c'},{n:'Boomerang Scythe',ic:'🪃',uses:3,col:'#c4b5fd'}];
const FRZ=150;                                    // ice-cube duration (frames = 2.5 s)
let wpn=[];                                       // weapons lying on the floor
function equip(p,k){p.wp={k,n:WPN[k].uses};p.wcd=12;snd('pick');num(p.x,p.y-110,WPN[k].ic+' '+WPN[k].n.toUpperCase()+'!',WPN[k].col,1)}
function breakCrate(c){burst(c.x,c.y-13,'#fbbf24',18);burst(c.x,c.y-13,WPN[c.b].col,10);snd('crate');
  wpn.push({id:'w'+(pid++),k:c.b,x:c.x,y:c.y-6,vy:-6,t:600,got:0});num(c.x,c.y-55,WPN[c.b].ic+' '+WPN[c.b].n,WPN[c.b].col)}
function crateHit(p,c){if(Math.abs(p.x-c.x)<30&&p.y>c.y-24&&p.y-80<c.y)return true;                       // touched
  if(p.rk&&Math.abs(p.x-c.x)<50&&Math.abs(p.y-c.y)<70)return true;                                         // rocketed through
  const a=p.atk;if(!a)return false;const sz=p.sz||1,D=a.d,cx=p.x+p.f*D.off*sz,cy=p.y-40*sz;                 // smashed by a swing
  return Math.abs(c.x-cx)<D.w*sz/2+16&&Math.abs((c.y-13)-cy)<D.h*sz/2+16}
function wpnTick(){
  for(const w of wpn){w.t--;w.vy=Math.min(w.vy+.5,12);const py=w.y;w.y+=w.vy;
    for(const s of PL)if(!s.gone&&w.x>s.x&&w.x<s.x+s.w&&py<=s.y+1&&w.y>=s.y){w.y=s.y;w.vy=0;if(s.mv)w.x+=s.dx;break}}
  if(state=='play')for(const p of players)if(isLoc(p)&&p.alive&&!(p.ice>0)&&!p.rk)for(const w of wpn)
    if(!w.got&&w.t>0&&Math.abs(p.x-w.x)<26&&p.y>w.y-30&&p.y-80<w.y){w.got=1;equip(p,w.k);break}
  wpn=wpn.filter(w=>w.t>0&&!w.got&&w.y<H+150);
  for(const t of players)if(isLoc(t)&&t.alive&&t.ice>0)for(const p of players)                              // walking / dashing into an ice cube shoves it
    if(p!==t&&p.alive&&!(p.ice>0)&&Math.abs(p.y-t.y)<30&&Math.abs(p.x-t.x)<28&&Math.abs(p.vx)>1.5&&Math.sign(t.x-p.x)==Math.sign(p.vx))t.vx+=p.vx*.3}
function useWeapon(p){const w=p.wp,k=w.k;
  if(k==2&&projs.some(q=>q.bmr&&q.o===p.id))return false;                                                    // one scythe in the air at a time
  w.n--;p.wcd=k==0?26:k==2?18:0;p.an=12;p.k=0;
  if(k==0){const q={id:nid('_'),o:p.id,x:p.x+p.f*26,y:p.y-52,vx:p.f*17,vy:0,dmg:5,kx:2,ky:-1,big:0,chi:0,spl:0,frz:1,life:46,own:1};projs.push(q);send({t:'p',q});snd('frz')}
  else if(k==1){p.rk={t:80,d:p.f,h:{}};p.atk=null;p.dash=0;p.ff=0;snd('rocket');shake=Math.max(shake,6);fx.push({x:p.x-p.f*20,y:p.y-40,r:40,t:12})}
  else{const q={id:nid('_'),o:p.id,x:p.x+p.f*22,y:p.y-50,vx:p.f*14,vy:0,dmg:9,kx:9,ky:-6,big:0,chi:0,spl:0,bmr:1,ph:0,pt:0,sp:0,h1:{},h2:{},life:280,own:1,rot:0};
    projs.push(q);send({t:'p',q});snd('sw')}
  if(w.n<=0)p.wp=null;return true}
function rocketTick(p){const r=p.rk;p.vx=r.d*25;p.vy=0;p.f=r.d;p.an=Math.max(p.an,12);p.k=0;
  if(fr%2==0)pt.push({x:p.x-r.d*22,y:p.y-40+(rnd()-.5)*10,vx:-r.d*(4+rnd()*3),vy:(rnd()-.5)*1.5,t:14,c:rnd()<.5?'#fb923c':'#fde047'});
  if(state=='play')for(const t of enemies(p))if(!r.h[t.id]&&Math.abs(t.x-(p.x+r.d*18))<44*(t.sz||1)&&Math.abs((t.y-40*(t.sz||1))-(p.y-40))<58){
    r.h[t.id]=1;dealHit(p,t,20,r.d*30,-14);shake=Math.max(shake,14);burst(t.x,t.y-40,'#fb923c',16)}
  if(state=='play')propBox(p.x-30,p.x+30,p.y-80,p.y,20,r.d*30,-14,p.id,r.h);
  const nx=p.x+p.vx;if(--r.t<=0||nx<MX()[0]+36||nx>MX()[1]-36||p.wl){p.rk=null;p.vx=r.d*4;fx.push({x:p.x,y:p.y-40,r:36,t:10})}}
function bmrTick(q){const o=players[q.o];q.rot+=.55;q.life--;if(!o||!o.alive){q.life=0;return}
  if(q.ph==0){q.x+=q.vx;q.vx=q.vx*.95-Math.sign(q.vx)*.25;
    if(wallBetween(q.x-q.vx*2,q.y,q.x,q.y)){q.vx=0;wallSpark(q.x,q.y)}
    if(Math.abs(q.vx)<1){q.ph=1;q.pt=16;q.vx=0}}                                                          // max range: hang in the air, spinning
  else if(q.ph==1){if(--q.pt<=0){q.ph=2;q.vy=-5}}
  else{const dx=o.x-q.x,dy=(o.y-48)-q.y,d=Math.hypot(dx,dy)||1;q.sp=Math.min(16,q.sp+.55);                 // curve home to the thrower
    q.vx+=(dx/d*q.sp-q.vx)*.16;q.vy+=(dy/d*q.sp-q.vy)*.16;q.x+=q.vx;q.y+=q.vy;if(d<28){q.life=0;return}}
  if(!q.own||state!='play')return;const Hh=q.ph==2?q.h2:q.h1;
  propBox(q.x-8,q.x+8,q.y-8,q.y+8,q.dmg,(Math.sign(q.vx)||1)*q.kx,q.ky,q.o,Hh);
  for(const t of enemies(o))if(!Hh[t.id]&&Math.abs(q.x-t.x)<26*(t.sz||1)&&q.y>t.y-92*(t.sz||1)&&q.y<t.y+10){
    Hh[t.id]=1;dealHit(o,t,q.dmg,(Math.sign(q.vx)||(q.ph==2?-o.f:o.f))*q.kx,q.ky)}}
/* ===================== 60-SECOND SUDDEN DEATH (versus rounds) =====================
   SD is simulation state (snapshot / replays). After SD_T frames: alarm + siren, two electrified red laser barriers close in from the
   arena's sides (touch = incinerated), and on lava maps the lava rises. The AI's edge safety (sup) treats the barriers as edges. */
const SD_T=3600,SD_V=.4,SD_GAP=170,SD_LAVA=.15,SD_LMAX=320;
let SD={t:0,on:0,L:-1e4,R:1e4,lv:0};
function sdReset(){const X=MX();SD={t:0,on:0,L:X[0]-40,R:X[1]+40,lv:0};rrReset()}
const lavaY=()=>LAVA-SD.lv;
function sdTick(){if(!phOn()||CH.on)return;SD.t++;                                              // (Chaser Tag has its own clock: no sudden death)
  if(!SD.on){if(SD.t>=SD_T){SD.on=1;snd('siren');shake=Math.max(shake,8)}else if(SD.t>=SD_T-300&&SD.t%60==0)snd('beep');return}
  if(SD.R-SD.L>SD_GAP){SD.L+=SD_V;SD.R-=SD_V}
  const M=MAPS[mapId];if(M.lava||(M.lz&&M.lz.length))SD.lv=Math.min(SD_LMAX,SD.lv+SD_LAVA);
  if((SD.t-SD_T)%240==120)snd('alarm');
  for(const p of players)if(isLoc(p)&&p.alive&&(p.x<SD.L||p.x>SD.R)){p.hp=0;p.inc=1;p.ice=0;burst(p.x,p.y-40,'#ef4444',26);burst(p.x,p.y-40,'#fde047',12);num(p.x,p.y-120,'🔥 INCINERATED!','#f87171',1);snd('ko')}}
/* ===================== 📜 RULEBOOK ROULETTE (versus rounds) =====================
   Every RR_T frames (25 s) a new Arena Law is rolled with the seeded rnd(); the law is read straight from the sim state each frame
   (rrLaw()), so switching law reverts the previous one automatically. RR is in every rollback snapshot and replays re-roll it
   identically. "Rematch with Twist" pins one law for the whole match instead (PH.tw, carried in the match start like the crown).
   Legacy (non-rollback) online: the host rolls / passes / detonates and broadcasts RR. */
const LAWS=[
 {n:'MOON JUMP',ic:'🌙',d:'Gravity halved · jumps doubled',col:'#c7d2fe'},
 {n:'GLASS CANNON',ic:'💥',d:'Damage x3.5 · extreme knockback',col:'#fca5a5'},
 {n:'HOT POTATO',ic:'💣',d:'Punch someone to pass the bomb!',col:'#fdba74'},
 {n:'HYPER-ICE',ic:'⛸️',d:'Every platform is frictionless ice',col:'#a5f3fc'},
 {n:'VAMPIRISM',ic:'🧛',d:'-2 HP/s drain · hits heal 100%',col:'#f0abfc'}];
const RR_T=1500,BOMB_F=420,BOMB_D=45;
let RR={law:-1,t:RR_T,n:0,b:null,bt:0};
function rrReset(){RR={law:-1,t:RR_T,n:0,b:null,bt:0}}
const rrLaw=()=>!phOn()?-1:PH.tw>=0?PH.tw:RR.law;
function rrSet(k){RR.law=k;RR.t=0;RR.n++;RR.b=null;RR.bt=k==2?110:0;snd('alarm')}
function rrPass(f,to){const b=RR.b,t=players[to];if(!b||!t)return;b.id=to;b.by=f;b.cd=30;snd('pass');num(t.x,t.y-130,'💣 PASSED!','#fdba74',1);send({t:'rr',r:RR})}
function rrBoomFx(h){shake=Math.max(shake,16);burst(h.x,h.y-60,'#fb923c',30);burst(h.x,h.y-60,'#fde047',16);fx.push({x:h.x,y:h.y-60,r:95,t:16});snd('bomb');num(h.x,h.y-140,'💥 BOOM!','#fb923c',1)}
function rrBoom(h){const by=RR.b.by,m={d:BOMB_D,kx:-(h.f||1)*6,ky:-15,aid:by>=0&&players[by]?by:h.id,grab:1};rrBoomFx(h);plBlast(h.x,h.y-40,110);propBlast(h.x,h.y-40,110,BOMB_D,by);   // 🧱 the blast cracks platforms
  if(mine(h))applyHit(h,m);else sendTo(h.own,{t:'h',tid:h.id,...m})}
function rrTick(){if(!phOn())return;RR.t++;
  if(PH.tw>=0){if(RR.law!==PH.tw)rrSet(PH.tw)}
  else if(RR.t>=RR_T&&auth()){let k=rnd()*LAWS.length|0;if(k===RR.law)k=(k+1+(rnd()*(LAWS.length-1)|0))%LAWS.length;
    if(CH.on&&k==2){k=3%LAWS.length;if(k===RR.law)k=(k+1)%LAWS.length}                       // 🏃 Chaser Tag: no 💣 Hot Potato (one "potato" is enough)
    rrSet(k);send({t:'rr',r:RR})}
  const L=rrLaw();
  if(L==2){const b=RR.b;
    if(!b){if(auth()&&--RR.bt<=0){const al=players.filter(p=>p.alive&&p.hp>0);
        if(al.length>1){const v=al[rnd()*al.length|0];RR.b={id:v.id,f:BOMB_F,by:-1,cd:0};num(v.x,v.y-130,'💣 HOT POTATO!','#fdba74',1);snd('tick');send({t:'rr',r:RR})}else RR.bt=30}}
    else{const h=players[b.id];
      if(!h||!h.alive){RR.b=null;RR.bt=90}
      else{if(b.cd>0)b.cd--;if(b.f>0)b.f--;if(b.f>0&&(b.f%60==0||(b.f<120&&b.f%20==0)))snd('tick');
        if(b.f<=0&&auth()){rrBoom(h);RR.b=null;RR.bt=120;send({t:'rr',r:RR,bm:h.id})}}}}
  else if(L==4&&RR.t%30==0)for(const p of players)if(isLoc(p)&&p.alive&&p.hp>1){p.hp-=1;if(RR.t%60==0)pt.push({x:p.x,y:p.y-70,vx:0,vy:-1,t:20,c:'#dc2626'})}}
function rrWorld(){if(!RR.b||rrLaw()!=2)return;const p=players[RR.b.id];if(!p||!p.alive)return;
  const a=anim(p),sz=p.sz||1,f=RR.b.f,x=a.rx,y=a.ry-162*sz,pu=f<120?1+.18*Math.abs(Math.sin(fr*.5)):1+.06*Math.sin(fr*.2);
  ctx.save();ctx.translate(x,y);ctx.scale(pu*1.3,pu*1.3);ctx.lineCap='round';
  ctx.strokeStyle='#a16207';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(7,-12);ctx.quadraticCurveTo(15,-24,11,-31);ctx.stroke();
  ctx.fillStyle=fr%4<2?'#fde047':'#fb923c';ctx.shadowColor='#fde047';ctx.shadowBlur=12;ctx.beginPath();ctx.arc(11,-32,3.5+(fr%6)*.4,0,7);ctx.fill();
  ctx.shadowColor='#ef4444';ctx.shadowBlur=f<120?24:10;ctx.fillStyle='#1f2937';ctx.beginPath();ctx.arc(0,0,16,0,7);ctx.fill();ctx.shadowBlur=0;
  ctx.fillStyle='#f8fafc';ctx.beginPath();ctx.arc(0,-2,8.5,0,7);ctx.fill();ctx.fillRect(-5,3,10,6);
  ctx.fillStyle='#111827';ctx.beginPath();ctx.arc(-3.2,-2.5,2.4,0,7);ctx.arc(3.2,-2.5,2.4,0,7);ctx.fill();ctx.fillRect(-3,6,1.4,3);ctx.fillRect(1.6,6,1.4,3);
  ctx.font='bold 17px system-ui';ctx.textAlign='left';ctx.textBaseline='middle';ctx.lineWidth=4;ctx.strokeStyle='#000';const s=String(Math.ceil(f/60));
  ctx.strokeText(s,21,3);ctx.fillStyle=f<120?'#ef4444':'#fde68a';ctx.fillText(s,21,3);ctx.restore()}
function rrScreen(){const L=rrLaw();if(L<0||state=='menu')return;const Lw=LAWS[L],tw=PH.tw>=0,left=Math.max(0,Math.ceil((RR_T-RR.t)/60)),pop=RR.t<24?1+.25*(1-RR.t/24):1;
  if(!CH.on||RR.t>=100||state!='play'){                                                      // Chaser Tag: the announcement takes the banner's place
  ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.translate(W/2,CH.on?182:122);ctx.scale(pop,pop);   // Chaser Tag: below the match timer
  const txt=(tw?'🎲 TWIST: ':'📜 ')+Lw.ic+' '+Lw.n+'  ·  '+Lw.d;ctx.font='bold 15px system-ui';const pw=tw?100:70,bw=ctx.measureText(txt).width+pw+50,bh=30;
  glowSpr(ctx,'law'+Math.round(bw),Math.ceil(bw)+60,bh+60,(c,k)=>{const g=c.createLinearGradient(0,-bh/2,0,bh/2);g.addColorStop(0,'#fde68a');g.addColorStop(.5,'#f59e0b');g.addColorStop(1,'#b45309');
    c.shadowColor='rgba(251,191,36,.75)';c.shadowBlur=14*k;c.fillStyle=g;c.beginPath();c.roundRect?c.roundRect(-bw/2,-bh/2,bw,bh,15):c.rect(-bw/2,-bh/2,bw,bh);c.fill();
    c.shadowBlur=0;c.strokeStyle='#fff7d6';c.lineWidth=1.5;c.stroke()});ctx.fillStyle='#3b1d00';ctx.fillText(txt,-(pw+2)/2,1);
  ctx.fillStyle='rgba(59,29,0,.85)';ctx.beginPath();ctx.roundRect?ctx.roundRect(bw/2-pw-6,-bh/2+4,pw,bh-8,11):ctx.rect(bw/2-pw-6,-bh/2+4,pw,bh-8);ctx.fill();
  ctx.font='bold 13px system-ui';ctx.fillStyle=!tw&&left<=5&&fr%30<15?'#fca5a5':'#fde68a';ctx.fillText(tw?'ALL MATCH':'⏱ '+left+'s',bw/2-6-pw/2,1);ctx.restore()}
  if(RR.t<100&&state=='play'){const k=RR.t/100,al=k<.15?k/.15:k>.75?(1-k)/.25:1,s=(tw?'🎲 TWIST: ':'📜 NEW LAW: ')+Lw.ic+' '+Lw.n;   // law announcement
    ctx.save();ctx.globalAlpha=al;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 '+Math.round(44*(1+.2*Math.max(0,1-RR.t/12)))+'px system-ui';
    ctx.lineWidth=7;ctx.strokeStyle='#3b1d00';ctx.strokeText(s,W/2,H/2-170);ctx.fillStyle=Lw.col;ctx.fillText(s,W/2,H/2-170);
    ctx.font='bold 20px system-ui';ctx.lineWidth=5;ctx.strokeText(Lw.d,W/2,H/2-131);ctx.fillStyle='#fde68a';ctx.fillText(Lw.d,W/2,H/2-131);ctx.restore()}}
// ---- drawing: barriers (world), alarm overlay (screen), weapons ----
function sdWorld(){if(!SD.on)return;ctx.save();
  for(let i=0;i<2;i++){const x=i?SD.R:SD.L,s=i?1:-1;
    ctx.globalCompositeOperation='source-over';ctx.fillStyle='rgba(110,0,0,.38)';ctx.fillRect(s<0?x-3000:x,-800,3000,H+1600);
    ctx.globalCompositeOperation='lighter';if(!GFX.low){const g=ctx.createLinearGradient(x-34,0,x+34,0);for(const[o,a]of[[0,0],[.15,.04],[.3,.17],[.4,.28],[.5,.33],[.6,.28],[.7,.17],[.85,.04],[1,0]])g.addColorStop(o,'rgba(239,68,68,'+a+')');ctx.fillStyle=g;ctx.fillRect(x-34,-800,68,H+1600)}   // glow
    ctx.fillStyle='rgba(239,68,68,.5)';ctx.fillRect(x-8,-800,16,H+1600);
    ctx.fillStyle='#fee2e2';ctx.fillRect(x-1.5,-800,3,H+1600);ctx.strokeStyle='#fca5a5';ctx.lineWidth=1.6;
    for(let k=0;k<2;k++){ctx.beginPath();for(let y=-200;y<=H+200;y+=16){const j=Math.sin(y*.41+fr*.9+k*2+x)*5+(((fr*7+y*3+k*11)%13)-6)*.8;if(y==-200)ctx.moveTo(x+j,y);else ctx.lineTo(x+j,y)}glowStroke(ctx,'#ef4444',10);ctx.stroke()}}
  ctx.restore()}
function sdScreen(){if(!phOn()||state=='menu'||CH.on)return;const left=(SD_T-SD.t)/60;
  ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
  if(!SD.on&&left<=10&&left>0&&state=='play'){ctx.font='bold 22px system-ui';ctx.fillStyle='#fca5a5';ctx.globalAlpha=.6+.4*Math.sin(fr*.3);ctx.fillText('⚠️ SUDDEN DEATH IN '+Math.ceil(left),W/2,158)}
  if(SD.on){const e=(SD.t-SD_T)/60,pu=.5+.5*Math.sin(fr*.35),k=e<3?1:.35;
    const g=ctx.createRadialGradient(W/2,H/2,H*.35,W/2,H/2,H*.85);g.addColorStop(0,'rgba(255,0,0,0)');g.addColorStop(1,'rgba(255,20,20,'+(.4*pu*k)+')');
    ctx.globalAlpha=1;ctx.fillStyle=g;ctx.fillRect(0,0,W,H);                                                                       // red alarm flash
    if(e<3){const s=1+.15*Math.max(0,1-e*3);ctx.font='900 '+Math.round(64*s)+'px system-ui';ctx.lineWidth=8;ctx.strokeStyle='#450a0a';
      ctx.globalAlpha=Math.min(1,(3-e)*2);ctx.strokeText('⚠️ SUDDEN DEATH!',W/2,H/2-150);ctx.fillStyle=pu>.5?'#fecaca':'#ef4444';ctx.fillText('⚠️ SUDDEN DEATH!',W/2,H/2-150)}
    else{ctx.font='bold 18px system-ui';ctx.fillStyle='#f87171';ctx.globalAlpha=.7+.3*pu;ctx.fillText('⚠️ SUDDEN DEATH',W/2,158)}}
  ctx.restore()}
function drawW(w){const b=Math.sin(fr*.12+w.x)*3,y=w.y-18+b,W0=WPN[w.k],bl=w.t<120&&fr%10<5;if(bl)return;ctx.save();      // floor pickup (blinks before it vanishes)
  ctx.shadowColor=W0.col;ctx.shadowBlur=18;ctx.fillStyle='rgba(10,12,30,.75)';ctx.strokeStyle=W0.col;ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(w.x,y,15,0,7);ctx.fill();ctx.stroke();
  ctx.shadowBlur=0;ctx.font='18px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(W0.ic,w.x,y+1);
  ctx.font='bold 10px system-ui';ctx.fillStyle=W0.col;ctx.fillText(W0.n.toUpperCase(),w.x,y-24);ctx.restore()}
function drawWpnHeld(p,H,f){const k=p.wp.k,dx=H[2],dy=H[3],x=H[0],y=H[1];ctx.save();ctx.lineCap='round';ctx.shadowBlur=10;
  if(k==0){ctx.shadowColor='#22d3ee';gline(x-dx*4,y-dy*4,x+dx*15,y+dy*15,'#0e7490',7);gline(x,y,x+dx*17,y+dy*17,'#67e8f9',3);ctx.fillStyle='#e0f2fe';ctx.beginPath();ctx.arc(x+dx*18,y+dy*18,2.6+Math.sin(fr*.4),0,7);ctx.fill()}
  else if(k==1){ctx.shadowColor='#f97316';gline(x-dx*8,y-dy*8,x+dx*22,y+dy*22,'#78716c',3.5);const hx=x+dx*24,hy=y+dy*24;
    ctx.strokeStyle='#ea580c';ctx.lineWidth=12;ctx.lineCap='butt';ctx.beginPath();ctx.moveTo(hx-dy*10,hy+dx*10);ctx.lineTo(hx+dy*10,hy-dx*10);ctx.stroke();
    ctx.fillStyle='#fde047';ctx.beginPath();ctx.arc(hx-dy*10-dx*2,hy+dx*10-dy*2,2.5+(p.rk?2:0),0,7);ctx.fill()}
  else if(!projs.some(q=>q.bmr&&q.o===p.id)){ctx.shadowColor='#a78bfa';gline(x-dx*6,y-dy*6,x+dx*20,y+dy*20,'#e2e8f0',2.5);const ex=x+dx*20,ey=y+dy*20;
    ctx.strokeStyle='#c4b5fd';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(ex,ey);ctx.quadraticCurveTo(ex+dy*f*-16+dx*8,ey-dx*f*-16+dy*8,ex+dx*2-dy*f*-22,ey+dy*2+dx*f*-22);ctx.stroke()}
  ctx.restore()}
function drawIce(x,y,sz,t){const w=46*sz,h=94*sz,l=x-w/2,tp=y-h+4,cr=t<45;ctx.save();
  ctx.globalAlpha=cr&&fr%8<4?.4:.62;ctx.fillStyle='rgba(165,243,252,.42)';ctx.strokeStyle='#e0f2fe';ctx.lineWidth=2.5;ctx.shadowColor='#67e8f9';ctx.shadowBlur=16;
  ctx.beginPath();ctx.moveTo(l+6,tp);ctx.lineTo(l+w-6,tp);ctx.lineTo(l+w,tp+6);ctx.lineTo(l+w,tp+h-6);ctx.lineTo(l+w-6,tp+h);ctx.lineTo(l+6,tp+h);ctx.lineTo(l,tp+h-6);ctx.lineTo(l,tp+6);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.shadowBlur=0;ctx.globalAlpha=.8;ctx.strokeStyle='#ffffff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(l+8,tp+10);ctx.lineTo(l+8,tp+h*.45);ctx.moveTo(l+14,tp+8);ctx.lineTo(l+26,tp+8);ctx.stroke();
  if(cr){ctx.strokeStyle='#bae6fd';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(l+w*.6,tp);ctx.lineTo(l+w*.45,tp+h*.3);ctx.lineTo(l+w*.7,tp+h*.5);ctx.moveTo(l+w*.45,tp+h*.3);ctx.lineTo(l+w*.2,tp+h*.42);ctx.stroke()}
  ctx.restore()}

