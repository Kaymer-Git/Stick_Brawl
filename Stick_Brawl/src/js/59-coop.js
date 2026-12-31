/* ===================== 🤝 PLAY WITH FRIENDS: every mode in an online room =====================
   The versus modes and sports were online already. This file adds Story, Arcade, Survival, Expedition and Training for 2-4 players, and starts the online duel.
   One fight = one ordinary rollback match: the host sends the whole line-up (friends = team 0, CPU rivals = team 1, with their health and strength) in 'go'.
   CPU fighters are simulated by every client with the seeded RNG, so they need no messages. Between two fights only the host decides: it works out the
   result, sends the text and cards of the next panel ('cop') and everybody shows them. CO = the host's run, COOP = the running fight on every client.
   These fights use special health / damage values, so they are not recorded as replays. The solo saves are never touched. */
const COOP_N={duel:['🥊 First-Person Duel','A real boxing match, exactly 2 players'],story:['📖 Story co-op','Play the story of the host\'s fighter together'],arcade:['🏯 Arcade co-op','8 fights, a boss at the end, 3 shared tries'],
  survival:['♾ Survival co-op','How long can your team last? Health carries over'],run:['🗺️ Expedition co-op','Three acts, three bosses, shared upgrades'],train:['🎯 Training','Practise together: nobody is ever knocked out']};
const okCoop=v=>typeof v=='string'&&Object.prototype.hasOwnProperty.call(COOP_N,v)?v:'';
const CO_KEY='stickbrawl.coop.v1',CO_HP=.6,CO_BACK=.3;                         // rival health per extra friend; health a fallen friend returns with
function coSet(o){const m=o&&typeof o=='object'?okCoop(o.mode):'';if(!m){Object.assign(COOP,{on:0,mode:'',pre:null,pan:null});return}
  Object.assign(COOP,{on:1,mode:m,hud:String(o.hud||'').slice(0,120),ttl:String(o.ttl||'').slice(0,40),pre:Array.isArray(o.pre)?o.pre.slice(0,6):null,pan:null})}
function coEnd(){if(CO){const m=CO.m0;CO=null;if(RUN&&RUN.co)RUN=null;setMap(m)}coSet(null)}
/* ---------- mode picker ---------- */
const MDS=[['ffa','⚔️ Free-for-all','2-4 players, last one standing'],['2v2','👥 2 against 2','4 players in two teams'],['tag','🔁 Tag 2v2','2 or 4 players, switch partners in the fight'],['chase','🏃 Chaser Tag','Do not be IT when the time runs out'],
  ['race','🏁 Parkour Race','2-4 players'],['volley','🏐 Volleyball','2 or 4 players'],['soccer','⚽ Soccer','2 or 4 players']].concat(Object.keys(COOP_N).map(k=>[k,...COOP_N[k]]));
const mdNow=()=>coopMode||sportMode||(chaseMode?'chase':tagMode?'tag':teamMode?'2v2':'ffa');
function mdOpen(){$('mdl').innerHTML=MDS.map(m=>'<button data-md="'+m[0]+'"'+(m[0]==mdNow()?' class="on"':'')+'><b>'+esc(m[1])+'</b><small>'+esc(m[2])+'</small></button>').join('');$('mdp').classList.add('on')}
function mdSet(k){if(!host||state!='sel'||solo||localMode||story.on)return;coopMode=okCoop(k);sportMode=okSport(k);sportCpu=0;chaseMode=k=='chase';tagMode=k=='tag';teamMode=k=='2v2'||tagMode||sport24();partnerPick=0;$('mdp').classList.remove('on');updMode();ros();rbText();updStart()}
$('mdl').onclick=e=>{const b=e.target.closest('[data-md]');if(b)mdSet(b.dataset.md)};$('mdx').onclick=()=>$('mdp').classList.remove('on');
addEventListener('keydown',e=>{if(e.key=='Escape'&&$('mdp').classList.contains('on'))$('mdp').classList.remove('on')});
/* ---------- line-up ---------- */
const coKs=()=>[0,1,2,3].filter(k=>CO.cls[k]&&(k==0||conns[k])),coShuf=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const coHeroes=f=>coKs().map(k=>{const l=k==0?myLook(CO.cls[0]):lobby.lk[k];return{own:k,cls:CO.cls[k],ctrl:'kb',name:'P'+(k+1),...(CO.mode=='train'?{}:{team:0}),...(l?{lk:l}:{}),...f(k)}});
function coFoes(F,alt){const n=coKs().length,sc=1+CO_HP*(n-1),hp=F.hp||C[F.cls].hp;                  // three or four friends meet two rivals instead of one twice as tough
  return(n<3||!alt?[{...F,hp:Math.round(hp*sc)}]:[F,{...F,cls:alt,name:F.name+' B'}].map(f=>({...f,hp:Math.round(hp*sc*.58)}))).map(f=>({...f,own:0,ctrl:'ai',team:1}))}
