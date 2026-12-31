/* ===================== DAILY CHALLENGE =====================
   Everybody gets the same fighter, three rivals, arenas and twist for one local calendar day, without a server: all of it is worked out from the day number (dayPlan).
   It runs on the Arcade chain (GNT.mode 'daily'): three one-round fights, a defeat ends the attempt, the best score of the day counts. The CPU is always Normal, so scores can be compared.
   A twist is a law for the whole match (l = LAWS index, the same switch as a revenge twist) or values in the line-up. No rule of the simulation knows about this mode. */
const DAILY_KEY='stickbrawl.daily.v1',DAY_N=3,DAY_0=Date.UTC(2026,11,29)/864e5;                       // challenge #1 = 30 December 2026
const DTW=[0,1,2,3,4].map(l=>({l,n:LAWS[l].n,ic:LAWS[l].ic,d:LAWS[l].d})).concat([{n:'FULL POWER',ic:'⚡',d:'Everyone starts with a full ultimate',ult:100},{n:'FAST FEET',ic:'👟',d:'Everyone runs 35% faster',spd:1.35},{n:'GIANT RIVALS',ic:'🗿',d:'Rivals are huge and have 15% more health',sz:1.4,hp:1.15}]);
const dayNow=(t=new Date())=>Date.UTC(t.getFullYear(),t.getMonth(),t.getDate())/864e5-DAY_0;
function dayRng(s){return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}      // its own generator: never touches rnd()
function dayMix(L,r){L=[...L];for(let i=L.length-1;i>0;i--){const j=r()*(i+1)|0;[L[i],L[j]]=[L[j],L[i]]}return L}
function dayTurn(L,n,k){const b=Math.floor(n/L.length);return dayMix(L,dayRng(b*7919+k))[n-b*L.length]}                                           // everything in L comes once before anything repeats
function dayPlan(n){const K=Object.keys(C).filter(k=>k!='custom'),r=dayRng(n*104729+17),cls=dayTurn(K,n,1),maps=dayMix([0,1,2,3,4,5],r);
  return{n,cls,tw:dayTurn(DTW,n,2),foes:dayMix(K.filter(k=>k!=cls),r).slice(0,DAY_N),maps:maps.slice(0,DAY_N),sd:maps.map(()=>r()*4294967296>>>0)}}
function dayLoad(){try{const o=JSON.parse(localStorage.getItem(DAILY_KEY)||'null');if(o&&typeof o=='object'&&Number.isInteger(o.n))return{n:o.n,score:o.score|0,wins:Math.max(0,Math.min(DAY_N,o.wins|0)),tries:o.tries|0,str:o.str|0}}catch(e){}return null}
function daySave(o){try{localStorage.setItem(DAILY_KEY,JSON.stringify(o))}catch(e){}}
const dayRec=n=>{const o=dayLoad();return o&&o.n==n?o:null},dayStr=n=>{const o=dayLoad();return o&&(o.n==n||o.n==n-1)?o.str:0};          // today's result · days in a row, still alive if yesterday was played
const dayPts=v=>(v|0).toLocaleString('en-US')+' points',dayTries=v=>v+(v==1?' try':' tries');
function dayStart(){const n=dayNow(),P=dayPlan(n),o=dayRec(n);daySave(o?{...o,tries:o.tries+1}:{n,score:0,wins:0,tries:1,str:dayStr(n)+1});
  gntSolo();GNT.sel='';Object.assign(GNT,{on:1,mode:'daily',day:P,df:1,cls:P.cls,i:0,wins:0,score:0,lives:1,hp:null,ult:0,hb:null,over:0});aiOn=1;gntFight()}
function dayFoe(i){const P=GNT.day,cls=P.foes[i],k=C[cls],n=i/(DAY_N-1),t=P.tw;
  return{own:0,cls,ctrl:'ai',name:'CPU '+(i+1),hp:Math.round(k.hp*(.8+.3*n)*(t.hp||1)),spd:t.spd||1,o:{aggr:.8+.6*n,dmgx:.85+.3*n,...(t.sz?{sz:t.sz}:{})}}}
