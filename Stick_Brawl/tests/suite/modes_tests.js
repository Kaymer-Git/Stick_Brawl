// ---- keys, touch, training lab, tutorial, arcade / survival, progress, accessibility, state transfer ----
{const okIf=(c,v)=>c?v:'FAIL '+JSON.stringify(v),kb={own:0,ctrl:'kb'};
const press=(...c)=>{for(const k in kd)kd[k]=0;c.forEach(k=>kd[k]=1)},go=()=>{state='play';cnt=0};
const soloFight=(a,b)=>{leaveSolo();host=true;cid=0;solo=1;localMode=0;aiMode=0;setMap(0);startList([{...kb,cls:a||'ninja'},{own:0,cls:b||'tank',ctrl:'ai'}],77);go()};
T('M_keys',()=>{const r={};KEYB.kb1=keyCopy(KEY_DEF.kb1);KEYB.kb2=keyCopy(KEY_DEF.kb2);KEYB.duel=keyCopy(KEY_DEF.duel);
  r.swap=keyBind('kb1','a',0,'KeyK');r.a=KEYB.kb1.a[0];r.s=KEYB.kb1.s[0];r.only=keyBind('kb1','a',1,'Numpad1');r.reserved=keyBind('kb1','a',0,'Escape');keyBind('kb1','a',0,'KeyF');keysSave();
  press('KeyF');r.read=kbRead(LAY.kb1).a;press('KeyK');r.old=kbRead(LAY.kb1).a;press();r.label=document.querySelector('.foot [data-k="a"]').textContent;
  r.reload=keysLoad().kb1.a[0];localStorage.setItem(KEY_STORE,'{"kb1":{"l":["KeyA"]}}');r.broken=keysLoad().kb1.a[0];
  $('kydef').onclick();KUI.g='kb2';$('kynp').onclick();r.p2=KEYB.kb2.a[0];KUI.g='kb1';KEYB.kb2=keyCopy(KEY_DEF.kb2);keysSave();r.back=LAY.kb1.a[0];
  const all=Object.values(KEYB.kb1).concat(Object.values(KEYB.kb2)).flat();r.unique=new Set(all).size===all.length;
  return okIf(r.a=='KeyK'&&r.s=='KeyJ'&&/only key/.test(r.only)&&/reserved/.test(r.reserved)&&r.read==1&&r.old==0&&r.label=='F'&&r.reload=='KeyF'&&r.broken=='KeyJ'&&r.p2=='Period'&&r.back=='KeyJ'&&r.unique,r)});
T('M_keysUi',()=>{state='menu';show('menu');openSettings();$('keysb').onclick();const on=$('keys').classList.contains('on');document.querySelector('[data-ka="a"][data-ki="0"]').click();
  dispatchEvent(new KeyboardEvent('keydown',{code:'KeyG',key:'g',bubbles:true}));const a=KEYB.kb1.a[0];$('kydef').onclick();const b=KEYB.kb1.a[0];
  dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape'}));const back=$('settings').classList.contains('on');show('menu');return okIf(on&&a=='KeyG'&&b=='KeyJ'&&back,{on,a,b,back})});
T('M_duelKeys',()=>{state='menu';show('menu');const d=keyCopy(KEY_DEF.duel);d.kj=['KeyU'];POV.setKeys(d);POV.open();const D=POV.dbg();D.setup();D.duel();D.rel('fight');
  const ev=(t,c)=>dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true}));ev('keydown','KeyJ');const old=POV.dbg().Q.length;ev('keydown','KeyU');const nw=POV.dbg().Q.length;ev('keyup','KeyU');
  D.clearQ();POV.touch('a',1);const t=POV.dbg().Q.length,held=POV.dbg().key.j;POV.touch('a',0);const rel=POV.dbg().key.j;POV.setKeys(KEYB.duel);D.shut();show('menu');return okIf(old==0&&nw==1&&t==1&&held&&!rel,{old,nw,t,held,rel})});
