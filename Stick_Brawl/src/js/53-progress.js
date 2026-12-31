/* ===================== 🏅 ACHIEVEMENTS + FIGHTER MASTERY =====================
   PROG = {a: {achievement id: time}, x: {fighter: mastery points}, eq: {fighter: {c: colour, t: trail, n: title}}, w: wins, wf: {fighter: 1}, tut, th: menu theme}. Saved on this device.
   Every mastery point also counts towards the UNLOCK TRACK (ULK): looks, victory poses and menu themes for the whole roster.
   Rewards are looks only. cosApply() puts them on the fighter at spawn as p.col / p.trl / p.ttl, which no rule and no checksum reads.
   Online every player's look travels in the line-up (see 57-social). */
const PROG_KEY='stickbrawl.progress.v1',LV_AT=[3,10,25,45,75];                  // points needed for level 1..5
const PROG=(()=>{const D={v:1,a:{},x:{},eq:{},w:0,wf:{},tut:0,th:''};try{const s=JSON.parse(localStorage.getItem(PROG_KEY)||'null');if(s&&typeof s=='object')for(const k in D)if(typeof s[k]==typeof D[k]&&s[k]!==null)D[k]=s[k]}catch(e){}return D})();
function progSave(){try{localStorage.setItem(PROG_KEY,JSON.stringify(PROG))}catch(e){}}
const ACH=[['student','🎓','Student','Finish the tutorial'],['first','🥇','First Blood','Win a match'],['ten','🔥','Regular','Win 10 matches'],['fifty','👑','Legend','Win 50 matches'],
 ['five','🎭','Many Faces','Win with 5 different fighters'],['all','🌟','Full Roster','Win with every fighter'],['combo5','💥','Combo Starter','Land a 5-hit combo'],['combo10','🌪️','Combo Master','Land a 10-hit combo'],
 ['flawless','✨','Untouchable','Finish a winning fight at full health'],['story','📖','Storyteller','Finish a Story Mode campaign'],['arcade','🏯','Champion','Clear Arcade'],['onelife','💎','No Mistakes','Clear Arcade without losing a fight'],
 ['surv5','♾','Survivor','Win 5 fights in one Survival run'],['surv10','🛡️','Unbreakable','Win 10 fights in one Survival run'],['online','🌐','Connected','Win an online match'],['duel','🥊','Knockout','Win a First-Person Duel on Hard'],
 ['runner','🏁','Free Runner','Finish a Parkour time trial'],['smith','🗡️','Blacksmith','Save a weapon in the Workshop'],
 ['boss','👹','Giant Slayer','Defeat a boss'],['run','🗺️','Explorer','Complete an Expedition'],
 ['daily','📅','Day Won','Win all three fights of a Daily Challenge'],['week','🔥','Seven in a Row','Play the Daily Challenge 7 days in a row']];
/* UNLOCK TRACK: [points, kind, id, name, icon]. Kinds: p victory pose, h menu theme, c colour, t trail, n title. A lost match gives 1 point, a win 3.
   New rewards: add a row here, plus a pose in VPOSE, a hue in THEMES or a trail in trailFx(). Rows must stay sorted by points. */
const ULK=[[3,'p','cheer','Cheer','up'],[7,'h','sunset','Sunset','sun'],[12,'t','petals','Petals','spark'],[18,'p','bow','Bow','up'],[25,'h','lagoon','Lagoon','sun'],[33,'c','#7dd3fc','Sky','drop'],
 [42,'p','flex','Flex','up'],[52,'h','forest','Forest','sun'],[63,'t','bubbles','Bubbles','spark'],[75,'p','dance','Dance','up'],[90,'h','ember','Ember','sun'],[108,'c','#fda4af','Blossom','drop'],
 [128,'p','point','Your Turn','up'],[150,'h','noir','Noir','sun'],[175,'t','bolts','Lightning','spark'],[205,'p','lotus','Lotus','up'],[240,'h','gold','Gold','sun'],[280,'n','Icon','Icon','star']];
