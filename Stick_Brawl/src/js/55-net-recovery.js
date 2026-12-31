/* ===================== 📡 ONLINE RECOVERY: desync repair + reconnect =====================
   DESYNC: every 60 ticks the clients compare checksums. On a mismatch the HOST sends its own confirmed state ('sy', split into chunks) for tick f.
   The guests load it and re-simulate from f to their present with the inputs they already have, so the match simply goes on.
   RECONNECT: a match is fully described by its inputs. When a guest's connection drops, the host keeps the slot for NET_HOLD ms (everybody waits, as with
   any late input). The guest dials the same room again with the secret token it got on joining, both sides swap the inputs the
   other one is missing ('rj' -> 'rib', 'rjc' -> 'rib') and the ordinary rollback catches up. If the time runs out, the old rules apply:
   the guest's fighter leaves the match / the guest returns to the menu.
   netRecv() only accepts the next tick in order, so a live input can never hide a gap that the exchange still has to fill. */
const NET_HOLD=15000,NET_QUIET=5000,SY_CHUNK=5000;
const netLive=()=>!!NET.on&&state!='sel'&&state!='menu'&&state!='over';
const newTok=()=>{const a=new Uint8Array(12);crypto.getRandomValues(a);return[...a].map(v=>v.toString(16).padStart(2,'0')).join('')};
const linkReset=()=>{LINK.hold={};LINK.rj=null;LINK.rx=performance.now();LINK.rxk=[]};
function peerKeep(p){p.on('disconnected',()=>setTimeout(()=>{try{if(!p.destroyed&&p.disconnected)p.reconnect()}catch(e){}},1500))}   // lost the lobby server: the room code must stay reachable
/* ---------- host side ---------- */
function bindGuest(c,k){c.on('data',m=>{if(conns[k]!==c)return;LINK.rxk[k]=performance.now();if(m&&m.t=='bye'){goneNow(k);return}recv(m,k)});
  c.on('close',()=>{if(conns[k]===c)gone(k)});c.on('error',()=>{if(conns[k]===c)gone(k)})}
function netHold(k){if(LINK.hold[k])return;const c=conns[k];conns[k]=null;LINK.hold[k]=performance.now()+NET_HOLD;try{c&&c.close()}catch(e){}netWait()}
function goneNow(k){delete LINK.hold[k];const c=conns[k];conns[k]=null;try{c&&c.close()}catch(e){}lobby.cls[k]=null;lobby.cls2[k]=null;lobby.ready[k]=0;delete lobby.ping[k];delete lobby.pingT[k];LINK.tok[k]='';
  if(NET.on&&state!='sel'){netQuitSlot(k);return}
  if(state=='sel'){ros();duGone(k)}else players.filter(p=>p.own===k&&p.alive).forEach(p=>{p.alive=false;send({t:'dead',id:p.id})})}
function netRejoin(c,tok){const k=tok?LINK.tok.indexOf(tok):-1;
  if(k<1||!netLive()||!(LINK.hold[k]||conns[k])){c.on('open',()=>{wr(c,{t:'bye'});setTimeout(()=>{try{c.close()}catch(e){}},400)});return}
  const old=conns[k];conns[k]=c;delete LINK.hold[k];LINK.rxk[k]=performance.now();if(old&&old!==c)try{old.close()}catch(e){}bindGuest(c,k);toast('📡 Player '+(k+1)+' is back')}
/* ---------- guest side ---------- */
function bindHost(c){c.on('data',m=>{if(c!==conn)return;LINK.rx=performance.now();onData(m)});const x=()=>{if(c===conn)lost()};c.on('close',x);c.on('error',x)}
function lostNow(){const why=LINK.why;LINK.why='';clearTimeout(LINK.jt);if(LINK.rj&&LINK.rj.d)LINK.rj.d.destroy();LINK.rj=null;conn=null;if(REP.on)stopReplay(1);NET.on=0;netWait();players=[];me=null;state='menu';show('menu');$('code').textContent='';$('st').textContent=why||'Disconnected from the host.';if(peer){peer.destroy();peer=null}}
function netDial(){const R=LINK.rj;if(!R)return;if(R.d)R.d.destroy();                 // a fresh dial every few seconds, direct and through the relay side by side
  const D=R.d=roomDial(LINK.room,{rj:LINK.mine},600,{fail:()=>{},open:c=>{if(LINK.rj!==R||R.d!==D){try{c.close()}catch(e){}return}
    LINK.rj=null;const old=peer;peer=D;conn=c;LINK.rx=performance.now();bindHost(c);if(old&&old!==D)try{old.destroy()}catch(e){}
    const o={};for(const id in NET.conf)o[id]=NET.rem.includes(+id)?NET.conf[id]:-1;wr(c,{t:'rj',c:o});netWait();toast('📡 Reconnected')}})}