T('M_touch',()=>{const pov=POV.isOpen();if(pov)POV.close();SET.touch='on';soloFight();touchTick();const on=$('touch').classList.contains('on'),p=players[0];p.x=600;tchSet('r',1);const x0=p.x;for(let i=0;i<30;i++)step();const moved=p.x-x0;tchSet('r',0);
  p.ult=100;tchSet('ult',1);step();step();const ult=p.k==2||!!p.us||ents.length>0;tchClear();show('menu');players=[];state='menu';touchTick();const off=!$('touch').classList.contains('on');SET.touch='auto';solo=0;return okIf(on&&moved>60&&ult&&off,{pov,on,moved,ult,off})});
T('M_training',()=>{soloFight('duelist');updTB('');const r={bar:$('tlab').style.display!='none'},p=players[0],q=players[1];TRN.ult=1;step();r.meter=p.ult;TRN.ult=0;p.ult=0;TRN.cd=1;p.cd2=99;step();r.cd=p.cd2;TRN.cd=0;
  q.x=p.x+45;q.y=p.y;p.f=1;press('KeyJ');for(let i=0;i<25;i++)step();press();r.hits=TRN.hits;r.dmg=TRN.dmg;draw();trnReset();
  const x0=q.x,px=p.x;trnRec(1);press('KeyD');for(let i=0;i<30;i++)step();press();for(let i=0;i<5;i++)step();r.dummyMoved=q.x-x0;r.iStay=Math.abs(p.x-px);draw();trnRec(0);r.len=TRN.buf.length;trnReset();const x1=q.x;for(let i=0;i<30;i++)step();r.replayed=q.x-x1;
  p.x=q.x+300;TRN.i=0;const x2=q.x;for(let i=0;i<30;i++)step();r.mirrored=q.x-x2;leaveSolo();r.off=!TRN.play&&$('tlab').style.display=='none';
  return okIf(r.bar&&r.meter>=100&&r.cd==0&&r.hits>0&&r.dmg>0&&r.dummyMoved>60&&r.iStay<3&&r.len==30&&r.replayed>60&&r.mirrored<-60&&r.off,r)});
T('M_tutorial',()=>{leaveSolo();state='menu';show('menu');aiMode=2;delete PROG.a.student;tutStart();const r={start:[state,TUT.on,$('tut').classList.contains('on')],steps:[]};go();const pw=performance.now.bind(performance);
  const acts=[i=>press(i%60<30?'KeyA':'KeyD'),i=>press(i%40<3?'KeyW':''),i=>{const p=players[0];if(i==0){p.x=170;p.y=380;p.vy=0;p.vx=0;p.g=1}press(...(i%20>10?['KeyS','KeyW']:['']))},
    i=>{const p=players[0],q=players[1];p.x=q.x-45;p.y=q.y;p.f=1;press(i%30<4?'KeyJ':'')},i=>press(i%60<4?'KeyK':''),
    i=>{const p=players[0],q=players[1];p.x=q.x-45;p.y=q.y;p.f=1;p.cd1=p.cd2=0;press(i%24<4?'KeyJ':i%24<16&&i%24>11?'KeyK':'')},
    i=>press(i%60<8?'KeyW':'',i%60>2&&i%60<8?'KeyJ':''),i=>press('ShiftLeft'),i=>{const p=players[0],q=players[1];if(i%70==0){p.x=q.x-44;p.y=q.y;p.f=1;p.cd1=0;q.stun=0}press(i%70>5?'ShiftLeft':'',i%70>12&&i%70<16?'KeyJ':'')},i=>{const p=players[0];press(i%50<3?'KeyW':i%50>12&&i%50<16?'ShiftLeft':'')},
    i=>press('KeyD',i%22<4?'KeyW':''),i=>press(i%20<5?'KeyJ':'',i%20<5?'KeyK':'')];
  for(let s=0;s<acts.length;s++){let i=0;while(TUT.on&&TUT.i==s&&!TUT.ok&&i<900){acts[s](i++);step();tutTick()}r.steps.push(TUT.ok?i:'STUCK');if(s==3)draw();if(!TUT.ok)break;press();for(let k=0;k<70;k++)step();tutGo(s+1)}
  press();r.end=[state,TUT.on,aiMode,!!PROG.a.student,$('tut').classList.contains('on')];aiMode=0;return okIf(r.steps.length==12&&!r.steps.includes('STUCK')&&r.end.join()=='menu,0,2,true,false',r)});
