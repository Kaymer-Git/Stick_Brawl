// The page side of the test suite: error capture (head) + the tests (test), added to the built game by tests/run.js.
const fs=require('fs'),path=require('path');
const head=`<script>window.__E=[];addEventListener('error',e=>__E.push('ERR '+(e.message||e)+' @'+(e.lineno||'')+' '+(e.error&&e.error.stack)));
addEventListener('unhandledrejection',e=>__E.push('REJ '+e.reason));
const __ce=console.error;console.error=function(...a){__E.push('CE '+a.map(String).join(' '));__ce.apply(console,a)};
const __cw=console.warn;console.warn=function(...a){__E.push('CW '+a.map(String).join(' '));__cw.apply(console,a)};</script>`;
const suites=['juice','props','bio','sports','trophy','art','pov','smooth','modes','combat'],JUICE=suites.map(n=>fs.readFileSync(path.join(__dirname,'suite',n+'_tests.js'),'utf8')).join('\n');
const test=`<script>
(function(){const R={};const times={},HS=s=>{let h=0;for(const c of s)h=h*31+c.charCodeAt(0)>>>0;return h};const T=(name,fn)=>{if(__only&&!__only.test(name))return;if((__plan[name]??HS(name)%__n)!==__shard)return;const t1=performance.now();try{R[name]=fn();times[name]=Math.round(performance.now()-t1)}catch(e){R[name]='THREW '+e.message+' '+(e.stack||'').split('\\n')[1]}
  if(POV.isOpen())try{POV.dbg().shut();POV.close()}catch(e){}};   // an open duel keeps its own loop: headless Chrome would never finish
const ai=c=>({own:cid,cls:c,ctrl:'ai'});
const run=(n,onStep)=>{let pads=0;for(let i=0;i<n;i++){step();for(const p of players)if(p.pdc===PAD.cd)pads++;if(onStep)onStep(i);if(state=='over')break}return pads};
const setup=(map,list,mode,seed)=>{host=true;cid=0;localMode=1;solo=0;story.on=0;chaseMode=mode=='ch';tagMode=mode=='tg';teamMode=false;setMap(map);startList(list,seed,{lw:-1,su:-1,sn:0})};
try{ini()}catch(e){}
T('audio',()=>{const n=['chtick','chsiren','chtag','kaboom','tagin','assist','pad','pass','bomb'];
  for(const s of n){snd(s,10);snd(s,1);snd(s,'ko')}return 'AC='+(!!AC)+' state='+(AC&&AC.state)});
T('padLaunch',()=>{setup(1,[{own:cid,cls:'ninja',ctrl:'kb'},ai('tank')],'',111);state='play';cnt=0;
  const p=players[0];p.x=-190;p.y=470;p.vy=1;p.vx=0;p.g=0;p.dr=0;let n=0;while(!(p.pdc>0)&&n<30){step();n++}
  const r={steps:n,vy:+p.vy.toFixed(3),pdc:p.pdc,pdi:p.pdi,vx:p.vx,expectVy:-(Math.sqrt(2*.6*330)-.6).toFixed(3)};
  const p2=players[1];p2.x=1392;p2.y=470;p2.vy=1;p2.vx=0;p2.g=0;p2.dr=0;n=0;while(!(p2.pdc>0)&&n<30){step();n++}r.tankVy=+p2.vy.toFixed(3);r.tankVx=p2.vx;r.tankExpect=-(Math.sqrt(2*.72*330)-.72).toFixed(3);
  draw();return r});
T('foundryPad',()=>{setup(4,[{own:cid,cls:'monk',ctrl:'kb'},ai('ranger')],'',5);state='play';cnt=0;
  const p=players[0];p.x=-260;p.y=470;p.vy=1;p.g=0;p.dr=0;let top=1e9,landed=null;
  for(let i=0;i<90;i++){step();top=Math.min(top,p.y);if(i>5&&p.g&&landed==null)landed={x:Math.round(p.x),y:Math.round(p.y),gi:p.gi}}
  draw();return {apexY:Math.round(top),landed}});
T('determinism',()=>{const res={};for(const map of [1,4]){const h=[];let pads=0;
  for(let k=0;k<2;k++){setup(map,[ai('ninja'),ai('tank'),ai('valkyrie'),ai('grappler')],'',4242+map);const a=[];
    const P=MAPS[map].pads;pads=run(4000,i=>{if(i%500==499)a.push(hashState(snap()));
      if(i%240==0){const d=P[(i/240|0)%2],s=PL[d.pi],q=players[(i/240|0)%4];if(q.alive&&!q.held){q.x=s.x+d.o+d.w/2;q.y=s.y-40;q.vy=2;q.dr=0}}});
h.push(a.join(','))}
  res['map'+map]={same:h[0]===h[1],padLaunches:pads}}draw();return res});
T('chaser',()=>{setup(1,[ai('ninja'),ai('mage'),ai('monk')],'ch',77);state='play';cnt=0;CH.t=700;let ticks=0;while(!CH.done&&ticks<1000){step();ticks++}
  draw();let k=0;while(state!='over'&&k<400){step();k++;if(k%50==0)draw()}return {done:CH.done,ticks,state}});
T('chaserDeterminism',()=>{const h=[];for(let k=0;k<2;k++){setup(4,[ai('ninja'),ai('mage'),ai('monk'),ai('pyro')],'ch',99);const a=[];run(6000,i=>{if(i%600==599)a.push(hashState(snap()))});h.push(a.join(','))}return h[0]===h[1]});
T('tag2v2',()=>{setup(4,[ai('ninja'),ai('tank'),ai('mage'),ai('brawler')],'tg',31);state='play';cnt=0;
  let assists=0,tags=0;
  for(let i=0;i<3000&&state!='over';i++){
    if(i==100){const P=tagPoint(0);if(P&&tagReady(mate(P))){tagSwap(P,mate(P),0);tags++}}
    if(i==500){const P=tagPoint(1);if(P&&tagReady(mate(P))){tagAssist(P,mate(P),1);assists++}}
    step();if(i%100==0)draw()}
  return {tags,assists,state,TG:TG.on}});
T('tagDeterminism',()=>{const h=[];for(let k=0;k<2;k++){setup(1,[ai('ninja'),ai('tank'),ai('mage'),ai('brawler')],'tg',55);const a=[];run(5000,i=>{if(i%500==499)a.push(hashState(snap()))});h.push(a.join(','))}return h[0]===h[1]});
T('rollback',()=>{setup(1,[ai('ninja'),ai('tank'),ai('valkyrie'),ai('grappler')],'',808);
  NET.on=1;let mism=0,rbs=0,flushed=0;const oFlush=sfxFlush;
  for(let i=0;i<2500;i++){saveSnap(TK+1);step();
    if(i>40&&i%37==0){const h1=hashState(snap());rollback(TK-9);rbs++;const h2=hashState(snap());if(h1!==h2)mism++}}
  // queued-sound path: simulate an event sound produced only inside a re-sim
  NET.re=1;SFXR.q=[];snd('tagin','tag');snd('pad');snd('hit');NET.re=0;const q=SFXR.q;SFXR.q=null;sfxFlush(q,TK);
  const r={rollbacks:rbs,hashMismatch:mism,queued:q.length,liveLog:SFXR.live.length,desync:NET.desync};netReset();return r});
T('replayFlag',()=>{const was=REP.on;REP.on=1;REP.R={pd:0};const a=padsOn();REP.R={pd:1};const b=padsOn();REP.on=was;REP.R=null;return {oldReplayPads:a,newReplayPads:b,live:padsOn()}});
T('crumble',()=>{setup(0,[{own:cid,cls:'ninja',ctrl:'kb'},ai('tank')],'',21);state='play';cnt=0;const i=7,s=PL[i],r={cr:s.cr,hp0:s.hp};
  plHit(i);r.hpAfter1=s.hp;plHit(i);r.cooldownBlocked=s.hp==2;s.hc=0;plHit(i);s.hc=0;plHit(i);r.gone=s.gone;
  const p=players[0];p.x=s.x+s.w/2;p.y=s.y-60;p.vy=2;p.g=0;p.dr=0;for(let k=0;k<40;k++)step();r.fellThrough=p.y>s.y+20;
  draw();for(let k=0;k<PLAT.regen;k++){if(k==PLAT.regen-40)draw();step()}r.reformedHp=s.hp;r.goneAfter=s.gone;draw();return r});
T('meleeAndCrash',()=>{setup(0,[{own:cid,cls:'ninja',ctrl:'kb'},ai('tank')],'',22);state='play';cnt=0;const s=PL[8],p=players[0],r={};
  envMelee(p,{},s.x+20,s.x+80,s.y-30,s.y+10);r.meleeHp=s.hp;
  const a={};envMelee(p,a,s.x+20,s.x+80,s.y-30,s.y+10);s.hc=0;envMelee(p,a,s.x+20,s.x+80,s.y-30,s.y+10);r.oncePerSwing=s.hp;
  const s2=PL[9];p.x=s2.x+60;p.y=s2.y-40;p.vy=12;p.stun=20;p.g=0;p.dr=0;p.us=null;let n=0;while(!p.g&&n<20){step();n++}r.crashHp=s2.hp;
  const s3=PL[7];p.x=s3.x+60;p.y=s3.y-40;p.vy=3;p.stun=0;p.g=0;p.lau=0;n=0;while(!p.g&&n<30){step();n++}r.softLandingHp=s3.hp;return r});
T('leverFlood',()=>{setup(4,[{own:cid,cls:'ninja',ctrl:'kb'},{own:cid,cls:'tank',ctrl:'kb'}],'',23);state='play';cnt=0;
  const r={levers:LEVERS.length};const p=players[1];p.x=-100;p.y=480;const hp0=p.hp;
  const q={id:'t',o:0,x:LEVERS[0].x-30,y:LEVERS[0].y-30,vx:12,vy:0,dmg:1,kx:0,ky:0,big:0,chi:0,spl:0,life:20,own:1};projs.push(q);
  for(let k=0;k<4;k++)step();r.pulledByProjectile=LEVERS[0].t>0;r.sharedCd=LEVERS[1].cd>0;r.dir=LEVERS[0].dir;
  for(let k=0;k<70;k++)step();r.floodY=Math.round(floodY());r.burned=hp0-p.hp;draw();
  for(let k=0;k<400;k++)step();r.floodOver=floodY()==null;r.cdLeft=LEVERS[0].cd;for(let k=0;k<500;k++)step();r.readyAgain=LEVERS[0].cd==0;return r});
T('leverWind',()=>{const drift=w=>{setup(1,[{own:cid,cls:'ninja',ctrl:'kb'},ai('tank')],'',24);state='play';cnt=0;
    if(w)leverPull(LEVERS[0],1);const p=players[0];p.x=440;p.y=100;p.vx=0;p.vy=-2;p.g=0;const x0=p.x;for(let k=0;k<50;k++)step();return p.x-x0};
  const calm=drift(0),windy=drift(1);
  setup(1,[{own:cid,cls:'ninja',ctrl:'kb'},ai('tank')],'',25);state='play';cnt=0;const p=players[0],L=LEVERS[0];p.x=L.x;p.y=L.y-20;p.vy=-3;p.g=0;step();
  draw();return {calm:+calm.toFixed(1),windy:+windy.toFixed(1),jumpIn:L.t>0}});
T('chaosDeterminism',()=>{const res={};for(const map of [0,1,4,5]){const h=[];let ev=0;
  for(let k=0;k<2;k++){setup(map,[ai('ninja'),ai('tank'),ai('valkyrie'),ai('pyro')],'',900+map);const a=[];
    run(4000,i=>{if(i%500==499)a.push(hashState(snap()));
      if(i%300==150&&LEVERS.length&&LEVERS[0].cd<=0){leverPull(LEVERS[(i/300|0)%LEVERS.length],i%600?1:-1);ev++}
      if(i%200==100){const c=PL.map((s,j)=>s.cr?j:-1).filter(j=>j>=0);const j=c[(i/200|0)%c.length];PL[j].hc=0;plHit(j);ev++}});
    h.push(a.join(','))}
  res['map'+map]={same:h[0]===h[1],events:ev/2}}return res});
T('chaosRollback',()=>{const res={};for(const map of [4,1]){setup(map,[ai('ninja'),ai('tank'),ai('valkyrie'),ai('pyro')],'',808+map);
  NET.on=1;let mism=0,rbs=0,inj=0;
  for(let i=0;i<2500;i++){saveSnap(TK+1);step();
    if(i>40&&i%37==0){const h1=hashState(snap());rollback(TK-9);rbs++;const h2=hashState(snap());if(h1!==h2)mism++;
      if(LEVERS[0]&&LEVERS[0].cd<=0){leverPull(LEVERS[0],1);inj++}                            // injected right AFTER a rollback: later rollbacks never cross it
      const c=PL.map((s,j)=>s.cr&&!s.gone?j:-1).filter(j=>j>=0);if(c.length){PL[c[i%c.length]].hc=0;plHit(c[i%c.length]);inj++}}}
  res['map'+map]={rollbacks:rbs,hashMismatch:mism,injected:inj,desync:NET.desync};netReset()}return res});
T('modesOnChaosMaps',()=>{const r={};
  setup(4,[ai('ninja'),ai('tank'),ai('mage'),ai('brawler')],'tg',61);state='play';cnt=0;leverPull(LEVERS[0],1);
  for(let i=0;i<2500&&state!='over';i++){if(i==120){const P=tagPoint(0);if(P&&tagReady(mate(P)))tagSwap(P,mate(P),0)}step();if(i%60==0)draw()}r.tag=state;
  setup(0,[ai('ninja'),ai('mage'),ai('monk')],'ch',62);state='play';cnt=0;CH.t=400;
  const it=players[CH.it];it.x=PL[7].x+100;it.y=PL[7].y;let n=0;while(state!='over'&&n<900){step();n++;if(n%40==0)draw()}
  r.chaser=state;r.platformsShatteredByKaboom=PL.filter(s=>s.cr&&s.gone>0).length;return r});
T('chaosGates',()=>{const r={};story.on=1;r.story=chaosOn();story.on=0;const was=REP.on;REP.on=1;REP.R={pd:1};r.oldReplay=chaosOn();REP.R={pd:1,cz:1};r.newReplay=chaosOn();REP.on=was;REP.R=null;r.live=chaosOn();return r});
T('allMapsDraw',()=>{for(let m=0;m<MAPS.length;m++){if(!MAPS[m])continue;setup(m,[ai('ninja'),ai('tank')],'',3);run(200);draw()}return MAPS.length});
${JUICE}
const pre=document.createElement('pre');pre.id='testout';pre.textContent='@@'+JSON.stringify({R,times,errors:__E})+'@@';document.body.appendChild(pre);
setTimeout(()=>{try{state='menu';players=[];show('menu')}catch(e){}},0);
setTimeout(()=>{const p2=document.createElement('pre');p2.id='lateerr';p2.textContent='##'+JSON.stringify(__E)+'##';document.body.appendChild(p2)},2500);
})();
</script>`;
module.exports={head,test};
