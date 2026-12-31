/* ===================== 👻 GHOST RUNNER =====================
   "PKR1.<course hash>.<fighter>.<ticks>.<inputs>": the run's 10-bit inputs per tick, run-length encoded in base 36 (same coding as SBR1 replays).
   raceSim() plays those exact inputs through the real step() in a private world: the live state is snapshotted first and restored after, with
   sound / particles muted like a rollback re-simulation. So a ghost can't touch the player's platforms, levers or bars, and a code is only
   accepted if its inputs really reach the finish on the tick it claims. The poses are then drawn next to the player, tick for tick. */
function raceHash(COURSE){let h=2166136261;for(const ch of JSON.stringify([COURSE.pl,COURSE.pads,COURSE.props,COURSE.lz,COURSE.cps,COURSE.levers,COURSE.lasers,COURSE.fin,COURSE.wr,RACE,ATHLETE,SST.race,SAB.race]))h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;return h.toString(36)}
const RACE_V=COURSE.v=raceHash(COURSE);                                       // course version: a time or ghost only counts on the course it was run on
const RACE_V0=raceHash({...COURSE,...SRD[2].race}),gFix=c=>typeof c=='string'?c.replace(/^\s*PKR1\.([0-9a-z]+)\./,(m,v)=>v===RACE_V0?'PKR1.'+RACE_V+'.':m):c;   // times and ghosts from before the flags were lined up still count: same roofs, same distances
const RACE_KEY='stickbrawl.race.v1',RACE_KEY2='stickbrawl.race.arenas',GHOST_MAX=18000,RPB={B:{},S:{},rival:null,last:null,get best(){return this.B[COURSE.v]||null},set best(b){if(b)this.B[COURSE.v]=b;else delete this.B[COURSE.v]},get sess(){return this.S[COURSE.v]||0},set sess(t){this.S[COURSE.v]=t}};
function raceSave(b){if(COURSE.v===RACE_V)localStorage.setItem(RACE_KEY,JSON.stringify(b));else{const o=[];for(const v in RPB.B)if(v!==RACE_V)o.push([v,RPB.B[v].t,RPB.B[v].code]);localStorage.setItem(RACE_KEY2,JSON.stringify(o.slice(-16)))}}   // the other arenas share one entry (last 16 courses)
try{for(const[v,t,code]of JSON.parse(localStorage.getItem(RACE_KEY2)||'[]'))if(t>0&&typeof code=='string'&&code.startsWith('PKR1.'+v+'.'))RPB.B[v]={t,code}}catch(e){}
const ghostArena=code=>{const v=(/^PKR1\.([0-9a-z]+)\./.exec(String(code||'').replace(/\s+/g,''))||[])[1];if(v===RACE_V||v===RACE_V0)return 0;for(let a=1;a<MAPS.length;a++)if(sth(a)&&rcOf(a).v===v)return a;return-1};   // which arena a ghost code belongs to
let GHI=null,GH=null;   // GHI = inputs raceSim is playing, GH = {code, n, cls, rows, cps}
try{const s=JSON.parse(localStorage.getItem(RACE_KEY)||'null');if(s)s.code=gFix(s.code);if(s&&s.t>0&&typeof s.code=='string'&&s.code.startsWith('PKR1.'+RACE_V+'.'))RPB.best={t:s.t,code:s.code}}catch(e){}
function encodeGhost(a,k0,n,cls){const s=[];let v=-1,c=0;const put=()=>{if(c)s.push(v.toString(36)+(c>1?'*'+c.toString(36):''))};
  for(let t=0;t<n;t++){const b=(a&&a[k0+t])||0;if(b===v)c++;else{put();v=b;c=1}}put();return'PKR1.'+COURSE.v+'.'+cls+'.'+n.toString(36)+'.'+s.join(',')}
function decodeGhost(code){const m=/^PKR1\.([0-9a-z]+)\.([a-z]+)\.([0-9a-z]+)\.([0-9a-z*,]+)$/.exec(gFix(String(code||'').replace(/\s+/g,'')));if(!m||m[1]!==COURSE.v)return null;
  const n=parseInt(m[3],36);if(!(n>0&&n<=GHOST_MAX))return null;const inp=new Uint16Array(n);let t=0;
  for(const tok of m[4].split(',')){const[v,c]=tok.split('*'),b=parseInt(v,36),k=c?parseInt(c,36):1;if(!(b>=0&&b<=IN_MASK&&k>0))return null;for(let i=0;i<k&&t<n;i++)inp[t++]=b}
  return t===n?{n,inp,cls:okCls(m[2])||'ninja'}:null}
function raceSim(g){                                                         // -> {ft, rows, cps}; the running match is untouched
  const keep=snap(),L=lobby.list,rec=REC.on,re=NET.re,q=SFXR.q,fxk=[pt,fx,nums,shake,koFx,koFlash],rows=[],cps=[];let ft=0;
  NET.re=1;SFXR.q=null;REC.on=0;GHI=g.inp;pt=[];fx=[];nums=[];
  try{lobby.list=[{own:cid,cls:g.cls,ctrl:'gh'}];rn=1;TK=hs=0;spawn();state='count';cnt=RACE.cnt;
    for(let i=0;i<RACE.cnt+g.n+2&&!raceState.done;i++){step();const p=players[0],r=raceState.pl[0];if(!raceState.t)continue;
      const b=p.swinging?propById(p.swinging):null;rows.push({x:p.x,y:p.y,vx:p.vx,vy:p.vy,f:p.f,g:p.g,dg:p.dg,an:p.an,k:p.k,wl:p.wl,sk:p.sk,skd:p.skd,sw:b?b.ang:null});
      if(r.cp>cps.length)cps.push(r.ct)}
    ft=raceState.pl[0].ft}
  finally{lobby.list=L;REC.on=rec;GHI=null;[pt,fx,nums,shake,koFx,koFlash]=fxk;unsnap(keep);NET.re=re;SFXR.q=q}
  return{ft,rows,cps}}
function ghostTrack(code){code=gFix(code);const g=decodeGhost(code);if(!g)return null;const r=raceSim(g);return r.ft===g.n?{code,n:g.n,cls:g.cls,rows:r.rows,cps:r.cps}:null}
function ghostLoad(){                                                        // startList(): solo time trial only
  if(SPORT!='race'||players.length!=1||REP.on){GH=null;return}const rv=RPB.rival&&RPB.rival.startsWith('PKR1.'+COURSE.v+'.'),code=rv?RPB.rival:RPB.best&&RPB.best.code;
  if(!code){GH=null;return}if(!GH||GH.code!==code){GH=ghostTrack(code);if(!GH){if(rv)RPB.rival=null;else RPB.best=RPB.best.t>0&&RPB.best.code.startsWith('PKR1.'+RACE_V+'.')?{t:RPB.best.t,code:''}:null}}if(GH)GH.p=null}
function ghostPose(){if(!GH||SPORT!='race'||!raceState||players.length!=1)return null;
  let p=GH.p;if(!p){p=GH.p=mk(GH.cls,COURSE.cps[0][0],1);p.id=7;p.y=COURSE.cps[0][1];p.name='GHOST';p.col='#ffffff';p.g=1}
  const i=Math.min(GH.rows.length,raceState.t)-1,R=GH.rows[Math.max(0,i)],Q=GH.rows[Math.max(0,i-1)];if(i<0)return p;
  p.px=raceState.t>GH.rows.length?R.x:Q.x;p.py=raceState.t>GH.rows.length?R.y:Q.y;for(const k of['x','y','vx','vy','f','g','dg','an','k','wl','sk','skd'])p[k]=R[k];if(raceState.t>GH.rows.length)p.vx=0;
  p.swinging=R.sw!=null?1:0;p.ghb=R.sw!=null?{pang:Q.sw==null?R.sw:Q.sw,ang:R.sw}:null;return p}