function coSpot(L,i,M){const foe=L[i].team==1,h=L.filter(s=>s.team!=1).length;if(COOP.mode=='train')return M.sp[i]||M.sp[0];if(foe)return M.sp[1+(i-h)%3]||M.sp[1];
  const s=M.sp[0],pl=PL.find(q=>s[0]>=q.x&&s[0]<=q.x+q.w&&Math.abs(q.y-s[1])<8);let x=s[0]+[0,-48,48,-96][i%4];if(pl)x=Math.max(pl.x+22,Math.min(pl.x+pl.w-22,x));return[x,s[1]]}
function coSpawned(){if(!COOP.pre)return;const e=players.find(p=>p.team==1&&p.cls=='engineer');if(e)for(const q of COOP.pre)gad.push({x:+q.x||0,y:+q.y||0,f:q.f<0?-1:1,t:900,cd:60,vy:0,o:e.id,own:1,pre:1})}   // Turret Siege
function coGo(list,map,co){                                                   // host: start the next fight for everybody
  const G=JSON.parse(JSON.stringify({list,co})),sd=newSeed(),ph={lw:-1,su:-1,sn:0};NET.on=0;teamMode=tagMode=chaseMode=false;sportMode='';setMap(map);
  send({t:'go',list:G.list,map,tm:false,tg:false,ch:false,sm:'',mc:MAPS[map].custom?MAPS[map].code:0,sd,ph,co:G.co});coSet(G.co);startList(G.list,sd,ph)}
/* ---------- the runs ---------- */
function coStart(ks){const m=coopMode,cls={};ks.forEach(k=>cls[k]=rollPick(k==0?sel:lobby.cls[k]||'ninja').cls);
  if(m=='duel'){duStart(ks.find(k=>k>0),cls);return}
  CO={mode:m,cls,m0:lobbyMap(),hp:{},ult:{},i:0,wins:0,score:0,lives:3,fails:0};coBegin()}
function coBegin(){const m=CO.mode;Object.assign(CO,{hp:{},ult:{},i:0,wins:0,score:0,lives:3,fails:0,over:0});
  if(m=='train'){coGo(coHeroes(()=>({o:{ult:100}})),CO.m0,{mode:m,ttl:'TRAINING',hud:'TRAINING TOGETHER  ·  Esc to leave'});return}
  if(m=='arcade'||m=='survival'){Object.assign(GNT,{on:0,sel:'',mode:m,cls:CO.cls[0],i:0,lives:3,bk:coShuf(Object.keys(BOSS)),foes:gntFoes(CO.cls[0])});CO.maps=coShuf([0,1,2,3,4,5]);coFight();return}
  if(m=='story'){CO.ch=storyFor(CO.cls[0]);CO.i=Math.min(coLoad()[CO.cls[0]]|0,CO.ch.length-1);coStory();return}
  RUN={v:1,co:1,cls:CO.cls[0],act:0,step:0,hp:1,ult:0,up:{},score:0,wins:0,bo:coShuf(Object.keys(BOSS)),nodes:[],cards:[],node:null,ph:'path',last:'',msg:'Three acts, and a boss at the end of each. A fallen friend gets up again after a win, but if the whole team falls the run ends.'};
  coKs().forEach(k=>CO.hp[k]=C[CO.cls[k]].hp);runPaths();coRun()}
