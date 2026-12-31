/* ===================== 🔌 ROOM LINK: how two browsers find and reach each other =====================
   DIRECT: PeerJS + WebRTC. Fast, but some routers and mobile networks refuse direct connections, and the free relay servers PeerJS came with are gone.
   RELAY : the fallback. The same messages travel through a public MQTT broker over a secure WebSocket: a little slower, but it passes any firewall that lets
           web pages through. The host listens on every broker, the guest tries them in order. Topics: stkbrawl2/<room>/h (to the host), /<guest id>.
   A broker may lose or repeat a packet, and netRecv() needs every input exactly once and in order: so packets are numbered, acknowledged and sent again.
   Rooms are public to anyone who knows the code, and brokers can read what they carry: nothing private is ever sent (inputs, fighters, emotes).
   roomHost() and roomDial() return the object kept in `peer`; both kinds of connection look the same: open, metadata, on(), send(), close(). */
const NET_VER='__BUILD__';                                                    // fingerprint of the code (build.js): two different builds would drift apart
// [address, ms a guest waits before trying it, ms between two packets]. Measured 2026-12-26: HiveMQ and Mosquitto deliver 30 packets a second, EMQX silently drops
// everything above about 10 a second for one connection, so it comes last and its packets are bigger and rarer.
const RLY={urls:[['wss://broker.hivemq.com:8884/mqtt',0,33],['wss://test.mosquitto.org:8081/mqtt',2500,33],['wss://broker.emqx.io:8084/mqtt',5000,125]],mk:u=>new MqSock(u),again:700,dead:12000,lead:4500};
const ICE={config:{iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}]}};
const rlyId=()=>{const a=new Uint8Array(8);crypto.getRandomValues(a);return[...a].map(v=>v.toString(16).padStart(2,'0')).join('')},rlyTopic=(code,w)=>'stkbrawl2/'+code+'/'+w;
class Emit{constructor(){this.h={}}on(e,f){(this.h[e]||(this.h[e]=[])).push(f);return this}emit(e,...a){for(const f of(this.h[e]||[]).slice())f(...a)}}
/* ---------- the little of MQTT 3.1.1 that is needed: connect, subscribe, publish without receipt, ping ---------- */
const mqStr=s=>{const b=new TextEncoder().encode(s);return[b.length>>8,b.length&255,...b]};
class MqSock{
  constructor(url){this.url=url;this.subs=new Map();this.up=false;this.dead=false;this.pause=1000;this.dial()}
  dial(){if(this.dead)return;let w;try{w=new WebSocket(this.url,'mqtt')}catch(e){this.retry();return}
    this.w=w;this.buf=new Uint8Array(0);w.binaryType='arraybuffer';w.onopen=()=>this.put(0x10,[...mqStr('MQTT'),4,2,0,120,...mqStr('sb'+rlyId())]);
    w.onmessage=e=>{if(this.w===w)this.feed(new Uint8Array(e.data))};w.onclose=()=>{if(this.w!==w)return;this.up=false;clearInterval(this.pi);this.retry()}}
  retry(){if(this.dead)return;clearTimeout(this.rt);this.rt=setTimeout(()=>this.dial(),this.pause);this.pause=Math.min(15000,this.pause*2)}
  put(type,body){const n=body.length,l=[];let v=n;do{let b=v%128;v=v/128|0;if(v)b|=128;l.push(b)}while(v);const a=new Uint8Array(1+l.length+n);a[0]=type;a.set(l,1);a.set(body,1+l.length);try{if(this.w.readyState==1)this.w.send(a)}catch(e){}}
  feed(d){let b=new Uint8Array(this.buf.length+d.length);b.set(this.buf);b.set(d,this.buf.length);
    for(;;){let i=1,m=1,n=0,c;if(b.length<2)break;do{if(i>=b.length||i>4){c=-1;break}c=b[i++];n+=(c&127)*m;m*=128}while(c&128);if(c<0||b.length<i+n)break;const t=b[0]>>4,p=b.subarray(i,i+n);b=b.subarray(i+n);this.packet(t,p)}
    this.buf=b.slice()}
  packet(t,p){if(t==2){if(p[1]){try{this.w.close()}catch(e){}return}this.up=true;this.pause=1000;for(const s of this.subs.keys())this.ask(s);clearInterval(this.pi);this.pi=setInterval(()=>this.put(0xC0,[]),40000);if(this.onup)this.onup()}
    else if(t==3){const n=p[0]<<8|p[1],D=new TextDecoder(),f=this.subs.get(D.decode(p.subarray(2,2+n)));if(f)f(D.decode(p.subarray(2+n)))}}
  ask(topic){this.put(0x82,[0,1,...mqStr(topic),0])}
  sub(topic,f){this.subs.set(topic,f);if(this.up)this.ask(topic)}
  pub(topic,s){if(!this.up)return;const h=mqStr(topic),d=new TextEncoder().encode(s),a=new Uint8Array(h.length+d.length);a.set(h);a.set(d,h.length);this.put(0x30,a)}
  close(){this.dead=true;clearTimeout(this.rt);clearInterval(this.pi);this.up=false;try{this.w&&this.w.close()}catch(e){}}}