function dayFight(){const P=GNT.day,t=P.tw;setMap(P.maps[GNT.i]);                                      // gntFight() of this mode
  startList([{own:0,cls:P.cls,ctrl:'kb',spd:t.spd||1},dayFoe(GNT.i)],P.sd[GNT.i],{lw:-1,su:-1,sn:0,tw:t.l==null?-1:t.l});players[0].ult=Math.max(GNT.ult||0,t.ult||0);players[1].ult=t.ult||0;if(GNT.hb)players[0].hb=GNT.hb}
function dayOver(){                                                          // the attempt is over: keep the best of its day, returns the line under the headline
  const n=GNT.day.n,o=dayRec(n)||{n,score:0,wins:0,tries:1,str:1},rec=GNT.score>o.score;if(rec){o.score=GNT.score;o.wins=GNT.wins}daySave(o);if(GNT.wins>=DAY_N){progWin(GNT.cls);ach('daily')}if(o.str>=7)ach('week');
  return GNT.wins+' of '+DAY_N+' wins · '+dayPts(GNT.score)+(rec?' · New best today!':o.score?' · Best today: '+dayPts(o.score):'')}
const daySq=w=>'🟩'.repeat(w)+(w<DAY_N?'🟥'+'⬜'.repeat(DAY_N-1-w):'');
function dayShare(n){const P=dayPlan(n),o=dayRec(n);if(!o)return'';const web=/^https?:$/.test(location.protocol)?'\n'+location.origin+location.pathname:'';
  return'Stick Brawl Daily #'+n+'\n'+C[P.cls].n+' · '+P.tw.ic+' '+P.tw.n+'\n'+daySq(o.wins)+' '+dayPts(o.score)+'\n'+dayTries(o.tries)+(o.str>1?' · 🔥 '+o.str+' days in a row':'')+web}
function dayCopy(b,n){const t=dayShare(n);if(!t)return;copy(t);const s=b.textContent;if(s=='Copied!')return;b.textContent='Copied!';setTimeout(()=>b.textContent=s,1400)}
const dayHud=()=>'DAILY #'+GNT.day.n+'  ·  FIGHT '+(GNT.i+1)+' / '+DAY_N+'  ·  '+GNT.day.tw.n;
const DUI={n:0};
function dayRender(){const n=DUI.n=dayNow(),P=dayPlan(n),o=dayRec(n),s=dayStr(n),bg=(c,x)=>'<div class="badge"><i style="'+artBg(C[c],C[c].col,0)+'"></i><div><b>'+esc(C[c].n)+'</b><small>'+x+'</small></div></div>';
  $('dyn').textContent='#'+n+' · '+new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
  $('dyp').innerHTML='<div><h3>You play</h3>'+bg(P.cls,esc(C[P.cls].role))+'</div><div><h3>Today\'s twist</h3><div class="dytw"><b>'+P.tw.ic+' '+P.tw.n+'</b><small>'+P.tw.d+'</small></div></div>';
  $('dyf').innerHTML=P.foes.map((c,i)=>bg(c,'Fight '+(i+1)+' · '+esc(MAPS[P.maps[i]].n))).join('');
  $('dyr').textContent=(o?daySq(o.wins)+'  Best today: '+dayPts(o.score)+' · '+dayTries(o.tries):'Win all three fights. One defeat ends the attempt, but you can try again all day.')+(s?' · 🔥 '+s+(s==1?' day':' days in a row'):'');
  $('dygo').textContent=o?'Try again':'Play';$('dysh').style.display=o?'':'none'}
function dayOpen(){if(state!='menu')return;show('daily');dayRender();$('dygo').focus({preventScroll:true})}
const dayDue=()=>$('dyb').classList.toggle('due',!dayRec(dayNow()));                                   // menu button: a dot until today's challenge was played
$('dyb').onclick=dayOpen;$('dyback').onclick=()=>show('menu');$('dysh').onclick=e=>dayCopy(e.currentTarget,DUI.n);
$('dygo').onclick=()=>{if(state!='menu')return;if(DUI.n!=dayNow()){dayRender();return}dayStart()};     // past midnight: show the new challenge first
$('gtsh').onclick=e=>{if(GNT.on&&GNT.over&&GNT.mode=='daily')dayCopy(e.currentTarget,GNT.day.n)};
addEventListener('keydown',e=>{if(e.key=='Escape'&&$('daily').classList.contains('on'))show('menu')});