const ptsAll=()=>{let n=0;for(const k in PROG.x)n+=PROG.x[k]|0;return n},ulkNext=()=>ULK.find(u=>u[0]>ptsAll()),ulkOf=k=>ULK.filter(u=>u[1]==k).map(u=>({id:u[2],n:u[3],p:u[0]}));
const COS_C=[{id:'',n:'Standard',lv:0},{id:'#2dd4bf',n:'Teal',lv:1},{id:'#fbbf24',n:'Gold',lv:3},{id:'#f472b6',n:'Rose',lv:4},{id:'#e2e8f0',n:'Silver',lv:5},...ulkOf('c')],
 COS_T=[{id:'',n:'None',lv:0},{id:'sparks',n:'⚡ Sparks',lv:2},{id:'smoke',n:'☁ Smoke',lv:3},{id:'stars',n:'✦ Stars',lv:4},{id:'flames',n:'🔥 Flames',lv:5},...ulkOf('t')],
 COS_N=[{id:'',n:'None',lv:0},{id:'Rookie',n:'Rookie',lv:1},{id:'Veteran',n:'Veteran',lv:3},{id:'Master',n:'Master',lv:5},{id:'Champion',n:'Champion',a:'arcade'},{id:'Survivor',n:'Survivor',a:'surv10'},{id:'Legend',n:'Legend',a:'fifty'},...ulkOf('n')],
 COS_P=[{id:'',n:'None',lv:0},...ulkOf('p')],COS_H=[{id:'',n:'Night',lv:0},...ulkOf('h')];
const lvOf=c=>{const x=PROG.x[c]|0;let l=0;while(l<5&&x>=LV_AT[l])l++;return l},cosOk=(o,c)=>o.p?ptsAll()>=o.p:o.a?!!PROG.a[o.a]:lvOf(c)>=o.lv;
function ach(id){if(PROG.a[id])return;const A=ACH.find(a=>a[0]==id);if(!A)return;PROG.a[id]=Date.now();progSave();toast('🏅 '+A[2]+': '+A[3]);snd('bounty')}
const NX={g:0,nw:[],t:-1e9};                                                   // points of the last fight, for the strip on the result screens
function progXp(c,n){if(!C[c])return;const b=ptsAll(),o=lvOf(c);PROG.x[c]=(PROG.x[c]|0)+n;progSave();
  const q=performance.now();if(q-NX.t>4000){NX.g=0;NX.nw=[]}NX.t=q;NX.g+=n;const w=ULK.filter(u=>u[0]>b&&u[0]<=b+n);NX.nw.push(...w);for(const u of w)toast('Unlocked: '+u[3]+' '+ULK_K[u[1]]);if(w.length)snd('bounty');nxtPaint();
  if(c=='custom')return;const l=lvOf(c);if(l>o)toast('⬆ '+C[c].n+' mastery level '+l+': new looks in 🏅 Progress')}
function progWin(c){PROG.w++;if(c!='custom')PROG.wf[c]=1;const n=Object.keys(PROG.wf).filter(k=>C[k]).length;progSave();ach('first');if(PROG.w>=10)ach('ten');if(PROG.w>=50)ach('fifty');if(n>=5)ach('five');if(n>=Object.keys(C).filter(k=>k!='custom').length)ach('all')}
function progMatch(t){                                                        // end(): a versus / sport match is over
  if(REP.on||solo||story.on||!me)return;const on=!localMode,you=on?me:players[0];if(!you)return;
  if(SPORT=='race'&&players.length==1){ach('runner');return}
  const w=wins.findIndex(v=>v>=winNeed()),won=on||SPORT?/^🏆 (You|New)/.test(t):CH.on?you.id!==CH.it:w>=0&&w===unit(you);
  progXp(you.cls,won?3:1);if(won){progWin(you.cls);if(on)ach('online');if(!SPORT&&!CH.on&&you.alive&&you.hp>=you.mhp)ach('flawless')}}