/* ===================== SPORTS: end of a round / match ===================== */
function sportEnd(){                                                         // endKo()
  if(sportQuit()){end('🏁 Not enough players left: match over');return}
  if(SPORT=='race'){
    if(players.length==1){const S=raceState,t=S.pl[0].ft,old=RPB.best?RPB.best.t:0;let msg='🏁 '+raceT(t);
      if(!REP.on&&REC.on&&t<=GHOST_MAX){const code=encodeGhost(REC.in[0],S.k0,t,players[0].cls=='custom'?spKey('custom'):players[0].cls);RPB.last=code;if(!RPB.sess||t<RPB.sess)RPB.sess=t;
        if(!old||t<old){RPB.best={t,code};try{raceSave({t,code})}catch(e){}msg='🏆 New best! '+raceT(t)}}
      end(msg);sportSummary(old);return}
    const w=wins.findIndex(v=>v>=RACE.best);if(w<0){rn++;spawn();state='count';cnt=RACE.cnt;fm=0;return}
    const p=players[w];end(!localMode&&me?(p===me?'🏆 You win the race! ('+wins[w]+' rounds)':'💨 '+p.name+' wins the race'):'🏆 '+p.name+' wins the race! ('+wins[w]+' rounds)');sportSummary();return}
  const b=SPORT=='volley'?volleyBall:soccerBall,w=b.win,nm=SPORT=='volley'?'Team '+(w+1):TEAMN[w]+' team',sc=b.score[0]+' - '+b.score[1];
  end(me&&(!localMode||sportCpu)?(me.team===w?'🏆 You win! '+sc:'💨 '+nm+' wins '+sc):'🏆 '+nm+' wins! '+sc);sportSummary()}
function sportSummary(old){const el=$('acc');if(!el||state!='over'||REP.on)return;
  const card=(c,t,rows)=>'<div class="acard" style="--c:'+c+'"><div class="an">'+t+'</div>'+rows.map(r=>'<div class="aw"><b>'+r[0]+'</b><span>'+r[1]+'</span></div>').join('')+'</div>';
  if(SPORT=='race'){el.innerHTML=players.map(p=>{const r=raceState.pl[p.id];return card(p.col,esc(p.name)+' <small>'+esc(p.c.n)+'</small>',players.length==1?
      [['⏱ '+raceT(r.ft),old?(r.ft<old?'-':'+')+raceT(Math.abs(r.ft-old))+' vs your old best':'first finish'],['🏅 '+(RPB.best?raceT(RPB.best.t):'—'),'personal best'],['📅 '+(RPB.sess?raceT(RPB.sess):'—'),'session best'],['🌀 '+r.rs,'hazard reset'+(r.rs==1?'':'s')]]:
      [['🏁 '+(wins[p.id]||0),'rounds won'],['🌀 '+r.rs,'resets in the last round']])}).join('');
    if(players.length==1){el.insertAdjacentHTML('beforeend','<div class="acard" style="--c:#e2e8f0"><div class="an">👻 Ghost</div><button id="gcopy" class="mb">📋 Copy Ghost Code</button><div class="aw"><span id="gmsg">Send it to a friend: they race your exact run.</span></div></div>');
      $('gcopy').onclick=()=>{if(RPB.last){copy(RPB.last);$('gmsg').textContent='Copied ('+(RPB.last.length/1024).toFixed(1)+' KB). Paste it in 🏆 Sports.'}}}
    return}
  const b=SPORT=='volley'?volleyBall:soccerBall;el.innerHTML=[0,1].map(t=>card(TEAMC[t],SPORT=='volley'?'Team '+(t+1):TEAMN[t],[['🏅 '+b.score[t],SPORT=='volley'?'points':'goals'],['👥 '+players.filter(p=>p.team===t).map(p=>esc(p.name)).join(' + '),b.win===t?'winners':'good game']])).join('')}

/* ===================== SPORTS: drawing (reads sim state, never writes it) =====================
   One-off effects (confetti, goal flash) are fired by sportFx() when it SEES the score change, so a rollback can neither lose nor double them. */
const SPV={k:'',gy:60,sc:0,trail:[],conf:[],flash:0,fcol:'#fff',cam:[{x:0,y:0,z:1},{x:0,y:0,z:1}],split:0,buf:[]};let SPLIT=0;
function sportCanvas(i){let c=SPV.buf[i];if(!c||c.width!==cv.width||c.height!==cv.height){c=SPV.buf[i]=document.createElement('canvas');c.width=cv.width;c.height=cv.height}return c}
function sportGrab(i){const c=sportCanvas(i).getContext('2d');c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='copy';c.drawImage(cv,0,0);c.globalCompositeOperation='source-over';return c}
const localHumans=()=>localMode&&!REP.on?players.filter(p=>p.alive&&/^(kb|pad)/.test(p.ctrl)):[];
function sportCam(){                                                         // -> [x, y, zoom]
  if(SPORT=='volley'){const y=Math.min(150,volleyBall.y-70),z=pCl(H/(633-y),.55,SRV>=2?.78:.92);return[VB.nx,(SRV>=2?548+66/z:610)-H/2/z,z]}   // the whole 18 m court + the 3 m free zones, floor clear of the HUD
  if(SPORT=='soccer'){const b=soccerBall,L=localHumans(),P=L.length>1?L:[me||players[0]];let a=b.x,c=b.x;for(const p of P){const x=anim(p).rx;a=Math.min(a,x);c=Math.max(c,x)}
    const z=pCl(W/(c-a+640),L.length>1?.42:.55,.95),h=W/2/z;let x=(a+c)/2;if(L.length<2&&c-a>1500)x=pCl(x,P[0].x-h+260,P[0].x+h-260);return[pCl(x,-230+h,SB.W+230-h),(SRV>=2?580+66/z:605)-H/2/z,z]}   // both goals and corner flags stay reachable at the ends, the near touchline stays above the HUD
  const L=localHumans(),P=SPLIT?[L[SPLIT-1]||players[0]]:L.length>1?L:[me||players[0]],F=P[0];let a=1e9,c=-1e9,u=1e9,d=-1e9;
  const add=p=>{const A=anim(p);a=Math.min(a,A.rx);c=Math.max(c,A.rx);u=Math.min(u,A.ry);d=Math.max(d,A.ry)};P.forEach(add);
  if(!SPLIT&&L.length<2)for(const q of players)if(q!==F&&q.alive&&Math.abs(q.x-F.x)<800)add(q);
  const z=pCl(Math.min(W/(c-a+950),H/(d-u+560)),.52,.92);return[(a+c)/2+(SPLIT||c-a<500?150:0),(u+d)/2-70,z]}
// LOCAL RACE: when two players on one keyboard are far apart the screen splits (two world passes, one HUD)
function sportSplit(){if(SPORT!='race'||!raceState){SPV.split=0;return false}const L=localHumans();if(L.length<2){SPV.split=0;return false}
  const d=Math.abs(L[0].x-L[1].x)+Math.abs(L[0].y-L[1].y);if(SPV.split?d<850:d>1150){SPV.split^=1;if(SPV.split)for(const c of SPV.cam)Object.assign(c,{x:CAM.x,y:CAM.y,z:CAM.z})}return!!SPV.split}