function coLoad(){try{const o=JSON.parse(localStorage.getItem(CO_KEY)||'null');return o&&typeof o=='object'?o:{}}catch(e){return{}}}
function coSave(i){try{const o=coLoad();o[CO.cls[0]]=i;localStorage.setItem(CO_KEY,JSON.stringify(o))}catch(e){}}
function coFight(){const m=CO.mode;                                           // start the fight that CO describes
  if(m=='run'){coRunFight();return}
  if(m=='story'){const S=CO.ch[CO.i],lv=Math.min(ASSIST_MAX,CO.fails),n=coKs().length;                 // every defeat in a row helps a little, as in the solo story
    const foes=S.foes.map(f=>{const cls=f.cls=='self'?CO.cls[0]:f.cls;return{own:0,cls,ctrl:'ai',team:1,name:f.name,hp:Math.max(1,Math.round((f.hp||C[cls].hp)*(1+CO_HP*(n-1))*(1-.1*lv))),dark:f.dark,spd:f.spd,col:f.col,cx:f.cx,o:f.o||{aggr:f.aggr}}});
    coGo(coHeroes(k=>({hp:Math.round(C[CO.cls[k]].hp*(1+.25*lv)),o:{ult:CO.ult[k]||0,...(lv?{asx:1+.2*lv,kbr:1-.12*lv}:{})}})).concat(foes),S.map,{mode:m,ttl:'CHAPTER '+(CO.i+1),pre:S.pre||null,hud:'STORY  ·  CHAPTER '+(CO.i+1)+' / '+CO.ch.length+'  ·  '+S.t.toUpperCase()+(lv?'  ·  ASSIST '+lv:'')});return}
  const F=gntFoe(CO.i),boss=!!F.boss,alt=boss?null:rPick(gntFoes(F.cls));
  coGo(coHeroes(k=>({o:{ult:CO.ult[k]||0,...(m=='survival'&&CO.hp[k]?{hp:CO.hp[k]}:{})}})).concat(coFoes(F,alt)),boss?0:CO.maps[CO.i%6],{mode:m,ttl:boss?'BOSS FIGHT':'FIGHT '+(CO.i+1),hud:m=='arcade'?'ARCADE  ·  FIGHT '+(CO.i+1)+' / '+GNT_N+'  ·  '+'❤'.repeat(CO.lives):'SURVIVAL  ·  FIGHT '+(CO.i+1)})}
function coRunFight(){const n=RUN.node,u=k=>RUN.up[k]|0,F=runFoe(n),foes=coFoes(F,n.k=='boss'?null:rPick(gntFoes(F.cls)));
  coGo(coHeroes(k=>{const mhp=C[CO.cls[k]].hp+15*u('hp');return{hp:mhp,spd:1+.06*u('spd'),j:u('jmp'),o:{hp:Math.min(mhp,CO.hp[k]||mhp),ult:Math.min(100,(CO.ult[k]||0)*.5+35*u('amp')),rev:u('rev')&&!RUN.rvd?1:0,rx:runRx(u)}}}).concat(foes),n.k=='boss'?0:n.m|0,{mode:'run',ttl:NODE[n.k][1].toUpperCase(),hud:runHud()})}
