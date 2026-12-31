/* ===================== 👹 BOSSES (Arcade finale, every 5th Survival fight, end of each Expedition act) =====================
   A boss is a big CPU fighter with p.bos = {k, ph 1-3, st, t, n, a, x}. It never uses normal attacks: every blow is announced by a red zone (entity 'zone')
   that fills up while you have time to leave it, or by a charge-up pose for its projectiles. After each pattern it is OPEN: it rests and takes 30 % more damage.
   At 2/3 and 1/3 health it roars, pushes you away and becomes faster. It has super armour and comes back when knocked off the stage. */
const BOSS={
 colossus:{cls:'tank',n:'COLOSSUS',col:'#c2410c',sz:1.9,spd:.75,p:['slam','rain','charge'],hi:['rain']},
 tempest:{cls:'valkyrie',n:'TEMPEST',col:'#0ea5e9',sz:1.55,spd:.8,p:['march','beam','dive'],hi:['march','dive']},
 umbra:{cls:'shadow',n:'UMBRA',col:'#7e22ce',sz:1.6,spd:.75,p:['blink','orbs','lanes'],hi:['lanes','orbs']}};
const BOSS_OPEN=[0,95,80,66],BOSS_WARN=[0,1,.88,.77],bossOn=()=>players.some(p=>p.bos);
function bossEntry(k,hp,dmgx){const B=BOSS[k];return{own:0,cls:B.cls,ctrl:'ai',boss:1,name:B.n,hp:Math.round(hp),spd:B.spd,col:B.col,o:{sz:B.sz,aura:1,sa:1,kbx:1,dmgx:dmgx||1,bos:{k,ph:1,st:'walk',t:0,n:0,a:'',x:0,last:''}}}}
function addZone(p,z){addEnt({k:'zone',o:p.id,own:1,a:6,kx:10,ky:-9,hit:{},...z})}
function bossThink(p){                                                        // aiInput(): moves the boss and runs its patterns. Returns the walking input
  const K={...ZERO},B=p.bos,D=BOSS[B.k],t=near(p),w=BOSS_WARN[B.ph];if(!t||state!='play')return K;B.t++;
  const want=p.hp<p.mhp/3?3:p.hp<p.mhp*2/3?2:1,s=PL[gIdx(p)],fw=Math.sign(t.x-p.x)||p.f;
  if(want>B.ph&&B.st!='act'){B.ph=want;B.st='roar';B.t=0;p.inv=70;p.an=20;p.k=2;p.dmgx*=1.08;shake=16;snd('ult');fx.push({x:p.x,y:p.y-60,r:260,t:22});num(p.x,p.y-90*p.sz,'PHASE '+B.ph,'#f87171',1);
    for(const q of enemies(p))if(Math.abs(q.x-p.x)<260&&Math.abs(q.y-p.y)<200){q.vx=(Math.sign(q.x-p.x)||1)*13;q.vy=-7;q.g=0}return K}
  if(B.st=='roar'){if(B.t>70){B.st='walk';B.t=0}return K}
  if(B.st=='open'){if(B.t>BOSS_OPEN[B.ph]){B.st='walk';B.t=0}return K}
  if(B.st=='walk'){p.f=fw;if(Math.abs(t.x-p.x)>130&&sup(p.x+fw*(p.c.spd+22),p.y,0)){if(fw>0)K.r=1;else K.l=1}
    if(B.t>(46-B.ph*8)&&p.g){const L=(t.y<p.y-130?D.hi:D.p).filter(a=>a!==B.last),P=L.length?L:D.p;B.a=B.last=P[rnd()*P.length|0];B.st='act';B.t=B.n=0;B.x=t.x}return K}
  bossAct(p,B,t,w,s,fw);return K}
