/* =====================  SETTINGS (#settings) + BEGINNER'S GUIDE (#guide)  =====================
   Both are menu overlays (the game state stays 'menu'). Preferences apply live and are saved by "Save & Close" (Esc does the same).
   SET.vol / SET.mute -> master GainNode every sound goes through.  SET.shake -> screen-shake multiplier in draw().
   SET.nums -> numeric damage pop-ups ('-12') on/off (text pop-ups like PARRY! stay).  SET.debug -> hitbox / animation debug view (same as the ` key). */
const SET_KEY='stickbrawl.settings.v1',SET_DEF={vol:.8,music:.6,mute:false,shake:'full',nums:true,gfx:'auto',cpu:1,debug:false,model3d:false,flash:typeof matchMedia=='function'&&matchMedia('(prefers-reduced-motion:reduce)').matches?'reduced':'full',cb:false,touch:'auto',emotes:true},SHAKE_MUL={full:1,reduced:.4,off:0};
let SET=(()=>{try{const s=JSON.parse(localStorage.getItem(SET_KEY)||'null');return{...SET_DEF,...(s&&typeof s=='object'?s:{})}}catch(e){return{...SET_DEF}}})();
if(!(SET.shake in SHAKE_MUL))SET.shake='full';if(SET.flash!='reduced')SET.flash='full';if(SET.gfx!='high'&&SET.gfx!='low')SET.gfx='auto';SET.cpu=okDf(SET.cpu);if(SET.touch!='on'&&SET.touch!='off')SET.touch='auto';SET.vol=Math.max(0,Math.min(1,+SET.vol||0));SET.music=Math.max(0,Math.min(1,SET.music==null?.6:+SET.music||0));
function saveSettings(){try{localStorage.setItem(SET_KEY,JSON.stringify(SET))}catch(e){}}
function applyAudio(){if(AC&&AC.master)try{AC.master.gain.setTargetAtTime(SET.mute?0:SET.vol,AC.currentTime,.02);
  if(AC.bgmGain)AC.bgmGain.gain.setTargetAtTime(SET.mute?0:BGM_MIX*SET.music*SET.music,AC.currentTime,.05)}catch(e){}}   // music: own gain (squared = perceptual taper), always under the master
const BGM_MIX=.55;   // music bus headroom: keeps the soundtrack under hits / UI clicks at equal slider positions
function applySettings(){applyAudio();gfxSet();dbg=SET.debug?1:0}
// every save-data key the game writes (Reset All Progress); workshop creations only when the box is ticked
const PROGRESS_KEYS=()=>[SAVE_KEY,SAVE_V1,AURA_KEY,RACE_KEY,RACE_KEY2,'stickbrawl.pov',GNT_KEY,DAILY_KEY,PROG_KEY,RUN_KEY,CO_KEY],CREATION_KEYS=()=>Object.values(WSK);
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.remove('on');void t.offsetWidth;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),2600)}
function renderSettings(){
  const seg=(k,opts)=>'<div class="seg">'+opts.map(([v,l])=>'<button data-set="'+k+'" data-v="'+v+'" class="'+(String(SET[k])==String(v)?'on':'')+'">'+l+'</button>').join('')+'</div>';
  $('setbody').innerHTML=
    '<div class="srow"><span>Controls</span><button id="keysb">Change keys</button></div>'+
    '<div class="srow"><span>Master volume</span><div class="vol"><input type="range" id="svol" min="0" max="100" step="1" value="'+Math.round(SET.vol*100)+'"><b id="svolv">'+Math.round(SET.vol*100)+'%</b></div></div>'+
    '<div class="srow"><span>Music volume</span><div class="vol"><input type="range" id="smus" min="0" max="100" step="1" value="'+Math.round(SET.music*100)+'"><b id="smusv">'+Math.round(SET.music*100)+'%</b></div></div>'+
    '<div class="srow"><span>Mute</span>'+seg('mute',[[false,'Sound on'],[true,'Muted']])+'</div>'+
    '<div class="srow"><span>Graphics'+(SET.gfx=='auto'&&GFX.low?' (now Low)':'')+'</span>'+seg('gfx',[['auto','Auto'],['high','High'],['low','Low']])+'</div>'+
    '<div class="srow"><span>Screen shake</span>'+seg('shake',[['full','Full'],['reduced','Reduced'],['off','Off']])+'</div>'+
    '<div class="srow"><span>Flashes</span>'+seg('flash',[['full','Full'],['reduced','Reduced']])+'</div>'+
    '<div class="srow"><span>Colourblind team colours</span>'+seg('cb',[[true,'ON'],[false,'OFF']])+'</div>'+
    '<div class="srow"><span>Touch controls</span>'+seg('touch',[['auto','Auto'],['on','ON'],['off','OFF']])+'</div>'+
    '<div class="srow"><span>Online emotes</span>'+seg('emotes',[[true,'ON'],[false,'OFF']])+'</div>'+
    '<div class="srow"><span>Damage numbers</span>'+seg('nums',[[true,'ON'],[false,'OFF']])+'</div>'+
    '<div class="srow"><span>Fighter models (battle)</span>'+seg('model3d',[[false,'2D art'],[true,'3D models']])+'</div>'+
    '<div class="srow"><span>Hitboxes / debug</span>'+seg('debug',[[true,'ON'],[false,'OFF']])+'</div>'+
    '<div class="danger"><h3>Danger Zone</h3><div id="dz"><button id="rst1" class="dbtn">Reset All Progress</button></div></div>';
  $('keysb').onclick=()=>{saveSettings();openKeys()};
  $('svol').oninput=e=>{SET.vol=(+e.target.value||0)/100;$('svolv').textContent=Math.round(SET.vol*100)+'%';applyAudio()};
  $('svol').onchange=()=>snd('clk');
  $('smus').oninput=e=>{SET.music=(+e.target.value||0)/100;$('smusv').textContent=Math.round(SET.music*100)+'%';applyAudio()};
  $('setbody').querySelectorAll('[data-set]').forEach(b=>b.onclick=()=>{const k=b.dataset.set,v=b.dataset.v;SET[k]=v=='true'?true:v=='false'?false:v;applySettings();renderSettings()});
  $('rst1').onclick=()=>{$('dz').innerHTML='<p class="warn">Are you sure? This will wipe your Story Mode saves, unlocks, and high scores.</p>'+
    '<label class="wsx"><input type="checkbox" id="rstw"> Also delete my Workshop creations (weapons, fighter, arena, ultimate)</label>'+
    '<div class="frow"><button id="rst2" class="dbtn">Yes, reset everything</button><button id="rst0">Cancel</button></div>';
    $('rst0').onclick=renderSettings;$('rst2').onclick=()=>resetProgress($('rstw').checked)}}
