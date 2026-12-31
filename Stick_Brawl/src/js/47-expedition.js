/* ===================== 🗺 EXPEDITION: a run with branching paths and upgrades =====================
   Three acts of four stops and a boss. Before each stop you choose the way (fight, elite, rest, treasure); after a win you take one of three upgrades.
   Health carries over, one defeat ends the run. RUN is plain data and is saved after every choice, so a run can be continued later; leaving in the middle
   of a fight starts that fight again. In a fight the upgrades live on the fighter as p.rx (numbers read by dealHit / applyHit) and p.rev. */
const RUN_KEY='stickbrawl.run.v1',RUN_ACTS=3,RUN_STOPS=4;
const UPG=[['hp','❤️','Big Heart','+15 maximum health',5],['dmg','⚔️','Sharp Edge','+12% damage',5],['spd','👟','Light Feet','+6% speed',4],['cdr','⏱','Quick Hands','Specials recharge 12% faster',3],
 ['ult','⚡','Battery','+25% ultimate meter',3],['amp','🔋','Warm Start','Begin each fight with +35% meter',2],['arm','🛡','Thick Skin','Take 8% less damage',3],['grd','🧱','Iron Guard','+40% guard meter, easier perfect guard',2],
 ['thr','🤼','Strong Grip','Throws deal +8 damage',2],['reg','🍎','Field Rations','Heal 10% more after a win',3],['dge','💨','Wind Step','Air-dodge recharges 30% faster',2],['fst','🎯','Opener','+30% damage to rivals above 80% health',2],
 ['lif','🧛','Life Steal','Heal for 8% of the damage you deal',3,1],['crt','💥','Lucky Strike','12% chance to deal double damage',3,1],['fin','☠️','Finisher','+30% damage to rivals below 35% health',2,1],['spk','🌵','Thorns','Melee attackers take 2 damage',2,1],
 ['pgh','✨','Calm Mind','A perfect guard heals 6',2,1],['jmp','🪽','Extra Wings','One more air jump',1,1],['rev','🔥','Phoenix','Once: rise again with 40% health',1,1]];
const NODE={fight:['⚔️','Fight','Win an upgrade'],elite:['👑','Elite','A stronger rival, a rare upgrade'],rest:['⛺','Rest','Heal 35% of your health'],loot:['🎁','Treasure','A free upgrade, no fight'],boss:['👹','Boss','The end of this act']};
/* No random arena laws in here: health carries over, so one fight at 3.5 times the damage would decide the whole run.
   Difficulty. d = 0 at the first stop, 1 at the last boss: rival health, speed of thought (aggr) and damage = first + second * d; el = what an elite adds.
   boss = health, + per act, damage, + per act. fall = share of your maximum health that falling off costs (a rival that falls is beaten), heal = after a win. */
const RD={hp:[.5,.75],aggr:[.5,.9],dmg:[.5,.65],el:[1.3,.2,.12],boss:[190,105,.65,.25],fall:.2,heal:.16};
let RUN=null;
const runMhp=()=>C[RUN.cls].hp+15*(RUN.up.hp|0),runDepth=()=>RUN.act*(RUN_STOPS+1)+RUN.step;
function runLoad(){try{const r=JSON.parse(localStorage.getItem(RUN_KEY)||'null');if(!r||r.v!==1||!Object.prototype.hasOwnProperty.call(C,r.cls)||r.cls=='custom'||!(r.act>=0&&r.act<RUN_ACTS&&r.step>=0&&r.step<=RUN_STOPS&&r.hp>0)||!r.up||typeof r.up!='object'||!Array.isArray(r.nodes)||!Array.isArray(r.cards)||!r.nodes.every(n=>n&&NODE[n.k]&&(n.k=='boss'?BOSS[n.b]:!n.c||Object.prototype.hasOwnProperty.call(C,n.c))))return null;
  for(const k in r.up)if(!UPG.some(u=>u[0]==k)||!(r.up[k]>0))delete r.up[k];r.cards=r.cards.filter(c=>UPG.some(u=>u[0]==c));r.df=okDf(r.df);if(r.ph=='pick'&&!r.cards.length||!['path','pick','fight'].includes(r.ph))return null;if(r.ph=='fight'&&!r.node)return null;return r}catch(e){return null}}