/* ---------- after a fight (endKo(), on every client) ---------- */
function coAfter(){const a=players.some(p=>p.team==0&&p.alive),b=players.some(p=>p.team==1&&p.alive),w=a&&!b?1:b&&!a?-1:0;state='over';bgmJingle(w>0?'win':'lose');if(w>0&&me)progXp(me.cls,players.some(p=>p.bos)?2:1);
  if(host&&CO)coResult(w);setTimeout(()=>{if(COOP.on&&state=='over')coPaint()},700)}
function coResult(w){const m=CO.mode,sec=fr/60,H={};coKs().forEach(k=>{const p=players.find(q=>q.own===k&&q.ctrl!='ai');if(p)H[k]=p});const boss=players.some(p=>p.bos);
  const pts=q=>Math.round((1000+10*Math.max(0,60-sec))*q*(boss?2:1)),heal=(k,add)=>{const p=H[k];if(!p)return;CO.ult[k]=Math.round(p.ult||0);CO.hp[k]=Math.round(p.alive?Math.min(p.mhp,p.hp+p.mhp*add):p.mhp*CO_BACK)};
  if(m=='run'){coRunAfter(w,H,boss,sec);return}
  if(m=='story'){const S=CO.ch[CO.i];if(w>0){for(const k in H)CO.ult[k]=Math.round(H[k].ult||0);CO.fails=0;if(CO.i>=CO.ch.length-1){coSave(0);CO.over=1;coSend({k:storyMeta(CO.cls[0]).t,h:'🏆 Story complete!',m:storyMeta(CO.cls[0]).end,b:'Play it again'});return}
      CO.i++;coSave(CO.i);coStory('Chapter cleared. ')}else{if(w<0)CO.fails++;coSend({k:'Chapter '+(CO.i+1)+' of '+CO.ch.length,h:w?'Defeated':'Double K.O.',m:S.t+(CO.fails?'. Next try: more health and damage for your team (assist '+Math.min(ASSIST_MAX,CO.fails)+').':'. Try again!'),b:'Try again'})}return}
  let h,t,b='Next fight';const total=()=>CO.score.toLocaleString('en-US')+' points';
  if(w>0){const v=pts(1+.1*CO.i);CO.score+=v;CO.wins++;CO.i++;for(const k in H)heal(k,GNT_HEAL);h='Victory!';t='+'+v.toLocaleString('en-US')+' points'+(m=='survival'?'. Everyone healed a little.':'');if(m=='arcade'&&CO.i>=GNT_N){h='🏆 Arcade cleared!';CO.over=1}}
  else if(!w){h='Double K.O.';t='Nobody wins. Fight again!';b='Fight again';if(m=='survival')for(const k in H)CO.hp[k]=Math.round(H[k].mhp*CO_BACK)}
  else if(m=='arcade'&&--CO.lives>0){h='Defeated';t=CO.lives+(CO.lives==1?' try':' tries')+' left';b='Try again';for(const k in H)CO.ult[k]=Math.round(H[k].ult||0)}
  else{h=m=='arcade'?'Game over':'The run ends here';CO.over=1}
  if(CO.over){t=CO.wins+(CO.wins==1?' win':' wins')+' · '+total();b='Play again'}
  const F=CO.over?null:gntFoe(CO.i);coSend({k:COOP_N[m][0]+(CO.over?'':' · '+total()+(m=='arcade'?' · '+'❤'.repeat(CO.lives):'')),h,m:t,st:F?(F.boss?'Boss: '+F.name:'Next: '+C[F.cls].n):'',b})}
