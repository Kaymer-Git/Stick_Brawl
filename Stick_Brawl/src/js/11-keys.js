/* ===================== 🎮 KEY BINDINGS =====================
   KEYB = {kb1, kb2, duel}: action -> [main key, optional second key] as KeyboardEvent.code values, saved in localStorage.
   kb1 / kb2 are copied into LAY (read by kbRead), duel goes to the First-Person Duel. Only the reading of the keyboard changes: the simulation, online play
   and replays see the same 10 input bits as before. On-screen text asks key('a') / key('a','kb2') instead of naming a fixed key;
   <kbd data-k="a"> (player 1) and <kbd data-dk="kj"> (duel) in the page are filled in by paintKeys(). */
const KEY_STORE='stickbrawl.keys.v1';
const KEY_ACTS={kb1:[['l','Move left'],['r','Move right'],['u','Jump'],['dn','Down / drop'],['a','Attack'],['s','Special'],['dg','Dodge'],['tg','Tag / ability']],
  duel:[['l','Step left'],['r','Step right'],['u','Step forward'],['d','Step back'],['kj','Jab'],['kk','Cross'],['sh','Guard'],['slip','Slip'],['hop','Hop']]};
KEY_ACTS.kb2=KEY_ACTS.kb1;
const keyCopy=o=>{const r={};for(const k in o)r[k]=[].concat(o[k]);return r};
const KEY_DEF={kb1:keyCopy(LAY.kb1),kb2:keyCopy(LAY.kb2),
  duel:{l:['KeyA'],r:['KeyD'],u:['KeyW'],d:['KeyS'],kj:['KeyJ'],kk:['KeyK'],sh:['ShiftLeft','ShiftRight'],slip:['Space'],hop:['KeyE']}};
const KEY_P2_NOPAD={l:['ArrowLeft'],r:['ArrowRight'],u:['ArrowUp'],dn:['ArrowDown'],a:['Period'],s:['Slash'],dg:['ShiftRight'],tg:['Quote']};   // for keyboards without a number pad
const KEY_BAD=/^(Escape|Backquote|ContextMenu|Meta(Left|Right)|OS(Left|Right)|F\d+|PrintScreen|CapsLock|NumLock|ScrollLock|Unidentified|)$/;            // used by the game or the browser
function keysLoad(){const K={kb1:keyCopy(KEY_DEF.kb1),kb2:keyCopy(KEY_DEF.kb2),duel:keyCopy(KEY_DEF.duel)};
  try{const s=JSON.parse(localStorage.getItem(KEY_STORE)||'null');if(!s||typeof s!='object')return K;
    const T={};for(const g in K){T[g]={};for(const a in K[g]){const v=s[g]&&s[g][a];if(!Array.isArray(v)||!v.length||v.length>2||v.some(c=>typeof c!='string'||KEY_BAD.test(c)||!/^\w{2,20}$/.test(c)))return K;T[g][a]=v.slice()}}
    const dup=l=>new Set(l).size!==l.length,fl=g=>Object.values(T[g]).flat();if(dup(fl('kb1').concat(fl('kb2')))||dup(fl('duel')))return K;            // damaged save: back to the defaults
    return T}catch(e){return K}}
let KEYB=keysLoad();
const KEY_NM={ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',ShiftLeft:'Shift',ShiftRight:'R Shift',ControlLeft:'Ctrl',ControlRight:'R Ctrl',AltLeft:'Alt',AltRight:'R Alt',Comma:',',Period:'.',Slash:'/',Semicolon:';',Quote:"'",
  BracketLeft:'[',BracketRight:']',Backslash:'\\',Minus:'-',Equal:'=',NumpadAdd:'Num+',NumpadSubtract:'Num-',NumpadMultiply:'Num*',NumpadDivide:'Num/',NumpadDecimal:'Num.',NumpadEnter:'NumEnter',PageUp:'PgUp',PageDown:'PgDn',Delete:'Del',Insert:'Ins',Backspace:'Back'};
const keyName=c=>!c?'':KEY_NM[c]||c.replace(/^Key|^Digit/,'').replace(/^Numpad/,'Num');
const key=(a,g,i)=>keyName((KEYB[g||'kb1'][a]||[])[i||0]);                      // name of the key for an action
const keyUlt=g=>key('a',g)+'+'+key('s',g);
const keyMove=g=>key('l',g)+'/'+key('r',g);
const keyOf=(p,a)=>p&&p.ctrl=='kb2'?key(a,'kb2'):key(a);                          // the key that fighter's player has to press
function paintKeys(){
  document.querySelectorAll('[data-k]').forEach(e=>{const[a,i]=e.dataset.k.split(':'),t=key(a,'kb1',+i||0);e.textContent=t;e.style.display=t?'':'none'});
  document.querySelectorAll('[data-dk]').forEach(e=>{e.textContent=e.dataset.dk=='move'?['u','l','d','r'].map(a=>key(a,'duel')).join(' '):key(e.dataset.dk,'duel')});
  document.querySelectorAll('[data-p2k]').forEach(e=>{const K=a=>key(a,'kb2');e.textContent=[K('l'),K('r'),K('u'),K('dn')].join(' ')+' to move, '+K('a')+' attack, '+K('s')+' special, '+K('dg')+' dodge, '+K('tg')+' tag'})}
