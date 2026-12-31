/* ===================== 💬 SOCIAL: emotes, quick rematch, best of 3 / 5, shared looks =====================
   None of this touches the simulation. Emotes ('em') and rematch votes ('rv' guest -> host, 'rvs' host -> guests) are extra messages; the number of rounds
   travels in the match start (ph.ft), and the look of a fighter in its line-up entry (lk), checked against the known list on every client. */
const EMO=['👋 Hi!','👍 Nice!','😂 Haha','😱 Whoa!','🙏 Sorry','🔥 Let\'s go!','🤝 Good game','🔁 Again?'],EMOS={},EMO_T=2600;
const emoOn=()=>SET.emotes!==false&&isOnline()&&!REP.on&&(state=='sel'||state=='over'||NET.on)&&(host?conns.some(Boolean):!!conn);
let emoLast=0;
function emoSend(i){const t=performance.now();if(!emoOn()||!EMO[i]||t-emoLast<900)return;emoLast=t;send({t:'em',e:i});emoShow(cid,i);$('emob').classList.remove('open')}
function emoRecv(m){const k=m.from|0,o=EMOS[k],i=m.e|0;if(SET.emotes===false||!EMO[i]||k<0||k>3||o&&performance.now()-o.t<600)return;emoShow(k,i)}
function emoShow(k,i){EMOS[k]={i,t:performance.now()};snd('hov');const d=document.createElement('div');d.textContent='P'+(k+1)+'  '+EMO[i];const f=$('emof');f.appendChild(d);while(f.children.length>4)f.firstChild.remove();setTimeout(()=>d.remove(),EMO_T+600)}
function emoTick(){const on=emoOn(),e=$('emob');if(e.classList.contains('on')!==on){e.classList.toggle('on',on);if(!on)e.classList.remove('open')}}
function emoDraw(){if(!NET.on)return;const t=performance.now();for(const k in EMOS){const o=EMOS[k],q=(t-o.t)/EMO_T;if(q>=1){delete EMOS[k];continue}const p=players.find(x=>x.own==k&&x.alive);if(!p)continue;
  const a=anim(p),x=a.rx,y=a.ry-150*(p.sz||1),s=EMO[o.i];ctx.save();ctx.globalAlpha=q>.85?(1-q)/.15:1;ctx.font='bold 17px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';const w=ctx.measureText(s).width+22;
  ctx.fillStyle='rgba(255,255,255,.95)';ctx.strokeStyle=p.col;ctx.lineWidth=3;ctx.beginPath();ctx.roundRect?ctx.roundRect(x-w/2,y-16,w,32,14):ctx.rect(x-w/2,y-16,w,32);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(x-6,y+16);ctx.lineTo(x+6,y+16);ctx.lineTo(x,y+25);ctx.fill();ctx.fillStyle='#111827';ctx.fillText(s,x,y+1);ctx.restore()}}
$('emol').innerHTML=EMO.map((e,i)=>'<button data-em="'+i+'"><small>'+(i+1)+'</small> '+e+'</button>').join('');
$('emot').onclick=e=>{e.currentTarget.blur();$('emob').classList.toggle('open')};$('emol').onclick=e=>{const b=e.target.closest('[data-em]');if(b){b.blur();emoSend(+b.dataset.em)}};
addEventListener('keydown',e=>{const m=/^Digit([1-8])$/.exec(e.code);if(m&&!e.repeat&&!GAME_CODES.has(e.code)&&!/INPUT|TEXTAREA/.test(e.target.tagName)&&emoOn())emoSend(m[1]-1)});
/* ---------- best of 3 / 5 ---------- */
const winNeed=()=>PH.ft==3?3:2,boText=()=>'Best of '+(BO*2-1);
function boPaint(){const b=$('bo'),v=state=='sel'&&!solo&&!story.on&&!GNT.sel&&!sportMode&&!chaseMode&&!coopMode&&(localMode||isOnline());b.style.display=v?'':'none';b.textContent=boText();b.disabled=!host;dfPaint()}
$('bo').onclick=()=>{if(!host||state!='sel')return;BO=BO==2?3:2;boPaint();if(!localMode)ros()};
/* ---------- quick rematch: same fighters, same arena. Online everybody has to agree ---------- */
const RV={v:{},n:0,of:0};
const rvOf=()=>1+conns.filter(Boolean).length;
function rvReset(){RV.v={};RV.n=RV.of=0;rvPaint()}
function rvPaint(){const b=$('rmq');if(!b)return;const on=!solo&&!story.on&&!GNT.on;b.style.display=on?'':'none';b.textContent=isOnline()&&RV.n?'⚡ Rematch '+RV.n+' / '+RV.of:'⚡ Quick Rematch';b.classList.toggle('on',!!RV.v[cid])}
function rvStart(){const list=lobby.list&&noRd(lobby.list);if(!list||!list.length)return;const ph=phFor(list);if(localMode){startList(list,null,ph);return}
  NET.on=0;const sd=newSeed(),lm=lobbyMap();send({t:'go',list,map:lm,tm:teamMode,tg:tagMode,ch:chaseMode,sm:sportMode,mc:MAPS[lm].custom?MAPS[lm].code:0,sd,ph});startList(list,sd,ph)}
function rvVote(k){                                                           // host
  if(!host||state!='over'||k&&!conns[k])return;RV.v[k]=1;const ks=[0,1,2,3].filter(i=>i==0||conns[i]);RV.n=ks.filter(i=>RV.v[i]).length;RV.of=ks.length;
  if(lobby.list.some(s=>s.own&&!conns[s.own])){send({t:'rvs',n:0,of:0});$('wmsg').textContent='A player left: use Change Fighters instead.';RV.v={};RV.n=0;rvPaint();return}
  if(RV.n>=RV.of&&RV.of>1){rvStart();return}send({t:'rvs',n:RV.n,of:RV.of});rvPaint()}
$('rmq').onclick=()=>{if(REP.on||state!='over')return;if(localMode){rvStart();return}if(!isOnline())return;if(host){if(rvOf()<2){$('wmsg').textContent='Everyone else has left.';return}rvVote(0)}else if(conn){RV.v[cid]=1;sendTo(0,{t:'rv'});rvPaint()}};
/* ---------- shared looks ---------- */
function myLook(c){const e=PROG.eq[c];if(!e||!C[c])return null;const ok=(L,v)=>v&&L.some(o=>o.id===v&&cosOk(o,c))?v:'',l={c:ok(COS_C,e.c),t:ok(COS_T,e.t),n:ok(COS_N,e.n),p:ok(COS_P,e.p)};return l.c||l.t||l.n||l.p?l:null}
function okLook(l){if(!l||typeof l!='object')return null;const ok=(L,v)=>typeof v=='string'&&v&&L.some(o=>o.id===v)?v:'',r={c:ok(COS_C,l.c),t:ok(COS_T,l.t),n:ok(COS_N,l.n),p:ok(COS_P,l.p)};return r.c||r.t||r.n||r.p?r:null}   // from the network: only values from our own lists
const lookMsg=()=>({lk:myLook(sel),lk2:myLook(partner)}),lookPut=(p,l)=>{if(l.c)p.col=l.c;if(l.t)p.trl=l.t;if(l.n)p.ttl=l.n;if(l.p)p.vp=l.p};
