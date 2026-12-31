/* ===================== 🥋 TRAINING LAB (solo training only) =====================
   Damage read-out, position reset, endless meter, no cooldowns and a dummy that records and repeats what you do.
   Solo training is never recorded or sent online, so these tools may change the simulation freely. */
const TRN_MAX=600;                                                            // longest recording: 10 s
const trnOn=()=>!!solo&&!roster.on&&!REP.on&&!TUT.on;
function trnHit(t,d){if(!trnOn()||t.id!==1||!(d>0))return;                     // from phHit(): every point of damage the dummy takes
  if(fr-TRN.f>45){TRN.hits=0;TRN.dmg=0}TRN.f=fr;TRN.hits++;TRN.dmg+=d;TRN.last=d;TRN.best=Math.max(TRN.best,TRN.dmg)}
function trnInput(p){                                                         // from inputFor(): the input that replaces this fighter's own, or null
  if(!trnOn())return null;
  if(p.id===0){if(TRN.ult)p.ult=100;if(TRN.cd){p.cd2=0;p.dgcd=0}return TRN.rec?{...ZERO}:null}   // recording: you steer the dummy, your fighter waits
  if(p.id!==1)return null;const o=players[0],sd=o&&o.x<p.x?-1:1;
  if(TRN.rec){if(!TRN.buf.length)TRN.side=sd;const K=sample(TRN.ed);TRN.buf.push(encIn(K));if(TRN.buf.length>=TRN_MAX)trnRec(0);return K}
  if(!TRN.play||!TRN.buf.length)return null;
  if(TRN.i>=TRN.buf.length+30)TRN.i=0;if(TRN.i==0)TRN.flip=sd!==TRN.side;          // mirrored when you stand on the other side
  const b=TRN.i<TRN.buf.length?TRN.buf[TRN.i]:0;TRN.i++;const K=decIn(b);if(TRN.flip){const l=K.l;K.l=K.r;K.r=l}return K}
function trnRec(v){TRN.rec=v;TRN.play=0;if(v){TRN.buf=[];TRN.ed={ctrl:'kb'}}else{while(TRN.buf.length&&!TRN.buf[TRN.buf.length-1])TRN.buf.pop();if(TRN.buf.length){TRN.play=1;TRN.i=0}}trnUI()}
function trnReset(){if(!trnOn()||players.length<2)return;players.forEach(resp);projs=[];ents=[];fires=[];gad=[];TRN.i=0;TRN.hits=TRN.dmg=TRN.last=TRN.best=0;TRN.f=-999}
function trnUI(){const on=trnOn()&&players.length>1&&$('tbar').style.display!='none';$('tlab').style.display=on?'':'none';if(!on)return;
  $('tlu').classList.toggle('on',!!TRN.ult);$('tlc').classList.toggle('on',!!TRN.cd);$('tlr').classList.toggle('on',!!TRN.rec);$('tlr').textContent=TRN.rec?'■ Stop':'⏺ Record';
  $('tlp').classList.toggle('on',!!TRN.play);$('tlp').disabled=!TRN.buf.length||!!TRN.rec;$('tlp').textContent=TRN.play?'❚❚ Stop':'▶ Play'}
tbtn('tlx',trnReset);tbtn('tlu',()=>{TRN.ult^=1;trnUI()});tbtn('tlc',()=>{TRN.cd^=1;trnUI()});tbtn('tlr',()=>trnRec(TRN.rec?0:1));tbtn('tlp',()=>{TRN.play^=1;TRN.i=0;trnUI()});
addEventListener('keydown',e=>{if(e.code=='KeyR'&&!e.repeat&&!GAME_CODES.has('KeyR')&&trnOn()&&state=='play')trnReset()});
function trnDraw(){                                                           // read-out under the dummy's health bar
  if(!trnOn()||players.length<2||state!='play')return;const x=W-16-268,y=70,live=fr-TRN.f<=45;ctx.save();ctx.textAlign='left';ctx.fillStyle='rgba(12,16,36,.72)';ctx.fillRect(x,y,268,40);
  ctx.font='bold 13px system-ui';ctx.fillStyle=live?'#fde047':'#cbd5e1';ctx.fillText('Combo '+TRN.hits+' hit'+(TRN.hits==1?'':'s')+' · '+TRN.dmg+' damage',x+8,y+16);
  ctx.font='12px system-ui';ctx.fillStyle='#cbd5e1';ctx.fillText('Last hit '+TRN.last+' · Best combo '+TRN.best,x+8,y+32);
  if(TRN.rec){ctx.textAlign='center';ctx.font='bold 20px system-ui';ctx.fillStyle='#fca5a5';ctx.fillText('⏺ Recording: you control the dummy  '+(TRN.buf.length/60).toFixed(1)+' / '+TRN_MAX/60+' s',W/2,130)}
  ctx.restore()}