T('M_arcade',()=>{leaveSolo();localStorage.removeItem(GNT_KEY);delete PROG.a.arcade;gntOpen('arcade');const r={sel:[state,$('rb').textContent,$('tm').style.display,localNeed()]};pickClass('monk');$('rb').onclick();r.f=[GNT.on,players.length,players[1].cls!='monk',REC.on];const cls=[],hp=[];
  const finish=w=>{go();const l=players[w?1:0];l.hp=0;l.inv=l.dg=0;let k=0;while(state!='over'&&k++<400)step()};
  for(let i=0;i<8;i++){cls.push(players[1].cls);hp.push(players[1].mhp);if(i==2){finish(0);r.lives=GNT.lives;$('gtb').onclick()}if(i==7)r.boss=[players[1].name,players[1].pi];if(i==4){draw();r.hud=gntHud()}finish(1);if(i<7)$('gtb').onclick()}
  r.over=[GNT.over,$('gth').textContent,GNT.wins];r.uniq=new Set(cls).size;r.best=gntBest().arcade;r.ach=!!PROG.a.arcade;leaveSolo();r.menu=[state,GNT.on,GNT.sel,$('gbest').textContent];
  return okIf(r.f.join()=='1,2,true,0'&&r.lives==2&&['COLOSSUS','TEMPEST','UMBRA'].includes(r.boss[0])&&r.over[0]==1&&r.over[2]==8&&r.uniq>=7&&r.best.score>8000&&r.ach&&r.menu[1]==0&&/Arcade/.test(r.menu[3]),r)});
T('M_survival',()=>{leaveSolo();gntOpen('survival');pickClass('tank');$('rb').onclick();go();players[0].hp=40;players[1].hp=0;players[1].inv=0;let k=0,end=40;while(state!='over'&&k++<400){end=players[0].hp;step()}const heal=GNT.hp;$('gtb').onclick();const carried=players[0].hp,ok2=players[0].mhp;
  go();players[0].hp=0;players[0].inv=0;k=0;while(state!='over'&&k++<400)step();const r={heal,carried,mhp:ok2,over:GNT.over,wins:GNT.wins,best:gntBest().survival};leaveSolo();lbNormal();return okIf(end>30&&heal==Math.round(end)+Math.round(ok2*.3)&&carried==heal&&r.over==1&&r.wins==1&&r.best.wins==1,r)});
function lbNormal(){$('lb').onclick();const n=localNeed();leaveSolo();if(n!=2&&n!=localN)throw new Error('local party changed: '+n)}
T('M_arcadeBalance',()=>{const out={};for(const i of[0,3,7]){GNT.mode='arcade';GNT.cls='brawler';let w=0,n=8;for(let g=0;g<n;g++){leaveSolo();host=true;cid=0;localMode=1;solo=0;aiOn=1;GNT.foes=gntFoes('brawler');GNT.on=1;GNT.mode='arcade';GNT.lives=3;const F=gntFoe(i);setMap(g%6);
    startList([{own:0,cls:'brawler',ctrl:'ai'},F],500+g*7,{lw:-1,su:-1,sn:0});go();let k=0;while(state=='play'&&k++<9000)step();if(players[0].alive)w++}out['fight'+(i+1)]=w+'/'+n}leaveSolo();return out});