const bossEnd=(B,n,again)=>{if(B.t>=n){if(B.n<(again|0))B.n++;else B.st='open';B.t=0}};              // again = how often the pattern repeats before the boss rests
const bossFloor=(x,y)=>{const s=PL.filter(q=>!q.gone&&x>q.x+5&&x<q.x+q.w-5&&q.y>=y-6).sort((a,b)=>a.y-b.y)[0];return s?s.y:null};
function bossPose(p,n){p.an=12+n;p.k=1;p.mv='sd';snd('sp',p.kc)}
function bossAct(p,B,t,w,s,fw){const T=n=>Math.round(n*w),fy=p.y,X=MX();
  switch(B.a){
  case'slam':{const n=T(48);if(B.t==1){p.f=fw;bossPose(p,n);addZone(p,{x:p.x,y:fy-90,w:290+B.ph*30,h:96,n,dmg:17,kx:12,ky:-13})}                       // shockwave around it, later with rock waves
    if(B.t==n&&B.ph>1)for(const d of[-1,1])addEnt({k:'wave',o:p.id,own:1,dir:d,x:p.x+d*80,y:fy,pi:p.gi,v:6+B.ph,h:46,dmg:9,kx:7,ky:-9,hit:{},life:70,rock:1},1);
    bossEnd(B,n+14);break}
  case'rain':{const c=3+B.ph,g=T(13),n=T(50);if(B.t==1)bossPose(p,n);if(B.t%g==1&&B.t<=g*(c-1)+1){const i=(B.t-1)/g|0;addZone(p,{x:i%2?t.x+(rnd()-.5)*260:t.x,y:-400,w:78,h:H+460,n,dmg:13,kx:5,ky:-11,st:'rock'})}
    bossEnd(B,g*(c-1)+n+10);break}
  case'charge':{const n=T(42);if(B.t==1){p.f=fw;bossPose(p,n);const e=fw>0?Math.min(p.x+540,s.x+s.w-20):Math.max(p.x-540,s.x+20);B.x=e;addZone(p,{x:(p.x+e)/2,y:fy-112,w:Math.max(80,Math.abs(e-p.x)),h:116,n,a:0,dmg:0})}
    if(B.t==n){p.dash=26;p.dsp=21;p.atk={d:{dmg:18,kx:15,ky:-10,w:86,h:100,off:22,dur:26},t:26,h:{},k:1}}
    if(B.t>n&&p.dash>0&&(p.f>0?p.x>B.x-24:p.x<B.x+24)){p.dash=0;p.vx=0;p.atk=null}bossEnd(B,n+30);break}
  case'march':{const c=6+B.ph,g=T(9);if(B.t==1)bossPose(p,T(34));if(B.t%g==1&&B.t<=g*(c-1)+1){const i=(B.t-1)/g|0,d=B.x<p.x?-1:1;addZone(p,{x:p.x+d*(90+i*125),y:-400,w:66,h:H+460,n:T(38),dmg:12,kx:5,ky:-12,st:'bolt'})}
    if(B.ph==3&&B.t==g*c+20){for(let i=0;i<3;i++)addZone(p,{x:t.x+(i-1)*190,y:-400,w:66,h:H+460,n:T(44),dmg:12,kx:5,ky:-12,st:'bolt'})}
    bossEnd(B,g*(c-1)+T(38)+(B.ph==3?T(44)+20:10));break}
  case'beam':{const n=T(50),c=B.ph,g=T(36);if(B.t==1){p.f=fw;bossPose(p,n)}if(B.t%g==1&&B.t<=g*(c-1)+1)addZone(p,{x:W/2,y:fy-38,w:X[1]-X[0]+400,h:42,n,dmg:13,kx:6,ky:-11,st:'beam'});   // along the floor: jump it
    bossEnd(B,g*(c-1)+n+12);break}
  case'dive':{const n=T(44);if(B.t==1){B.x=t.x;B.y=bossFloor(t.x,t.y);if(B.y==null){B.x=Math.max(s.x+40,Math.min(s.x+s.w-40,t.x));B.y=s.y}p.vy=-19;p.g=0;p.an=12+n;p.k=1;p.mv='su';addZone(p,{x:B.x,y:B.y-100,w:190,h:104,n,dmg:17,kx:11,ky:-13})}
    if(B.t==n-3){p.x=B.x;p.y=B.y-70;p.vy=17;p.vx=0;agClear(p.A)}if(B.t==n)shake=12;bossEnd(B,n+16,B.ph>1?1:0);break}
  case'blink':{const n=T(38);if(B.t==1){fx.push({x:p.x,y:p.y-50,r:70,t:14});const x=t.x-t.f*85;if(sup(x,t.y,60)&&t.g){p.x=x;p.y=t.y;p.vy=0}p.f=Math.sign(t.x-p.x)||p.f;fx.push({x:p.x,y:p.y-50,r:70,t:14});snd('dodge');bossPose(p,n);
      addZone(p,{x:p.x,y:p.y-130,w:230,h:150,n,dmg:15,kx:11,ky:-10})}bossEnd(B,n+10,B.ph-1);break}
  case'orbs':{const n=T(36);if(B.t==1)bossPose(p,n);for(let r=0;r<B.ph;r++)if(B.t==n+r*26){const c=8+B.ph;snd('sp',p.kc);for(let i=0;i<c;i++){const a=(i+(r%2)*.5)/c*6.283185307179586,vx=qz(pCos(a)*4.6),vy=qz(pSin(a)*4.6);
      projs.push({id:nid('_'),o:p.id,x:p.x,y:p.y-62,vx,vy,dmg:8,kx:6,ky:-6,big:1,chi:1,spl:0,fl:0,lt:0,g:0,life:130,own:1})}}bossEnd(B,n+B.ph*26);break}
  case'lanes':{const n=T(56),g=170;if(B.t==1||B.ph>1&&B.t==T(46)){if(B.t==1){bossPose(p,n);B.x=t.x}const o=B.t==1?0:g/2;                                  // every second lane is safe, then they swap
      for(let i=-5;i<=5;i++){const x=B.x+o+i*g;if(x>X[0]-60&&x<X[1]+60)addZone(p,{x,y:-400,w:88,h:H+460,n,dmg:13,kx:4,ky:-11,st:'void'})}}bossEnd(B,n+(B.ph>1?T(46):0)+12);break}
  default:B.st='open';B.t=0}}
