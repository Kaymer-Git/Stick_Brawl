const KB=o=>Object.assign(decIn(0),o||{});
const withInput=(p,fnK,n,each)=>{const os=sample;sample=q=>q===p?fnK():os(q);try{for(let i=0;i<n;i++){step();if(each)each(i)}}finally{sample=os}};
const frameDraw=n=>{for(let i=0;i<n;i++){DT=RT=1/60;draw()}};
T('hitstopTiers',()=>{setup(0,[{own:cid,cls:'ninja',ctrl:'kb'},{own:cid,cls:'tank',ctrl:'kb'}],'',41);state='play';cnt=0;for(let i=0;i<20;i++)step();
  const a=players[0],t=players[1],r={};const prep=()=>{hs=0;t.inv=0;t.dg=0;t.dgg=0;t.par=0;t.sh=0;t.blk=0;t.hp=t.mhp;t.arm=0;t.sa=0;t.held=null;t.ice=0};
  prep();dealHit(a,t,3,4,-3);r.light=hs;prep();dealHit(a,t,7,6,-4);r.med=hs;prep();dealHit(a,t,12,9,-8);r.heavy=hs;prep();dealHit(a,t,7,6,-4,{mh:1});r.multiHit=hs;
  prep();dealHit(a,t,12,9,-8);r.hjN=t.hjN;r.normalDotVel=+((t.hjx*t.vx+t.hjy*t.vy)).toFixed(6);r.normalLen=+Math.hypot(t.hjx,t.hjy).toFixed(6);
  // freeze holds the sim: positions unchanged while hs counts down; sparks discharge after
  const x0=t.x,y0=t.y;HSQ.length=0;prep();dealHit(a,t,12,9,-8);const q=HSQ.length,hs0=hs;let frozenMoves=0;
  for(let i=0;i<hs0;i++){step();if(t.x!==x0||t.y!==y0)frozenMoves++;DT=RT=1/60;draw()}
  r.queuedSparks=q;r.frozenMoves=frozenMoves;r.hsAfterFreeze=hs;step();DT=RT=1/60;draw();r.sparksAfter=HSQ.length;r.movedAfter=t.x!==x0||t.y!==y0;
  // jitter + rigid attacker during a fresh freeze
  prep();t.x=x0;t.y=y0;a.an=0;step();a.an=a.c.atk.dur||12;step();prep();dealHit(a,t,12,9,-8);const A=anim(t),B=anim(a);DT=RT=1/240;draw();const at0=B.t;r.dmgSquash={sx:+A.sx.toFixed(3),sy:+A.sy.toFixed(3)};
  let x0j=1e9,x1j=-1e9,y0j=1e9,y1j=-1e9;for(let i=0;i<8;i++){DT=RT=1/240;draw();x0j=Math.min(x0j,A.rx);x1j=Math.max(x1j,A.rx);y0j=Math.min(y0j,A.ry);y1j=Math.max(y1j,A.ry)}
  r.jitterSpanPx=+Math.hypot(x1j-x0j,y1j-y0j).toFixed(2);r.attackerClockFrozen=B.t===at0;
  return r});
T('fatalClimax',()=>{setup(0,[{own:cid,cls:'ninja',ctrl:'kb'},{own:cid,cls:'tank',ctrl:'kb'},ai('mage')],'',42);state='play';cnt=0;for(let i=0;i<20;i++)step();
  const a=players[0],t=players[1];t.inv=0;t.dg=0;t.par=0;t.sh=0;t.blk=0;t.hp=4;hs=0;MF=null;CAM.z=1;dealHit(a,t,5,4,-3);
  const r={hs,MF:!!MF,zoom:MF&&MF.z,victimHp:t.hp};let zMax=0,inv=0;for(let i=0;i<70;i++){const t0=MF?MF.t:9;DT=RT=1/60;step();draw();if(t0<CLX.inv)inv++;zMax=Math.max(zMax,CAM.z)}
  r.invertedFrames=inv;r.camZoomPeak=+zMax.toFixed(2);r.camZoomEnd=+CAM.z.toFixed(2);r.mfCleared=!MF||MF.t>1;return r});
T('skid',()=>{const r={};
  const go=(after)=>{setup(0,[{own:cid,cls:'ninja',ctrl:'kb'},{own:cid,cls:'tank',ctrl:'kb'}],'',43);state='play';cnt=0;const p=players[0];for(let i=0;i<30;i++)step();
    withInput(p,()=>KB({r:1}),50);const v0=p.vx;const log=[];let k=0;
    withInput(p,()=>{k++;return KB(after(k))},14,()=>log.push([p.sk|0,p.f,+p.vx.toFixed(2),+(p.vy||0).toFixed(1)]));return{v0:+v0.toFixed(2),log}};
  const a=go(()=>({l:1}));r.runSpeed=a.v0;r.pivotFrame=a.log.findIndex(e=>e[1]==-1);r.skidFrames=a.log.filter(e=>e[0]>0).length;r.log=a.log.slice(0,9).map(e=>e.join('/')).join(' ');
  const j=go(k=>k==3?{l:1,jump:1}:{l:1});r.jumpCancel=j.log.slice(1,5).map(e=>e.join('/')).join(' ');
  const t=go(k=>k==3?{l:1,a:1}:{l:1});r.attackCancel=t.log.slice(1,5).map(e=>e.join('/')).join(' ');
  return r});
T('presentation',()=>{setup(1,[ai('ninja'),ai('tank'),ai('valkyrie'),ai('grappler')],'',44);state='play';cnt=0;
  let maxVol=0,smears=0,ag=0,skids=0,maxAg=0;
  for(let i=0;i<1500&&state!='over';i++){step();for(const p of players)if(p.sk>0)skids++;DT=RT=1/60;draw();
    for(const p of players){const A=p.A;if(!A)continue;maxVol=Math.max(maxVol,Math.abs(A.sx*A.sy-1));if(A.u>=0)smears++;
      let n=0;for(let k=0;k<AG.max;k++)if(A.ag.t[k]>0)n++;maxAg=Math.max(maxAg,n);ag+=n}}
  const C=players[0].A.chB,segs=[];for(let i=1;i<C.n;i++)segs.push(+Math.hypot(C.x[i]-C.x[i-1],C.y[i]-C.y[i-1]).toFixed(2));
  return {maxVolumeError:+maxVol.toExponential(2),attackFrames:smears,afterimageSum:ag,afterimageMaxLive:maxAg,poolSize:players[0].A.ag.x.length,skidFrames:skids,clothNodes:C.n,clothSegs:segs.join(',')}});
T('juiceDeterminism',()=>{const res={};for(const map of [0,4]){const h=[];let sk=0;
  for(let k=0;k<2;k++){setup(map,[ai('ninja'),ai('tank'),ai('valkyrie'),ai('pyro')],'',1300+map);const a=[];
    run(4000,i=>{for(const p of players)if(p.sk>0)sk++;if(i%500==499)a.push(hashState(snap()))});h.push(a.join(','))}
  res['map'+map]={same:h[0]===h[1],skidFrames:sk/2}}return res});
T('juiceReplayGate',()=>{const was=REP.on;REP.on=1;REP.R={pd:1,cz:1};const a=juiceOn();REP.R={pd:1,cz:1,jx:1};const b=juiceOn();REP.on=was;REP.R=null;return {oldReplay:a,newReplay:b,live:juiceOn()}});
