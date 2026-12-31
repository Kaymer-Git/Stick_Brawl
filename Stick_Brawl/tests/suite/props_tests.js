
const kb=c=>({own:cid,cls:c,ctrl:'kb'}),play0=()=>{state='play';cnt=0;fm=0},brl=()=>stageProps.filter(q=>q.k=='barrel'),pen=()=>stageProps.find(q=>q.k=='pendulum'),bars=()=>stageProps.filter(q=>q.k=='bar');
const clean=p=>{p.inv=p.dg=p.dgg=p.par=p.sh=p.blk=p.stun=0;p.hp=p.mhp};
T('P_barrelStrike',()=>{setup(0,[kb('ninja'),kb('tank')],'',1);play0();const b=brl()[0],p=players[0],r={n:stageProps.length,rest:[b.x,b.y]};for(let i=0;i<20;i++)step();r.atRest=[b.x,b.y,b.g];
  p.x=b.x-45;p.y=500;p.f=1;fire(p,0);let n=0;while(b.hp==20&&n++<10)step();r.hp=b.hp;r.v=[b.vx,b.vy];r.expect=[5*6/8,5*-5/8];for(let i=0;i<200;i++)step();r.after=[+b.x.toFixed(1),b.y,b.vx,b.hp];r.rolled=b.rot!==0;
  const q={id:'t',o:0,x:b.x-60,y:b.y,vx:12,vy:0,dmg:6,kx:5,ky:-3,big:0,chi:0,spl:0,life:20,own:1};projs.push(q);for(let i=0;i<6;i++)step();r.arrowHp=b.hp;r.arrowGone=projs.length==0;return r});
T('P_ride',()=>{setup(0,[kb('ninja'),kb('tank')],'',2);play0();const b=brl()[0],p=players[0];p.x=b.x;p.y=b.y-60;p.vy=0;for(let i=0;i<30;i++)step();const r={on:p.gb===b.id,g:p.g,feet:p.y,top:b.y-PROP.r};
  b.vx=5;const d0=p.x-b.x;for(let i=0;i<15;i++)step();r.offsetDrift=+(p.x-b.x-d0).toFixed(3);r.moved=+(b.x-440).toFixed(1);r.still=p.gb===b.id;return r});
T('P_carryThrow',()=>{setup(0,[kb('ninja'),kb('tank')],'',3);play0();const b=brl()[0],p=players[0],t=players[1],r={};for(let i=0;i<10;i++)step();p.x=b.x-40;p.y=500;p.f=1;p.cd1=0;t.x=b.x+190;t.y=500;clean(t);
  let k={dn:1,a:1};withInput(p,()=>KB(k),1);r.lifted=p.carry===b.id&&b.car===0;k={};withInput(p,()=>KB(k),20);r.pos=[b.x-p.x,b.y-p.y];DT=RT=1/60;draw();
  const hp=t.hp;k={a:1};withInput(p,()=>KB(k),1);r.thrown=p.carry===0;r.v=[b.vx,b.vy];k={};let n=0;while(t.hp===hp&&n<40){withInput(p,()=>KB(k),1);n++}r.hitAfter=n;r.dmg=hp-t.hp;r.barrelHp=b.hp;r.fuse=b.ignited;
  let m=0;while(b.active&&m<300){step();m++}r.explodedAfter=m;return r});
T('P_dropOnHit',()=>{setup(0,[kb('ninja'),kb('tank')],'',3);play0();const b=brl()[0],p=players[0];propLift(p,b);step();clean(p);dealHit(players[1],p,5,4,-3);for(let i=0;i<10;i++)step();return{carry:p.carry,car:b.car,by:b.by}});
T('P_detonate',()=>{setup(0,[kb('ninja'),kb('tank')],'',4);play0();const[b,c]=brl(),p=players[0],t=players[1];b.x=500;c.x=590;p.x=440;t.x=900;p.y=500;step();DT=RT=1/60;draw();clean(p);const hp=p.hp;hs=0;b.hp=0;b.by=1;step();
  const r={active:b.active,hs,dmg:hp-p.hp,v:[+p.vx.toFixed(1),+p.vy.toFixed(1)],farUnhurt:t.hp===t.mhp,chain:[c.ignited,c.vx,c.vy]};let n=0;while(c.active&&n<80){step();n++}r.chainBoom=n;DT=RT=1/60;draw();r.fx=PFX.filter(e=>e.k=='boom').length;
  for(let i=0;i<930;i++){hs=0;step()}r.respawned=b.active;return r});