T('M_progress',()=>{const keep=JSON.stringify(PROG);Object.assign(PROG,{a:{},x:{},eq:{},w:0,wf:{},tut:0});const r={lv0:lvOf('ninja')};progXp('ninja',26);r.lv=lvOf('ninja');PROG.eq.ninja={c:'#fbbf24',t:'sparks',n:'Master'};leaveSolo();soloFight('ninja');const p=players[0];r.look=[p.col,p.trl,p.ttl];
  const h=()=>{soloFight('ninja');for(let i=0;i<200;i++)step();return hashState(snap())},a=h();PROG.eq={};const b=h();r.sameSim=a===b;draw();progWin('ninja');r.first=!!PROG.a.first;leaveSolo();state='menu';show('menu');openProg();r.open=$('prog').classList.contains('on');r.cards=document.querySelectorAll('#pga .ach').length;show('menu');
  Object.assign(PROG,JSON.parse(keep));progSave();return okIf(r.lv0==0&&r.lv==3&&r.look[0]=='#fbbf24'&&r.look[1]=='sparks'&&r.look[2]==null&&r.sameSim&&r.first&&r.open&&r.cards==ACH.length,r)});
T('M_access',()=>{const r={};SET.cb=true;SET.flash='reduced';leaveSolo();host=true;cid=0;localMode=1;solo=0;teamMode=true;setMap(0);startList([ai('ninja'),ai('tank'),ai('mage'),ai('monk')],5);go();for(let i=0;i<60;i++)step();koFlash=1;draw();r.flash=koFlash;r.c=[teamC(0),teamC(1)];MF={x:0,y:0,t:0,z:1.5};draw();MF=null;SET.cb=false;SET.flash='full';koFlash=1;draw();r.full=koFlash>0;koFlash=0;teamMode=false;leaveSolo();return okIf(r.flash==0&&r.c[0]!=r.c[1]&&r.full,r)});
T('M_stateCopy',()=>{const r={};let n=0;for(let map=0;map<6;map++)for(const mode of['','tg','ch']){setup(map,[ai('grappler'),ai('engineer'),ai('shadow'),ai('reaper')],mode,900+map);go();for(let i=0;i<900&&state!='over';i++){step();if(i%30==0)players.forEach(p=>p.ult=100);
      if(i%75==40){const s=snap(),d=stDec(stEnc(s));n++;if(hashState(d)!==hashState(s))return'FAIL hash '+map+mode;const h=()=>{const a=[];for(let k=0;k<50;k++){step();a.push(hashState(snap()))}return a.join()},NR=NET.re;NET.re=1;unsnap(dclone(s));const A=h();unsnap(d);const B=h();NET.re=NR;if(A!==B)return'FAIL future differs '+map+mode+' at '+i;unsnap(dclone(s));r.kb=Math.max(r.kb|0,stEnc(s).length/1024|0)}}}
  r.n=n;return r});
T('M_stateCopySport',()=>{let n=0;for(const m of['race','volley','soccer']){leaveSolo();host=true;cid=0;localMode=1;solo=0;story.on=0;setMap(0);sportMode=m;sportCpu=0;startList([ai('ninja'),ai('tank')],31);go();for(let i=0;i<600;i++){step();if(i%100==50){const s=snap(),d=stDec(stEnc(s));const h=()=>{for(let k=0;k<40;k++)step();return hashState(snap())};unsnap(dclone(s));const a=h();unsnap(d);const b=h();n++;if(a!==b)return'FAIL '+m+' '+i;unsnap(dclone(s))}}leaveSolo()}sportMode='';return n});
T('M_menuButtons',()=>{const b=[...document.querySelectorAll('#menu button')],bad=b.filter(e=>!e.onclick||!(e.textContent.trim()||e.getAttribute('aria-label'))).map(e=>e.id);return okIf(b.length==19&&!bad.length,{n:b.length,bad})});
T('M_menuFits',()=>{leaveSolo();state='menu';show('menu');fitMenu();const m=document.querySelector('.mi').getBoundingClientRect(),w=$('wrap').getBoundingClientRect(),over=[...document.querySelectorAll('#menu .sh b,#menu button')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>e.textContent);return okIf(m.top>=w.top-1&&m.bottom<=w.bottom&&!over.length,{m:[m.top|0,m.bottom|0],w:[w.top|0,w.bottom|0],over,scale:document.querySelector('.mi').style.transform})});
}