function runSave(){if(RUN&&RUN.co)return;try{if(RUN)localStorage.setItem(RUN_KEY,JSON.stringify(RUN));else localStorage.removeItem(RUN_KEY)}catch(e){}}
const rPick=a=>a[Math.random()*a.length|0];
function runPaths(){                                                          // the ways to the next stop
  const foe=()=>rPick(Object.keys(C).filter(k=>k!='custom'&&k!==RUN.cls)),m=()=>Math.random()*6|0;
  if(RUN.step>=RUN_STOPS){RUN.nodes=[{k:'boss',b:RUN.bo[RUN.act],m:0}]}
  else{const L=['fight','fight'];if(RUN.step>0)L.push('elite');if(RUN.step>0&&RUN.last!='rest')L.push('rest');if(RUN.step>1&&RUN.last!='loot')L.push('loot');
    const N=[{k:'fight',c:foe(),m:m()}];while(N.length<3){const k=rPick(L);if(k!='fight'&&N.some(n=>n.k==k))continue;N.push(k=='rest'||k=='loot'?{k}:{k,c:foe(),m:m()})}RUN.nodes=N.sort(()=>Math.random()-.5)}
  RUN.ph='path';runSave()}
function runCards(rare){const L=UPG.filter(u=>(RUN.up[u[0]]|0)<u[4]),R=L.filter(u=>u[5]),out=[];
  while(out.length<3&&out.length<L.length){const pool=(rare&&R.length>out.filter(o=>R.includes(o)).length||Math.random()<.18)?R:L.filter(u=>!u[5]),P=(pool.filter(u=>!out.includes(u)).length?pool:L).filter(u=>!out.includes(u));out.push(rPick(P))}
  RUN.cards=out.map(u=>u[0]);if(!RUN.cards.length){runNext();return}RUN.ph='pick';runSave()}
function runNew(cls){const bo=Object.keys(BOSS).sort(()=>Math.random()-.5);RUN={v:1,df:okDf(SET.cpu),cls,act:0,step:0,hp:C[cls].hp,ult:0,up:{},score:0,wins:0,bo,nodes:[],cards:[],node:null,ph:'path',last:'',msg:'Three acts, and a boss at the end of each. Falling off costs health, one defeat ends the run.'};Object.assign(GNT,{on:1,mode:'run',cls,i:0,lives:1,over:0,hb:null});runPaths();runShow()}
function runNext(){RUN.step++;if(RUN.step>RUN_STOPS){RUN.step=0;RUN.act++}RUN.node=null;runPaths()}
function runUp(id){                                                           // take an upgrade
  if(RUN.ph!='pick'||!RUN.cards.includes(id))return;RUN.up[id]=(RUN.up[id]|0)+1;if(id=='hp')RUN.hp+=15;const u=UPG.find(x=>x[0]==id);RUN.msg=u[1]+' '+u[2]+' is yours.';snd('pick');runNext();runShow()}
function runGo(i){const n=RUN.nodes[i];if(RUN.ph!='path'||!n)return;RUN.last=n.k;
  if(n.k=='rest'){const h=Math.min(runMhp()-RUN.hp,Math.round(runMhp()*.35));RUN.hp+=h;RUN.msg='You rested and healed '+h+' health.';snd('pad');runNext();runShow();return}
  if(n.k=='loot'){RUN.msg='A chest! Take one upgrade.';runCards(Math.random()<.5);runShow();return}
  RUN.node=n;RUN.ph='fight';runSave();runFight()}
function runFoe(n){const d=runDepth()/(RUN_ACTS*(RUN_STOPS+1)-1),k=C[n.c],el=n.k=='elite';if(n.k=='boss')return bossEntry(n.b,RD.boss[0]+RD.boss[1]*RUN.act,RD.boss[2]+RD.boss[3]*RUN.act);
  return{own:0,cls:n.c,ctrl:'ai',boss:0,name:el?'ELITE':'CPU',hp:Math.round(k.hp*(RD.hp[0]+RD.hp[1]*d)*(el?RD.el[0]:1)),spd:el?1.1:1,dark:el?1:0,o:{aggr:RD.aggr[0]+RD.aggr[1]*d+(el?RD.el[1]:0),dmgx:RD.dmg[0]+RD.dmg[1]*d+(el?RD.el[2]:0),...(el?{sz:1.15}:{})}}}
function runFight(){const n=RUN.node;GNT.on=1;GNT.mode='run';GNT.cls=RUN.cls;setMap(n.k=='boss'?0:n.m|0);startList([{own:0,cls:RUN.cls,ctrl:'kb'},dfFoe(runFoe(n),RUN.df)],null,{lw:-1,su:-1,sn:0});runApply(players[0])}
function runApply(p){const u=k=>RUN.up[k]|0;p.mhp=runMhp();p.hp=Math.min(p.mhp,RUN.hp);p.ult=Math.min(100,(RUN.ult||0)*.5+35*u('amp'));p.rev=u('rev')&&!RUN.rvd?1:0;if(GNT.hb)p.hb=GNT.hb;
  p.rx=runRx(u);
  p.c={...p.c,spd:p.c.spd*(1+.06*u('spd')),jumps:p.c.jumps+u('jmp')};keepDeep(p.c)}