function progStory(last){progXp(story.cls,last?5:2);if(last){progWin(story.cls);ach('story')}if(me&&me.alive&&me.hp>=me.mhp)ach('flawless')}   // saveCleared(): a chapter was won
function progGauntlet(G,p){progXp(G.cls,2);if(p.hp>=p.mhp)ach('flawless');if(G.mode=='survival'){if(G.wins>=5)ach('surv5');if(G.wins>=10)ach('surv10')}else if(G.i>=GNT_N){progWin(G.cls);ach('arcade');if(G.lives==3)ach('onelife')}}
function progDuel(c,dif){progXp(c,2);progWin(c);if(dif>=2)ach('duel')}
function progTick(){                                                          // main loop: combos are only read, never touched
  if(state!='play'||REP.on||roster.on||TUT.on||SPORT||!me)return;for(const p of players)if(p!==me&&p.lha===me.id&&p.cbN>=5&&fr-p.cbT<3){ach('combo5');if(p.cbN>=10)ach('combo10')}}
function progPassive(){if(DWPN.length)ach('smith');if(Object.keys(RPB.B).length)ach('runner')}
function cosApply(p,s){                                                       // spawn(): my own fighter only, never a duplicate / boss / sport kit
  if((REP.on||NET.on)&&!SPORT&&!p.pi){const l=okLook(s.lk);if(l)lookPut(p,l);return}                        // online and in replays: the look sent with the line-up
  if(REP.on||SPORT||p.pi||s.col||s.dark||!(p.ctrl=='kb'||p.ctrl=='kb1')||roster.on)return;const e=PROG.eq[p.cls];if(!e)return;
  const ok=(L,v)=>v&&L.some(o=>o.id===v&&cosOk(o,p.cls));if(ok(COS_C,e.c))p.col=e.c;if(ok(COS_T,e.t))p.trl=e.t;if(ok(COS_N,e.n))p.ttl=e.n;if(ok(COS_P,e.p))p.vp=e.p}
const PUI={c:'ninja'},ULK_K={p:'pose',h:'theme',c:'colour',t:'trail',n:'title'},ico=n=>'<svg aria-hidden="true"><use href="#i-'+n+'"/></svg>';
/* the next unlock, always in sight: a strip on every result screen (.nxt) and a chip on the main menu (#nxm) */
function nxtPaint(){const x=ptsAll(),u=ulkNext(),i=u?ULK.indexOf(u):ULK.length,a=i?ULK[i-1][0]:0,pc=u?Math.round((x-a)/(u[0]-a)*100):100,pb=u?Math.max(0,Math.round((x-NX.g-a)/(u[0]-a)*100)):100;
  const body=u?ico(u[4])+'<b>'+esc(u[3])+' <small>'+ULK_K[u[1]]+'</small></b>':ico('star')+'<b>All unlocked</b>',num=u?'<em>'+x+' / '+u[0]+'</em>':'';
  document.querySelectorAll('.nxt').forEach(e=>{e.innerHTML=(NX.nw.length?'<span class="nw">'+NX.nw.map(w=>ico(w[4])+esc(w[3])).join(' ')+' unlocked</span>':'')+'<span class="nx">'+body+'<span class="bt"><i style="--a:'+pb+'%;--b:'+pc+'%"></i></span>'+num+(NX.g?'<strong>+'+NX.g+'</strong>':'')+'</span>'});
  $('nxm').innerHTML=body+'<span class="bt"><i style="--a:'+pc+'%;--b:'+pc+'%"></i></span>'+num;$('nxm').title=u?'Next unlock: '+u[3]+' '+ULK_K[u[1]]+', '+(u[0]-x)+' points to go (win 3, loss 1)':'Every reward is unlocked'}
/* ---------- menu themes: the palette of 30-shapes.css and the menu backdrop with another hue; the bright accents stay ---------- */
const THEMES={sunset:[335,.85],lagoon:[200,.95],forest:[158,.8],ember:[12,.8],noir:[250,.06],gold:[42,.7]},TH_V={sky:'#24195c',pan2:'#2b1f69',panel:'#1d1450',up:'#33267f',hov:'#4a3aa6',ink:'#1a1147',deep:'#120c35'},TH_M=new Map();let TH_S=null,TH='';
function thCol(h,id){id=id==null?TH:id;const T=THEMES[id];if(!T)return h;const k=id+h;let v=TH_M.get(k);if(v)return v;
  const q=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255),M=Math.max(...q),m=Math.min(...q),s=(M-m)/(1-Math.abs(M+m-1)||1)*T[1],Y=q=>.2126*q[0]**2.2+.7152*q[1]**2.2+.0722*q[2]**2.2;let l=(M+m)/2,o;
  for(let i=0;i<30;i++,l*=.96){const a=s*Math.min(l,1-l);o=[0,8,4].map(n=>{const z=(n+T[0]/30)%12;return l-a*Math.max(-1,Math.min(z-3,9-z,1))});if(Y(o)<=Y(q)*1.8)break}                    // some hues look brighter: stay as dark as the original, so text keeps its contrast
  v='#'+o.map(x=>Math.round(255*x).toString(16).padStart(2,'0')).join('');TH_M.set(k,v);return v}
