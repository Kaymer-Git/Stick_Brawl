// node tests/net.js : online play in real time. Real copies of the game (iframes) talk through a stand-in for PeerJS with delay,
// and the scenarios cut the line, corrupt a client's state or close a tab. A few scenarios run side by side (PAR=8), about 90 s in total. node tests/net.js "^relay" runs only some.
const fs = require('fs'), path = require('path'), http = require('http'), cp = require('child_process'), os = require('os');
const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const game = fs.readFileSync(process.env.GAME || path.join(__dirname, '..', 'stick-brawl.html'), 'utf8').replace(/<script src="https:[^>]*><\/script>/, '<script>window.Peer=class extends parent.Peer{constructor(id){super(id);this.J=JSON;this.w=window}};window.__err=[];addEventListener("error",e=>__err.push(e.message+" @"+e.lineno));const __ce=console.error;console.error=(...a)=>{__err.push(a.map(String).join(" "));__ce(...a)}</script>').replace(/<link[^>]*googleapis[^>]*>/g, '');
const page = `<!DOCTYPE html><body><script>
// J = the JSON object of the game's own window: messages must be parsed there, as the real PeerJS does (arrays of another window are not 'plain' for the snapshots)
const LAG=40,ROOMS={};let blocked=new Set();                       // blocked = windows whose line is down
const bl=p=>blocked.has(p.w);
// stand-in for a public MQTT broker: slower than a direct line, and it loses and repeats packets
const BUS={};class Sock{constructor(u,w){this.u=u;this.w=w;this.t=new Map();this.b=10;this.bt=performance.now();if(w.only&&!u.includes(w.only))return;setTimeout(()=>{if(this.dead)return;this.up=true;(BUS[u]||(BUS[u]=new Set())).add(this);this.onup&&this.onup()},30)}
  sub(t,f){this.t.set(t,f)}pub(t,s){if(this.u.includes('emqx')){const n=performance.now();this.b=Math.min(10,this.b+(n-this.bt)/100);this.bt=n;if(this.b<1)return;this.b--}      // like the real one: over 10 a second is dropped
    if(!this.up||bl(this)||Math.random()<.04)return;for(let i=Math.random()<.04?2:1;i--;)for(const o of BUS[this.u])if(o.t.has(t))setTimeout(()=>{if(!o.dead&&!bl(this)&&!bl(o))o.t.get(t)(s)},60+Math.random()*25)}
  close(){this.dead=true;this.up=false;BUS[this.u]&&BUS[this.u].delete(this)}}
class Em{constructor(){this.h={}}on(e,f){(this.h[e]||(this.h[e]=[])).push(f);return this}emit(e,...a){(this.h[e]||[]).slice().forEach(f=>f(...a))}}
class Conn extends Em{constructor(p,md){super();this.p=p;this.metadata=md;this.open=false}
  send(m){if(!this.open)return;const s=JSON.stringify(m);if(s.length>16000)throw new Error('message too big: '+s.length);const o=this.o;if(bl(this.p)||bl(o.p))return;setTimeout(()=>{if(o.open&&!bl(this.p)&&!bl(o.p))o.emit('data',(o.p.J||JSON).parse(s))},LAG)}
  close(){if(this.dead)return;this.dead=1;this.open=false;this.emit('close');const o=this.o;if(!bl(this.p)&&!bl(o.p))setTimeout(()=>o.close(),LAG)}}
class Peer extends Em{constructor(id){super();this.id=id||'g'+Math.random();this.cs=[];setTimeout(()=>{ROOMS[this.id]=this;this.open=true;this.emit('open')},20)}
  connect(id,o){const a=new Conn(this,o&&o.metadata),h=ROOMS[id];if(!h||bl(this)||bl(h)){setTimeout(()=>this.emit('error',{type:'peer-unavailable'}),50);return a}const b=new Conn(h,a.metadata);a.o=b;b.o=a;this.cs.push(a);h.cs.push(b);
    setTimeout(()=>{h.emit('connection',b);setTimeout(()=>{if(bl(this)||bl(h))return;a.open=b.open=true;b.emit('open');a.emit('open')},LAG)},LAG);return a}
  destroy(){this.destroyed=true;delete ROOMS[this.id];this.cs.forEach(c=>c.close())}reconnect(){}}
window.Peer=Peer;
const wait=ms=>new Promise(r=>setTimeout(r,ms)),until=async(f,ms,n)=>{const t=performance.now();while(!f()){if(performance.now()-t>ms)throw new Error('timeout: '+n);await wait(30)}};
const mk=old=>new Promise(r=>{const f=document.createElement('iframe');f.style.cssText='width:320px;height:180px;border:0';f.onload=()=>{const w=f.contentWindow;w.E=s=>w.eval(s);w.mkSock=u=>new Sock(u,w);w.E('RLY.mk=mkSock');r(w)};f.src=old?'/game?old':'/game';document.body.appendChild(f)});
async function match(n,mode,pre){const W=[];for(let i=0;i<n;i++)W.push(await mk());if(pre)W.forEach(w=>w.E(pre));W[0].E("$('hb').onclick()");await until(()=>W[0].E("$('code').textContent"),5000,'room');const code=W[0].E("$('code').textContent");
  for(let i=1;i<n;i++){W[i].E("$('in').value='"+code+"';$('jb').onclick()");await until(()=>W[i].E("state")=='sel',16000,'join');W[i].E("pickClass(['tank','monk'][cid-1]||'mage');$('rb').onclick()")}
  await until(()=>W[0].E("!$('rb').disabled"),5000,'ready');if(mode)W[0].E(mode);W[0].E("startMatch()");await until(()=>W.every(w=>w.E("state")=='play'),9000,'start');
  W.forEach((w,i)=>{w.bot=setInterval(()=>{if(!w.E||w.closed)return;try{w.E("for(const k in kd)kd[k]=0;kd[["+"'KeyA','KeyD','KeyJ','KeyK','KeyW','KeyD','KeyJ'"+"][Math.random()*7|0]]=1")}catch(e){}},130+i*17)});return W}
const st=w=>w.E("({s:state,tk:TK,on:NET.on,d:NET.desync,fix:NET.fixed,stall:NET.stall,p:players.map(p=>p.alive),txt:$('netw').classList.contains('on')?$('netw').textContent:'',hold:Object.keys(LINK.hold).length,err:__err,rb:NET.rbCount})");
async function same(W,ms){const seen=W.map(()=>({})),t=performance.now();let hit=0,bad=0;                                                       // compare confirmed checksums taken after now
  const t0=Math.max(...W.map(w=>w.E('TK')));while(performance.now()-t<ms){W.forEach((w,i)=>Object.assign(seen[i],w.E('NET.hash')));await wait(100)}
  for(const k in seen[0])if(+k>t0){const v=seen.map(s=>s[k]);if(v.some(x=>x==null))continue;hit++;if(v.some(x=>x!==v[0]))bad++}return{compared:hit,differ:bad}}
const end=W=>W.forEach(w=>{clearInterval(w.bot);w.frameElement.remove()});
const S={
 async plain(){const W=await match(2),r=await same(W,9000),a=W.map(st);end(W);return{ok:r.compared>=2&&!r.differ&&a.every(x=>!x.d&&!x.err.length),r,a}},
 async desync(){const W=await match(2);await wait(1500);W[1].E("players[0].x+=60;players[1].hp-=9;RS^=12345;NET.S.forEach(e=>{if(e){e.s.players[0].x+=60;e.s.RS^=12345}})");await wait(4500);const mid=W.map(st),r=await same(W,5000),a=W.map(st);end(W);return{ok:mid[0].d>0&&a[1].fix>0&&r.compared>=2&&!r.differ&&a.every(x=>x.on||x.s=='over'),mid,r,a}},
 async drop(){const W=await match(2);await wait(1200);const g=W[1];blocked.add(g);W[1].E("conn.close()");await wait(6000);const mid=W.map(st);blocked.delete(g);await until(()=>W.every(w=>w.E("NET.stall")==0&&!w.E("LINK.rj")&&!w.E("Object.keys(LINK.hold).length")),9000,'reconnect');const tk=W[0].E('TK'),r=await same(W,7000),a=W.map(st);end(W);
   return{ok:mid[0].hold==1&&/lost the connection/.test(mid[0].txt)&&/Reconnecting/.test(mid[1].txt)&&a[0].tk>tk&&r.compared>=2&&!r.differ&&a.every(x=>!x.err.length&&!x.d),mid,r,a}},
 async silent(){const W=await match(2);await wait(1000);const g=W[1];blocked.add(g);await wait(7500);const mid=W.map(st);blocked.delete(g);await until(()=>W.every(w=>w.E("NET.stall")==0&&!w.E("LINK.rj")),9000,'reconnect');const r=await same(W,6000),a=W.map(st);end(W);return{ok:mid[0].hold==1&&r.compared>=2&&!r.differ,mid,r,a}},
 async three(){const W=await match(3);await wait(1200);const g=W[1];blocked.add(g);W[1].E("conn.close()");await wait(2500);const mid=W.map(st);blocked.delete(g);await until(()=>W.every(w=>w.E("NET.stall")==0&&!w.E("LINK.rj")),9000,'reconnect');const r=await same(W,7000),a=W.map(st);end(W);return{ok:r.compared>=2&&!r.differ&&a.every(x=>!x.err.length&&!x.d),mid,r,a}},
 async gone(){const W=await match(3);await wait(1000);blocked.add(W[1]);W[1].E("conn.close()");await wait(21500);const a=W.map(st);const r=await same([W[0],W[2]],3000);end(W);return{ok:a[1].s=='menu'&&!r.differ&&a[0].hold==0&&a[0].stall==0,r,a}},
 async bye(){const W=await match(2);await wait(1000);W[1].E("leaveMatch()");await wait(1500);const a=W.map(st);end(W);return{ok:a[1].s=='menu'&&a[0].hold==0&&!a[0].p[1],a}},
 async hostLeaves(){const W=await match(2);await wait(1000);W[0].E("leaveMatch()");await wait(1500);const a=W.map(st);end(W);return{ok:a[1].s=='menu'&&!a[1].on,a}},
 async social(){const look="for(const c of['ninja','tank'])PROG.x[c]=9999;PROG.eq.ninja={c:COS_C[COS_C.length-1].id,t:'',n:''};PROG.eq.tank={c:COS_C[1].id||COS_C[2].id,t:COS_T[COS_T.length-1].id,n:''};pickClass('ninja')",W=await match(2,"BO=3;ros()",look);
   const see=()=>W.map(w=>w.E("[players.map(p=>[p.cls,p.col,p.trl||0,p.ttl||0]),PH.ft,winNeed(),PH.tw]")),a=see();W[1].E("emoSend(5)");W[0].E("emoSend(0)");await wait(500);const emo=W.map(w=>w.E("[EMOS[0]&&EMOS[0].i,EMOS[1]&&EMOS[1].i]"));const r1=await same(W,4000);
   const plainCol=W[0].E("[C.ninja.col,C.tank.col]");W.forEach(w=>w.E("end('x')"));await wait(900);W[1].E("$('rmq').onclick()");await wait(300);const vote=W.map(w=>w.E("[state,$('rmq').textContent]"));W[0].E("$('rmq').onclick()");await until(()=>W.every(w=>w.E("state")=='play'),9000,'rematch');const b=see(),r2=await same(W,4000);
   W.forEach(w=>w.E("end('x')"));await wait(900);W[0].E("$('rtw').onclick()");await until(()=>W.every(w=>w.E("state")=='play'),9000,'twist');const c=see(),r3=await same(W,3500),z=W.map(st);end(W);const J=JSON.stringify;
   return{ok:J(a[0])==J(a[1])&&a[0][1]==3&&a[0][2]==3&&a[0][0][0][1]!=plainCol[0]&&a[0][0][1][1]!=plainCol[1]&&!!a[0][0][1][2]&&emo.every(e=>e[0]===0&&e[1]===5)&&vote.every(v=>v[0]=='over'&&/1 . 2/.test(v[1]))&&J(b[0])==J(a[0])&&J(b[1])==J(a[0])&&c[0][3]>=0&&c[0][3]==c[1][3]&&[r1,r2,r3].every(x=>x.compared>=1&&!x.differ)&&z.every(x=>!x.d&&!x.err.length),a,emo,vote,c,r1,r2,r3,z}},
 async combat(){const W=await match(2);W.forEach((w,i)=>{clearInterval(w.bot);w.bot=setInterval(()=>{try{w.E("for(const k in kd)kd[k]=0;"+["kd.ShiftLeft=1","kd.ShiftLeft=kd.KeyJ=1","kd.KeyW=kd.KeyJ=1","kd.KeyS=kd.KeyK=1","kd.KeyW=kd.KeyK=1","kd.KeyS=kd.KeyJ=1","kd.KeyD=1","kd.KeyA=1"][Math.random()*8|0]+";players.forEach(p=>0)")}catch(e){}},120+i*13)});const r=await same(W,9000),a=W.map(st);end(W);return{ok:r.compared>=2&&!r.differ&&a.every(x=>!x.d&&!x.err.length),r,a}},
 async wrongToken(){const W=await match(2);await wait(600);const p=new Peer();await wait(60);const c=p.connect('stkbrawl-'+W[0].E("LINK.tok")&&Object.keys(ROOMS).find(k=>ROOMS[k]===W[0].E("peer.p")),{metadata:{rj:'nope'}});let got='';c.on('data',m=>got+=m.t+' ');await wait(900);const a=W.map(st);end(W);return{ok:/bye/.test(got)&&!/hi|rib|sy/.test(got)&&!c.open&&a[0].on==1,got,a}},
 // ---- the relay: no direct connection at all ----
 async relay(){const W=await match(2,'','window.Peer=0'),r=await same(W,8000),a=W.map(st),k=[W[1].E('!!conn.relay'),W[0].E('!!conns[1].relay')];end(W);return{ok:k[0]&&k[1]&&r.compared>=2&&!r.differ&&a.every(x=>!x.d&&!x.err.length),k,r,a}},
 // the last-resort broker with three players: slow motion is expected, drifting apart is not
 async relaySlow(){const W=await match(3,'',"window.Peer=0;window.only='emqx'"),t0=W[0].E('TK'),r=await same(W,9000),k=(W[0].E('TK')-t0)/540,a=W.map(st);end(W);return{ok:r.compared>=2&&!r.differ&&k>.3&&a.every(x=>!x.d&&!x.err.length),speed:k,r,a}},
 async relayDrop(){const W=await match(2,'','window.Peer=0');await wait(1000);blocked.add(W[1]);await wait(8000);const mid=W.map(st);blocked.delete(W[1]);await until(()=>W.every(w=>w.E("NET.stall")==0&&!w.E("LINK.rj")&&!w.E("Object.keys(LINK.hold).length")),9000,'reconnect');const r=await same(W,6000),a=W.map(st);end(W);return{ok:mid[0].hold==1&&r.compared>=2&&!r.differ&&a.every(x=>!x.err.length),mid,r,a}},
 async bothLines(){const W=await match(3,'','RLY.lead=1');await wait(1500);const n=W[0].E("[conns.filter(Boolean).length,players.length]"),r=await same(W,4000);end(W);return{ok:n[0]==2&&n[1]==3&&r.compared>=1&&!r.differ,n,r}},
 async badJoins(){const h=await mk(),g=await mk(),o=await mk(true),T=w=>w.E("[state,$('st').textContent]");h.E("$('hb').onclick()");await until(()=>h.E("$('code').textContent"),5000,'room');const code=h.E("$('code').textContent");
   g.E("$('in').value='zzzzz';$('jb').onclick()");o.E("$('in').value='"+code+"';$('jb').onclick()");await until(()=>!/onnecting/.test(T(g)[1]),16000,'not found');const none=T(g),old=T(o),seats=h.E("conns.filter(Boolean).length");g.E("$('in').value='"+code+"';$('jb').onclick()");await until(()=>g.E("state")=='sel',5000,'join');const v=[g.E("$('code').textContent"),h.E("state")];
   for(const w of[h,g,o])w.frameElement.remove();return{ok:/not found/.test(none[1])&&none[0]=='menu'&&/different versions/.test(old[1])&&old[0]=='menu'&&seats==0&&v[1]=='sel',none,old,seats,v}},
 // ---- every mode with friends ----
 async story(){return coop('story',2)},
 async arcade(){return coop('arcade',2)},
 async arcade4(){return coop('arcade',4)},
 async survival(){return coop('survival',3)},
 async expedition(){return coop('run',2)},
 async training(){const W=await match(3,"mdSet('train')"),r=await same(W,5000);W[1].E("leaveMatch()");await wait(1500);const k=W[0].E("[players.length,state,modeLabel()]");W[0].E("coLeave()");await wait(700);const z=[W[0],W[2]].map(w=>w.E("[state,COOP.on,coopMode]")),a=W.map(st);end(W);return{ok:r.compared>=1&&!r.differ&&k[0]==3&&k[1]=='play'&&z.every(x=>x[0]=='sel'&&!x[1]&&x[2]=='train')&&a.every(x=>!x.err.length&&!x.d),r,k,z,a}},
 async coopDrop(){const W=await coStart('arcade',2,'');await wait(1500);blocked.add(W[1]);W[1].E("conn.close()");await wait(4000);blocked.delete(W[1]);await until(()=>W.every(w=>w.E("NET.stall")==0&&!w.E("LINK.rj")),9000,'reconnect');const r=await same(W,5000),a=W.map(st);end(W);return{ok:r.compared>=1&&!r.differ&&a.every(x=>!x.err.length&&!x.d),r,a}},
 async duel(){return duel('')},
 async duelRelay(){return duel('window.Peer=0')},
 // two boxers who keep moving, over the relay with its lost packets: both screens must show them in about the same place, all the time (before the fast lane: 14-16 px off on average, up to 65)
 async duelMove(){const W=await duelStart('window.Peer=0');let n=0;
  const D=(w,s)=>w.E("(D=>{"+s+"})(POV.dbg())"),go=setInterval(()=>{n++;W.forEach((w,i)=>{if(n%6==i*3)D(w,"const r=Math.random;D.key.u=r()<.5?1:0;D.key.d=!D.key.u&&r()<.5?1:0;D.key.l=r()<.4?1:0;D.key.r=!D.key.l&&r()<.5?1:0;if(r()<.1)D.press('jab')")})},60);
  await wait(2500);const e=[],t0=performance.now();let way=0,o=null;while(performance.now()-t0<12000){const p=W.map(w=>D(w,"D.P.hp=D.P.mhp;return[D.P.x,D.P.z,D.O.x,D.O.z]"));for(const[a,b]of[[0,1],[1,0]])e.push(Math.hypot(p[a][0]+p[b][2],p[a][1]+p[b][3]));if(o)way+=Math.hypot(p[0][0]-o[0],p[0][1]-o[1]);o=p[0];await wait(16)}
  clearInterval(go);const err=W.map(w=>w.E("__err"));W.forEach(w=>w.frameElement.remove());e.sort((a,b)=>a-b);const avg=e.reduce((a,b)=>a+b)/e.length,p95=e[e.length*.95|0];return{ok:avg<10&&p95<25&&way>300&&err.every(x=>!x.length),avg,p95,max:e[e.length-1],way,err}}
};
async function lobby2(n,pre){const W=[];for(let i=0;i<n;i++)W.push(await mk());if(pre)W.forEach(w=>w.E(pre));W[0].E("$('hb').onclick()");await until(()=>W[0].E("$('code').textContent"),5000,'room');const code=W[0].E("$('code').textContent");
  for(let i=1;i<n;i++){W[i].E("$('in').value='"+code+"';$('jb').onclick()");await until(()=>W[i].E("state")=='sel',8000,'join')}return W}
const bots=W=>W.forEach((w,i)=>{clearInterval(w.bot);w.bot=setInterval(()=>{if(!w.E||w.closed)return;try{w.E("{const e=players.find(p=>p.team==1&&p.alive);for(const k in kd)kd[k]=0;if(me&&e){const d=e.x-me.x;kd[d>0?'KeyD':'KeyA']=(Math.abs(d)>40||Math.random()<.2)&&(!me.g||sup(me.x+Math.sign(d)*70,me.y,60))?1:0;if(Math.random()<.6)kd.KeyJ=1;if(Math.random()<.25)kd.KeyK=1;if(e.y<me.y-60&&Math.random()<.5)kd.KeyW=1}}")}catch(e){}},110+i*17)});
async function coStart(mode,n,pre){const W=await lobby2(n,'');W[0].E("mdSet('"+mode+"')");await wait(200);W.slice(1).forEach((w,i)=>w.E("pickClass('"+['tank','monk','ninja'][i]+"');$('rb').onclick()"));await until(()=>W[0].E("!$('rb').disabled"),5000,'ready');if(pre)W[0].E(pre);W[0].E("$('rb').onclick()");
  if(mode=='story'||mode=='run'){await until(()=>W.every(w=>w.E("$('coop').classList.contains('on')")),6000,'first panel');W[0].E(mode=='run'?"RUN.nodes=RUN.nodes.map(n=>({k:'fight',c:'ninja',m:0}));coPick('0')":"$('cob').onclick()")}
  await until(()=>W.every(w=>w.E("state")=='play'),9000,'start');bots(W);return W}
const weak="gntFoe=(o=>i=>{const f=o(i);return{...f,hp:6}})(gntFoe);runFoe=(o=>n=>({...o(n),hp:6}))(runFoe);for(const k in STORIES)STORIES[k].ch.forEach(c=>c.foes.forEach(f=>f.hp=6))";
async function coop(mode,n){const W=await coStart(mode,n,''),r=await same(W,4000),line=W.map(w=>w.E("players.map(p=>[p.cls,p.team,p.mhp,p.own,p.ctrl=='ai'])")),J=JSON.stringify;                    // 1: a normal fight, everybody computes the same
  W[0].E(weak+";NET.on=0;"+(mode=='run'?"RUN.node&&coRunFight()":"coFight()"));await until(()=>W.every(w=>w.E("state")=='play'),9000,'weak fight');
  await until(()=>W.every(w=>w.E("$('coop').classList.contains('on')")),25000,'panel after the win');await wait(300);const pan=W.map(w=>w.E("[$('coh').textContent,$('com').textContent,$('coc').children.length,$('cob').style.display]"));    // 2: win it
  if(mode=='run'){W[0].E("document.querySelector('#coc [data-co]').click()");await wait(300);pan.push(W[1].E("$('coh').textContent"));W[0].E("RUN.nodes=[{k:'fight',c:'ninja',m:1}];coPick('0')")}else W[0].E("$('cob').onclick()");
  await until(()=>W.every(w=>w.E("state")=='play'),9000,'second fight');const r2=await same(W,3500),line2=W.map(w=>w.E("[COOP.hud,players.length]")),err=W.map(st);
  W[0].E("coLeave()");await wait(700);const back=W.map(w=>w.E("[state,COOP.on,coopMode]"));end(W);
  return{ok:r.compared>=1&&!r.differ&&line.every(l=>J(l)==J(line[0]))&&line[0].filter(p=>!p[4]).length==n&&line[0].some(p=>p[1]==1)&&pan.slice(0,n).every(p=>p[0]&&p[0]==pan[0][0])&&/Victory|upgrade|cleared/i.test(pan[0][0]+pan[0][1])&&(mode!='run'||pan[0][2]==3)&&pan[1][3]=='none'&&line2.every(l=>J(l)==J(line2[0]))&&!r2.differ&&back.every(b=>b[0]=='sel'&&!b[1]&&b[2]==mode)&&err.every(x=>!x.err.length&&!x.d),r,r2,line:line[0],pan,line2,back,err}}
async function duelStart(pre){const W=await lobby2(2,pre);W.forEach(w=>w.E("for(const k of['fill','stroke','drawImage','fillRect','fillText','strokeText','clip','clearRect','strokeRect'])CanvasRenderingContext2D.prototype[k]=()=>{}"));   // the drawing code runs but paints nothing: without a graphics card it manages 10 frames a second, and boxers that jump 12 px a frame cannot be compared
  W[0].E("pickClass('brawler');mdSet('duel')");await wait(300);W[1].E("pickClass('tank');$('rb').onclick()");await until(()=>W[0].E("!$('rb').disabled"),5000,'ready');W[0].E("$('rb').onclick()");
  await until(()=>W.every(w=>w.E("POV.isOpen()")&&w.E("POV.dbg().phase")=='fight'),9000,'duel');return W}
async function duel(pre){const W=await duelStart(pre),ph=w=>w.E("POV.dbg().phase"),D=(w,s)=>w.E("(D=>{"+s+"})(POV.dbg())"),hp=()=>W.map(w=>D(w,"return[D.P.hp,D.O.hp]"));
  const go=setInterval(()=>W.forEach(w=>{try{D(w,"D.key.u=Math.hypot(D.O.x-D.P.x,D.O.z-D.P.z)>62?1:0")}catch(e){}}),60);await wait(2500);const pos=W.map(w=>D(w,"return[D.P.x,D.P.z,D.O.x,D.O.z]"));
  D(W[1],"D.press('jab')");await until(()=>D(W[0],'return D.P.hp<D.P.mhp')&&Math.abs(hp()[0][0]-hp()[1][1])<.2,6000,'first hit');const h1=hp();                                                                      // the guest hits the host
  D(W[0],"D.key.gd=1;D.key.sh=1");await wait(500);D(W[1],"D.press('jab')");await wait(1100);const h2=hp();D(W[0],"D.key.gd=0;D.key.sh=0");                // blocked: little damage
  await wait(300);D(W[1],"D.P.hp=5");await wait(300);const t0=performance.now();while(W.some(w=>ph(w)=='fight')&&performance.now()-t0<12000){D(W[0],"D.press('cross')");await wait(500)}
  await until(()=>W.every(w=>ph(w)=='done'),12000,'result');clearInterval(go);const res=W.map(w=>w.E("$('pvt').textContent")),rec=W.map(w=>D(w,"return D.rec.w+D.rec.l"));W[0].E("$('pvrm').onclick()");await until(()=>W.every(w=>ph(w)=='fight'),9000,'rematch');const h3=hp();
  W[1].E("POV.close()");await wait(700);const back=W.map(w=>w.E("[state,POV.isOpen(),$('sel').classList.contains('on')]")),err=W.map(w=>w.E("__err"));W.forEach(w=>w.frameElement.remove());const near=(a,b,e)=>Math.abs(a-b)<e;
  return{ok:near(pos[0][0],-pos[1][2],12)&&near(pos[0][1],-pos[1][3],12)&&h1[0][0]<h3[0][0]&&near(h1[0][0],h1[1][1],.2)&&h1[0][0]-h2[0][0]<3&&/You won/.test(res[0])&&/knocked you out/.test(res[1])&&rec[0]==0&&h3[0][0]==h3[1][1]&&h3[1][0]==h3[0][1]&&back.every(b=>b[0]=='sel'&&!b[1]&&b[2])&&err.every(e=>!e.length),pos,h1,h2,h3,res,rec,back,err}}
const name=new URLSearchParams(location.search).get('s');
S[name]().then(r=>r,e=>({ok:false,threw:String(e&&e.stack||e)})).then(r=>fetch('/done?s='+name,{method:'POST',body:JSON.stringify(r)}));
</script></body>`;
const names = [...page.matchAll(/^ async (\w+)\(/gm)].map(m => m[1]).filter(n => !process.argv[2] || new RegExp(process.argv[2]).test(n)), left = new Set(names), t0 = Date.now(), kids = [], profs = []; let bad = 0;
const stop = () => { srv.close(); kids.forEach(c => c.kill()); setTimeout(() => { for (const p of profs) try { fs.rmSync(p, { recursive: true, force: true, maxRetries: 3 }); } catch (e) {} console.log(names.length + ' scenarios, ' + bad + ' failed, ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s'); process.exit(bad ? 1 : 0); }, 700); };
const KID = {};
function done(n, r) { if (!left.delete(n)) return; clearTimeout(KID[n].t); KID[n].kill(); live--; if (!r.ok) bad++; console.log((r.ok ? 'ok   ' : 'FAIL ') + n + '  ' + JSON.stringify(r).slice(0, r.ok ? 260 : 2600)); if (!left.size) stop(); else next(); }
const srv = http.createServer((q, s) => {
  if (q.url.startsWith('/done')) { let b = ''; q.on('data', d => b += d); q.on('end', () => { s.end(); const n = new URL(q.url, 'http://x').searchParams.get('s'), r = JSON.parse(b); done(n, r); }); return; }
  s.setHeader('content-type', 'text/html; charset=utf-8'); s.end(q.url.startsWith('/game') ? q.url.endsWith('old') ? game.replace(/NET_VER='\w+'/, "NET_VER='old'") : game : page);
}).listen(0, '127.0.0.1', next);
const PAR = +(process.env.PAR || Math.max(3, Math.min(8, os.cpus().length >> 1))), wait = [...names]; let live = 0;           // scenarios run in real time: too many at once and the games stutter
function next() { while (live < PAR && wait.length) { live++; const n = wait.shift(), p = fs.mkdtempSync(path.join(os.tmpdir(), 'sbnet-')); profs.push(p);
  const c = cp.spawn(CHROME, ['--headless=new', '--no-first-run', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--user-data-dir=' + p, '--window-size=1000,600', 'http://127.0.0.1:' + srv.address().port + '/?s=' + n], { stdio: 'ignore' }); kids.push(c);
  c.t = setTimeout(() => done(n, { ok: false, threw: 'no answer' }), 90000); KID[n] = c; } }