T('G_quality',()=>{const g0=SET.gfx,a0=GFX.auto,s0=state,r={},feed=(ms,n)=>{for(let i=0;i<n;i++)gfxTick(ms)};
  try{GFX.auto=0;SET.gfx='high';gfxSet();ctx.shadowBlur=9;r.high=ctx.shadowBlur;SET.gfx='low';gfxSet();ctx.shadowBlur=9;r.low=ctx.shadowBlur;
    SET.gfx='auto';gfxSet();state='play';feed(16,400);r.fast=GFX.low;feed(100,400);r.away=GFX.low;state='menu';feed(40,400);r.menu=GFX.low;
    state='play';feed(40,200);r.slow=GFX.low;SET.gfx='high';gfxSet();feed(40,400);r.forced=GFX.low}
  finally{state=s0;SET.gfx=g0;GFX.auto=a0;gfxSet();ctx.shadowBlur=0}
  return JSON.stringify(r)=='{"high":9,"low":0,"fast":0,"away":0,"menu":0,"slow":1,"forced":0}'?r:'FAIL '+JSON.stringify(r)});
T('G_sameFight',()=>{const g0=SET.gfx,h=[];                                  // the quality setting must never change the simulation
  try{for(const q of['high','low']){SET.gfx=q;gfxSet();setup(1,[ai('ninja'),ai('tank'),ai('mage'),ai('pyro')],'',4711);const a=[];run(1500,i=>{if(i%100==0)draw();if(i%250==249)a.push(hashState(snap()))});
    MF={x:600,y:300,t:.1,a:0,v:1,z:1};draw();MF=null;h.push(a.join(','))}}
  finally{SET.gfx=g0;gfxSet()}return h[0].length&&h[0]===h[1]?'ok':'FAIL '+h.join(' / ')});

T('G_cpuLevel',()=>{const s0=SET.cpu,b0=localStorage.getItem(GNT_KEY),r0=localStorage.getItem(RUN_KEY),r={},bad=[],eq=(n,a,b)=>{r[n]=a;if(JSON.stringify(a)!==JSON.stringify(b))bad.push(n)},quiet={lw:-1,su:-1,sn:0};
  try{leaveSolo();localStorage.removeItem(GNT_KEY);localStorage.removeItem(RUN_KEY);RUN=null;
    // the button: hidden with two local players, shown with a CPU and in Arcade, hidden for sports; it cycles through the three levels
    const vis=()=>$('dfb').style.display!='none';SET.cpu=1;localN=2;$('lb').onclick();const v=[vis()];$('np').onclick();v.push(vis());sportMode='race';updMode();v.push(vis());sportMode='';localN=2;leaveSolo();gntOpen('arcade');v.push(vis());eq('shown',v,[false,true,false,true]);
    const c=[];for(let i=0;i<3;i++){$('dfb').onclick();c.push($('dfb').textContent)}eq('cycle',c,['CPU: Hard','CPU: Easy','CPU: Normal']);
    // Arcade: health, damage and speed follow the level; best scores are kept apart
    const arc=d=>{leaveSolo();SET.cpu=d;gntOpen('arcade');pickClass('monk');GNT.foes=null;$('rb').onclick();GNT.foes[0]='tank';gntFight();const q=players[1];return[q.mhp,+(q.dmgx).toFixed(3),+(q.aggr).toFixed(3),gntHud().includes(d==0?'EASY':d==2?'HARD':'FIGHT')]};
    const A=[0,1,2].map(arc),n=A[1];eq('arcade',A.map((a,i)=>[a[0]===Math.round(n[0]*(DF[i].hp||1)),Math.abs(a[1]-n[1]*(DF[i].dm||1))<.002,Math.abs(a[2]-n[2]*(DF[i].ag||1))<.002,a[3]]),[0,1,2].map(()=>[true,true,true,true]));
    SET.cpu=1;state='play';GNT.wins=1;GNT.lives=1;players[0].alive=false;gntAfter();eq('best',Object.keys(gntBest()),['arcade_hard']);leaveSolo();
    // Expedition: the run keeps the level it was started with, also after a reload
    SET.cpu=0;gntOpen('run');runNew('monk');SET.cpu=2;eq('run',[RUN.df,runLoad().df],[0,0]);RUN=null;localStorage.removeItem(RUN_KEY);leaveSolo();
    // Local Party: the level is in the line-up, in the replay and in a rematch; Normal adds nothing
    const N=1500,play=()=>{const h=[];for(let k=0;k<N&&state!='over';k++){step();if(k%50==0)h.push(hashState(snap()))}return h.join()};
    const go=d=>{leaveSolo();GNT.on=0;GNT.sel='';host=true;cid=0;localMode=1;solo=0;teamMode=tagMode=chaseMode=false;sportMode='';setMap(0);startList([{own:0,cls:'ninja',ctrl:'kb'},{own:0,cls:'mage',ctrl:'ai',...dfOf(d)},{own:0,cls:'tank',ctrl:'ai',...dfOf(d)}],321,quiet);const live=play(),R=decodeReplay(encodeReplay());playReplay(R);const again=play();stopReplay(1);return{live,same:live===again,d:R.list.map(e=>e.d==null?1:e.d)}};
    const L=[0,1,2].map(go);eq('replay',L.map(x=>[x.same,x.d]),[[true,[1,0,0]],[true,[1,1,1]],[true,[1,2,2]]]);eq('differs',new Set(L.map(x=>x.live)).size,3);
    state='over';rvStart();eq('rematch',lobby.list.map(s=>okDf(s.df)),[1,2,2])}
  finally{SET.cpu=s0;try{saveSettings()}catch(e){}RUN=null;for(const[k,v]of[[GNT_KEY,b0],[RUN_KEY,r0]])if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v);leaveSolo();state='menu';players=[]}
  return bad.length?'FAIL '+bad+' '+JSON.stringify(r):r});