T('P_wallBoom',()=>{const go=v=>{setup(1,[kb('ninja'),kb('tank')],'',5);play0();const b=brl()[0];b.x=440;b.y=520;b.vx=v;b.vy=0;b.g=0;let n=0;while(b.active&&n<25&&b.vx>0){step();n++}step();return[b.active,b.vx]};return{fast:go(20),slow:go(12)}});
T('P_pendulum',()=>{setup(0,[kb('ninja'),kb('tank')],'',6);play0();const q=pen(),t=players[1],r={};q.angle=0;q.angularVelocity=0;propHit(q,12,13,-7,0);r.dw=q.angularVelocity;r.expect=12/(150*2.5);q.angularVelocity=0;
  let mx=0;q.angle=.6;for(let i=0;i<400;i++){step();mx=Math.max(mx,Math.abs(q.angularVelocity))}r.idleMax=+mx.toFixed(4);r.idleHaz=mx>PROP.haz;
  q.angle=-.5;q.angularVelocity=.05;propHit(q,12,13,-7,0);clean(t);t.x=610;t.y=280;t.hp=t.mhp;let n=0;while(t.hp===t.mhp&&n<120){t.x=610;t.y=280;t.vx=t.vy=0;step();n++}r.hit=t.mhp-t.hp;r.v=[+t.vx.toFixed(1),+t.vy.toFixed(1)];
  let e=0;q.angularVelocity=1;for(let i=0;i<50;i++)propHit(q,30,9,0,0);for(let i=0;i<300;i++){hs=0;step();e=Math.max(e,Math.abs(q.angle))}r.maxAngle=+e.toFixed(2);
  let er=0;for(let x=-9;x<9;x+=.013)er=Math.max(er,Math.abs(pSin(x)-Math.sin(x)));r.sinErr=er;return r});
T('P_trapeze',()=>{setup(1,[kb('ninja'),kb('tank')],'',7);play0();const b=bars()[0],p=players[0],r={};clean(p);p.x=140;p.y=b.y1+20;p.vy=1;p.vx=3;p.g=0;let k={r:1},n=0;while(!p.swinging&&n<40){withInput(p,()=>KB(k),1);n++}
  r.grab=p.swinging===b.id&&b.occupiedBy===0;r.after=n;let peak=[];for(let j=0;j<6;j++){let m=0;withInput(p,()=>KB({r:1}),30,()=>m=Math.max(m,Math.abs(b.av)));peak.push(+m.toFixed(3))}r.peaks=peak;
  n=0;while(!(b.av>.1&&Math.abs(b.ang)<.5)&&n<100){withInput(p,()=>KB({r:1}),1);n++}DT=RT=1/60;draw();const v=[p.vx,p.vy];withInput(p,()=>KB({r:1,jump:1}),1);r.tangent=v;r.launch=[p.vx,p.vy];r.ratio=+(p.vx/v[0]).toFixed(2);r.free=b.occupiedBy===null&&!p.swinging;
  p.x=140;p.y=b.y1+20;p.vy=1;p.brc=0;p.vx=0;p.wk=0;withInput(p,()=>KB({dn:1}),25);r.downPasses=!p.swinging;
  p.x=140;p.y=b.y1+20;p.vy=1;p.brc=0;p.ff=0;n=0;while(!p.swinging&&n++<40)withInput(p,()=>KB(),1);clean(p);dealHit(players[1],p,5,4,-3);for(let i=0;i<8;i++)step();r.hitFrees=!p.swinging&&b.occupiedBy===null;return r});