function keysUse(){for(const g of['kb1','kb2'])for(const a in LAY[g])LAY[g][a]=KEYB[g][a].slice();
  GAME_CODES.clear();for(const g of['kb1','kb2'])for(const c of Object.values(KEYB[g]).flat())GAME_CODES.add(c);for(const k in kd)kd[k]=0;paintKeys()}
keysUse();
function keysSave(){try{localStorage.setItem(KEY_STORE,JSON.stringify(KEYB))}catch(e){}keysUse();POV.setKeys(KEYB.duel);if(CATM!=null&&$('prev'))showPrev(sel)}
/* Bind code c to slot i of action a. A key that is already taken in the same set is swapped, so no two actions ever share a key. -> message */
function keyBind(g,a,i,c){
  if(KEY_BAD.test(c)||!/^\w{2,20}$/.test(c))return'That key is reserved. Pick another one.';
  const L=KEYB[g][a],old=L[i]||'',G=g=='duel'?['duel']:['kb1','kb2'];if(old===c)return'';
  for(const h of G)for(const b in KEYB[h]){const M=KEYB[h][b],j=M.indexOf(c);if(j<0)continue;
    const nm=(g=='duel'?'':'Player '+(h=='kb1'?1:2)+' ')+KEY_ACTS[h].find(x=>x[0]==b)[1];
    if(old){M[j]=old;L[i]=c;return keyName(c)+' was used by '+nm+': the two keys were swapped.'}
    if(M.length<2)return keyName(c)+' is the only key for '+nm+'. Change that one first.';
    M.splice(j,1);L.push(c);return keyName(c)+' was moved here from '+nm+'.'}
  if(old)L[i]=c;else L.push(c);return''}
const KUI={g:'kb1',a:'',i:0};
function renderKeys(msg){document.querySelectorAll('#keys [data-kg]').forEach(b=>b.classList.toggle('on',b.dataset.kg==KUI.g));
  $('kylist').innerHTML=KEY_ACTS[KUI.g].map(([a,n])=>'<div class="srow"><span>'+n+'</span><span class="kyc">'+[0,1].map(i=>{const c=KEYB[KUI.g][a][i],on=KUI.a==a&&KUI.i==i;
    return'<button data-ka="'+a+'" data-ki="'+i+'" class="'+(on?'on':c?'':'none')+'" aria-label="'+n+(i?', second key':'')+'">'+(on?'Press a key…':c?esc(keyName(c)):'+')+'</button>'}).join('')+'</span></div>').join('');
  $('kynp').style.display=KUI.g=='kb2'?'':'none';
  $('kymsg').textContent=msg||(KUI.a?'Press the new key. Esc cancels'+(KUI.i&&KEYB[KUI.g][KUI.a][1]?', Delete removes this second key.':'.'):'Click a key to change it. Gamepads always work and need no set-up.')}
function openKeys(){KUI.a='';show('keys');renderKeys()}
document.querySelectorAll('#keys [data-kg]').forEach(b=>b.onclick=()=>{KUI.g=b.dataset.kg;KUI.a='';renderKeys()});
$('kylist').onclick=e=>{const b=e.target.closest('[data-ka]');if(!b)return;const a=b.dataset.ka,i=+b.dataset.ki;KUI.a=a;KUI.i=Math.min(i,KEYB[KUI.g][a].length);b.blur();renderKeys()};
$('kydef').onclick=()=>{KEYB[KUI.g]=keyCopy(KEY_DEF[KUI.g]);let m='Default keys restored.';
  if(KUI.g!='duel'){const o=KUI.g=='kb1'?'kb2':'kb1',mine=Object.values(KEYB[KUI.g]).flat();if(Object.values(KEYB[o]).flat().some(c=>mine.includes(c))){KEYB[o]=keyCopy(KEY_DEF[o]);m='Default keys restored for both players (they shared a key).'}}
  KUI.a='';keysSave();renderKeys(m)};
$('kynp').onclick=()=>{const used=Object.values(KEYB.kb1).flat();if(Object.values(KEY_P2_NOPAD).flat().some(c=>used.includes(c))){renderKeys('Player 1 uses one of those keys. Reset Player 1 first.');return}
  KEYB.kb2=keyCopy(KEY_P2_NOPAD);KUI.a='';keysSave();renderKeys('Player 2 no longer needs a number pad.')};
$('kyback').onclick=()=>{KUI.a='';openSettings()};
addEventListener('keydown',e=>{if(!$('keys').classList.contains('on'))return;                       // capture: a key being bound never reaches the game or the menus
  if(!KUI.a){if(e.key=='Escape'){e.stopImmediatePropagation();$('kyback').onclick()}return}
  e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;const g=KUI.g,a=KUI.a,i=KUI.i;KUI.a='';let m='';
  if(e.code=='Escape'){renderKeys();return}
  if(e.code=='Delete'&&i&&KEYB[g][a][1])KEYB[g][a].length=1;else m=keyBind(g,a,i,e.code);
  keysSave();renderKeys(m)},true);