function zoneTick(e,o){                                                       // updEnt()
  if(e.tk==e.n&&e.dmg){shake=Math.max(shake,8);snd('hit',1)}
  if(e.dmg&&e.own&&o&&o.alive&&state=='play'&&e.tk>=e.n&&e.tk<e.n+e.a)for(const t of enemies(o))
    if(!e.hit[t.id]&&Math.abs(t.x-e.x)<e.w/2+8&&t.y>e.y&&t.y-74<e.y+e.h){e.hit[t.id]=1;dealHit(o,t,e.dmg,(Math.sign(t.x-e.x)||1)*e.kx,e.ky)}
  if(e.tk>=e.n+e.a+8||!o||!o.alive)e.dead=1}
function bossBack(p){const s=MAPS[mapId].sp[p.id]||MAPS[mapId].sp[0];p.hp-=12;if(p.hp<=0)return false;p.x=s[0];p.y=s[1]-200;p.vx=0;p.vy=2;p.dash=0;p.atk=null;p.inv=30;p.bos.st='open';p.bos.t=0;num(p.x,p.y-40,'IT CLIMBS BACK','#f87171',1);return true}
const ZCOL={rock:'#fb923c',bolt:'#38bdf8',beam:'#38bdf8',void:'#c084fc'};
function zoneDraw(e){const k=Math.min(1,e.tk/e.n),x=e.x-e.w/2,hot=e.tk>=e.n,col=ZCOL[e.st]||'#ef4444';ctx.save();ctx.fillStyle='#ef4444';ctx.strokeStyle='#fecaca';ctx.lineWidth=2;
  if(!hot){ctx.globalAlpha=.13;ctx.fillRect(x,e.y,e.w,e.h);ctx.globalAlpha=.3;if(e.h>e.w*2)ctx.fillRect(e.x-e.w/2*k,e.y,e.w*k,e.h);else ctx.fillRect(x,e.y+e.h*(1-k),e.w,e.h*k);ctx.globalAlpha=.55+.4*k;ctx.setLineDash([10,7]);ctx.strokeRect(x,e.y,e.w,e.h)}
  else if(e.dmg){const f=1-(e.tk-e.n)/(e.a+8);ctx.globalAlpha=Math.max(0,f)*(noFlash()?.45:.85);ctx.fillStyle=col;ctx.shadowColor=col;ctx.shadowBlur=24;ctx.fillRect(x,e.y,e.w,e.h);ctx.globalAlpha*=.7;ctx.fillStyle='#fff';ctx.fillRect(e.h>e.w*2?e.x-e.w*.16:x,e.h>e.w*2?e.y:e.y+e.h*.4,e.h>e.w*2?e.w*.32:e.w,e.h>e.w*2?e.h:e.h*.25)}
  ctx.restore()}
function bossHud(){const p=players.find(q=>q.bos);if(!p||state=='menu')return;const B=p.bos,w=520,x=W/2-w/2,y=100,r=Math.max(0,p.hp/p.mhp);ctx.save();
  ctx.fillStyle='rgba(12,16,36,.85)';ctx.fillRect(x-4,y-4,w+8,22);ctx.fillStyle=B.st=='open'?'#fde047':p.col;ctx.fillRect(x,y,w*r,14);ctx.fillStyle='#fff';for(const k of[1/3,2/3])ctx.fillRect(x+w*k-1,y-4,2,22);
  ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#000';const s=B.st=='open'?p.name+' · OPEN, STRIKE NOW':p.name+' · PHASE '+B.ph;ctx.strokeText(s,W/2,y+12);ctx.fillText(s,W/2,y+12);ctx.restore()}