const stir=(i,ev)=>{const B=brl();if(i%190==60&&B.length){const b=B[(i/190|0)%B.length];if(b.active){propHit(b,7,i%380<190?13:-13,-7,i%players.length);ev.n++}}
  if(i%260==100&&pen()){propHit(pen(),14,i%520<260?9:-9,0,i%players.length);ev.n++}
  if(i%310==200&&B[0]&&B[0].active){const p=players.find(q=>q.alive&&!q.carry&&!q.swinging&&!q.stun&&!q.us);if(p&&B[0].car<0){propLift(p,B[0]);ev.n++}}
  if(i%170==30&&bars().length){const b=bars()[(i/170|0)%2],p=players[(i/170|0)%players.length];if(p.alive&&!p.swinging&&!p.stun&&!p.us&&!p.held){p.x=(b.x1+b.x2)/2;p.y=b.y1+30;p.vy=1;p.g=0;ev.n++}}};
const seen=S=>{for(const q of stageProps){if(q.k=='barrel'&&!q.active)S.boom++;if(q.car>=0)S.carry++;if(q.hazardActive)S.haz++;if(q.occupiedBy!=null)S.swing++}for(const p of players)if(p.gb)S.ride++};
T('P_determinism',()=>{const res={};for(let map=0;map<6;map++){const h=[],S={boom:0,carry:0,haz:0,swing:0,ride:0};for(let k=0;k<2;k++){const ev={n:0};setup(map,[ai('ninja'),ai('tank'),ai('ranger'),ai('grappler')],'',500+map);const a=[];
  run(4000,i=>{stir(i,ev);seen(S);if(i%100==99)a.push(hashState(snap()))});h.push(a.join())}res['map'+map]={same:h[0]===h[1],...S}}return res});
T('P_rollback',()=>{const res={};for(let map=0;map<6;map++){setup(map,[ai('ninja'),ai('tank'),ai('mage'),ai('grappler')],'',700+map);NET.on=1;let mism=0,rb=0,bad='';const ev={n:0},S={boom:0,carry:0,haz:0,swing:0,ride:0};
  for(let i=0;i<3000&&state!='over';i++){saveSnap(TK+1);step();seen(S);if(i>40&&i%17==0){const s1=snap(),a=JSON.stringify(s1,(k,v)=>k=='A'?undefined:v),h1=hashState(s1);rollback(TK-13);rb++;const s2=snap();
      if(h1!==hashState(s2)||a!==JSON.stringify(s2,(k,v)=>k=='A'?undefined:v)){mism++;if(!bad)for(const k in s1)if(JSON.stringify(s1[k])!==JSON.stringify(s2[k])){bad=k;break}}
      stir(((i/17)|0)*10,ev)}
    }res['map'+map]={rb,mism,bad,desync:NET.desync,ev:ev.n,...S};netReset()}return res});
// Two peers: A gets every input in time, B gets the remote fighters' inputs 12 ticks late, mispredicts and rolls back.
T('P_twoPeers',()=>{const res={};for(let map=0;map<6;map++){const N=2600,L=['ninja','grappler','ranger','valkyrie'];let z=99+map;const rn2=()=>{z=(z*1103515245+12345)&0x7fffffff;return z/0x7fffffff};
  const inp=[0,1,2,3].map(()=>{const a=[0];let c=0;for(let t=1;t<=N+40;t++){if(t%7==0||rn2()<.1){c=0;const r=rn2();if(r<.4)c|=1;else if(r<.8)c|=2;if(rn2()<.25)c|=8;if(rn2()<.4)c|=16;if(rn2()<.1)c|=32;if(rn2()<.3)c|=4}let b=c;if((c&4)&&rn2()<.15)b|=128;if(rn2()<.01)b|=256;a.push(b)}return a});
  const go=lag=>{setup(map,L.map(kb),'',1234+map);play0();NET.on=1;NET.loc=lag?[0]:[];NET.rem=lag?[1,2,3]:[];for(let i=0;i<4;i++){NET.inp[i]=[];NET.used[i]=[];NET.conf[i]=0;NET.last[i]=0}
    const H={},S={boom:0,carry:0,haz:0,swing:0,ride:0};let rbs=0;
    for(let t=1;t<=N&&state!='over';t++){for(let i=0;i<4;i++){if(!lag||i==0)NET.inp[i][t]=inp[i][t];else if(t>lag)netRecv({i,f:t-lag,k:inp[i][t-lag]})}
      if(NET.rb!=null){const f=NET.rb;NET.rb=null;rollback(f);rbs++}saveSnap(t);step();seen(S);
      if(lag){if(t>lag&&t%50==0){for(let i=1;i<4;i++)for(let u=t-lag+1;u<=t;u++)netRecv({i,f:u,k:inp[i][u]});if(NET.rb!=null){const f=NET.rb;NET.rb=null;rollback(f);rbs++}H[t]=hashState(snap())}}
      else if(t%50==0)H[t]=hashState(snap())}
    const d=NET.desync;netReset();return{H,S,rbs,d}};
  const A=go(0),B=go(12);let n=0,bad=0,first=null;for(const t in A.H)if(B.H[t]!=null){n++;if(A.H[t]!==B.H[t]){bad++;if(first==null)first=+t}}
  res['map'+map]={compared:n,differ:bad,first,rollbacks:B.rbs,desync:B.d,...A.S}}return res});