T('G_textLayout',()=>{const r={},bad=[],box=p=>{const A=anim(p),y=tagY(p,A)-A.tl,w=Math.max(A.tlw,66)/2;return[A.rx-w,y-16,A.rx+w,y+16]},hit=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3],D=DT;
  leaveSolo();GNT.on=0;sportMode='';                                          // an earlier test may have left a sport on: no plates there
  setup(0,[ai('ninja'),ai('mage'),ai('pyro'),ai('duelist')],'',5);state='play';cnt=0;DT=1/60;
  const place=X=>{players.forEach((p,i)=>{const A=anim(p);A.rx=X[i];A.ry=500});for(let i=0;i<90;i++)tagLayout();const B=players.map(box);let n=0;B.forEach((a,i)=>B.forEach((b,j)=>{if(j>i&&hit(a,b))n++}));return[n,players.map(p=>Math.round(anim(p).tl)>0?1:0).join('')]};
  r.pile=place([600,610,620,630]);r.pair=place([300,340,800,1000]);r.apart=place([100,400,700,1000]);
  if(r.pile[0]||r.pile[1]!='0111')bad.push('pile');if(r.pair[0]||r.pair[1]!='0100')bad.push('pair');if(r.apart[1]!='0000')bad.push('apart');
  ctx.font='13px system-ui';const s='A/D move · W jump · S+Jump drop · Shift guard · J attack · K special · J+K ULT',L=hintLines(s,200);r.lines=L.length;if(L.join(' · ')!==s||L.length<3||L.some(q=>ctx.measureText(q).width>200)||hintLines(s,5000).length!=1)bad.push('hint');
  DT=D;return bad.length?'FAIL '+bad+JSON.stringify(r):r});