function coStory(pre){const S=CO.ch[CO.i];coSend({k:storyMeta(CO.cls[0]).t+' · Chapter '+(CO.i+1)+' of '+CO.ch.length+(CO.i==CO.ch.length-1?' · Final boss':''),h:S.t,m:(pre||'')+S.desc,ln:S.talk.map(l=>[l[0],l[1]]),st:'Against '+S.foes.map(f=>f.name).join(', '),b:'Start the fight'})}
/* ---------- expedition ---------- */
function coRunAfter(w,H,boss,sec){const n=RUN.node;
  if(w<0){coRunEnd(0);return}if(!w){RUN.msg='Double K.O.: nobody wins. Fight again!';coRun();return}
  if(RUN.up.rev&&Object.values(H).some(p=>!p.rev))RUN.rvd=1;const v=Math.round((1000+10*Math.max(0,60-sec))*(1+.12*runDepth())*(boss?3:n.k=='elite'?1.6:1)),add=RD.heal+.1*(RUN.up.reg|0)+(boss?.3:0);RUN.score+=v;RUN.wins++;
  for(const k in H){const p=H[k];CO.ult[k]=Math.round(p.ult||0);CO.hp[k]=Math.max(1,Math.round(p.alive?Math.min(p.mhp,p.hp+p.mhp*add):p.mhp*CO_BACK))}
  if(boss&&RUN.act>=RUN_ACTS-1){coRunEnd(1);return}RUN.msg='+'+v.toLocaleString('en-US')+' points. Take one upgrade: it counts for the whole team.';runCards(boss||n.k=='elite');coRun()}
function coRunEnd(won){CO.over=1;coSend({k:COOP_N.run[0],h:won?'🏆 Expedition complete!':'The run ends here',m:(won?'All three bosses fell. ':'You reached act '+(RUN.act+1)+', stop '+(RUN.step+1)+'. ')+RUN.wins+(RUN.wins==1?' win':' wins')+' · '+RUN.score.toLocaleString('en-US')+' points',b:'New run'})}
function coRun(){const R=RUN,cards=R.ph=='pick'?R.cards.map(c=>{const u=UPG.find(x=>x[0]==c),h=R.up[c]|0;return[c,u[1],u[2],u[3]+(h?' (you have '+h+')':''),u[5]?1:0]}):R.ph=='path'?R.nodes.map((n,i)=>[String(i),NODE[n.k][0],NODE[n.k][1]+(n.c?': '+C[n.c].n:n.b?': '+BOSS[n.b].n:''),NODE[n.k][2],n.k=='elite'||n.k=='boss'?1:0]):[];
  const L=UPG.filter(u=>R.up[u[0]]).map(u=>u[1]+' '+u[2]+(R.up[u[0]]>1?' ×'+R.up[u[0]]:''));
  coSend({k:'Act '+(R.act+1)+' of '+RUN_ACTS+' · '+(R.step>=RUN_STOPS?'Boss':'Stop '+(R.step+1)+' of '+RUN_STOPS)+' · '+R.score.toLocaleString('en-US')+' points',h:R.ph=='pick'?'Choose an upgrade':R.ph=='fight'?'Your fight is waiting':'Choose your way',m:R.msg||'',cards,
    st:coKs().map(k=>'P'+(k+1)+' '+(CO.hp[k]|0)+' / '+(C[CO.cls[k]].hp+15*(R.up.hp|0))).join(' · ')+' health'+(L.length?' · '+L.join(', '):''),b:R.ph=='fight'?'Fight again':''})}
function coPick(id){if(!host||!CO||CO.mode!='run'||state!='over'||CO.over)return;
  if(RUN.ph=='pick'){if(!RUN.cards.includes(id))return;RUN.up[id]=(RUN.up[id]|0)+1;if(id=='hp')coKs().forEach(k=>CO.hp[k]+=15);const u=UPG.find(x=>x[0]==id);RUN.msg=u[1]+' '+u[2]+' is yours.';snd('pick');runNext();coRun();return}
  const n=RUN.nodes[+id];if(RUN.ph!='path'||!n)return;RUN.last=n.k;
  if(n.k=='rest'){coKs().forEach(k=>{const m=C[CO.cls[k]].hp+15*(RUN.up.hp|0);CO.hp[k]=Math.min(m,Math.round(CO.hp[k]+m*.35))});RUN.msg='You rested. Everyone healed 35% of their health.';snd('pad');runNext();coRun();return}
  if(n.k=='loot'){RUN.msg='A chest! Take one upgrade.';runCards(Math.random()<.5);coRun();return}
  RUN.node=n;RUN.ph='fight';coRunFight()}