/* ---------- one connection through a broker ---------- */
class RelayConn extends Emit{
  constructor(sock,out,id,md){super();Object.assign(this,{sock,out,id,metadata:md,open:false,relay:1,q:[],un:[],n:0,exp:1,re:new Map(),tx:0,rx:performance.now(),due:0});sock.users=(sock.users|0)+1;this.tm=setInterval(()=>this.tick(),33)}
  gap(){const g=this.sock.gap||33;return g>33?g*Math.max(1,this.sock.users):g}                       // guests on a slow broker share its allowance
  pkt(o){this.tx=performance.now();this.due=0;this.sock.pub(this.out,JSON.stringify({g:this.id,a:this.exp-1,...(this.re.size?{w:this.exp}:{}),...(this.f?{f:this.f}:{}),...o}));this.f=''}   // a = got all up to here, w = this one is missing
  late(t){return this.un.length&&t-this.un[0].t>RLY.again}                                          // a lost packet blocks everything behind it: it goes before new messages
  send(m){if(!this.open)return;const t=performance.now();this.q.push(JSON.stringify(m));if(m.t=='bye'||t-this.tx>=this.gap()&&!this.late(t))this.flush()}                      // several messages share a packet
  fast(m){if(!this.open)return;this.f=JSON.stringify(m);if(performance.now()-this.tx>=this.gap())this.pkt({k:'d'})}      // only the newest one matters (a place in the online duel): may be lost, never waits for a lost packet
  flush(){while(this.q.length){let k=0,n=0;while(k<this.q.length&&(n+=this.q[k].length)<24000||!k)k++;const u={n:++this.n,m:this.q.splice(0,k),t:performance.now()};this.un.push(u);this.pkt({k:'d',n:u.n,m:u.m})}}
  tick(){const t=performance.now(),g=this.gap();if(!this.open)return;if(t-this.rx>RLY.dead){this.close();return}if(t-this.tx<g-4)return;
    if(this.late(t))for(const u of this.un.slice(0,g>33?1:10)){if(t-u.t<=RLY.again)break;u.t=t;this.pkt({k:'d',n:u.n,m:u.m})}
    else if(this.q.length)this.flush();else if(this.f||this.due&&t-this.tx>Math.max(90,g)||t-this.tx>1500)this.pkt({k:'d'})}
  get(p){if(this.dead)return;this.rx=performance.now();if(p.k=='x'){this.end();return}if(p.a>0)while(this.un.length&&this.un[0].n<=p.a)this.un.shift();
    if(p.w&&this.un.length&&this.un[0].n===p.w&&this.rx-this.un[0].t>300)this.un[0].t=-1e9;             // the other side sees a gap: send it again on the next tick
    if(typeof p.f=='string'){let m=null;try{m=JSON.parse(p.f)}catch(e){}if(m&&m.t=='dm')this.emit('data',m);if(this.dead)return}
    if(!Number.isInteger(p.n)||!Array.isArray(p.m))return;this.due=1;if(p.n>=this.exp&&p.n<this.exp+2000)this.re.set(p.n,p.m);
    while(!this.dead&&this.re.has(this.exp)){const L=this.re.get(this.exp);this.re.delete(this.exp++);for(const s of L){let m=null;try{m=JSON.parse(s)}catch(e){}if(m&&typeof m=='object')this.emit('data',m)}}}
  end(){if(this.dead)return;this.dead=1;this.sock.users--;this.open=false;clearInterval(this.tm);this.emit('close')}
  close(){if(this.dead)return;if(this.open)this.flush();this.pkt({k:'x'});this.end()}}