function resetProgress(alsoCreations){
  const keys=PROGRESS_KEYS().concat(alsoCreations?CREATION_KEYS():[]);
  for(const k of keys)try{localStorage.removeItem(k)}catch(e){}
  Object.assign(PROG,{a:{},x:{},eq:{},w:0,wf:{},tut:0,th:''});NX.g=0;NX.nw=[];applyTheme();nxtPaint();RPB.rival=null;RPB.B={};RPB.S={};GH=null;story.stage=0;story.st={dmg:0,pd:0};story.ft=0;story.ult=0;story.hp=null;                          // in-memory story state
  if(alsoCreations){DOODLE=null;DWPN=[];wEdit(null);CFG=null;EDIT=null;DIR=null;ULTD={fx:'',shout:''};ARCH.items=[];ARCH.undo=[];ARCH.pend=null;
    if(MAPS.length>CUST){MAPS.length=CUST;const c=document.querySelector('.map[data-m="'+CUST+'"]');if(c)c.remove();if(mapId>=CUST)setMap(0)}
    buildCustom()}
  if(sel=='custom'&&!C.custom)sel='ninja';
  renderSettings();toast('All progress has been reset.')}
function openSettings(){if(state!='menu')return;renderSettings();show('settings')}
function menuBest(){const B=gntBest(),top=(m,f)=>{for(const d of[2,1,0]){const b=B[dfKey(m,d)];if(b)return f(b)+(d==1?'':' ('+DF[d].n+')')}},t=[top('arcade',b=>'Arcade '+(b.score|0).toLocaleString('en-US')),top('survival',b=>'Survival '+b.wins+' wins'),top('run',b=>'Expedition '+(b.score|0).toLocaleString('en-US'))].filter(Boolean).join(' · ');$('gbest').textContent=t?'Best: '+t:'';$('tutb').classList.toggle('new',!PROG.tut);dayDue()}   // menu card of Arcade / Survival
function closeSettings(){saveSettings();applySettings();show('menu')}
function openGuide(){if(state!='menu')return;$('guide').scrollTop=0;show('guide')}
$('setb').onclick=openSettings;$('gb').onclick=openGuide;$('setclose').onclick=closeSettings;$('gback').onclick=()=>show('menu');
addEventListener('keydown',e=>{if(e.key!='Escape')return;if($('settings').classList.contains('on'))closeSettings();else if($('guide').classList.contains('on'))show('menu')});
applySettings();