const runRx=u=>({dmg:1+.12*u('dmg'),lif:.08*u('lif'),crt:.12*u('crt'),fin:.3*u('fin'),fst:.3*u('fst'),arm:1-.08*u('arm'),spk:2*u('spk'),cdr:1-.12*u('cdr'),ult:1+.25*u('ult'),gmx:1+.4*u('grd'),gpw:2*u('grd'),pgh:6*u('pgh'),thr:8*u('thr'),dge:1-.3*u('dge'),acc:0});
/* ---------- rules ---------- */
function rxDeal(a,t,d,thr){const R=a.rx,q=t.hp/t.mhp;let m=R.dmg+(q<.35?R.fin:0)+(q>.8?R.fst:0);if(thr)d+=R.thr;if(R.crt&&rnd()<R.crt){m*=2;num(t.x,t.y-122,'CRITICAL!','#fbbf24',1)}
  d=Math.max(1,Math.round(d*m));if(R.lif&&a.alive){R.acc+=d*R.lif;const h=Math.floor(R.acc);if(h>0){R.acc-=h;if(a.hp<a.mhp){a.hp=Math.min(a.mhp,a.hp+h);num(a.x,a.y-100,'+'+h,'#4ade80')}}}return d}
function rxTake(t,a,d,m){const R=t.rx;if(R.spk&&a&&a!==t&&a.alive&&m.pid==null&&Math.abs(a.x-t.x)<150){a.hp-=R.spk;num(a.x,a.y-95,'-'+R.spk,'#86efac')}return Math.max(1,Math.round(d*R.arm))}
function runBack(p){                                                          // the hero fell off: climb back for some health
  if(!RUN&&!COOP.on||!p.rx||!(p.hp>0))return false;const c=Math.round(p.mhp*RD.fall);p.hp-=c;if(p.hp<=0)return false;const s=MAPS[mapId].sp[p.id];p.x=s[0];p.y=s[1]-140;p.vx=0;p.vy=2;p.dash=0;p.dg=0;p.stun=0;p.atk=null;p.held=null;p.us=null;p.inv=60;num(p.x,p.y-60,'YOU CLIMB BACK  -'+c,'#fbbf24',1);snd('tagin','tag');return true}
function rxRise(p){if(!(p.rev>0))return false;p.rev=0;const s=MAPS[mapId].sp[p.id];if(p.y>H||p.x<bz()[0]||p.x>bz()[1]){p.x=s[0];p.y=s[1]-120}p.hp=Math.round(p.mhp*.4);p.vx=0;p.vy=-8;p.stun=0;p.atk=null;p.held=null;p.us=null;p.lv=60;p.inv=90;
  fx.push({x:p.x,y:p.y-40,r:150,t:20});burst(p.x,p.y-40,'#fb923c',30);num(p.x,p.y-120,'🔥 PHOENIX!','#fb923c',1);snd('tagin','tag');for(const t of enemies(p))if(Math.abs(t.x-p.x)<170&&Math.abs(t.y-p.y)<150)dealHit(p,t,4,(Math.sign(t.x-p.x)||1)*12,-9);return true}
/* ---------- after a fight ---------- */
function runAfter(){const p=players[0],q=players[1],n=RUN.node,w=p.alive&&!q.alive,b=n.k=='boss';if(!p.rev&&RUN.up.rev)RUN.rvd=1;GNT.hb=p.hb;state='over';bgmJingle(w?'win':'lose');
  if(w){const pts=Math.round((800+400*p.hp/p.mhp+10*Math.max(0,60-fr/60))*(1+.12*runDepth())*(b?3:n.k=='elite'?1.6:1));RUN.score+=pts;RUN.wins++;RUN.ult=p.ult;const h=Math.min(p.mhp-p.hp,Math.round(p.mhp*(RD.heal+.1*(RUN.up.reg|0)+(b?.3:0))));RUN.hp=Math.max(1,Math.round(p.hp+h));
    progXp(RUN.cls,b?3:1);if(p.hp>=p.mhp)ach('flawless');if(b)ach('boss');
    if(b&&RUN.act>=RUN_ACTS-1){runEnd(1);return}
    RUN.msg='+'+pts.toLocaleString('en-US')+' points'+(h>=1?' · healed '+Math.round(h):'')+'. Take one upgrade.';runCards(b||n.k=='elite')}
  else if(!q.alive){RUN.msg='Double K.O.: nobody wins. Fight again!';runSave()}                 // same fight, same health as before it
  else{runEnd(0);return}
  setTimeout(()=>{if(GNT.on&&state=='over')runShow()},450)}