function sportDraw(){const dt=DT;for(let i=0;i<2;i++){SPLIT=i+1;CAM.on=1;CAM.x=SPV.cam[i].x;CAM.y=SPV.cam[i].y;CAM.z=SPV.cam[i].z;if(i)DT=0;SPV.dt=dt;draw1()}SPLIT=0;DT=dt}   // (2nd pass: DT = 0, so nothing animates twice)
function sportCompose(){const c=SPV.cam[SPLIT-1];c.x=CAM.x;c.y=CAM.y;c.z=CAM.z;sportGrab(2+SPLIT);if(SPLIT==1)return false;    // end of a world pass -> false = stop here
  DT=SPV.dt;ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.clearRect(0,0,W,H);const L=localHumans();
  for(let i=0;i<2;i++){ctx.drawImage(SPV.buf[3+i],0,H/4,W,H/2,0,i*H/2,W,H/2);const p=L[i];if(p){ctx.font='bold 15px system-ui';ctx.textAlign='left';ctx.fillStyle=p.col;ctx.fillText(p.name+' · '+p.c.n,16,i*H/2+(i?26:H/2-14))}}
  ctx.fillStyle='#0b1020';ctx.fillRect(0,H/2-3,W,6);ctx.fillStyle='#5ee7ff';ctx.fillRect(0,H/2-1,W,2);return true}
// racers (0.85) and the ghost (translucent white) are drawn on a layer first, then blended as a whole
function raceLayers(){if(SPORT!='race'||!raceState)return;const T=ctx.getTransform(),wipe=()=>{ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H);ctx.restore()};SPV.gh=0;
  const g=SPLIT?null:ghostPose();if(g){animate(g,DT);drawP(g,false);const c=sportGrab(0);c.globalCompositeOperation='source-atop';c.fillStyle='rgba(255,255,255,.82)';c.fillRect(0,0,cv.width,cv.height);c.globalCompositeOperation='source-over';SPV.gh=1;wipe()}
  players.forEach(p=>{if(p.alive)drawP(p,p===me)});sportGrab(1);wipe();ctx.setTransform(T)}
function raceBlit(){ctx.save();ctx.setTransform(1,0,0,1,0,0);if(SPV.gh){ctx.globalAlpha=.45;ctx.drawImage(SPV.buf[0],0,0)}ctx.globalAlpha=.85;ctx.drawImage(SPV.buf[1],0,0);ctx.restore()}
// ---- scenery (behind the platforms) ----
const par=(x,k)=>x+CAM.x*k;                                                  // parallax: k = share of the camera motion followed
function sportBack(){if(!SPORT)return;const c=ctx,vw=W/2/CAM.z+40,L=CAM.x-vw,R=CAM.x+vw,T=CAM.y-H/2/CAM.z-20,B=CAM.y+H/2/CAM.z+20;c.save();if(SRV>=2){sportBack2(c,L,R,T,B);c.restore();return}
  if(SPORT=='race'){for(let i=0;i<60;i++){c.fillStyle='rgba(200,220,255,'+(.25+.35*hrand(i,1))+')';c.fillRect(L+((hrand(i,2)*2600+CAM.x*-.05)%2600+2600)%2600,T+hrand(i,3)*700,2.5,2.5)}
    for(const[k,w,h0,col,win]of[[.75,170,430,'#141c46','rgba(120,160,255,.16)'],[.5,230,300,'#1a2558','rgba(94,231,255,.22)']]){const i0=Math.floor((L-CAM.x*k)/w),i1=Math.ceil((R-CAM.x*k)/w);
      for(let i=i0;i<=i1;i++){const x=par(i*w,k),h=h0*(.45+.75*hrand(i,k*9)),y=640-h,bw=w*(.62+.2*hrand(i,5));c.fillStyle=col;c.fillRect(x,y,bw,B-y);c.fillStyle=win;for(let r=0;r<5;r++)if(hrand(i,r+20)>.35)c.fillRect(x+12,y+18+r*34,bw-24,8)}}}
  else if(SPORT=='volley'){const g=c.createRadialGradient(850,300,20,850,300,330);g.addColorStop(0,'rgba(255,240,190,.95)');g.addColorStop(.28,'rgba(255,205,120,.5)');g.addColorStop(1,'rgba(255,160,90,0)');c.fillStyle=g;c.fillRect(L,T,R-L,B-T);
    c.fillStyle='#2b6f9e';c.fillRect(L,430,R-L,75);c.fillStyle='rgba(255,225,170,.4)';for(let i=0;i<26;i++)c.fillRect(L+((i*157+fr*(.3+i%3*.2))%(R-L)),436+i%7*9,34+i%4*16,2);
    for(const[x,s]of[[-150,1],[1330,-1],[1450,1]]){c.strokeStyle='#3a2140';c.lineWidth=16;c.lineCap='round';c.beginPath();c.moveTo(x,505);c.quadraticCurveTo(x+s*10,340,x+s*46,215);c.stroke();c.lineWidth=9;c.strokeStyle='#28402f';
      for(let i=0;i<6;i++){const a=-2.9+i*.55+Math.sin(fr*.02+i)*.05;c.beginPath();c.moveTo(x+s*46,215);c.quadraticCurveTo(x+s*46+Math.cos(a)*70,205+Math.sin(a)*70,x+s*46+Math.cos(a)*118,235+Math.sin(a)*66);c.stroke()}}}
  else{c.fillStyle='#0d1734';c.fillRect(L,150,R-L,360);for(let r=0;r<6;r++){c.fillStyle=r%2?'#14224a':'#101b3d';c.fillRect(L,170+r*50,R-L,50)}
    const i0=Math.floor(L/34),i1=Math.ceil(R/34),up=soccerBall&&soccerBall.ph=='goal'?1:0;
    for(let i=i0;i<=i1;i++)for(let r=0;r<6;r++){if(hrand(i,r)<.18)continue;const t=i<35?0:1,q=hrand(i,r+9),y=186+r*50-(up?Math.abs(Math.sin(fr*.25+q*9))*12:Math.sin(fr*.05+q*9)*2);c.fillStyle=q<.6?(t?'#8f2f3c':'#2f5aa8'):q<.8?'#566089':'#39426a';c.beginPath();c.arc(i*34+r%2*17,y,8,0,7);c.fill()}
    for(const x of[250,900,1500,2150]){c.fillStyle='#1c2750';c.fillRect(x-5,-260,10,430);c.fillStyle='#fffbe6';c.shadowColor='#fef9c3';c.shadowBlur=30;c.fillRect(x-60,-290,120,30);c.shadowBlur=0}}
  c.restore()}
// ---- arena pieces over the platforms ----
function sportFront(){if(!SPORT)return;const c=ctx;c.save();c.lineCap='round';c.lineJoin='round';
  if(SPORT=='race'){if(SRV>=2)raceDecor(c);raceWorld(c)}else if(SPORT=='volley')(SRV>=2?vbWorld2:vbWorld)(c);else(SRV>=2?sbWorld2:sbWorld)(c);c.restore()}
