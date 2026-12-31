/* ===================== 📱 TOUCH CONTROLS =====================
   A floating stick (anywhere on the left half) and buttons on the right. tchRead() has the same shape as a keyboard layout and is merged into player 1's input
   in sample(), so touch players work in every mode, online included. In the First-Person Duel the same buttons drive POV.touch(). */
const TCH={on:0,duel:0,l:0,r:0,u:0,dn:0,a:0,s:0,dg:0,tg:0,sid:null,sx:0,sy:0,ptr:new Map(),lv:0,m:''};
const tchWanted=()=>SET.touch=='on'||(SET.touch!='off'&&typeof matchMedia=='function'&&matchMedia('(pointer:coarse)').matches);
const tchRead=()=>TCH.on&&!TCH.duel?{l:TCH.l,r:TCH.r,u:TCH.u,dn:TCH.dn,a:TCH.a,s:TCH.s,dg:TCH.dg,tg:TCH.tg}:null;
const TCH_LB={fight:{u:'JUMP',a:'HIT',s:'SPECIAL',dg:'DODGE',ult:'ULT',tg:'TAG'},duel:{u:'SLIP',a:'JAB',s:'CROSS',dg:'GUARD',ult:'RUSH',tg:'HOP'}};
function tchSet(k,v){if(TCH.duel){POV.touch(k,v);return}if(k=='ult')TCH.a=TCH.s=v;else TCH[k]=v}
function tchStick(x,y){const el=$('tstk'),R=el.offsetWidth/2||60,dx=(x-TCH.sx)/R,dy=(y-TCH.sy)/R,k=Math.min(1,1/(Math.hypot(dx,dy)||1));
  $('tknob').style.transform='translate('+dx*k*R*.6+'px,'+dy*k*R*.6+'px)';
  const n={l:dx<-.28?1:0,r:dx>.28?1:0,dn:dy>.6&&dy>Math.abs(dx)*.8?1:0,up:dy<-.35?1:0};
  if(TCH.duel){POV.touch('l',n.l);POV.touch('r',n.r);POV.touch('fw',n.up);POV.touch('bk',dy>.35?1:0)}else{TCH.l=n.l;TCH.r=n.r;TCH.dn=n.dn}}
function tchClear(){for(const k of['l','r','u','dn','a','s','dg','tg'])TCH[k]=0;if(TCH.sid!=null)$('tstk').classList.remove('on');TCH.sid=null;TCH.ptr.clear();document.querySelectorAll('#touch .tb.on').forEach(b=>b.classList.remove('on'))}
{const T=$('touch'),end=e=>{if(e.pointerId===TCH.sid){TCH.sid=null;$('tstk').classList.remove('on');for(const k of['l','r','dn'])TCH[k]=0;if(TCH.duel)for(const k of['l','r','fw','bk'])POV.touch(k,0);return}
    const k=TCH.ptr.get(e.pointerId);if(!k)return;TCH.ptr.delete(e.pointerId);if(![...TCH.ptr.values()].includes(k)){tchSet(k,0);const b=T.querySelector('[data-tb="'+k+'"]');if(b)b.classList.remove('on')}};
  T.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-tb]');ini();
    if(b){e.preventDefault();const k=b.dataset.tb;if(k=='esc'){tchLeave();return}TCH.ptr.set(e.pointerId,k);b.classList.add('on');tchSet(k,1);try{T.setPointerCapture(e.pointerId)}catch(x){}return}
    if(TCH.sid==null&&e.clientX<innerWidth*.5){e.preventDefault();TCH.sid=e.pointerId;TCH.sx=e.clientX;TCH.sy=e.clientY;const s=$('tstk');s.style.left=e.clientX+'px';s.style.top=e.clientY+'px';s.classList.add('on');$('tknob').style.transform='';try{T.setPointerCapture(e.pointerId)}catch(x){}}});
  T.addEventListener('pointermove',e=>{if(e.pointerId===TCH.sid)tchStick(e.clientX,e.clientY)});
  T.addEventListener('pointerup',end);T.addEventListener('pointercancel',end);T.addEventListener('contextmenu',e=>e.preventDefault())}
function tchLeave(){                                                          // the ✕ button = Esc. Online it asks once more, because leaving ends the match for you
  if(TCH.duel){POV.pauseToggle();return}
  if(solo||localMode||story.on){leaveSolo();return}
  const t=performance.now();if(t-TCH.lv<3000){TCH.lv=0;leaveMatch()}else{TCH.lv=t;toast('Tap ✕ again to leave the online match')}}
function touchTick(){                                                         // main loop: show the right set of buttons, only while a fight is on screen
  const want=tchWanted(),duel=want&&POV.isOpen()&&POV.isLive(),fight=want&&!POV.isOpen()&&players.length>0&&!REP.on&&!roster.on&&(state=='count'||state=='play'||state=='ko')&&!document.querySelector('.ov.on');
  const on=duel||fight?1:0,m=(on?duel?'duel':'fight':'')+(TG.on||SPORT?'t':'');
  if(m!==TCH.m){TCH.m=m;tchClear();TCH.on=on;TCH.duel=duel?1:0;$('touch').classList.toggle('on',!!on);document.body.classList.toggle('tch',!!fight);
    if(on){const L=TCH_LB[duel?'duel':'fight'];document.querySelectorAll('#touch [data-tb]').forEach(b=>{const k=b.dataset.tb;if(L[k])b.textContent=k=='tg'&&!duel&&SPORT?'ABILITY':L[k]});
      $('touch').querySelector('[data-tb="tg"]').style.display=duel||TG.on||SPORT?'':'none';$('touch').querySelector('[data-tb="ult"]').style.display=SPORT?'none':'';$('touch').querySelector('[data-tb="esc"]').style.display=solo&&!duel&&!story.on?'none':''}}   // (training and the tutorial have their own way out)
  $('rot').classList.toggle('on',want&&innerHeight>innerWidth*1.1)}
addEventListener('blur',tchClear);
