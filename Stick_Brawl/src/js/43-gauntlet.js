/* ===================== 🏯 ARCADE + ♾ SURVIVAL (one player against the CPU) =====================
   Both are chains of one-round fights built on the Local Party rules. Arcade: 8 rivals, harder each time, the last one a boss, 3 tries in total.
   Survival: endless rivals, your health carries over and only part of it heals between fights. GNT.sel = picking a fighter, GNT.on = a run is going.
   Fights use special HP / damage values, so they are not recorded as replays (see netBegin). */
const GNT_KEY='stickbrawl.gauntlet.v1',GNT_N=8,GNT_HEAL=.3;
const GNT_NM={arcade:'🏯 Arcade',survival:'♾ Survival',run:'🗺️ Expedition',daily:'Daily Challenge'};
function gntBest(){try{const o=JSON.parse(localStorage.getItem(GNT_KEY)||'null');return o&&typeof o=='object'?o:{}}catch(e){return{}}}
function gntSolo(){sportMode='';sportCpu=0;tagMode=chaseMode=teamMode=false;if(peer){peer.destroy();peer=null}conn=null;conns=[];host=true;cid=0;solo=0;localMode=1;story.on=0;$('code').textContent='';$('st').textContent=''}   // leave any room: one player on this device
function gntOpen(m){gntSolo();GNT.on=0;GNT.sel=m;toSelect()}
function gntSelText(){const b=gntBest()[dfKey(GNT.sel,SET.cpu)];                             // select screen: texts of this mode
  $('rb').textContent='Start '+GNT_NM[GNT.sel].replace(/^\S+ /,'');$('mh').textContent='Every fight is in a different arena.';$('maps').classList.add('lock');
  $('ss').textContent=(GNT.sel=='run'?'Three acts, three bosses. Choose your way and collect upgrades; one defeat ends the run.':GNT.sel=='arcade'?'Beat '+GNT_N+' rivals in a row. The last one is a boss. You have 3 tries.':'Fight until you fall. You heal only '+GNT_HEAL*100+'% between fights.')+(b?'  Best: '+gntBestText(GNT.sel,b)+'.':'')}
const gntBestText=(m,b)=>(m=='survival'?b.wins+' win'+(b.wins==1?'':'s')+', ':'')+(b.score|0).toLocaleString('en-US')+' points'+(C[b.cls]?' with '+C[b.cls].n:'');
function gntFoes(cls){const L=Object.keys(C).filter(k=>k!='custom'&&k!==cls);for(let i=L.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[L[i],L[j]]=[L[j],L[i]]}return L}
function gntStart(c){const cls=rollPick(c).cls;if(GNT.sel=='run'){aiOn=1;runNew(cls=='custom'?rndClass():cls);return}Object.assign(GNT,{on:1,mode:GNT.sel,df:SET.cpu,cls,i:0,wins:0,score:0,lives:3,hp:null,ult:0,hb:null,bk:Object.keys(BOSS).sort(()=>Math.random()-.5),foes:gntFoes(cls),maps:gntFoes('').map((_,i)=>i%6).sort(()=>Math.random()-.5)});aiOn=1;gntFight()}
function gntFoe(i){if(GNT.mode=='daily')return dayFoe(i);                         // difficulty curve -> the rival's line-up entry
  while(GNT.foes.length<=i)GNT.foes.push(...gntFoes(GNT.cls));const cls=GNT.foes[i],k=C[cls],boss=GNT.mode=='arcade'?i==GNT_N-1:i%5==4,n=GNT.mode=='arcade'?i/(GNT_N-1):Math.min(1.4,i/12);
  if(boss){const K=GNT.bk||Object.keys(BOSS);return GNT.mode=='arcade'?bossEntry(K[0],300,1):bossEntry(K[(i/5|0)%K.length],Math.min(420,190+i*7),Math.min(1.3,.8+i*.02))}
  return{own:0,cls,ctrl:'ai',boss,name:'CPU '+(i+1),hp:Math.round(k.hp*(.75+.4*n)*(boss?1.35:1)),spd:boss?1.1:1,dark:boss,o:{aggr:.7+.75*n+(boss?.2:0),dmgx:.8+.4*n+(boss?.1:0)}}}
function gntFight(){if(GNT.mode=='daily'){dayFight();return}const F=dfFoe(gntFoe(GNT.i),GNT.df);setMap(F.boss?0:GNT.maps[GNT.i%GNT.maps.length]);GNT.f0=0;
  startList([{own:0,cls:GNT.cls,ctrl:'kb'},F],null,{lw:-1,su:-1,sn:0});const p=players[0];if(GNT.mode=='survival'&&GNT.hp!=null)p.hp=Math.min(p.mhp,GNT.hp);p.ult=GNT.ult||0;if(GNT.hb)p.hb=GNT.hb}