function raceWorld(c){const S=raceState,F=COURSE.fin;if(!S)return;const foc=SPLIT?localHumans()[SPLIT-1]:me||players[0],cpF=foc&&S.pl[foc.id]?S.pl[foc.id].cp:0;
  const gate=(x,y,w,h,t,a,b)=>{c.fillStyle='#e2e8f0';c.fillRect(x-4,y-h,8,h);c.fillRect(x+w-4,y-h,8,h);for(let i=0;i<w/14;i++)for(let j=0;j<2;j++){c.fillStyle=(i+j)%2?a:b;c.fillRect(x+i*14,y-h+j*14,14,14)}
    c.font='900 20px system-ui';c.textAlign='center';c.shadowColor=a;c.shadowBlur=14;c.fillStyle='#fff';c.fillText(t,x+w/2,y-h-10);c.shadowBlur=0};
  gate(25,500,70,170,'START','#4ade80','#14532d');{const pu=.5+.5*Math.sin(fr*.1);c.fillStyle='rgba(253,224,71,'+(.1+.12*pu)+')';c.fillRect(F.x,F.y-F.h,F.w,F.h);gate(F.x,F.y,F.w,F.h,'FINISH','#111827','#f8fafc')}
  COURSE.cps.forEach(([x,y],i)=>{if(!i)return;const on=cpF>=i,nx=i===cpF+1,pu=.5+.5*Math.sin(fr*.12),col=on?'#4ade80':nx?'#fde047':'#94a3b8';                          // CHECKPOINT FLAGS
    {const g=c.createLinearGradient(0,y,0,y-RACE.beam);g.addColorStop(0,on?'rgba(74,222,128,.34)':'rgba(253,224,71,'+(nx?.3+.2*pu:.12)+')');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(x-28,y-RACE.beam,56,RACE.beam)}   // the light beam = the trigger: jumping through it counts
    if(SRV>=2){c.fillStyle='#1e293b';c.fillRect(x-30,y-4,60,6);c.fillStyle=col;for(let k=0;k<4;k++)c.fillRect(x-26+k*14,y-3,8,3)}   // base plate = exactly the width of the trigger
    c.strokeStyle='#cbd5e1';c.lineWidth=4;c.beginPath();c.moveTo(x,y);c.lineTo(x,y-104);c.stroke();c.shadowColor=col;c.shadowBlur=on?18:nx?10+12*pu:0;c.fillStyle=col;c.beginPath();c.moveTo(x+2,y-104);
    const w=Math.sin(fr*.12+i)*4;c.quadraticCurveTo(x+22,y-108+w,x+46,y-96+w);c.quadraticCurveTo(x+24,y-84+w,x+2,y-72);c.fill();c.shadowBlur=0;c.fillStyle='#0b1020';c.font='bold 14px system-ui';c.textAlign='center';c.fillText(on?'✓':i,x+17,y-84+w*.4)});
  COURSE.levers.forEach((L,i)=>{const t=S.lv[i],k=t/RACE.lever,on=t>0,col=on?'#4ade80':'#fde047',a=on?.75:-.75,hx=L.x+Math.sin(a)*34,hy=L.y-12-Math.cos(a)*34;                       // LEVERS: ring = time left
    c.fillStyle='#374151';c.fillRect(L.x-16,L.y-14,32,14);c.strokeStyle='#9ca3af';c.lineWidth=5;c.beginPath();c.moveTo(L.x,L.y-12);c.lineTo(hx,hy);c.stroke();c.fillStyle=col;c.shadowColor=col;c.shadowBlur=14;c.beginPath();c.arc(hx,hy,8,0,7);c.fill();c.shadowBlur=0;
    if(on){c.strokeStyle=t<60&&fr%10<5?'#f87171':'#4ade80';c.lineWidth=5;c.beginPath();c.arc(L.x,L.y-76,14,-Math.PI/2,-Math.PI/2+Math.PI*2*k);c.stroke()}
    else{c.font='bold 13px system-ui';c.textAlign='center';c.fillStyle='#fde047';c.fillText(L.k=='laser'?'LASER':'BRIDGE',L.x,L.y-66)}});
  PL.forEach(s=>{if(s.br==null)return;const t=S.lv[s.br];if(t>0){c.fillStyle=t<60&&fr%10<5?'#f87171':'#4ade80';c.shadowColor='#4ade80';c.shadowBlur=12;c.fillRect(s.x,s.y,s.w,5)}
    else{c.setLineDash([12,10]);c.strokeStyle='rgba(148,163,184,.55)';c.lineWidth=2;c.strokeRect(s.x+4,s.y,s.w-8,14);c.setLineDash([])}});
  for(const z of COURSE.lasers){const on=!(S.lv[z.lv]>0);c.fillStyle='#475569';c.fillRect(z.x-12,z.y1-12,24,12);if(on){const f=.8+.2*Math.sin(fr*.9);c.shadowColor='#ef4444';c.shadowBlur=22;c.fillStyle='rgba(239,68,68,.75)';c.fillRect(z.x-5*f,z.y0,10*f,z.y1-z.y0-12);c.fillStyle='#fee2e2';c.fillRect(z.x-1.5,z.y0,3,z.y1-z.y0-12);c.shadowBlur=0}
    else{c.strokeStyle='rgba(74,222,128,.4)';c.lineWidth=2;c.setLineDash([4,16]);c.beginPath();c.moveTo(z.x,z.y0);c.lineTo(z.x,z.y1-12);c.stroke();c.setLineDash([])}}
  for(const p of players){const r=S.pl[p.id],a=S.t-r.rt;if(r.rs&&a<24){const u=a/24,q=COURSE.cps[r.cp];                                                                              // TELEPORT WARP: collapse there, open here
      for(const[x,y,k]of[[r.ox,Math.min(r.oy,RACE.fall),1-u],[q[0],q[1],u]]){c.globalAlpha=1-u;c.strokeStyle='#67e8f9';c.shadowColor='#22d3ee';c.shadowBlur=20;c.lineWidth=5;c.beginPath();c.ellipse(x,y-44,8+34*k,20+60*k,0,0,7);c.stroke()}c.globalAlpha=1;c.shadowBlur=0}
    if(raceSlip(p)||Math.abs(p.vx)>8){const A=anim(p);c.strokeStyle=raceSlip(p)?'rgba(125,211,252,.7)':'rgba(255,255,255,.5)';c.lineWidth=2.5;for(let i=0;i<5;i++){const y=A.ry-10-i*16,o=(fr*13+i*37)%60;c.beginPath();c.moveTo(A.rx-24*p.f-o*p.f,y);c.lineTo(A.rx-24*p.f-(o+34)*p.f,y);c.stroke()}}}}   // speed lines / slipstream
function ballTrail(c,b,x,y,r,cols){const T=SPV.trail,l=T[0];if(l&&Math.abs(l[0]-x)+Math.abs(l[1]-y)>200)T.length=0;if(DT>0){T.unshift([x,y]);if(T.length>14)T.pop()}
  if(!(b.pw>0))return;c.save();c.globalCompositeOperation='lighter';for(let i=T.length-1;i>0;i--){const k=1-i/T.length;c.globalAlpha=k*.6;c.fillStyle=cols[i%cols.length];c.beginPath();c.arc(T[i][0]+(cols.length>2?(Math.random()-.5)*8:0),T[i][1]+(cols.length>2?(Math.random()-.5)*8:0),r*(.3+.75*k),0,7);c.fill()}
  const v=Math.hypot(b.vx,b.vy)||1,ux=b.vx/v,uy=b.vy/v;c.globalAlpha=.75;c.strokeStyle='#fff';c.lineWidth=2.5;for(let i=-2;i<=2;i++){const o=26+((fr*11+i*29)%40+40)%40,px=x-uy*i*13-ux*o,py=y+ux*i*13-uy*o;c.beginPath();c.moveTo(px,py);c.lineTo(px-ux*42,py-uy*42);c.stroke()}c.restore()}