T('G_daily',()=>{const r={},bad=[],keep=[localStorage.getItem(DAILY_KEY),JSON.stringify(PROG)],eq=(k,a,b)=>{r[k]=a;if(JSON.stringify(a)!==JSON.stringify(b))bad.push(k)};
  leaveSolo();GNT.on=0;sportMode='';localStorage.removeItem(DAILY_KEY);delete PROG.a.daily;const n=dayNow(),Q=JSON.stringify;
  // the plan: the same for everybody, complete, no fighter or twist twice in a row of 15 / 8 days
  eq('date',[dayNow(new Date(2026,11,30,0,1)),dayNow(new Date(2026,11,30,23,59)),dayNow(new Date(2027,0,1,12))],[1,1,3]);eq('fixed',Q(dayPlan(n))==Q(dayPlan(n)),true);
  const D=[];for(let i=0;i<120;i++)D.push(dayPlan(i));eq('valid',D.every(P=>C[P.cls]&&P.cls!='custom'&&P.tw&&new Set(P.foes).size==3&&!P.foes.includes(P.cls)&&new Set(P.maps).size==3&&P.maps.every(m=>MAPS[m]&&!MAPS[m].custom)),true);
  eq('spread',[new Set(D.slice(0,15).map(P=>P.cls)).size,new Set(D.slice(0,8).map(P=>P.tw.n)).size,new Set(D.map(P=>P.sd[0])).size],[15,8,120]);
  // the same challenge twice = the same fight; the CPU level setting does not matter
  const run=c=>{SET.cpu=c;leaveSolo();dayStart();state='play';cnt=0;for(let i=0;i<300&&state=='play';i++)step();return hashState(snap())};eq('same',run(0)===run(2),true);SET.cpu=1;eq('tries',dayRec(n).tries,2);
  // every twist reaches the fight
  const tw=[];for(const t of DTW){leaveSolo();dayStart();GNT.day={...GNT.day,tw:t};dayFight();state='play';cnt=0;for(let i=0;i<5;i++)step();const q=players[1],k=C[q.cls];tw.push(t.l!=null?rrLaw()==t.l:rrLaw()<0&&(t.ult?q.ult>=100&&players[0].ult>=100:t.spd?q.c.spd/k.spd>1.3&&players[0].c.spd/C[GNT.cls].spd>1.3:q.sz==1.4))}
  eq('twists',tw.every(Boolean)&&tw.length,8);
  // a cleared run, a worse one after it, sharing, the streak
  const fin=w=>{state='play';players[w?1:0].alive=false;gntAfter()};leaveSolo();localStorage.removeItem(DAILY_KEY);daySave({n:n-1,score:9,wins:1,tries:4,str:6});eq('alive',dayStr(n),6);dayStart();
  for(let i=0;i<3;i++){fin(1);if(i<2)$('gtb').onclick()}const o=dayRec(n);eq('won',[GNT.over,o.wins,o.tries,o.str,!!PROG.a.daily,!!PROG.a.week,o.score==GNT.score,$('gtsh').style.display,$('gtq').style.display],[1,3,1,7,true,true,true,'','none']);
  $('gtb').onclick();fin(0);eq('kept',[dayRec(n).score==o.score,dayRec(n).wins,dayRec(n).tries,GNT.wins],[true,3,2,0]);
  const s=dayShare(n);eq('share',[s.includes('Daily #'+n),s.includes('🟩🟩🟩'),s.includes('2 tries'),s.includes('7 days')],[true,true,true,true]);leaveSolo();
  eq('gap',dayStr(n+2),0);eq('squares',[daySq(0),daySq(2)],['🟥⬜⬜','🟩🟩🟥']);localStorage.setItem(DAILY_KEY,'{"n":"x"}');eq('broken',dayLoad(),null);
  $('dyb').onclick();r.card=[$('daily').classList.contains('on'),$('dygo').textContent];if(!r.card[0]||r.card[1]!='Play')bad.push('card');show('menu');
  gntOpen('arcade');pickClass('monk');$('rb').onclick();state='play';GNT.lives=1;fin(0);eq('arcade',[$('gtsh').style.display,$('gtq').style.display,GNT.over],['none','',1]);leaveSolo();
  if(keep[0]==null)localStorage.removeItem(DAILY_KEY);else localStorage.setItem(DAILY_KEY,keep[0]);for(const k in PROG)delete PROG[k];Object.assign(PROG,JSON.parse(keep[1]));progSave();return bad.length?'FAIL '+bad+JSON.stringify(r):r});