function runEnd(won){const B=gntBest(),bk=dfKey('run',RUN.df),b=B[bk],rec=RUN.wins>0&&(!b||RUN.score>b.score),r=RUN;if(rec){B[bk]={score:r.score,wins:r.wins,cls:r.cls,act:r.act+(won?1:0)};try{localStorage.setItem(GNT_KEY,JSON.stringify(B))}catch(e){}}
  if(won){progWin(r.cls);ach('run')}RUN=null;runSave();GNT.over=1;
  RUNE.won=won;RUNE.t=won?'🏆 Expedition complete!':'The run ends here';RUNE.s=(won?'All three bosses fell. ':'You reached act '+(r.act+1)+', stop '+(r.step+1)+'. ')+r.wins+' win'+(r.wins==1?'':'s')+' · '+r.score.toLocaleString('en-US')+' points'+(rec?' · New best!':b?' · Best: '+b.score.toLocaleString('en-US'):'');
  setTimeout(()=>{if(GNT.on&&state=='over')runShow()},700)}
/* ---------- screen ---------- */
const RUNE={won:0,t:'',s:''};
function runShow(){state='over';players=[];me=null;show('run');const R=RUN;$('rnq').style.display=R?'none':'';$('rnh').textContent=R?R.ph=='pick'?'Choose an upgrade':R.ph=='fight'?'Your fight is waiting':'Choose your way':RUNE.t;$('rnm').textContent=R?R.msg:RUNE.s;
  if(!R){$('rnt').innerHTML=$('rnc').innerHTML=$('rnu').innerHTML='';$('rnb').textContent='New run';$('rnb').style.display='';return}
  $('rnt').innerHTML=Array.from({length:RUN_ACTS},(_,a)=>'<span class="act"><small>Act '+(a+1)+'</small>'+Array.from({length:RUN_STOPS+1},(_,s)=>'<i class="'+(a<R.act||a==R.act&&s<R.step?'done':a==R.act&&s==R.step?'now':'')+(s==RUN_STOPS?' boss':'')+'"></i>').join('')+'</span>').join('');
  const card=(id,ic,n,d,x)=>'<button class="rncard'+(x?' rare':'')+'" data-rn="'+id+'"><b>'+ic+'</b><strong>'+esc(n)+'</strong><small>'+esc(d)+'</small></button>';
  $('rnc').innerHTML=R.ph=='pick'?R.cards.map(c=>{const u=UPG.find(x=>x[0]==c),h=R.up[c]|0;return card(c,u[1],u[2],u[3]+(h?' (you have '+h+')':''),u[5])}).join(''):R.ph=='fight'?card('go',NODE[R.node.k][0],'Start the fight',R.node.k=='boss'?BOSS[R.node.b].n:C[R.node.c].n):
    R.nodes.map((n,i)=>card(i,NODE[n.k][0],NODE[n.k][1]+(n.c?': '+C[n.c].n:n.b?': '+BOSS[n.b].n:''),NODE[n.k][2]+(n.c?' · '+MAPS[n.m].n:''),n.k=='elite'||n.k=='boss')).join('');
  const hp=R.hp/runMhp(),L=UPG.filter(u=>R.up[u[0]]);$('rnu').innerHTML='<div class="rnhp"><span>'+esc(C[R.cls].n)+' · '+R.hp+' / '+runMhp()+' health · '+R.score.toLocaleString('en-US')+' points</span><div class="bt"><div style="width:'+Math.round(hp*100)+'%"></div></div></div>'+
    '<div class="rnup">'+(L.length?L.map(u=>'<span title="'+esc(u[3])+'">'+u[1]+' '+u[2]+(R.up[u[0]]>1?' ×'+R.up[u[0]]:'')+(u[0]=='rev'&&R.rvd?' (used)':'')+'</span>').join(''):'<span>No upgrades yet</span>')+'</div>';$('rnb').style.display='none'}
$('rnc').onclick=e=>{const b=e.target.closest('[data-rn]');if(!b||!RUN||!GNT.on||state!='over')return;const v=b.dataset.rn;if(RUN.ph=='pick')runUp(v);else if(RUN.ph=='fight')runFight();else runGo(+v)};
$('rnb').onclick=()=>{GNT.on=0;gntOpen('run')};$('rnq').onclick=()=>{GNT.on=0;gntOpen('run')};$('rnx').onclick=()=>leaveSolo();
$('grb').onclick=()=>{RUN=runLoad();if(!RUN){gntOpen('run');return}gntOpen('run');sel=RUN.cls;Object.assign(GNT,{on:1,mode:'run',cls:RUN.cls,over:0,hb:null});GNT.sel='';RUN.msg=RUN.msg||'';runShow();$('rnq').style.display='';$('rnq').textContent='Abandon and start over'};
const runHud=()=>'EXPEDITION  ·  ACT '+(RUN.act+1)+'  ·  '+(RUN.step>=RUN_STOPS?'BOSS':'STOP '+(RUN.step+1)+' / '+RUN_STOPS)+dfTag(RUN.df);