function applyTheme(){const o=COS_H.find(o=>o.id===PROG.th);TH=o&&THEMES[o.id]&&cosOk(o)?o.id:'';const S=document.documentElement.style;if(TH_S==null)TH_S=getComputedStyle(document.documentElement).getPropertyValue('--scene');
  for(const k in TH_V)TH?S.setProperty('--'+k,thCol(TH_V[k])):S.removeProperty('--'+k);
  TH?S.setProperty('--scene',TH_S.replace(/%23(24195c|2b1f69|1d1450|33257a|191042)/g,(_,h)=>'%23'+thCol('#'+h).slice(1))):S.removeProperty('--scene')}
let PDT=0;                                                                     // Progress screen: the chosen fighter wearing the chosen look
function progDoll(now){const cv=$('pgd');if(!cv||!ARTOK||!$('prog').classList.contains('on'))return;const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;const d=Math.min(2,devicePixelRatio||1);if(cv.width!=Math.round(w*d)||cv.height!=Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}
  const c=cv.getContext('2d'),e=PROG.eq[PUI.c]||{},t=now/1000,k=C[PUI.c],z=cv.height/132;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);c.translate(cv.width/2,cv.height*.9);c.scale(z,z);c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(0,2,30,5,0,0,7);c.fill();
  const pz=COS_P.some(o=>o.id===e.p&&o.id&&cosOk(o,PUI.c))?e.p:'';VPS.id=pz;VPS.k=pz?1:0;VPS.t=t;try{drawFig(c,k.art,COS_C.some(o=>o.id&&o.id===e.c&&cosOk(o,PUI.c))?e.c:k.col,{t})}finally{VPS.k=0}}