function gntAfter(){                                                          // endKo(): the round is decided
  if(GNT.mode=='run'){runAfter();return}const p=players[0],q=players[1],w=p.alive&&!q.alive?1:q.alive&&!p.alive?-1:0,sec=fr/60;let head,sub,btn='Next fight',over=0;
  if(w>0){GNT.hb=p.hb;if(q.bos)ach('boss');const pts=Math.round((1000+500*Math.max(0,p.hp)/p.mhp+10*Math.max(0,60-sec))*(1+.1*GNT.i)*(q.bos?2:1));GNT.score+=pts;GNT.wins++;GNT.i++;GNT.ult=p.ult;progGauntlet(GNT,p);
    head='Victory!';sub='+'+pts.toLocaleString('en-US')+' points';
    if(GNT.mode=='survival'){const h=Math.min(p.mhp,p.hp+Math.round(p.mhp*GNT_HEAL));sub+=' · healed '+Math.round(h-p.hp)+' HP';GNT.hp=h}
    else if(GNT.mode=='daily'){if(GNT.i>=DAY_N){head='🏆 Daily cleared!';over=1}}
    else if(GNT.i>=GNT_N){head='🏆 Arcade cleared!';over=1}}
  else if(!w){head='Double K.O.';sub='Nobody wins. Fight again!';btn='Fight again';if(GNT.mode=='survival')GNT.hp=Math.round(p.mhp*GNT_HEAL)}
  else if(GNT.mode=='arcade'&&--GNT.lives>0){head='Defeated';sub=GNT.lives+(GNT.lives==1?' try':' tries')+' left';btn='Try again';GNT.ult=p.ult}
  else{head=GNT.mode=='arcade'?'Game over':GNT.mode=='daily'?'Defeated':'Run over';over=1}
  if(over&&GNT.mode=='daily'){sub=dayOver();btn='Try again'}
  else if(over){const B=gntBest(),bk=dfKey(GNT.mode,GNT.df),b=B[bk],rec=!b||(GNT.mode=='survival'?GNT.wins>b.wins||GNT.wins==b.wins&&GNT.score>b.score:GNT.score>b.score);
    if(rec&&GNT.wins){B[bk]={score:GNT.score,wins:GNT.wins,cls:GNT.cls};try{localStorage.setItem(GNT_KEY,JSON.stringify(B))}catch(e){}}
    sub=GNT.wins+' win'+(GNT.wins==1?'':'s')+' · '+GNT.score.toLocaleString('en-US')+' points'+(rec&&GNT.wins?' · New best!':b?' · Best: '+gntBestText(GNT.mode,b):'');btn='Play again'}
  GNT.over=over;state='over';bgmJingle(w>0?'win':'lose');$('gth').textContent=head;$('gts').textContent=sub;$('gtb').textContent=btn;$('gtq').style.display=over&&GNT.mode!='daily'?'':'none';$('gtsh').style.display=over&&GNT.mode=='daily'?'':'none';
  $('gtl').textContent=GNT_NM[GNT.mode]+(okDf(GNT.df)==1?'':' · '+DF[GNT.df].n)+(over?'':' · Score '+GNT.score.toLocaleString('en-US')+(GNT.mode=='arcade'?' · Tries '+'❤'.repeat(GNT.lives):''));
  const F=over?null:dfFoe(gntFoe(GNT.i),GNT.df),k=F&&C[F.cls];$('gtf').innerHTML=F?'<div class="badge"><i style="'+artBg(k,F.boss?F.col:k.col,F.dark?2:0)+'"></i><div><b>'+(F.boss?'BOSS: '+F.name:'Next: '+esc(k.n))+'</b><small>'+(F.boss?'Leave the red zones, strike when it rests':esc(k.role))+' · '+F.hp+' HP</small></div></div>':'';
  setTimeout(()=>{if(GNT.on&&state=='over'){show('gnt');$('gtb').focus({preventScroll:true})}},450)}
$('gtb').onclick=()=>{if(!GNT.on||state!='over')return;if(GNT.over&&GNT.mode=='daily'){if(GNT.day.n==dayNow())dayStart();else{leaveSolo();dayOpen()}}else if(GNT.over){const c=GNT.cls;GNT.sel=GNT.mode;gntStart(c)}else gntFight()};
$('gtq').onclick=()=>{if(GNT.on){GNT.on=0;GNT.sel=GNT.mode;toSelect()}};$('gtm').onclick=()=>leaveSolo();
$('gab').onclick=()=>gntOpen('arcade');$('gsb').onclick=()=>gntOpen('survival');
const gntHud=()=>GNT.mode=='daily'?dayHud():GNT.mode=='run'?(RUN?runHud():'EXPEDITION'):GNT.mode=='arcade'?'ARCADE  ·  FIGHT '+(GNT.i+1)+' / '+GNT_N+'  ·  '+'❤'.repeat(GNT.lives)+dfTag(GNT.df):'SURVIVAL  ·  FIGHT '+(GNT.i+1)+dfTag(GNT.df);