T('P_replayRoundTrip',()=>{setup(0,[kb('ninja'),kb('tank')],'',4321);const os=sample;let z=7;const rn2=()=>{z=(z*1103515245+12345)&0x7fffffff;return z/0x7fffffff},c={};sample=p=>{if(TK%9==0||c[p.id]==null)c[p.id]=rn2()*64|0;const b=decIn(c[p.id]);b.jump=b.u&&rn2()<.2?1:0;return b};
  const rows=[];for(let i=0;i<1500&&state!='over';i++){step();if(TK%100==0)rows.push(hashState(snap()))}sample=os;const code=encodeReplay(),R=decodeReplay(code);REC.on=0;playReplay(R,'menu');const r2=[];for(let i=0;i<1500&&state!='over'&&r2.length<rows.length;i++){step();if(TK%100==0)r2.push(hashState(snap()))}
  const out={flag:R.sp,props:stageProps.length,rows:rows.length,same:rows.join()===r2.join()};stopReplay(1);out.cleared=stageProps.length;return out});
T('P_gates',()=>{const r={};story.on=1;r.story=propsOn();story.on=0;REP.on=1;REP.R={pd:1,cz:1,jx:1};r.oldReplay=propsOn();REP.R=null;REP.on=0;r.live=propsOn();return r});
T('P_modes',()=>{const r={};for(const m of['tg','ch']){setup(1,[ai('ninja'),ai('tank'),ai('mage'),ai('shadow')],m,61);const ev={n:0};run(3500,i=>{stir(i,ev);if(i%50==0){DT=RT=1/60;draw()}});r[m]=state;
    r[m+'links']=stageProps.every(q=>!(q.car>=0)||players[q.car].carry===q.id)&&players.every(p=>!p.swinging||propById(p.swinging).occupiedBy===p.id)}return r});
T('P_custom',()=>{const it=[{t:'s',x:100,y:500,w:900,h:50},{t:'b',x:300,y:500,w:40,h:0},{t:'p',x:500,y:100,w:40,h:200},{t:'h',x:700,y:250,w:100,h:0}],code=encodeMap(it),d=decodeMap(code),old=MAPS[CUST];const ok=installMap(d,code);
  setup(CUST,[ai('ninja'),ai('tank')],'',5);run(300);DT=RT=1/60;draw();ARCH.items=d;archDraw();const r={code,ok,props:stageProps.map(q=>q.k+':'+(q.x1||q.anchorX||q.hx)).join()};setMap(0);if(old)MAPS[CUST]=old;else delete MAPS[CUST];ARCH.items=[];return r});
T('P_perf',()=>{setup(0,[ai('ninja'),ai('tank'),ai('mage'),ai('monk')],'',9);let t=performance.now();for(let i=0;i<300;i++)step();const st=performance.now()-t;t=performance.now();for(let i=0;i<20000;i++)stagePropsTick();return{stepMs:+(st/300).toFixed(3),propsTickMs:+((performance.now()-t)/20000).toFixed(4)}});