/* ---------- swapping the missing inputs ---------- */
function ribSend(put,id,from){const a=NET.inp[id];if(!a)return;const hi=NET.rem.includes(id)?NET.conf[id]:a.length-1;
  for(let f=Math.max(1,from);f<=hi;f+=1000){const k=[];for(let t=f;t<=hi&&t<f+1000;t++)k.push(a[t]|0);put({t:'rib',i:id,f,k})}}
function netLink(m){                                                           // messages of this section
  const k=m.from,fromHost=!host&&k==null;
  if(m.t=='rj'&&host&&k!=null&&NET.on&&m.c&&typeof m.c=='object'){const need={};
    for(const s in NET.inp){const id=+s;if(lobby.list[id]&&lobby.list[id].own===k)need[id]=NET.conf[id];else ribSend(q=>wr(conns[k],q),id,(+m.c[id]|0)+1)}
    for(const id in NET.quit)wr(conns[k],{t:'rq',i:+id,f:NET.quit[id]});wr(conns[k],{t:'rjc',c:need})}
  else if(m.t=='rjc'&&fromHost&&NET.on&&m.c&&typeof m.c=='object'){for(const id of NET.loc)if(m.c[id]!=null)ribSend(send,id,(+m.c[id]|0)+1)}
  else if(m.t=='rib'&&NET.on&&Array.isArray(m.k)&&m.k.length<=1000){if(k!=null&&!(lobby.list[m.i]&&lobby.list[m.i].own===k))return;const f=m.f|0,ra=NET.ra[m.i]|0;m.k.forEach((v,j)=>netRecv({i:m.i,f:f+j,k:v,a:ra}))}
  else if(m.t=='bye'&&fromHost){LINK.bye=1;lostNow()}
  else if(m.t=='sy'&&fromHost&&NET.on)syRecv(m)
  else if(m.t=='ka'&&fromHost&&m.ov&&netLive()&&NET.stall>90)wr(conn,{t:'rs'})                        // the host has finished the match and I am stuck: ask for the final state
  else if(m.t=='rs'&&host&&NET.on&&state=='over')netSync(1)}
/* ---------- once or twice a second: heartbeat, silence, deadlines ---------- */
function linkTick(){const t=performance.now();
  if(!netLive()){if(host)for(const k in LINK.hold)goneNow(+k);if(LINK.rj)LINK.rj=null;if(NET.on&&host)conns.forEach(c=>wr(c,{t:'ka',ov:state=='over'?1:0}));return}
  if(host){conns.forEach((c,k)=>{if(!c)return;wr(c,{t:'ka'});if(t-(LINK.rxk[k]||(LINK.rxk[k]=t))>NET_QUIET)netHold(k)});
    for(const k in LINK.hold)if(t>LINK.hold[k])goneNow(+k)}
  else if(LINK.rj){if(t>LINK.rj.until){lostNow();return}if(t>LINK.rj.next){LINK.rj.next=t+6500;netDial()}}
  else if(conn){wr(conn,{t:'ka'});if(t-LINK.rx>NET_QUIET)lost()}
  netWait()}
setInterval(()=>{try{linkTick()}catch(e){console.error(e)}},500);
addEventListener('pagehide',()=>{if(host)conns.forEach(c=>wr(c,{t:'bye'}));else wr(conn,{t:'bye'})});                // a closed tab is not a dropped line: nobody has to wait
function netWaitText(){const t=performance.now(),s=v=>Math.max(0,Math.ceil((v-t)/1000))+' s';if(LINK.rj)return'📡 Connection lost. Reconnecting… '+s(LINK.rj.until);
  const k=Object.keys(LINK.hold)[0];return k?'📡 Player '+(+k+1)+' lost the connection. Waiting '+s(LINK.hold[k])+'…':''}
/* ---------- desync repair: state transfer ----------
   stEnc() writes a snapshot as a table of nodes, so shared and circular references survive. Objects that belong to the static data (fighters, maps) are sent as a path, not as a copy. */
let ST_IX=null,ST_N=0;
function stIndex(){const n=Object.keys(C).length*1000+MAPS.length;if(ST_IX&&ST_N===n)return ST_IX;ST_IX=new Map();ST_N=n;
  const go=(o,p)=>{if(!o||typeof o!='object'||!plain(o)||ST_IX.has(o))return;ST_IX.set(o,p);for(const k in o)go(o[k],p.concat(k))};go(C,['C']);MAPS.forEach((m,i)=>go(m,['M',String(i)]));for(const k in MAPS)if(!ST_IX.has(MAPS[k]))go(MAPS[k],['M',k]);return ST_IX}
