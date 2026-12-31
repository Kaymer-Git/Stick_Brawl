/* ===================== 🎓 INTERACTIVE TUTORIAL =====================
   A solo training match on the Standard Arena with a list of small tasks. tutTick() runs once per frame, only READS the fight to see
   whether the task is done, and moves on. Key names come from the player's own bindings (or the touch buttons). */
const tk=a=>{const t=TCH.on?{l:'the stick',r:'the stick',dn:'stick down'}[a]||TCH_LB.fight[a]:key(a);return'<kbd>'+esc(t)+'</kbd>'};
const TUT_STEPS=[
 {t:'Move',d:()=>'Walk left and right with '+(TCH.on?tk('l'):tk('l')+' and '+tk('r'))+'.',n:2,f:(p,S)=>{if(p.vx<-1)S.l=1;if(p.vx>1)S.r=1;return(S.l|0)+(S.r|0)}},
 {t:'Jump',d:()=>'Press '+tk('u')+' to jump. Tap for a short hop, hold to go higher.',n:2,f:(p,S)=>{if(S.g&&!p.g&&p.vy<0)S.n=(S.n|0)+1;S.g=p.g;return S.n|0}},
 {t:'Drop down',d:()=>'Jump up onto a thin platform, then hold '+tk('dn')+' and press '+tk('u')+' to drop through it.',n:1,f:(p,S)=>p.dr>0?1:0},
 {t:'Attack',d:()=>'Walk up to the dummy and hit it with '+tk('a')+'.',n:3,near:1,f:(p,S,q)=>{if(q.lhf!==S.f&&q.lha===0){S.f=q.lhf;S.n=(S.n|0)+1}return S.n|0}},
 {t:'Special move',d:()=>'Press '+tk('s')+' for your special. Every fighter has a different one, and it needs a moment to recharge.',n:1,near:1,f:p=>p.k==1&&p.an>0?1:0},
 {t:'Combo',d:()=>'Hits that land quickly one after another count as a combo. Follow your special '+tk('s')+' with '+tk('a')+' to land 2 in a row.',n:1,near:1,f:(p,S,q)=>q.cbN>=2&&fr-q.cbT<4?1:0},
 {t:'Up attack',d:()=>'Hold '+tk('u')+' while you press '+tk('a')+'. Up, down and air each give another attack, and another special with '+tk('s')+'.',n:1,near:1,f:p=>p.mv=='au'&&p.an>0?1:0},
 {t:'Guard',d:()=>'Stay on the ground and hold '+tk('dg')+' to guard. Raise it just before a hit for a perfect guard.',n:1,f:(p,S)=>{S.n=p.gd?(S.n|0)+1:0;return S.n>=35?1:0}},
 {t:'Throw',d:()=>'A throw beats every guard. Stand close, hold '+tk('dg')+' and press '+tk('a')+'.',n:1,near:1,f:(p,S,q)=>q.lha===0&&q.lhf!==S.f&&p.mv=='th'&&(S.f=q.lhf)?1:0},
 {t:'Air dodge',d:()=>'Jump, then press '+tk('dg')+' in the air. You cannot be hit during the dodge.',n:1,f:p=>p.dg>0?1:0},
 {t:'Get back to the stage',d:()=>'You were knocked off! Steer toward the stage and jump again with '+tk('u')+' in the air. An air dodge helps too.',n:1,
  i:p=>{resp(p);p.x=-455;p.y=210;p.vx=0;p.vy=0;p.g=0;p.jl=1;p.lv=0;p.dgcd=0;p.f=1},f:(p,S)=>{if(p.lv>50||(p.g&&p.x>300)){TUT_STEPS[TUT.i].i(p);return 0}return p.g&&S.age>10?1:0}},
 {t:'Ultimate',d:()=>'Your meter is full. Press '+(TCH.on?tk('ult'):tk('a')+' and '+tk('s')+' together')+' for your Ultimate!',n:1,near:1,f:(p,S)=>{if(p.k==2&&p.an>0)return 1;p.ult=100;return 0}}];
function tutStart(){
  if(peer){peer.destroy();peer=null}conn=null;conns=[];host=true;cid=0;solo=1;localMode=0;story.on=0;sportMode='';sportCpu=0;$('code').textContent='';$('st').textContent='';
  Object.assign(TUT,{on:1,i:0,S:{age:0},ok:0,got:0,aim:aiMode});aiMode=0;setMap(0);startList([{own:0,cls:'ninja',ctrl:'kb'},{own:0,cls:'tank',ctrl:'ai',name:'DUMMY'}]);tutPaint()}
function tutOff(){if(!TUT.on)return;TUT.on=0;aiMode=TUT.aim|0;$('tut').classList.remove('on')}
function tutGo(i){const p=players[0],q=players[1];if(i>=TUT_STEPS.length){tutDone();return}
  TUT.i=i;TUT.S={age:0};TUT.ok=TUT.got=0;const s=TUT_STEPS[i];if(p&&s.i)s.i(p);if(q&&s.near&&(q.x<100||q.x>1100||q.y>505)){resp(q)}tutPaint()}
function tutDone(){PROG.tut=1;progSave();ach('student');leaveSolo();toast('🎓 Tutorial complete! Try Arcade or Story Mode next.')}
function tutPaint(){const s=TUT_STEPS[TUT.i];$('tut').classList.add('on');$('tut').classList.toggle('ok',!!TUT.ok);
  $('tuti').textContent='Step '+(TUT.i+1)+' of '+TUT_STEPS.length;$('tutt').textContent=TUT.ok?'✓ '+s.t:s.t;$('tutd').innerHTML=s.d();
  $('tutp').innerHTML=s.n>1?Array.from({length:s.n},(_,k)=>'<i class="'+(k<TUT.got?'on':'')+'"></i>').join(''):''}
function tutTick(){if(!TUT.on)return;if(!solo||!players.length){tutOff();return}
  const tch=TCH.on;if(tch!==TUT.tch){TUT.tch=tch;tutPaint()}if(state!='play')return;const s=TUT_STEPS[TUT.i],p=players[0];
  if(TUT.ok){if(performance.now()-TUT.ok>900)tutGo(TUT.i+1);return}
  if(TUT.fr===fr)return;TUT.fr=fr;TUT.S.age++;const n=Math.min(s.n,s.f(p,TUT.S,players[1]));if(n!==TUT.got){TUT.got=n;tutPaint()}
  if(n>=s.n){TUT.ok=performance.now();snd('pad');tutPaint()}}
$('tutb').onclick=$('tutg').onclick=tutStart;$('tuts').onclick=e=>{e.currentTarget.blur();tutGo(TUT.i+1)};$('tutx').onclick=()=>leaveSolo();