/* ---------- the panel between two fights ---------- */
function coSend(p){p.mode=CO.mode;send({t:'cop',p});coPan(p)}
function coPan(p){if(!p||typeof p!='object'||!okCoop(p.mode))return;if(!COOP.on)coSet({mode:p.mode});COOP.pan=p;
  if(NET.on&&state!='over')return;                                            // still in the last moments of the fight: coAfter() paints it
  if(state=='sel'){state='over';players=[];me=null}if(state!='over')return;const live=$('coop').classList.contains('on')||!players.length;if(live)coPaint()}
function coPaint(){const p=COOP.pan||{h:'The fight is over',m:''},s=v=>esc(v==null?'':v).slice(0,900),cards=Array.isArray(p.cards)?p.cards.slice(0,6):[];if(!$('coop').classList.contains('on'))show('coop');
  $('cok').textContent=p.k||'';$('coh').textContent=p.h||'';$('com').textContent=p.m||'';$('cot').innerHTML=(Array.isArray(p.ln)?p.ln.slice(0,12):[]).map(l=>'<p><b>'+s(l&&l[0])+':</b> '+s(l&&l[1])+'</p>').join('');
  $('coc').innerHTML=cards.map(c=>'<button class="rncard'+(c[4]?' rare':'')+'" data-co="'+s(c[0])+'"'+(host?'':' disabled')+'><b>'+s(c[1])+'</b><strong>'+s(c[2])+'</strong><small>'+s(c[3])+'</small></button>').join('');
  $('cos').textContent=(p.st||'')+(host?'':(p.st?'  ·  ':'')+'⏳ The host decides what comes next');$('cob').style.display=host&&p.b?'':'none';$('cob').textContent=p.b||'';$('col').textContent=host?'Back to the room':'Leave the room'}
$('coc').onclick=e=>{const b=e.target.closest('[data-co]');if(b)coPick(b.dataset.co)};
$('cob').onclick=()=>{if(!host||!CO||state!='over')return;if(CO.over)coBegin();else coFight()};
function coLeave(){if(!host){leaveMatch();return}NET.on=0;send({t:'cex'});toSelect()}
$('col').onclick=coLeave;
let coEsc=0;addEventListener('keydown',e=>{if(e.key!='Escape'||e.repeat||!COOP.on||POV.isOpen())return;const t=performance.now();if(t-coEsc<3000){coEsc=0;coLeave()}else{coEsc=t;toast(host?'Press Esc again to take everyone back to the room':'Press Esc again to leave the room')}});
/* ---------- 🥊 online duel: the host pairs itself with the one guest. The fight itself is in POV (64-pov-duel); here only the messages travel ---------- */
let DU=null;                                                                  // {k: the other player's slot, a: my fighter, b: theirs}
function duStart(k,cls){sendTo(k,{t:'dgo',a:cls[k],b:cls[0]});duOpen({a:cls[0],b:cls[k]},k)}
function duOpen(m,k){const a=okCls(m.a),b=okCls(m.b);if(!a||!b||state!='sel')return;k=k|0;DU={k,a,b};$('mdp').classList.remove('on');
  POV.openNet(a,b,d=>sendTo(k,{t:'dm',d}),{host,again:()=>{if(host&&DU)duStart(DU.k,{0:DU.a,[DU.k]:DU.b})},leave:duBack})}
function duMsg(m){if(!DU||!m.d||typeof m.d!='object'||host&&m.from!==DU.k)return;POV.net(m.d)}
function duGone(k){if(DU&&DU.k===k){toast('Your friend left the duel');POV.shut();duBack()}}
function duBack(){if(!DU)return;DU=null;if(state=='sel')toSelect()}