const ballShade=(c,r)=>{const g=c.createRadialGradient(-r*.35,-r*.4,r*.1,0,0,r);g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(.45,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(0,0,0,.38)');c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,7);c.fill()};
function ballShadow(c,x,y,r){let gy=500;for(const q of PL)if(!q.gone&&x>q.x&&x<q.x+q.w&&q.y>=y+r-4&&q.y<gy)gy=q.y;if(SPORT=='soccer')gy=Math.min(gy,sbGround(x));const h=Math.min(1,(gy-y)/600);c.fillStyle='rgba(0,0,0,'+(.34*(1-h*.7))+')';c.beginPath();c.ellipse(x,gy+3,r*(1-.4*h),5,0,0,7);c.fill()}
function vbWorld(c){const X=VB.nx;c.fillStyle='#f3cf86';for(let i=0;i<70;i++)c.fillRect(hrand(i,1)*1700-250,512+hrand(i,2)*150,3+hrand(i,3)*9,2);
  for(const x of[VB.L-26,VB.R]){const g=c.createLinearGradient(x,0,x+26,0);g.addColorStop(0,'#8b5a3c');g.addColorStop(.5,'#c98a5b');g.addColorStop(1,'#7a4a30');c.fillStyle=g;c.fillRect(x,VB.wall,26,VB.fy-VB.wall);c.fillStyle='rgba(0,0,0,.2)';for(let y=VB.wall+40;y<VB.fy;y+=44)c.fillRect(x,y,26,3)}   // solid side walls
  c.fillStyle='#f8fafc';c.fillRect(VB.L+4,VB.fy,VB.R-VB.L-8,4);c.fillStyle='rgba(96,165,250,.16)';c.fillRect(VB.L,VB.fy,X,90);c.fillStyle='rgba(248,113,113,.16)';c.fillRect(X,VB.fy,X,90);
  c.fillStyle='#e2e8f0';c.fillRect(X-VB.hw,VB.top+VB.hw,VB.hw*2,VB.fy-VB.top-VB.hw);c.strokeStyle='rgba(51,65,85,.55)';c.lineWidth=1.5;c.beginPath();for(let y=VB.top+16;y<VB.fy;y+=13){c.moveTo(X-VB.hw,y);c.lineTo(X+VB.hw,y+9);c.moveTo(X+VB.hw,y);c.lineTo(X-VB.hw,y+9)}c.stroke();   // net pillar + rounded cap
  c.fillStyle='#fb7185';c.shadowColor='#fb7185';c.shadowBlur=12;c.beginPath();c.arc(X,VB.top+VB.hw,VB.hw,Math.PI,0);c.lineTo(X+VB.hw,VB.top+22);c.lineTo(X-VB.hw,VB.top+22);c.fill();c.shadowBlur=0}
function drawVolleyBall(){const b=volleyBall;if(!b)return;const c=ctx,x=lerp(b.px,b.x,alpha),y=lerp(b.py,b.y,alpha),r=b.radius;c.save();
  if(b.ph=='live'&&state=='play'){const L=vbLand(b),k=pCl(1-L.t/90,.25,1),out=SRV>=2&&(L.x<VB.L-VB.r||L.x>VB.R+VB.r),col=out?'#fde047':L.x<VB.nx?TEAMC[0]:TEAMC[1],q=.5+.5*Math.sin(fr*.3);if(out){c.font='900 17px system-ui';c.textAlign='center';c.fillStyle=col;c.fillText('OUT',L.x,VB.fy-48-6*q)}c.strokeStyle=col;c.shadowColor=col;c.shadowBlur=12;c.lineWidth=3;c.globalAlpha=.45+.5*k;                    // LANDING RETICLE
      c.beginPath();c.ellipse(L.x,VB.fy+4,46-20*k,11-4*k,0,0,7);c.stroke();c.beginPath();c.ellipse(L.x,VB.fy+4,7+4*q,2.5,0,0,7);c.stroke();c.beginPath();c.moveTo(L.x,VB.fy-26-6*q);c.lineTo(L.x-8,VB.fy-38-6*q);c.lineTo(L.x+8,VB.fy-38-6*q);c.closePath();c.fillStyle=col;c.fill();c.globalAlpha=1;c.shadowBlur=0}
  ballShadow(c,x,y,r);ballTrail(c,b,x,y,r,[b.trailColor,'#ffffff']);
  if(b.ph=='serve'){const q=.5+.5*Math.sin(fr*.15);c.strokeStyle='rgba(255,255,255,'+(.4+.4*q)+')';c.lineWidth=3;c.beginPath();c.arc(x,y,r+7+q*4,0,7);c.stroke()}
  c.translate(x,y);c.rotate(lerp(b.prot,b.rot,alpha));c.fillStyle='#fef3c7';c.shadowColor=b.trailColor;c.shadowBlur=b.lastHitTeam<0?6:16;c.beginPath();c.arc(0,0,r,0,7);c.fill();c.shadowBlur=0;
  c.save();c.beginPath();c.arc(0,0,r,0,7);c.clip();for(let i=0;i<3;i++){c.rotate(Math.PI*2/3);c.fillStyle=i==0?'#fbbf24':i==1?'#3b82f6':'#fff7e0';c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(r*.9,-r*.5,r*1.2,r*.1);c.lineTo(r*.6,r*1.2);c.quadraticCurveTo(r*.45,r*.5,0,0);c.fill();c.strokeStyle='rgba(30,41,59,.65)';c.lineWidth=1.6;c.stroke()}c.restore();
  c.rotate(-lerp(b.prot,b.rot,alpha));ballShade(c,r);c.strokeStyle='rgba(15,23,42,.6)';c.lineWidth=1.5;c.beginPath();c.arc(0,0,r,0,7);c.stroke();c.restore()}
function sbWorld(c){for(let x=-480;x<2880;x+=160){c.fillStyle='rgba(255,255,255,.05)';c.fillRect(x,SB.fy+4,80,240)}
  c.fillStyle='rgba(255,255,255,.85)';c.fillRect(-2,SB.fy,4,70);c.fillRect(SB.W-2,SB.fy,4,70);c.fillRect(SB.W/2-2,SB.fy,4,70);c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=3;c.beginPath();c.ellipse(SB.W/2,SB.fy+34,150,24,0,0,7);c.stroke();
  for(const t of[0,1]){const x0=t?SB.W:-SB.gd,gx=t?SB.W:0,bx=t?SB.W+SB.gd:-SB.gd,y0=SB.fy-SB.gh,col=TEAMC[t],bulge=soccerBall&&soccerBall.ph=='goal'&&soccerBall.win!==t?Math.sin(fr*.5)*5:0;                     // GOAL CAGE
    c.fillStyle=t?'rgba(239,68,68,.12)':'rgba(59,130,246,.12)';c.fillRect(x0,y0,SB.gd,SB.gh);c.strokeStyle='rgba(226,232,240,.4)';c.lineWidth=1.3;c.beginPath();for(let i=1;i<9;i++){c.moveTo(x0+i*SB.gd/9+bulge,y0+8);c.lineTo(x0+i*SB.gd/9,SB.fy)}for(let i=1;i<12;i++){c.moveTo(x0,y0+i*SB.gh/12);c.lineTo(x0+SB.gd,y0+i*SB.gh/12+bulge*.5)}c.stroke();
    c.fillStyle='#64748b';c.fillRect(bx-(t?0:8),-700,8,1200);c.strokeStyle='#f8fafc';c.lineWidth=SB.br*2;c.shadowColor=col;c.shadowBlur=18;c.beginPath();c.moveTo(x0,y0+SB.br);c.lineTo(x0+SB.gd,y0+SB.br);c.stroke();c.shadowBlur=0;
    c.strokeStyle='rgba(248,250,252,.85)';c.lineWidth=5;c.beginPath();c.moveTo(gx,y0+SB.br);c.lineTo(gx,SB.fy);c.stroke()}
  for(let j=3;j<PL.length;j++){const q=PL[j];c.strokeStyle='rgba(148,163,184,.4)';c.lineWidth=2;c.beginPath();c.moveTo(q.x+14,q.y);c.lineTo(q.x+14,q.y-900);c.moveTo(q.x+q.w-14,q.y);c.lineTo(q.x+q.w-14,q.y-900);c.stroke()}}
function drawSoccerBall(){const b=soccerBall;if(!b)return;const c=ctx,x=lerp(b.px,b.x,alpha),y=lerp(b.py,b.y,alpha),r=b.radius,a=lerp(b.prot,b.rot,alpha);c.save();
  ballShadow(c,x,y,r);ballTrail(c,b,x,y,r,['#ef4444','#fb923c','#fde047']);
  if(b.pos>=0&&b.ph=='live'){c.strokeStyle=TEAMC[b.pos];c.shadowColor=TEAMC[b.pos];c.shadowBlur=10;c.lineWidth=2.5;c.beginPath();c.arc(x,y,r+5,0,7);c.stroke();c.shadowBlur=0}                                 // possession ring
  c.translate(x,y);c.rotate(a);c.fillStyle='#f8fafc';c.shadowColor=b.pw>0?'#fb923c':'#fff';c.shadowBlur=b.pw>0?26:5;c.beginPath();c.arc(0,0,r,0,7);c.fill();c.shadowBlur=0;c.save();c.beginPath();c.arc(0,0,r,0,7);c.clip();
  const pent=(px,py,s,o)=>{c.beginPath();for(let i=0;i<5;i++){const t=o+i*Math.PI*2/5;c.lineTo(px+Math.cos(t)*s,py+Math.sin(t)*s)}c.closePath();c.fill()};c.fillStyle='#111827';pent(0,0,r*.4,-Math.PI/2);c.strokeStyle='#334155';c.lineWidth=1.6;
  for(let i=0;i<5;i++){const t=-Math.PI/2+i*Math.PI*2/5,X=Math.cos(t),Y=Math.sin(t);c.beginPath();c.moveTo(X*r*.4,Y*r*.4);c.lineTo(X*r*.75,Y*r*.75);c.stroke();pent(X*r*.98,Y*r*.98,r*.36,t+Math.PI)}c.restore();
  c.rotate(-a);ballShade(c,r);c.restore()}
// ---- a plain nameplate (the fighters wear their own gear, without weapons: see drawP) ----
function sportPlate(p,x,y,mine){if(p===(GH&&GH.p)){ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText('👻 GHOST',x,y-112);return}
  if(sportIs2()){ctx.strokeStyle=TEAMC[p.team];ctx.lineWidth=3;ctx.globalAlpha=.8;ctx.beginPath();ctx.ellipse(x,y+3,24,6,0,0,7);ctx.stroke();ctx.globalAlpha=1}
  ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#000a';const s=p.name+(mine&&!(localHumans().length>1)?' ▼ YOU':'');ctx.strokeText(s,x,y-108);ctx.fillStyle=p.col;ctx.fillText(s,x,y-108)
  if(p.dgcd>0){ctx.fillStyle='#000a';ctx.fillRect(x-20,y-103,40,4);ctx.fillStyle='#7dd3fc';ctx.fillRect(x-20,y-103,40*(1-p.dgcd/DODGE.cd),4)}}                                       // air-dodge recharge
// ---- one-off effects ----
function sportFx(){if(!SPORT){if(SPV.k){SPV.k='';SPV.conf.length=0;SPV.trail.length=0}return}
  const b=volleyBall||soccerBall,n=b?b.score[0]+b.score[1]:raceState&&raceState.done?1:0;if(SPV.k!==SPORT){SPV.k=SPORT;SPV.sc=n;SPV.trail.length=0;SPV.conf.length=0;SPV.flash=0}
  if(n<SPV.sc){SPV.conf.length=SPV.trail.length=0;SPV.flash=0}                                 // new match / round
  if(n>SPV.sc&&(!b||b.ph!='live')){const w=b?b.win:raceState.w,big=SPORT=='soccer'||!b||b.ph=='over';SPV.fcol=b?TEAMC[w]:'#fde047';SPV.flash=1;if(soccerBall)SPV.gy=pCl(SB.fy-soccerBall.y,20,SB.gh-20);
    const cs=[SPV.fcol,'#fff','#fde047',b?(w?'#fda4af':'#93c5fd'):'#a78bfa'];for(let i=0;i<(big?190:60);i++)SPV.conf.push({x:Math.random()*W,y:-20-Math.random()*H*.7,vx:(Math.random()-.5)*90,vy:130+Math.random()*190,r:Math.random()*6,w:5+Math.random()*7,c:cs[i%4],t:2.6+Math.random()*1.6})}
  SPV.sc=n}
function sportConfetti(){if(SPV.flash>0){ctx.globalAlpha=SPV.flash*(noFlash()?.1:.4);ctx.fillStyle=SPV.fcol;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;SPV.flash-=RT*2.2}
  for(let i=SPV.conf.length-1;i>=0;i--){const q=SPV.conf[i];q.t-=RT;if(q.t<=0||q.y>H+30){SPV.conf.splice(i,1);continue}q.x+=(q.vx+Math.sin(q.t*5+q.r)*50)*RT;q.y+=q.vy*RT;ctx.save();ctx.translate(q.x,q.y);ctx.rotate(q.t*4+q.r);ctx.globalAlpha=Math.min(1,q.t*2);ctx.fillStyle=q.c;ctx.fillRect(-q.w/2,-q.w/4,q.w,q.w/2);ctx.restore()}}
// ---- HUD (screen space) ----
const hudBox=(x,y,w,h,col)=>{ctx.fillStyle='rgba(10,14,32,.82)';ctx.strokeStyle=col;ctx.lineWidth=2;ctx.beginPath();ctx.roundRect?ctx.roundRect(x,y,w,h,12):ctx.rect(x,y,w,h);ctx.fill();ctx.stroke()};
const hudTxt=(s,x,y,f,col,al)=>{ctx.font=f;ctx.textAlign=al||'center';ctx.lineWidth=5;ctx.strokeStyle='#000b';ctx.strokeText(s,x,y);ctx.fillStyle=col;ctx.fillText(s,x,y)};
function sportBanner(t,sub,col,k){const s=1+.5*Math.max(0,1-k*5);ctx.save();ctx.translate(W/2,H/2-95);ctx.scale(s,s);ctx.textBaseline='middle';ctx.shadowColor=col;ctx.shadowBlur=36;ctx.font='900 88px system-ui';ctx.textAlign='center';ctx.lineWidth=10;ctx.strokeStyle='#05060f';ctx.strokeText(t,0,0);ctx.fillStyle=col;ctx.fillText(t,0,0);ctx.shadowBlur=0;ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.strokeText(t,0,0);
  if(sub)hudTxt(sub,0,66,'bold 24px system-ui','#fff');ctx.restore()}
function sportHUD(){ctx.save();ctx.textBaseline='alphabetic';if(SPORT=='race')drawRaceHUD();else if(SPORT=='volley')drawVolleyHUD();else drawSoccerHUD();sportConfetti();abHUD();ctx.restore()}
function drawRaceHUD(){const S=raceState;if(!S)return;const solo1=players.length==1,F=COURSE.fin.x,x0=300,x1=W-300;
  hudBox(W/2-105,8,210,solo1?62:50,'#5ee7ff');ctx.font='900 34px ui-monospace,Consolas,monospace';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText(raceT(solo1&&S.pl[0].ft||S.t),W/2,44);
  if(solo1){ctx.font='bold 13px system-ui';ctx.fillStyle='#fde047';ctx.fillText('PB '+(RPB.best?raceT(RPB.best.t):'--:--.--')+'   SESSION '+(RPB.sess?raceT(RPB.sess):'--:--.--'),W/2,62)}
  const by=solo1?86:74,X=x=>x0+(x1-x0)*pCl(x/F,0,1);ctx.fillStyle='#000a';ctx.fillRect(x0,by-3,x1-x0,6);for(const c of COURSE.cps){ctx.fillStyle='#94a3b8';ctx.fillRect(X(c[0])-1.5,by-7,3,14)}                       // progress bar
  if(solo1&&GH&&GH.p){ctx.globalAlpha=.6;ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(X(GH.p.x),by,6,0,7);ctx.fill();ctx.globalAlpha=1}
  for(const p of players){ctx.fillStyle=p.col;ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(X(p.x),by,8,0,7);ctx.fill();ctx.stroke()}
  if(!solo1)players.forEach((p,i)=>{const x=i%2?W-206:16,y=8+(i>>1)*48;hudBox(x,y,190,42,p.col);ctx.font='bold 14px system-ui';ctx.textAlign='left';ctx.fillStyle=p.col;ctx.fillText(p.name+(p===me&&!(localHumans().length>1)?' ▼ YOU':''),x+10,y+18);
    ctx.font='12px system-ui';ctx.fillStyle=raceSlip(p)?'#7dd3fc':'#cbd5e1';ctx.fillText(raceSlip(p)?'💨 SLIPSTREAM: dodge x2':'Flag '+S.pl[p.id].cp+'/'+(COURSE.cps.length-1)+' · resets '+S.pl[p.id].rs,x+10,y+34);for(let k=0;k<RACE.best;k++)pip(x+172-k*22,y+14,k<(wins[p.id]||0),p.col)});
  else{const r=S.pl[0];hudTxt('🚩 '+r.cp+'/'+(COURSE.cps.length-1)+'   🌀 '+r.rs,20,32,'bold 17px system-ui','#e2e8f0','left');hudTxt(REP.on?'':'R = restart',W-20,32,'bold 15px system-ui','#cbd5e1','right');
    if(r.cp&&S.t-r.ct<110&&state=='play'){const d=GH&&GH.cps[r.cp-1]?r.ct-GH.cps[r.cp-1]:null;hudTxt('CHECKPOINT '+raceT(r.ct)+(d==null?'':'   '+(d<=0?'-':'+')+raceT(Math.abs(d))),W/2,132,'bold 24px system-ui',d==null?'#fff':d<=0?'#4ade80':'#f87171')}}
  if(state=='ko'&&S.w>=0){const p=players[S.w];sportBanner('FINISH!',solo1?raceT(S.pl[0].ft):p.name+' takes round '+rn+'  ·  '+raceT(S.pl[S.w].ft),solo1?'#fde047':p.col,1)}}
function drawVolleyHUD(){const b=volleyBall;if(!b)return;hudBox(W/2-245,8,490,66,'#fde68a');const pre='TEAM 1: [ '+b.score[0]+' ]',suf='[ '+b.score[1]+' ] :TEAM 2';ctx.font='900 24px system-ui';ctx.textAlign='right';ctx.fillStyle='#93c5fd';ctx.fillText(pre,W/2-16,36);ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText('-',W/2,36);ctx.textAlign='left';ctx.fillStyle='#fca5a5';ctx.fillText(suf,W/2+16,36);
  for(let t=0;t<2;t++)for(let k=0;k<VB.max;k++){const n=b.lastHitTeam===t?b.touchCount:0,x=W/2+(t?1:-1)*(74+k*26);ctx.globalAlpha=n>k?1:.55;pip(x,58,n>k,n>=VB.max?'#fde047':TEAMC[t]);ctx.globalAlpha=1}                                      // 3-pip touch meter
  ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.fillStyle='#cbd5e1';ctx.fillText('TOUCHES',W/2,62);hudTxt('First to '+VB.win,W/2,94,'bold 13px system-ui','#fde68a');
  const s=players[b.srv];if(b.ph=='serve'&&state=='play'&&s)hudTxt(s.name+' to serve: J',W/2,150,'bold 24px system-ui',TEAMC[s.team]);
  if(b.ph=='point'||b.ph=='over'){const over=b.ph=='over';sportBanner(over?'TEAM '+(b.win+1)+' WINS!':b.why,over?b.score[0]+' - '+b.score[1]:'Point for Team '+(b.win+1),TEAMC[b.win],over?1:(VB.ptT-b.pt)/60)}}
function drawSoccerHUD(){const b=soccerBall;if(!b)return;const s=Math.ceil(b.t/60),gold=b.half==3,tm=String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
  for(const t of[0,1]){const x=t?W/2+92:W/2-262;hudBox(x,8,170,46,TEAMC[t]);ctx.font='900 25px system-ui';ctx.textAlign='center';ctx.fillStyle=t?'#fca5a5':'#93c5fd';ctx.fillText('[ '+TEAMN[t]+' '+b.score[t]+' ]',x+85,40);
    if(b.pos===t){ctx.fillStyle=TEAMC[t];ctx.beginPath();const px=x+(t?186:-16);ctx.arc(px,31,8+2*Math.sin(fr*.25),0,7);ctx.fill();ctx.font='bold 10px system-ui';ctx.fillStyle='#e2e8f0';ctx.fillText('BALL',px,54)}}                       // possession
  hudBox(W/2-82,8,164,46,gold?'#fde047':'#e2e8f0');ctx.font='900 32px ui-monospace,Consolas,monospace';ctx.textAlign='center';ctx.fillStyle=gold?'#fde047':b.t<600?(fr%30<15?'#f87171':'#fff'):'#fff';ctx.fillText(tm,W/2,42);
  hudTxt(gold?'GOLDEN GOAL':b.half==1?'1st half':'2nd half',W/2,74,'bold 14px system-ui',gold?'#fde047':'#cbd5e1');
  const bx=(lerp(b.px,b.x,alpha)-CAM.x)*CAM.z+W/2,byy=(lerp(b.py,b.y,alpha)-CAM.y)*CAM.z+H/2,m=34;                                                      // OFF-SCREEN ARROW
  if(bx<-10||bx>W+10||byy<-10){const x=pCl(bx,m,W-m),y=pCl(byy,m+62,H-m),a=Math.atan2(byy-y,bx-x),d=Math.round((500-b.y)/10);ctx.save();ctx.translate(x,y);ctx.save();ctx.rotate(a);ctx.fillStyle='#fde047';ctx.shadowColor='#fde047';ctx.shadowBlur=16;ctx.beginPath();ctx.moveTo(24,0);ctx.lineTo(4,-13);ctx.lineTo(4,13);ctx.closePath();ctx.fill();ctx.restore();
    ctx.fillStyle='#f8fafc';ctx.beginPath();ctx.arc(-6*Math.cos(a),-6*Math.sin(a),10,0,7);ctx.fill();if(byy<-10)hudTxt(d+' m',0,34,'bold 13px system-ui','#fde047');ctx.restore()}
  if(b.ph=='goal')sportBanner('GOAL!',TEAMN[b.win]+' scores  ·  '+b.score[0]+' - '+b.score[1],TEAMC[b.win],(SB.goalT-b.pt)/60);
  else if(b.ph=='out')sportBanner(b.ok==2?'CORNER':'GOAL KICK',TEAMN[b.ot]+' ball',TEAMC[b.ot],(130-b.pt)/60);
  else if(b.ph=='half')sportBanner(b.half==3?'GOLDEN GOAL!':'HALF TIME',b.half==3?'Next goal wins':b.score[0]+' - '+b.score[1],b.half==3?'#fde047':'#e2e8f0',(150-b.pt)/60);
  else if(b.ph=='over')sportBanner(TEAMN[b.win]+' WINS!',b.score[0]+' - '+b.score[1],TEAMC[b.win],1)}
const SPKEY={'A/D':()=>keyMove(),'W/Space':()=>key('u'),W:()=>key('u'),S:()=>key('dn'),J:()=>key('a'),K:()=>key('s'),L:()=>key('tg'),Shift:()=>key('dg')};
const sportHint=()=>TCH.on?'':sportHint0().replace(/A\/D|W\/Space|\b(?:Shift|[JKLSW])\b/g,k=>SPKEY[k]());   // the keys of player 1
const sportHint0=()=>SRV>=2?(SPORT=='race'?'A/D run (boxes are vaulted by themselves) · W/Space jump, wall-kick · hold a direction into a panel = wall-run, Jump leaves it · bars: hold a direction, Jump to launch · Shift air-dodge · L ability':SPORT=='volley'?'J bump / set (hold forward = over the net) · K in the air above the net = SPIKE (forward deep, S short) · Shift on the ground = dive · L ability · max 3 touches':'J shot · J in the air = POWER SHOT · J at head height = HEADER · K chip · Shift = slide tackle (Jump vaults it) · run into a rival = shoulder-check (S braces) · air-dodge = intercept · L ability'):SPORT=='race'?'A/D run · W/Space jump, wall-kick · S fast-fall · S+Jump drop · Shift air-dodge · J strike a lever · bars: hold a direction, Jump to launch':
  SPORT=='volley'?'J bump / set (hold forward = over the net) · K in the air above the net = SPIKE (forward deep, S short) · Shift on the ground = dive · max 3 touches':
  'J shot · K 45° chip · J in the air = POWER SHOT (W / S bends it) · Shift = slide tackle · air-dodge = intercept';

/* ===================== SPORTS: lobby cards =====================
   A card is the match renderer itself, zoomed out: same scenery, surface, lines, net, ramps and course pieces as in the match, so it can never show something else.
   The globals the renderer reads are swapped in for the picture and put back afterwards. */
function sportThumb(cv,m,a){const w=480,h=160,g=cv.getContext('2d'),K={SPORT,SRV,SAR,PL,me,players,raceState,volleyBall,soccerBall,bh:SPV.bh,cam:{x:CAM.x,y:CAM.y,z:CAM.z}};cv.width=w;cv.height=h;
  try{sportRules(SRL);sportArena(a);SPORT=m;players=[];me=null;volleyBall=soccerBall=raceState=null;SPV.bh=[];const D=MAPS[m];PL=D.pl.map(q=>q.mv?{...q,x:q.bx,y:q.by}:q);
    let x0,x1,yb;if(m=='soccer'){x0=-215;x1=SB.W+215;yb=655}else if(m=='volley'){x0=VB.L-VB.fz-20;x1=VB.R+VB.fz+20;yb=590}else[x0,x1,yb]=raceView();
    const k=w/(x1-x0),vh=h/k;CAM.x=(x0+x1)/2;CAM.y=yb-vh/2;CAM.z=W/(x1-x0);
    const cc=D.c.split(','),s=g.createLinearGradient(0,0,0,h);s.addColorStop(0,cc[0]);s.addColorStop(1,cc[1]);g.fillStyle=s;g.fillRect(0,0,w,h);g.setTransform(k,0,0,k,-x0*k,h-yb*k);g.lineCap=g.lineJoin='round';
    sportBack2(g,x0-40,x1+40,yb-vh-20,yb+20);
    for(const z of D.lz||[]){const q=g.createLinearGradient(0,z.y,0,z.y+z.h);q.addColorStop(0,'#ffb347');q.addColorStop(.4,'#ff5a1f');q.addColorStop(1,'#7a1200');g.fillStyle=q;g.fillRect(z.x,z.y,z.w,z.h)}
    for(const q of PL){g.fillStyle=D.col;g.fillRect(q.x,q.y,q.w,q.h||16);g.fillStyle=D.top;g.fillRect(q.x,q.y,q.w,4)}
    if(m=='race'){raceDecor(g);raceState={t:0,done:0,cr:[],lv:[],pl:[]};raceWorld(g);for(const q of COURSE.props)if(q.t=='bar')drawLache(g,q)}else if(m=='volley')vbWorld2(g);else sbWorld2(g);
  }finally{({SPORT,me,players,raceState,volleyBall,soccerBall}=K);SPV.bh=K.bh;Object.assign(CAM,K.cam);sportRules(K.SRV);sportArena(K.SAR);PL=K.PL;g.setTransform(1,0,0,1,0,0)}}
function raceView(){                                                          // a course is some 6000 px long: show the stretch with the most different obstacles
  const X=[...PL.filter(q=>q.vault).map(q=>['v',q.x]),...PL.filter(q=>q.cr).map(q=>['c',q.x]),...PL.filter(q=>q.mv).map(q=>['m',q.x]),...PL.filter(q=>q.h>200&&q.w<60).map(q=>['s',q.x]),...COURSE.wr.map(q=>['w',q.x+q.w/2]),...COURSE.props.map(q=>['b',q.x1||q.x])],w=2300;
  let best=-1,bx=-100;for(let x=-100;x<=COURSE.fin.x+200-w;x+=60){const I=X.filter(q=>q[1]>x+90&&q[1]<x+w-160),n=new Set(I.map(q=>q[0])).size*10+I.length;if(n>best){best=n;bx=x}}
  const T=PL.filter(q=>!q.vault&&q.x+q.w>bx&&q.x<bx+w).map(q=>q.y),lo=Math.max(...T),hi=Math.min(...T,...COURSE.wr.filter(q=>q.x+q.w>bx&&q.x<bx+w).map(q=>q.y)),W1=Math.max(w,(lo-hi+190)*3);
  return[bx-(W1-w)/2,bx+(W1+w)/2,lo+80]}

/* ===================== SPORTS: menu hub ===================== */
function sportGo(m,k){if(peer){peer.destroy();peer=null}conn=null;conns=[];host=true;cid=0;solo=0;localMode=1;story.on=0;$('code').textContent='';$('st').textContent='';
  sportMode=m;sportCpu=k=='solo'?2:k=='cpu'?1:0;localN=k=='4p'?4:sportCpu?1:2;toSelect()}
function sportHub(){sportRules(SRL);sportArena(lobbyMap());const on=' on '+(SAR?MAPS[SAR].n:'Standard Arena');$('spb').textContent=RPB.best?'🏅 Personal best'+on+': '+raceT(RPB.best.t):'No finish'+on+' yet: set the first time!';const rg=RPB.rival&&/^PKR1\.\w+\.\w+\.(\w+)/.exec(RPB.rival);$('spg').textContent=rg?'👻 Racing a friend\'s ghost ('+raceT(parseInt(rg[1],36))+(ghostArena(RPB.rival)>=0?' on '+MAPS[ghostArena(RPB.rival)].n:'')+')':RPB.best?'👻 Your best run races beside you':'';$('spx').style.display=RPB.rival?'':'none';$('spm').textContent='';show('sports')}
$('spcard').onclick=sportHub;$('spback').onclick=()=>show('menu');
document.querySelectorAll('#sports [data-sp]').forEach(b=>b.onclick=()=>sportGo(...b.dataset.sp.split('-')));
$('spl').onclick=()=>{const a=ghostArena($('spc').value);sportRules(SRL);sportArena(Math.max(0,a));const g=a>=0&&decodeGhost($('spc').value);if(!g){$('spm').textContent='That is not a ghost code for one of your courses (it starts with PKR1.).';return}
  sportMode='race';const T=ghostCheck($('spc').value.replace(/\s+/g,''));sportMode='';if(!T){$('spm').textContent='These inputs do not reach the finish: code rejected.';return}
  RPB.rival=T.code;$('spc').value='';setMap(a);sportHub();$('spm').textContent='Ghost loaded: '+raceT(T.n)+'. Start a Time Trial to race it.'};
$('spx').onclick=()=>{RPB.rival=null;sportHub()};
function ghostCheck(code){                                                    // menu: verify a pasted code on the course, then put everything back
  const b=mapId,sp=SPORT,st=state,L=lobby.list,m=me,P=players,lm=localMode,c0=cid;SPORT='race';localMode=1;cid=0;sportRules(SRL);setMap('race');let T=null;
  try{T=ghostTrack(code)}finally{SPORT=sp;localMode=lm;cid=c0;players=P;me=m;lobby.list=L;state=st;setMap(b);raceState=null;stageProps=[];LEVERS=[]}
  if(T)GH=T;return T}
addEventListener('keydown',e=>{if(e.key=='Escape'&&$('sports').classList.contains('on'))show('menu');
  else if(e.code=='KeyR'&&!e.repeat&&e.target.tagName!='INPUT'&&SPORT=='race'&&players.length==1&&!REP.on&&(state=='play'||state=='count'))startList(lobby.list)});   // time trial: instant restart