function renderProg(){const n=ACH.filter(a=>PROG.a[a[0]]).length,c=PUI.c,x=PROG.x[c]|0,l=lvOf(c),e=PROG.eq[c]||{},nx=l<5?LV_AT[l]:0;
  $('pgn').textContent=n+' of '+ACH.length+' achievements · '+PROG.w+' win'+(PROG.w==1?'':'s');const X=ptsAll(),N=ulkNext();
  $('pgu').innerHTML=ULK.map(u=>{const on=X>=u[0],use=on&&(u[1]=='h'?TH:e[u[1]]||'')===u[2];return'<button class="ulk'+(on?' on':u===N?' nx':'')+(use?' use':'')+'"'+(on?' data-cf="'+u[1]+'" data-cv="'+(use?'':u[2])+'" aria-pressed="'+use+'"':' disabled')+' title="'+u[3]+' '+ULK_K[u[1]]+(on?': click to put it on or take it off':': '+(u[0]-X)+' points to go')+'">'+(u[1]=='h'?'<i style="background:linear-gradient(118deg,'+thCol('#4a3aa6',u[2])+' 50%,'+thCol('#24195c',u[2])+' 50%)"></i>':u[1]=='c'?'<i style="background:'+u[2]+'"></i>':ico(u[4]))+'<b>'+u[3]+'</b><small>'+(use?'On':on?'✓':u===N?X+' / '+u[0]:u[0])+'</small></button>'}).join('');
  {const q=$('pgu').querySelector('.nx');if(q&&PUI.c!==PUI.o)$('pgu').scrollLeft=q.offsetLeft-$('pgu').clientWidth/2+q.offsetWidth/2;PUI.o=PUI.c}
  $('pga').innerHTML=ACH.map(a=>'<div class="ach'+(PROG.a[a[0]]?' on':'')+'"><b>'+a[1]+' '+a[2]+'</b><small>'+a[3]+'</small></div>').join('');
  $('pgc').innerHTML=Object.keys(C).filter(k=>k!='custom').map(k=>'<button data-pc="'+k+'" class="'+(k==c?'on':'')+'" aria-pressed="'+(k==c)+'"><i style="'+artBg(C[k],(PROG.eq[k]||{}).c||C[k].col,0)+'"></i>'+esc(C[k].n)+'<small>Lv '+lvOf(k)+'</small></button>').join('');
  const row=(t,f,L)=>'<div class="cosr"><span>'+t+'</span><div>'+L.map(o=>{const ok=cosOk(o,c),A=o.a&&ACH.find(a=>a[0]==o.a);
    return'<button data-cf="'+f+'" data-cv="'+o.id+'" class="'+((f=='h'?TH:e[f]||'')===o.id?'on':'')+'"'+(ok?'':' disabled title="'+(A?'Achievement: '+A[2]:o.p?(o.p-ptsAll())+' more points':'Mastery level '+o.lv)+'"')+'>'+(f=='c'&&o.id?'<i style="background:'+o.id+'"></i>':f=='h'?'<i style="background:'+thCol('#4a3aa6',o.id)+'"></i>':'')+o.n+(ok?'':'<u>'+(A?'★':o.p?o.p:'Lv '+o.lv)+'</u>')+'</button>'}).join('')+'</div></div>';
  $('pgm').innerHTML='<canvas id="pgd" aria-hidden="true"></canvas><div class="cosl"><div class="cosh"><b>'+esc(C[c].n)+'</b> · Mastery level '+l+(nx?' · '+x+' / '+nx+' points':' · complete')+'<div class="bt"><div style="width:'+(nx?Math.round(x/nx*100):100)+'%"></div></div></div>'+row('Colour','c',COS_C)+row('Trail','t',COS_T)+row('Pose','p',COS_P)+row('Title','n',COS_N)+row('Menu','h',COS_H)+'</div>'}
function openProg(){if(state!='menu')return;progPassive();PUI.o='';show('prog');renderProg()}
$('prgb').onclick=$('nxm').onclick=openProg;$('pgback').onclick=()=>show('menu');
$('pgc').onclick=e=>{const b=e.target.closest('[data-pc]');if(b){PUI.c=b.dataset.pc;renderProg()}};
$('pgm').onclick=$('pgu').onclick=e=>{const b=e.target.closest('[data-cf]');if(!b||b.disabled)return;if(b.dataset.cf=='h'){PROG.th=b.dataset.cv;progSave();applyTheme();renderProg();return}const q=PROG.eq[PUI.c]||(PROG.eq[PUI.c]={});q[b.dataset.cf]=b.dataset.cv;progSave();renderProg()};
addEventListener('keydown',e=>{if(e.key=='Escape'&&$('prog').classList.contains('on'))show('menu')});
/* ---------- accessibility helpers (Settings) ---------- */
const noFlash=()=>SET.flash=='reduced',teamC=t=>SET.cb?(t?'#ff9f1c':'#3b9eff'):(t?'#f87171':'#60a5fa');     // blue / orange stay apart for every common type of colour blindness
const hpCol=(r,s,l)=>SET.cb?(r>.5?'#3b9eff':r>.25?'#ffd166':'#ff7a00'):'hsl('+r*120+','+s+'%,'+l+'%)';
function teamMarks(){                                                         // colourblind mode: a shape over every head in team fights (▲ team 1, ■ team 2)
  if(!SET.cb||!(TM()||TG.on||SPORT&&SPORT!='race'))return;for(const p of players){if(!p.alive||p.cutHide)continue;const a=anim(p),x=a.rx,y=a.ry-112*(p.sz||1);ctx.save();ctx.fillStyle=teamC(p.team);ctx.strokeStyle='#000';ctx.lineWidth=2.5;ctx.beginPath();
    if(p.team)ctx.rect(x-7,y-7,14,14);else{ctx.moveTo(x-9,y+7);ctx.lineTo(x+9,y+7);ctx.lineTo(x,y-9);ctx.closePath()}ctx.stroke();ctx.fill();ctx.restore()}}
applyTheme();nxtPaint();