const rlyRead=s=>{try{const p=JSON.parse(s);return p&&typeof p=='object'?p:null}catch(e){return null}};
/* ---------- the host's side of a room: f = {ready, conn(c), dup, fail} ---------- */
function roomHost(code,f){
  const R={destroyed:false,p:null,cs:new Map(),socks:[],up:0},ready=()=>{if(R.destroyed||R.up)return;R.up=1;clearTimeout(R.tm);f.ready()};
  if(typeof Peer=='function')try{const p=R.p=new Peer('stkbrawl-'+code,ICE);peerKeep(p);p.on('open',ready);p.on('connection',c=>{if(!R.destroyed)f.conn(c)});p.on('error',e=>{if(e.type=='unavailable-id'&&!R.destroyed)f.dup()})}catch(e){}
  const gone=new Set();
  for(const[u,,gap]of RLY.urls){const s=RLY.mk(u);s.gap=gap;R.socks.push(s);s.onup=ready;s.sub(rlyTopic(code,'h'),x=>{const p=rlyRead(x);if(!p||R.destroyed||!/^[0-9a-f]{16}$/.test(p.g)||gone.has(p.g))return;let c=R.cs.get(p.g);
    if(p.k!='o'){if(c&&c.sock===s)c.get(p);return}
    if(!c){if(R.cs.size>=12)return;c=new RelayConn(s,rlyTopic(code,p.g),p.g,p.md);R.cs.set(p.g,c);c.on('close',()=>{R.cs.delete(p.g);gone.add(p.g)});f.conn(c)}
    if(c.sock===s&&!c.dead){c.rx=performance.now();c.pkt({k:'a'});if(!c.open){c.open=true;c.emit('open')}}})}
  R.tm=setTimeout(()=>{if(!R.up&&!R.destroyed)f.fail()},12000);
  R.destroy=()=>{if(R.destroyed)return;R.destroyed=true;clearTimeout(R.tm);for(const c of[...R.cs.values()])c.close();setTimeout(()=>R.socks.forEach(s=>s.close()),200);try{R.p&&R.p.destroy()}catch(e){}};return R}
/* ---------- a guest dials a room: direct first, after `lead` ms (or as soon as that fails) also through the relay. The first line that opens is used ---------- */
function roomDial(code,md,lead,f){                                            // f = {open(c), relay(), fail('none' | 'net')}
  const D={destroyed:false,p:null,socks:[],ts:[],won:null,why:''},id=rlyId(),
    win=c=>{if(D.destroyed||D.won){try{c.close()}catch(e){}return false}D.won=c;D.ts.forEach(clearTimeout);clearTimeout(D.t1);clearTimeout(D.t2);clearInterval(D.t3);D.socks.forEach(s=>{if(s!==c.sock)s.close()});if(c.relay&&D.p)try{D.p.destroy()}catch(e){}f.open(c);return true},
    end=()=>{if(D.destroyed||D.won)return;const w=D.why;D.destroy();f.fail(w)},limit=ms=>{clearTimeout(D.t2);D.t2=setTimeout(end,ms)},
    relay=()=>{if(D.destroyed||D.won||D.t3)return;clearTimeout(D.t1);if(f.relay)f.relay();limit(D.why=='none'?10000:16000);
      for(const[u,at,gap]of RLY.urls)D.ts.push(setTimeout(()=>{if(D.destroyed||D.won)return;const s=RLY.mk(u),hi=()=>s.pub(rlyTopic(code,'h'),JSON.stringify({g:id,k:'o',md}));s.gap=gap;D.socks.push(s);s.onup=hi;s.hi=hi;let c=null;
        s.sub(rlyTopic(code,id),x=>{const p=rlyRead(x);if(!p||p.g!==id)return;if(c){if(p.k!='a')c.get(p);return}if(p.k!='a'||D.won||D.destroyed)return;
          c=new RelayConn(s,rlyTopic(code,'h'),id,md);c.open=true;c.on('close',()=>setTimeout(()=>s.close(),200));win(c)})},md.rj!=null?at*.3:at));
      D.t3=setInterval(()=>D.socks.forEach(s=>s.hi()),900)};
  if(typeof Peer=='function')try{const p=D.p=new Peer(undefined,ICE);p.on('open',()=>{if(D.destroyed||D.won)return;const c=p.connect('stkbrawl-'+code,{reliable:true,serialization:'json',metadata:md});c.on('open',()=>win(c))});
    p.on('error',e=>{if(D.won)return;D.why=e.type=='peer-unavailable'?'none':D.why||'net';relay()})}catch(e){}
  if(D.p&&lead>0)D.t1=setTimeout(relay,lead);else D.t1=setTimeout(relay,0);          // never before the caller has its object
  D.destroy=()=>{if(D.destroyed)return;D.destroyed=true;D.ts.forEach(clearTimeout);clearTimeout(D.t1);clearTimeout(D.t2);clearInterval(D.t3);if(D.won)try{D.won.close()}catch(e){}setTimeout(()=>D.socks.forEach(s=>s.close()),200);try{D.p&&D.p.destroy()}catch(e){}};return D}