function stEnc(s){const IX=stIndex(),T=[],id=new Map();
  const v=x=>{if(x===undefined)return{u:1};if(x===null||typeof x=='string'||typeof x=='boolean')return x;
    if(typeof x=='number')return Number.isFinite(x)&&!Object.is(x,-0)?x:{n:Object.is(x,-0)?'-0':String(x)};
    if(typeof x!='object'||!plain(x))throw new Error('state holds a '+typeof x);
    const p=IX.get(x);if(p)return{s:p};let i=id.get(x);if(i==null){i=T.length;id.set(x,i);T.push(0);T[i]=Array.isArray(x)?{a:Array.from(x,v)}:{o:Object.keys(x).filter(k=>k!='A').map(k=>[k,v(x[k])]),k:KEEP.has(x)?1:0}}return{r:i}};
  const r=v(s);return JSON.stringify({r,T})}
function stDec(str){const{r,T}=JSON.parse(str),N=T.map(n=>n.a?[]:{});
  const v=x=>{if(x===null||typeof x!='object')return x;if(x.u)return undefined;if(x.n!=null)return x.n=='-0'?-0:Number(x.n);
    if(x.s){let o=x.s[0]=='C'?C:MAPS;for(const k of x.s.slice(1)){if(!Object.prototype.hasOwnProperty.call(o,k))throw new Error('unknown path');o=o[k]}return o}
    if(!N[x.r])throw new Error('bad reference');return N[x.r]};
  T.forEach((n,i)=>{if(n.a)n.a.forEach((x,j)=>N[i][j]=v(x));else for(const[k,x]of n.o)if(k!='__proto__')N[i][k]=v(x)});T.forEach((n,i)=>{if(n.k)keepDeep(N[i])});return v(r)}
function netSync(ov){                                                           // host, right after a tick: every pending correction is already applied
  let f=Math.min(netMinConf()+1,TK),e=NET.S[f%NET.N];if(ov){f=TK+1;e={t:f,s:snap()};e.s.state='ko';e.s.kc=1}                       // ov: my match is over, so send its last moment
  if(!e||e.t!==f||NET.rb!=null)return;NET.syQ=0;NET.syT=f+60;NET.syN=(NET.syN|0)+1;
  const s=stEnc(e.s),c=Math.ceil(s.length/SY_CHUNK);for(let i=0;i<c;i++)send({t:'sy',n:NET.syN,i,c,f,d:s.slice(i*SY_CHUNK,(i+1)*SY_CHUNK)})}
function syRecv(m){if(!(m.c>0&&m.c<2000&&m.i>=0&&m.i<m.c)||typeof m.d!='string')return;let q=NET.syIn;if(!q||q.n!==m.n)q=NET.syIn={n:m.n,p:[],g:0};if(q.p[m.i]==null){q.p[m.i]=m.d;q.g++}
  if(q.g===m.c){NET.syIn=null;try{netAdopt(m.f|0,stDec(q.p.join('')))}catch(e){console.error('state repair failed',e)}}}
function netAdopt(f,s){                                                       // guest: the host's state before tick f replaces mine, then catch up to the present
  const cur=Math.max(TK,f-1),old=players,pos=old.map(p=>[p.x,p.y]),keep=[pt,fx,nums,shake,koFx,koFlash];if(!s.players||s.players.length!==old.length)throw new Error('line-up differs');
  NET.rb=null;NET.S=new Array(NET.N);for(const k in NET.H)if(+k>=f)delete NET.H[k];
  for(const id in NET.used){const u=NET.used[id];if(u.length>f)u.length=f}if(REC.on)for(const id in REC.in){const a=REC.in[id];if(a.length>f)a.length=f}
  pt=[];fx=[];nums=[];NET.re=1;SFXR.q=[];
  try{NET.S[f%NET.N]={t:f,s};unsnap(dclone(s));players.forEach((p,i)=>{for(const k of['ctrl','gma','col','trl','ttl','vp'])p[k]=old[i][k]});
    while(TK<cur&&players.length){if(TK+1!==f)saveSnap(TK+1);step()}}
  finally{NET.re=0;[pt,fx,nums,shake,koFx,koFlash]=keep;SFXR.q=null}
  NET.fixed=(NET.fixed|0)+1;players.forEach((p,i)=>{const A=p.A,o=pos[i];if(!A||!o)return;const dx=o[0]-p.x,dy=o[1]-p.y;if(Math.abs(dx)+Math.abs(dy)<160){A.cx=(A.cx||0)+dx;A.cy=(A.cy||0)+dy}})}
