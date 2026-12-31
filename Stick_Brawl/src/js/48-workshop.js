/* ---------- main loop: fixed 60 Hz simulation regardless of monitor refresh ---------- */
let last=performance.now(),acc=0;
/* =====================================================================================
   ROSTER & MOVES (#roster)  +  CREATION WORKSHOP (#forge)
   - Roster: a live demo match runs on the real canvas behind a transparent overlay: your fighter (ctrl 'demo', scripted input)
     vs a sandbag dummy, camera locked at 1.8x. The test buttons queue real inputs, so every preview is the actual game move.
   - Workshop: Doodle Armory (draw a weapon), Class Alchemist (C.custom = a real playable class), Arena Architect (MAPS[CUST]),
     Ultimate Director (custom ultimate effect + shout line). Everything persists in localStorage.
   - The Custom Fighter is offline-only (training, local party, story); custom arenas also work online (the map code is sent with the match).
   ===================================================================================== */
const WSK={doodle:'stickbrawl.doodle.v1',fighter:'stickbrawl.fighter.v1',map:'stickbrawl.map.v1',ult:'stickbrawl.ult.v1',wpns:'stickbrawl.weapons.v1'};
const lsGet=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const lsSet=(k,v)=>{try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const isOnline=()=>!host||(!solo&&!localMode&&!story.on);
const CLS=()=>Object.keys(C).filter(k=>k!='custom');
let retTo=null;                                                                       // overlay to return to after a workshop test match

/* ---------- A. DOODLE ARMORY ---------- */
let DOODLE=null;   // saved weapon: {strokes,col,all} + derived {img,gx,gy,ang,len,type}
const DOODLE_ATK={ // basic attack the doodle gives a Custom Fighter
  spear:{cd:26,dmg:6,kx:7,ky:-3,w:124,h:36,off:68,dur:8,whiff:10},
  hammer:{cd:46,dmg:13,kx:15,ky:-8,w:84,h:76,off:42,dur:10,wind:6},
  dagger:{cd:22,dmg:3,kx:2,ky:-2,w:56,h:50,off:30,dur:12,hits:3,gap:4}};
const DOODLE_INFO={spear:['Spear / Rapier','Long and thin: huge reach and a fast thrust.',92],hammer:['Hammer / Club','Chunky and wide: heavy damage and knockback, slower recovery.',48],dagger:['Dagger','Compact: a rapid 3-hit combo.',28]};   // [name, trait, length in hand (px)]
function paintStrokes(c,S,col){c.lineCap=c.lineJoin='round';c.strokeStyle=col;c.lineWidth=7;
  for(const s of S){c.beginPath();s.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(s.length==1)c.lineTo(s[0][0]+.1,s[0][1]);c.stroke()}}
function analyzeDoodle(d){ // proportions -> weapon type; first point drawn = grip; farthest point = tip
  const pts=(d&&d.strokes||[]).flat();if(pts.length<2)return null;
  const g=d.strokes[0][0];let far=g,fd=0;for(const q of pts){const dd=Math.hypot(q[0]-g[0],q[1]-g[1]);if(dd>fd){fd=dd;far=q}}
  if(fd<8)return null;
  const ux=(far[0]-g[0])/fd,uy=(far[1]-g[1])/fd;let p0=0,p1=0;                       // measured along the grip->tip axis, so a tilted drawing reads the same
  for(const q of pts){const c=(q[0]-g[0])*uy-(q[1]-g[1])*ux;p0=Math.min(p0,c);p1=Math.max(p1,c)}
  const h=fd,w=p1-p0+7,asp=h/w,type=h<90?'dagger':asp>=3?'spear':'hammer';             // +7 = stroke width.  short = dagger, long & thin = spear, else hammer
  const img=document.createElement('canvas');img.width=img.height=200;paintStrokes(img.getContext('2d'),d.strokes,d.col||'#e5e7eb');
  return{strokes:d.strokes,col:d.col,all:!!d.all,img,gx:g[0],gy:g[1],ang:Math.atan2(far[1]-g[1],far[0]-g[0]),len:Math.max(10,fd),type,w,h,asp}}
/* MY WEAPONS: DWPN = every saved weapon {id,name,strokes,col} (WSK.wpns). DOODLE = the equipped one (WSK.doodle, same format as before + id): the Custom Fighter's
   "Doodle Weapon" and the look-only "any fighter" option. Deleting the equipped weapon clears DOODLE and takes it off the Custom Fighter. */
let DWPN=[];const WPN_MAX=60,WPN_KIND={spear:'Melee · fast thrust',hammer:'Melee · heavy swing',dagger:'Melee · 3-hit combo'};
const wCol=c=>/^#[0-9a-f]{6}$/i.test(c)?c:'#e5e7eb',wGet=id=>DWPN.find(w=>w.id===id),wId=()=>'w'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const wStore=(k,v)=>{lsSet(k,v);const q=lsGet(k);return v==null?q==null:JSON.stringify(q)===JSON.stringify(v)};                        // false = storage full or blocked
const wEquipSave=()=>wStore(WSK.doodle,DOODLE&&{id:DOODLE.id,strokes:DOODLE.strokes,col:DOODLE.col,all:DOODLE.all});
function wAuto(type,own){const b=DOODLE_INFO[type][0].split(' ')[0];let i=1;while(DWPN.some(w=>w.id!==own&&w.name===b+' '+i))i++;return b+' '+i}   // "Spear 2"
function wLoad(d){const l=lsGet(WSK.wpns);DWPN=(Array.isArray(l)?l:[]).filter(w=>{try{return w&&typeof w.id=='string'&&analyzeDoodle(w)}catch(e){return false}}).map(w=>({id:w.id,name:String(w.name||'Weapon').slice(0,20),strokes:w.strokes,col:wCol(w.col)}));
  if(d&&DOODLE&&!wGet(d.id)){DOODLE.id=wId();DWPN.push({id:DOODLE.id,name:wAuto(DOODLE.type),strokes:DOODLE.strokes,col:wCol(DOODLE.col)});wStore(WSK.wpns,DWPN);wEquipSave()}}   // the single weapon of older versions joins the list
function wRefresh(){for(const M of[SPR,BGU])for(const k of[...M.keys()])if(k.includes('doodle'))M.delete(k);buildCustom();if(EDIT)renderAlch();wCount()}       // everything that shows or uses the equipped weapon
function wCount(){$('wcnt').textContent=DWPN.length?'('+DWPN.length+')':'';$('dlist').textContent='My Weapons ('+DWPN.length+')';$('dsave').textContent=wGet(DD.id)?'Update Weapon':'Save Weapon'}
function wEquip(w){const all=$('dall').checked;DOODLE=analyzeDoodle({strokes:w.strokes,col:w.col,all});DOODLE.id=w.id;const ok=wEquipSave();wRefresh();return ok}
function wEdit(w){DD.id=w?w.id:null;DD.strokes=w?w.strokes.map(q=>q.slice()):[];$('dname').value=w?w.name:'';if(w)$('dcol').value=w.col;$('dmsg').textContent='';wCount();doodleDraw()}
function wDelete(id){const w=wGet(id);if(!w)return;const eq=DOODLE&&DOODLE.id===id;let used=0;DWPN=DWPN.filter(q=>q!==w);wStore(WSK.wpns,DWPN);if(DD.id===id)wEdit(null);
  if(eq){DOODLE=null;wEquipSave();if(CFG&&CFG.j=='doodle'){CFG.j='ninja';lsSet(WSK.fighter,CFG);used=1}if(EDIT&&EDIT.j=='doodle')EDIT.j='ninja'}
  wRefresh();renderWpn();$('wpmsg').textContent='Deleted "'+w.name+'".'+(used?' Your Custom Fighter is back to the Ninja basic attack.':'')}
const wBars=k=>bar('Damage',k.dmg/14,k.dmg+(k.hits?' ×'+k.hits:''))+bar('Reach',(k.off+k.w/2)/130,Math.round(k.off+k.w/2)+'px')+bar('Knockback',k.kx/15,k.kx)+bar('Speed',1-(k.cd-18)/32,k.cd+'f cooldown');
function renderWpn(ask){$('wpmsg').textContent='';wCount();
  $('wlist').innerHTML=DWPN.map(w=>{const A=analyzeDoodle(w),eq=DOODLE&&DOODLE.id===w.id;return'<div class="wcard'+(eq?' on':'')+'" data-w="'+esc(w.id)+'" style="--c:'+w.col+'"><canvas width="128" height="128" role="img" aria-label="Drawing of '+esc(w.name)+'"></canvas><div style="min-width:0"><h3 title="'+esc(w.name)+'">'+esc(w.name)+'</h3><small>'+DOODLE_INFO[A.type][0]+' · '+WPN_KIND[A.type]+'</small>'+wBars(DOODLE_ATK[A.type]).replace(/([0-9]+)f cooldown/,(m,f)=>(f/60).toFixed(2)+' s')+'</div><div class="frow">'+
    (ask===w.id?'<span>Delete this weapon for good?'+(eq&&CFG&&CFG.j=='doodle'?' Your Custom Fighter is using it.':'')+'</span><button data-a="yes" class="dbtn">Yes, delete</button><button data-a="no">Cancel</button>'
      :'<button data-a="equip"'+(eq?' disabled>✓ Equipped':'>Equip')+'</button><button data-a="edit">Edit</button><span style="min-width:0"></span><button data-a="del" class="dbtn" aria-label="Delete '+esc(w.name)+'">Delete</button>')+'</div></div>'}).join('')||'<p class="wnone">No weapons yet. Draw one in the Doodle Armory and save it.</p>';
  $('wlist').querySelectorAll('.wcard').forEach((e,i)=>{const w=DWPN[i],P=w.strokes.flat(),X=P.map(p=>p[0]),Y=P.map(p=>p[1]),a=Math.min(...X),b=Math.min(...Y),W=Math.max(...X)-a,H=Math.max(...Y)-b,z=Math.min(2,104/Math.max(W+7,H+7)),c=e.querySelector('canvas').getContext('2d');   // drawing, fitted to the icon
    c.translate(64,64);c.scale(z,z);c.translate(-a-W/2,-b-H/2);paintStrokes(c,w.strokes,w.col)});
  if(ask){const b=$('wlist').querySelector('[data-a=no]');if(b)b.focus({preventScroll:true})}}
const doodleAll=p=>DOODLE&&DOODLE.all&&p.jc!='doodle'&&(p.ctrl=='kb'||p.ctrl=='kb1'||p.ctrl=='kb2'||p.ctrl=='demo');   // cosmetic: my doodle in my hand, any fighter

/* ---------- D. ULTIMATE DIRECTOR ---------- */
let ULTD=lsGet(WSK.ult)||{fx:'',shout:''};
const ULT_FX={meteor:['☄️ Meteor Impact','tank','Leap off-screen and crash down with rock waves.'],dragon:['🐉 Dragon Beam','monk','A golden dragon sweeps across the whole screen.'],
  hole:['🌀 Black Hole Pull','mage','A gravity well drags everyone in, then detonates.'],flurry:['🥷 Shadow Flurry','ninja','Two shadow clones dash in from both edges.']};
let shoutFx=null;
function shout(s,col){if(s)shoutFx={s:s.toUpperCase(),col:col||'#facc15',t:0}}
function drawShout(){if(!shoutFx)return;const S=shoutFx;S.t+=RT;const t=S.t,D=1.5;if(t>D){shoutFx=null;return}   // giant cinematic shout across the screen
  const a=Math.min(1,t/.1)*(t>D-.35?(D-t)/.35:1),sc=1+.4*Math.max(0,1-t/.16),sl=(1-cEase(Math.min(1,t/.3)))*-80;
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=a*.6;ctx.fillStyle='#000';ctx.fillRect(0,H/2-84,W,140);
  ctx.globalAlpha=a;ctx.fillStyle=S.col;ctx.fillRect(0,H/2-84,W,3);ctx.fillRect(0,H/2+53,W,3);
  ctx.font='italic 900 92px Impact,"Arial Black",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  const fit=Math.min(1,(W-80)/ctx.measureText(S.s).width);ctx.translate(W/2+sl,H/2-14);ctx.scale(sc*fit,sc*fit);
  const g=ctx.createLinearGradient(0,-46,0,46);g.addColorStop(0,'#fff');g.addColorStop(.5,S.col);g.addColorStop(1,'#7c2d12');
  ctx.shadowColor=S.col;ctx.shadowBlur=30;ctx.fillStyle=g;ctx.fillText(S.s,0,0);ctx.shadowBlur=0;ctx.lineWidth=3;ctx.strokeStyle='#000a';ctx.strokeText(S.s,0,0);ctx.restore()}

/* ---------- B. CLASS ALCHEMIST ---------- */
const BODY={heavy:{n:'Heavy Armor',hp:125,spd:3.6,jumps:1,jv:-13.5,air:1.3,tk:1,d:'High HP, low speed, thick armored frame.'},
  agile:{n:'Agile',hp:80,spd:5.6,jumps:2,jv:-13,d:'Fast and fragile, with a double jump.'},
  float:{n:'Float',hp:92,spd:4.6,jumps:1,jv:-12.5,gv:.4,air:1.15,d:'Light body: slow-fall and long air time.'}};
const PTS={hp:['Vitality','+7 HP',7],spd:['Speed','+0.22 run speed',.22],pow:['Power','+6% damage',.06],jmp:['Leap','+0.45 jump power',.45]};
const PT_MAX=10,PT_CAP=5,HEADS={circle:'● Circle',square:'■ Square',tri:'▲ Triangle',diamond:'◆ Diamond'},TRAILS={none:'None',sparks:'⚡ Sparks',flames:'🔥 Flames',stars:'✦ Stars',smoke:'☁ Smoke'};
const CUSTOM_DEF={name:'Custom Fighter',body:'agile',pts:{hp:2,spd:3,pow:3,jmp:2},j:'ninja',k:'mage',u:'monk',col:'#ff3df0',head:'circle',trail:'sparks'};
let CFG=lsGet(WSK.fighter);
function makeCustom(cfg){ // config -> a full class object (same shape as C.ninja etc.)
  const b=BODY[cfg.body]||BODY.agile,P=cfg.pts||{},pow=1+(P.pow||0)*PTS.pow[2],src=k=>C[k]&&k!='custom'?k:'ninja';
  const j=cfg.j=='doodle'&&DOODLE?'doodle':src(cfg.j),k=src(cfg.k),u=src(cfg.u),fx=ULT_FX[ULTD.fx];
  const atk={...(j=='doodle'?DOODLE_ATK[DOODLE.type]:C[j].atk)};if(atk.dmg)atk.dmg=Math.max(1,Math.round(atk.dmg*pow));
  const sp={...C[k].sp};if(sp.dmg)sp.dmg=Math.round(sp.dmg*pow);if(sp.cdmg)sp.cdmg=Math.round(sp.cdmg*pow);
  const rng=atk.proj?4:Math.max(1,Math.min(5,Math.round((atk.off+atk.w/2)/30)));
  return{n:(cfg.name||'Custom Fighter').replace(/[<>&"']/g,'').trim().slice(0,16)||'Custom Fighter',col:cfg.col||'#ff3df0',role:'Custom',role2:b.n,rng,spd:+(b.spd+(P.spd||0)*PTS.spd[2]).toFixed(2),hp:b.hp+(P.hp||0)*PTS.hp[2],
    jumps:b.jumps,jv:b.jv-(P.jmp||0)*PTS.jmp[2],gv:b.gv,air:b.air,tk:b.tk,atk,sp,ult:fx?fx[1]:u,gear:j,spc:k,head:cfg.head||'circle',art:customArt(j,BODY[cfg.body]?cfg.body:'agile',cfg.head||'circle'),trail:cfg.trail||'none',shout:(ULTD.shout||'').trim(),
    mv:{j:j=='doodle'?['Doodle '+DOODLE_INFO[DOODLE.type][0],DOODLE_INFO[DOODLE.type][1]]:[C[j].mv.j[0],C[j].mv.j[1]+' (from '+C[j].n+')'],
        k:[C[k].mv.k[0],C[k].mv.k[1]+' (from '+C[k].n+')'],
        u:fx?[fx[0].replace(/^\S+ /,''),fx[2]+' (Ultimate Director)']:[C[u].mv.u[0],C[u].mv.u[1]+' (from '+C[u].n+')']}}}
function buildCustom(){if(CFG)C.custom=makeCustom(CFG);else{delete C.custom;if(sel=='custom')sel='ninja';if(story.cls=='custom')setStoryCls('ninja')}}
function trailFx(p,A,dt,g,vx){const tr=p.trl||p.c.trail;if(!tr||tr=='none'||(Math.abs(vx)<1&&g)||(A.tl=(A.tl||0)+dt)<.035)return;A.tl=0;   // custom particle trail
  const r=Math.random;pt.push(tr=='sparks'?{x:A.rx-p.f*6,y:A.ry-30-r()*30,vx:(r()-.5)*4,vy:-1-r()*2,t:12,c:r()<.5?'#fde047':'#fff'}
    :tr=='flames'?{x:A.rx+(r()-.5)*12,y:A.ry-10-r()*40,vx:(r()-.5),vy:-2-r()*1.5,t:16,c:r()<.5?'#fb923c':'#f43f5e'}
    :tr=='petals'?{x:A.rx+(r()-.5)*24,y:A.ry-20-r()*60,vx:-p.f*.8+(r()-.5),vy:.5+r()*.6,t:34,c:r()<.5?'#f9a8d4':'#fbcfe8'}
    :tr=='bubbles'?{x:A.rx+(r()-.5)*26,y:A.ry-r()*50,vx:(r()-.5)*.6,vy:-1.5-r(),t:30,c:r()<.4?'#e0f2fe':'#67e8f9'}
    :tr=='bolts'?{x:A.rx-p.f*(4+r()*16),y:A.ry-r()*84,vx:(r()-.5)*9,vy:(r()-.5)*7,t:7,c:r()<.5?'#fde047':'#e0e7ff'}
    :tr=='stars'?{x:A.rx+(r()-.5)*30,y:A.ry-r()*80,vx:0,vy:-.6,t:22,c:r()<.3?p.col:'#ffffff'}
    :{x:A.rx-p.f*8,y:A.ry-8-r()*20,vx:-p.f*.6,vy:-1.2,t:24,c:r()<.5?'#64748b':'#94a3b8'})}

/* ---------- C. ARENA ARCHITECT ---------- */
const CUST=MAPS.length;   // index of the custom arena in MAPS (present only once one has been saved / received)
// Map code: "SB1~" + items joined by "_"; item = type char + base-36 numbers (x,y,w,h[,endX,endY]) in 5px units.  s solid · t thin · i ice · l lava · m moving · b barrel · p pendulum (h = chain) · h trapeze bar
function encodeMap(items){return'SB1~'+items.map(it=>it.t+[it.x,it.y,it.w,it.h].concat(it.t=='m'?[it.ex,it.ey]:[]).map(n=>Math.max(0,Math.round(n/5)).toString(36)).join('.')).join('_')}
function decodeMap(code){try{const m=/^sb1~([0-9a-z._]*)$/.exec(String(code).trim().toLowerCase());if(!m)return null;
  const items=m[1].split('_').filter(Boolean).slice(0,40).map(s=>{const t=s[0];if(!'stilmbph'.includes(t))throw 0;const n=s.slice(1).split('.').map(v=>parseInt(v,36)*5);
    if(n.length<(t=='m'?6:4)||n.some(v=>!isFinite(v)))throw 0;const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
    const it={t,x:cl(n[0],0,W),y:cl(n[1],20,H),w:cl(n[2],30,W),h:cl(n[3],0,400)};if(t=='m'){it.ex=cl(n[4],0,W);it.ey=cl(n[5],20,H)}return it});
  return items.length?items:null}catch(e){return null}}
function buildMapDef(items){const pl=[],lz=[],props=[];
  for(const it of items){const{x,y}=it,w=Math.max(30,it.w),h=it.h;
    if(it.t=='s')pl.push({x,y,w,h:Math.max(20,h),sd:1});
    else if(it.t=='t')pl.push({x,y,w});
    else if(it.t=='i')pl.push({x,y,w,h:Math.max(20,h),sd:1,ice:1});
    else if(it.t=='l')lz.push({x,y,w,h:Math.max(12,h)});
    else if(it.t=='b')props.push({t:'barrel',x:x+w/2,y});
    else if(it.t=='p')props.push({t:'pendulum',x:x+w/2,y,len:Math.max(60,h),a:.6});
    else if(it.t=='h')props.push({t:'bar',x1:x,y1:y,x2:x+w,y2:y});
    else if(it.t=='m'){const dx=it.ex-x,dy=it.ey-y,ax=Math.abs(dx)>=Math.abs(dy)?'x':'y',a=(ax=='x'?dx:dy)/2;   // travels start <-> end along the dominant axis
      if(Math.abs(a)<10)pl.push({x,y,w});else pl.push({x:ax=='x'?x+a:x,y:ax=='y'?y+a:y,w,mv:{ax,a,sp:.025,ph:-Math.PI/2}})}}   // ph: starts at the start point
  if(!pl.length)return null;
  const cand=pl.slice().sort((a,b)=>(!!a.mv-!!b.mv)||b.w-a.w).flatMap(q=>[[q.x+q.w*.3,q.y],[q.x+q.w*.7,q.y]]);   // spawns: widest static platforms first
  const m={n:'Custom Arena',d:'Your own design from the Arena Architect',col:'#3b3366',top:'#f472b6',c:'#26143d,#09060f',sp:[0,1,2,3].map(i=>cand[i%cand.length].map(Math.round)),pl,lz,props,custom:1};
  m.pl.forEach(q=>{q.bx=q.x;q.by=q.y;q.wall=wallOf(q)});return m}
function installMap(items,code){ // put the arena into MAPS[CUST] (+ map card); returns success
  const m=items&&buildMapDef(items);if(!m)return false;m.code=code||encodeMap(items);MAPS[CUST]=m;refreshMapCard(CUST);return true}
const ARCH={items:[],tool:'s',drag:null,pend:null,undo:[],mouse:null};
const ATOOLS=[['s','▬ Solid'],['t','═ Thin'],['i','❄ Ice'],['l','🌋 Lava'],['m','⇄ Moving'],['b','🛢️ Barrel'],['p','⛓️ Pendulum'],['h','🎪 Trapeze'],['e','✖ Erase']];
const AHINT={s:'Drag to draw a SOLID platform (no drop-through).',t:'Drag to draw a THIN platform (S + Jump drops through it).',i:'Drag to draw a slippery ICE floor.',
  l:'Drag to draw a LAVA zone: touching it burns for 15 and launches you up.',m:'Drag to draw a MOVING platform, then click where it should travel to.',b:'Click where an explosive BARREL should stand (max '+PROP.max+' props per arena).',p:'Press at the anchor and drag down: a swinging PENDULUM hangs from it.',h:'Drag to draw a TRAPEZE bar: fall onto it to swing.',e:'Click a piece to erase it.'};
function archSnap(e){const c=$('acv'),r=c.getBoundingClientRect();return[Math.round((e.clientX-r.left)/r.width*W/10)*10,Math.round((e.clientY-r.top)/r.height*H/10)*10]}
function archHit(it,x,y){if(it.t=='b')return Math.abs(x-it.x-it.w/2)<=26&&y>=it.y-48&&y<=it.y+6;if(it.t=='p')return Math.abs(x-it.x-it.w/2)<=26&&y>=it.y-6&&y<=it.y+it.h+30;if(it.t=='h')return x>=it.x-6&&x<=it.x+it.w+6&&Math.abs(y-it.y)<=12;
  const h=it.t=='t'||it.t=='m'?16:Math.max(it.t=='l'?12:20,it.h);const inR=(ax,ay)=>x>=ax&&x<=ax+it.w&&y>=ay-6&&y<=ay+h+6;return inR(it.x,it.y)||(it.t=='m'&&inR(it.ex,it.ey))}
function archPush(){ARCH.undo.push(JSON.stringify(ARCH.items));if(ARCH.undo.length>50)ARCH.undo.shift()}
function archDraw(){const cv2=$('acv'),c=cv2.getContext('2d'),S=cv2.width/W,m=ARCH.items.length?buildMapDef(ARCH.items):null;
  const g=c.createLinearGradient(0,0,0,cv2.height);g.addColorStop(0,'#26143d');g.addColorStop(1,'#09060f');c.fillStyle=g;c.fillRect(0,0,cv2.width,cv2.height);
  c.strokeStyle='rgba(255,255,255,.06)';c.lineWidth=1;c.beginPath();for(let x=0;x<=W;x+=50){c.moveTo(x*S+.5,0);c.lineTo(x*S+.5,cv2.height)}for(let y=0;y<=H;y+=50){c.moveTo(0,y*S+.5);c.lineTo(cv2.width,y*S+.5)}c.stroke();
  const COL={s:['#4b4f8a','#a5b4fc'],t:['#6b7280','#e5e7eb'],i:['#3b6a8a','#d4f1ff'],m:['#5a4a42','#f59e0b']};
  const piece=(it,ghost)=>{const h=it.t=='t'||it.t=='m'?16:Math.max(it.t=='l'?12:20,it.h);c.globalAlpha=ghost?.45:1;
    if(it.t=='b'||it.t=='p'||it.t=='h'){const cx=(it.x+it.w/2)*S,col=it.t=='b'?'#ef4444':it.t=='p'?'#fbbf24':'#22d3ee';c.save();c.strokeStyle=c.fillStyle=col;c.shadowColor=col;c.shadowBlur=8;c.lineWidth=2.5;c.beginPath();
      if(it.t=='b'){c.arc(cx,(it.y-22)*S,22*S,0,7);c.fill()}else if(it.t=='h'){c.moveTo(it.x*S,it.y*S);c.lineTo((it.x+it.w)*S,it.y*S);c.stroke()}
      else{c.moveTo(cx,it.y*S);c.lineTo(cx,(it.y+it.h)*S);c.stroke();c.beginPath();c.arc(cx,(it.y+it.h)*S,26*S,0,7);c.fill()}c.restore();c.globalAlpha=1;return}
    if(it.t=='l'){const lg=c.createLinearGradient(0,it.y*S,0,(it.y+h)*S);lg.addColorStop(0,'#ffb347');lg.addColorStop(1,'#b91c1c');c.fillStyle=lg;c.fillRect(it.x*S,it.y*S,it.w*S,h*S)}
    else{const k=COL[it.t];c.fillStyle=k[0];c.fillRect(it.x*S,it.y*S,it.w*S,h*S);c.fillStyle=k[1];c.fillRect(it.x*S,it.y*S,it.w*S,2)}
    if(it.t=='m'&&it.ex!=null&&(it.ex!=it.x||it.ey!=it.y)){c.setLineDash([5,4]);c.strokeStyle='#f59e0b';c.beginPath();c.moveTo((it.x+it.w/2)*S,(it.y+8)*S);c.lineTo((it.ex+it.w/2)*S,(it.ey+8)*S);c.stroke();c.setLineDash([]);
      c.strokeStyle='#f59e0baa';c.strokeRect(it.ex*S,it.ey*S,it.w*S,16*S)}
    c.globalAlpha=1};
  ARCH.items.forEach(it=>piece(it));
  if(ARCH.drag){const d=ARCH.drag;piece(dragItem(d),1)}
  if(ARCH.pend&&ARCH.mouse){const it=ARCH.pend,ex=ARCH.mouse[0]-it.w/2,ey=ARCH.mouse[1],hz=Math.abs(ex-it.x)>=Math.abs(ey-it.y);piece({...it,ex:hz?ex:it.x,ey:hz?it.y:ey},1)}
  if(m){c.font='bold 10px system-ui';c.textAlign='center';m.sp.forEach((s,i)=>{c.fillStyle=['#60a5fa','#f87171','#4ade80','#facc15'][i];c.beginPath();c.arc(s[0]*S,s[1]*S-9,5,0,7);c.fill();c.fillText('P'+(i+1),s[0]*S,s[1]*S-17)})}
  if(!ARCH.items.length){c.fillStyle='#fff8';c.font='14px system-ui';c.textAlign='center';c.fillText('Pick a tool and drag on the grid to build your arena',cv2.width/2,cv2.height/2)}
  $('ahint').textContent=ARCH.pend?'Now click where this moving platform should travel to.':AHINT[ARCH.tool]+'  ('+ARCH.items.length+'/40 pieces)'}
function dragItem(d){const x=Math.min(d.x0,d.x1),y=Math.min(d.y0,d.y1),w=Math.abs(d.x1-d.x0),h=Math.abs(d.y1-d.y0),t=ARCH.tool;
  if(t=='b')return{t,x:Math.max(0,d.x1-20),y:d.y1,w:40,h:0};if(t=='p')return{t,x:Math.max(0,d.x0-20),y:d.y0,w:40,h:h<60?120:Math.min(400,h)};if(t=='h')return{t,x,y:d.y0,w,h:0};
  return t=='t'||t=='m'?{t,x,y:d.y0,w,h:16}:{t,x,y,w,h:Math.max(t=='l'?12:20,h)}}

/* ---------- ROSTER & MOVES ---------- */
const TIPS={
 ninja:['Very fast cut, but a whiff adds 14 frames of recovery: only swing when they are in range.','Dash Strike passes THROUGH the enemy: dash in, turn and Slash their back.','Stay near the centre: when both clones connect they add a 14-damage cross-slash.'],
 tank:['Slow with huge knockback: poke at max range so nothing out-reaches you.','You are rooted for 14 frames (red ring) and a hit cancels it: use it after a knockdown.','Steer while hanging off-screen; the two rock waves cover both sides on landing.'],
 ranger:['Arrows drop over distance: aim a little high at long range. 3 shots, then a reload.','Power Arrow is fast and heavy: punish anyone approaching in a straight line.','Cast it on a platform the enemy must cross: the zone is denied for 4 seconds.'],
 mage:['The orb explodes in an area: aim at the floor under jumpy enemies.','The 5-frame ring warns enemies: vary your timing so the shockwave lands.','The pull lasts 100 frames: fire Splash Orbs into the gravity well.'],
 duelist:['Long 2-hit thrust; the second hit pushes harder. Your best mid-range poke.','Parry only when you expect a hit: a parried attack is countered for 6 and launches.','Fully invulnerable while it teleports: also a great escape.'],
 brawler:['Two fast punches: chain them straight into the Uppercut.','Uppercut launches straight up: jump after it to juggle.','The rush homes in: start it close so all 6 hits land before the dragon punch.'],
 reaper:['The sweep PULLS enemies in: sweep, then sweep again before they recover.','Shadow Dash cuts through: cross up and punish their back.','After marking, keep your distance: each hit the victim lands on you removes 3 damage.'],
 engineer:['The wrench hits hard: fight beside your turret so enemies are caught in a crossfire.','Place the turret where the enemy wants to stand: it covers 380px.','The beam tracks slowly: herd them under it or block their escape route.'],
 monk:['Rapid 3-hit combo; the last hit knocks back 60% harder.','Chi Blast also grants a speed boost: fire, then chase it in.','The dragon crosses the whole screen: always cast it toward the enemy.'],
 grappler:['Slow but heavy: use it to keep fast fighters out.','10 frames of super-armor: grab straight through jabs. Beats parry, shield and guard.','Lunge-grab from close range; the slam also shocks everyone nearby.'],
 pyro:['Chip damage that slows by 25%: stay close and keep the pressure on.','Lob flasks onto platforms they need: the fire patch slows them too.','Two waves run along the platform: cast it when the enemy stands on your floor.'],
 valkyrie:['The longest melee poke in the game: thrust from max range.','The first 8 frames reflect projectiles: bash arrows and orbs back.','Face the enemy before casting: you spring up, then dive at 45°.'],
 shadow:['Quick close slash: perfect right after a Swap.','Swap is cancelled if you are hit during the 12-frame tether: use it from a safe distance.','The copies mimic you and die to any damage: attack from the one they ignore.'],
 samurai:['Long and quick: keep them at the tip of the blade.','You cannot move for 14 frames, then the cut goes straight through. Use it when they land or miss.','Line them up first. Every enemy you pass is cut a moment later.'],
 pirate:['Broad and heavy. Best right after a harpoon brings them in.','The hook pulls the enemy to you: follow it with a Cutlass swing.','The ship sails over your target: push them in the direction it is going.'],
 custom:['Your mixed basic attack: experiment with its range in the preview.','Your borrowed special: check the source class tips for its best use.','Your ultimate (plus your shout line if you wrote one in the Ultimate Director).']};
const roster={on:0,cls:'ninja',q:[],t:0,aim:0},ROSTER_POS=[[490,500],[560,500]];
function demoInput(p){roster.t++;const K={...ZERO};for(const e of roster.q)if(roster.t>=e.from&&roster.t<e.to){if(e.a)K.a=1;if(e.s)K.s=1}return K}   // scripted J / K presses
// AUTO-RESET: once a showcase is over (inputs done, nothing in flight, both fighters landed and recovered for 2/3 s; turrets get up to 4 s;
// hard cap 9 s) the stage snaps back to the start: positions, HP, meter, cooldowns, projectiles, turrets, fire patches.
function rosterTick(){if(!roster.on||!roster.q.length||state!='play')return;roster.run++;
  const end=Math.max(...roster.q.map(e=>e.to)),busy=ents.length||projs.length||fires.length||(gad.length&&roster.run<240)||
    players.some(p=>p.us||p.atk||p.dash>0||p.stun>0||!p.g||p.dg>0||p.an>0||p.held||p.sw);
  roster.idle=roster.t<end||busy?0:roster.idle+1;
  if(gad.length&&roster.run>=240&&!players.some(p=>p.stun>0||!p.g))roster.idle=40;   // turret showcase: 4 s of firing is enough
  if(roster.idle>=40||roster.run>=540){rosterReset();for(const p of players)burst(p.x,p.y-40,'#94a3b8',8)}}
function rosterReset(){const P=[[490,500,1],[560,500,-1]];crate=null;nd=1e9;slowT=0;projs=[];ents=[];fires=[];gad=[];props=[];stageProps=[];fx=[];shoutFx=null;roster.q=[];roster.t=0;roster.run=0;roster.idle=0;
  players.forEach((p,i)=>{const s=P[i];Object.assign(p,{x:s[0],y:s[1],px:s[0],py:s[1],tx:s[0],ty:s[1],f:s[2],vx:0,vy:0,hp:p.mhp,stun:0,cd1:0,cd2:0,an:0,atk:null,us:null,sv:null,
    dash:0,dg:0,ult:0,par:0,held:null,sw:null,blk:0,arm:0,inv:0,ai:null,sb:0,slw:0,mk:0});resetLimbs(p);agClear(p.A)})}
function rosterTest(t){if(!roster.on||!me)return;rosterReset();
  if(t=='j')roster.q=[{from:1,to:Math.min(130,(me.c.atk.cd||20)*2+16),a:1}];          // hold J: the primary combo plays (3 swings / shots)
  else if(t=='k')roster.q=[{from:1,to:3,s:1}];
  else{me.ult=100;roster.q=[{from:1,to:3,a:1,s:1}]}}                                   // full meter + J+K
function rosterPick(c){if(!C[c])c='ninja';roster.cls=c;setMap(0);
  startList([{own:0,cls:c,ctrl:'demo',name:'YOU'},{own:0,cls:'tank',ctrl:'ai',name:'DUMMY'}]);show('roster');state='play';cnt=0;fm=0;
  players[1].col='#64748b';me.glow=1;rosterReset();
  document.querySelectorAll('#rlist .card').forEach(e=>e.classList.toggle('sel',e.dataset.c==c));renderRosterInfo()}
function renderRosterList(){$('rlist').innerHTML=Object.keys(C).map(k=>'<div class="card" data-c="'+k+'" style="--c:'+C[k].col+'"><span class="swatch" style="'+artBg(C[k],C[k].col,0)+'"></span><span class="cn">'+esc(C[k].n)+'</span><small>'+(C[k].role2||C[k].role)+'</small></div>').join('');
  document.querySelectorAll('#rlist .card').forEach(e=>e.onclick=()=>rosterPick(e.dataset.c))}
function renderRosterInfo(){const c=roster.cls,k=C[c],m=k.mv,T=TIPS[c]||TIPS.custom,I=$('rinfo');I.style.setProperty('--c',k.col);
  const mv=(key,lbl,btn,i,cl)=>'<div class="rmv '+cl+'"><div class="rmh"><b>'+lbl+'</b> '+esc(m[key][0])+'</div><p>'+esc(m[key][1])+'</p><p class="tip">💡 '+T[i]+'</p><button data-t="'+key+'">'+btn+'</button></div>';
  I.innerHTML='<div class="pv-head"><span class="swatch" style="'+artBg(k,k.col,0)+'"></span><div><h2>'+esc(k.n)+'</h2><div class="tags">'+tag(k.role)+(k.role2?tag(k.role2):'')+(k.jumps>1?tag('Double jump','#94a3b8'):'')+'</div></div></div>'+
    bar('HP',k.hp/150,k.hp)+bar('Speed',k.spd/6.4,k.spd)+bar('Range',k.rng/5,RNG[k.rng])+
    mv('j',esc(key('a')),'▶ Test Basic Attack',0,'')+mv('k',esc(key('s')),'▶ Test Special Move',1,'')+mv('u',esc(keyUlt()),'★ Test Ultimate',2,'u')+
    '<div class="r3row"><button id="rosback" class="mb">◀ Back to Menu</button><button id="r3d" class="mb b3d">Inspect in 3D</button></div>';   // (not "rback": that id belongs to the Replays screen's Back button)
  I.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>rosterTest(b.dataset.t=='u'?'u':b.dataset.t));$('rosback').onclick=closeRoster;$('r3d').onclick=()=>TROPHY.open(c,k,{live:1,p:me})}
function openRoster(){if(peer){peer.destroy();peer=null}conn=null;conns=[];host=true;cid=0;solo=1;localMode=0;story.on=0;$('code').textContent='';$('st').textContent='';
  roster.on=1;roster.aim=aiMode;aiMode=0;renderRosterList();rosterPick(C[roster.cls]?roster.cls:'ninja')}
function closeRoster(){roster.on=0;aiMode=roster.aim;solo=0;players=[];me=null;projs=[];ents=[];fires=[];gad=[];props=[];stageProps=[];shoutFx=null;state='menu';show('menu')}

/* ---------- WORKSHOP UI ---------- */
let EDIT=null,DIR=null;const DD={strokes:[],drawing:false};
function forgeTab(t){document.querySelectorAll('.ftabs [data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab==t));document.querySelectorAll('.fpanel').forEach(p=>p.classList.toggle('on',p.id=='p-'+t));
  if(t=='alch'){EDIT=EDIT||JSON.parse(JSON.stringify(CFG||CUSTOM_DEF));renderAlch()}if(t=='arch')archDraw();if(t=='dir')renderDir();if(t=='doodle')doodleDraw();if(t=='wpn')renderWpn()}
function openForge(){show('forge');forgeTab(document.querySelector('.ftabs .on')?document.querySelector('.ftabs .on').dataset.tab:'doodle')}
// --- doodle editor ---
function doodleDraw(){const c=$('dcv').getContext('2d');c.fillStyle='#0b0e22';c.fillRect(0,0,200,200);c.strokeStyle='rgba(255,255,255,.07)';c.lineWidth=1;c.beginPath();
  for(let i=20;i<200;i+=20){c.moveTo(i+.5,0);c.lineTo(i+.5,200);c.moveTo(0,i+.5);c.lineTo(200,i+.5)}c.stroke();
  paintStrokes(c,DD.strokes,$('dcol').value);
  if(DD.strokes.length){const g=DD.strokes[0][0];c.fillStyle='#4ade80';c.beginPath();c.arc(g[0],g[1],5,0,7);c.fill();c.font='bold 10px system-ui';c.fillText('grip',g[0]+7,g[1]-6)}
  else{c.fillStyle='#fff7';c.font='12px system-ui';c.textAlign='center';c.fillText('Draw a weapon here',100,96);c.fillText('(start at the handle)',100,112);c.textAlign='left'}
  const A=DOLLK.d=analyzeDoodle({strokes:DD.strokes,col:$('dcol').value});$('dtr').style.setProperty('--c',$('dcol').value);$('ddc').style.display=A?'':'none';
  $('dtr').innerHTML=A?(()=>{const I=DOODLE_INFO[A.type],k=DOODLE_ATK[A.type];return'<div class="dtype">'+I[0]+'</div><p>'+I[1]+'</p>'+
    wBars(k)+
    '<p style="opacity:.6">Length '+Math.round(A.h)+'px · width '+Math.round(A.w)+'px · proportion '+A.asp.toFixed(1)+':1</p>'})():'<p>Draw something to see its weapon traits.</p>'}
function doodleSave(){const A=analyzeDoodle({strokes:DD.strokes,col:$('dcol').value,all:$('dall').checked});
  if(!A){$('dmsg').textContent='Draw a weapon first.';return}
  let w=wGet(DD.id);const old=w&&{...w},eq=!w||!DOODLE||DOODLE.id===w.id;                                                                   // a new weapon is equipped right away; editing a stored one keeps the equipped one
  if(!w){if(DWPN.length>=WPN_MAX){$('dmsg').textContent='You have '+WPN_MAX+' weapons. Delete one in My Weapons first.';return}w={id:wId()};DWPN.push(w)}
  w.name=$('dname').value.trim()||wAuto(A.type,w.id);w.strokes=A.strokes.map(q=>q.slice());w.col=wCol(A.col);
  if(!wStore(WSK.wpns,DWPN)){if(old)Object.assign(w,old);else DWPN.pop();wStore(WSK.wpns,DWPN);$('dmsg').textContent='Not saved: the browser storage is full or blocked.';return}
  DD.id=w.id;$('dname').value=w.name;if(eq)wEquip(w);else wCount();
  $('dmsg').textContent=(old?'Updated "':'Saved "')+w.name+'" ('+DOODLE_INFO[A.type][0]+').'+(eq?' Pick it as the Basic Attack in the Class Alchemist.':'')}
// --- class alchemist ---
function renderAlch(){const E=EDIT,used=Object.values(E.pts).reduce((a,b)=>a+b,0),opt=(v,l,cur)=>'<option value="'+v+'"'+(v==cur?' selected':'')+'>'+esc(l)+'</option>',
    cls=cur=>CLS().map(k=>opt(k,C[k].n,cur)).join(''),fx=ULT_FX[ULTD.fx];
  $('p-alch').innerHTML='<div class="fbox" style="flex:1.15"><h3>Class Alchemist</h3><h4>Name</h4><input id="aname" class="fin" maxlength="16" value="'+esc(E.name)+'">'+
    '<h4>Base Body</h4><div class="frow">'+Object.entries(BODY).map(([k,b])=>'<div class="opt'+(E.body==k?' on':'')+'" data-body="'+k+'"><b>'+b.n+'</b>'+b.d+'</div>').join('')+'</div>'+
    '<h4>Attribute Points <span style="float:right;color:'+(used<PT_MAX?'#fde68a':'#a7f3d0')+'">'+(PT_MAX-used)+' / '+PT_MAX+' left</span></h4>'+
    Object.entries(PTS).map(([k,d])=>'<div class="pt"><span><b>'+d[0]+'</b><small>'+d[1]+'/pt</small></span><button data-pt="'+k+'" data-d="-1">−</button><div class="pips">'+
      Array.from({length:PT_CAP},(_,i)=>'<i class="'+(i<E.pts[k]?'on':'')+'"></i>').join('')+'</div><button data-pt="'+k+'" data-d="1">+</button></div>').join('')+'</div>'+
    '<div class="fbox" style="flex:1"><h4>Mix &amp; Match Moves</h4>'+
    '<label class="fl">J · Basic Attack<select class="fin" data-mv="j">'+(DOODLE?opt('doodle','✏️ '+((wGet(DOODLE.id)||{}).name||'Doodle Weapon')+' ('+DOODLE_INFO[DOODLE.type][0]+')',E.j):'')+cls(E.j)+'</select></label>'+
    '<label class="fl">K · Special<select class="fin" data-mv="k">'+cls(E.k)+'</select></label>'+
    '<label class="fl">J+K · Ultimate<select class="fin" data-mv="u"'+(fx?' disabled':'')+'>'+cls(E.u)+'</select></label>'+
    (fx?'<p>Overridden by the Ultimate Director: <b>'+fx[0]+'</b></p>':'')+(DOODLE?'':'<p>Tip: save a weapon in the Doodle Armory to unlock ✏️ Doodle Weapon.</p>')+
    '<h4>Custom Styling</h4><label class="fl">Neon colour<input type="color" class="fin" data-st="col" value="'+E.col+'"></label>'+
    '<label class="fl">Head shape<select class="fin" data-st="head">'+Object.entries(HEADS).map(([k,v])=>opt(k,v,E.head)).join('')+'</select></label>'+
    '<label class="fl">Particle trail<select class="fin" data-st="trail">'+Object.entries(TRAILS).map(([k,v])=>opt(k,v,E.trail)).join('')+'</select></label></div>'+
    '<div class="fbox" style="flex:1" id="asum"></div>';
  alchSum()}
function alchSum(){const k=makeCustom(EDIT),m=k.mv;$('asum').style.setProperty('--c',k.col);
  $('asum').innerHTML='<div class="pv-head"><span class="swatch" style="'+artBg(k,k.col,0)+'"></span><div><h2>'+esc(k.n)+'</h2><div class="tags">'+tag('Custom')+tag(k.role2,'#94a3b8')+(k.jumps>1?tag('Double jump','#94a3b8'):'')+'</div></div></div>'+
    '<div class="adr"><canvas id="adc" class="doll" aria-label="Preview of your fighter"></canvas><div>'+bar('HP',k.hp/160,k.hp)+bar('Speed',k.spd/6.8,k.spd)+bar('Range',k.rng/5,RNG[k.rng])+bar('Jump',(-k.jv-11)/5,(-k.jv).toFixed(1))+'</div></div>'+
    '<button id="a3d" class="mb b3d">Inspect in 3D</button>'+
    '<div class="mv"><b>J</b><span><u>'+esc(m.j[0])+'</u> '+esc(m.j[1])+'</span><b>K</b><span><u>'+esc(m.k[0])+'</u> '+esc(m.k[1])+'</span><b>J+K</b><span><u>'+esc(m.u[0])+'</u> '+esc(m.u[1])+'</span></div>'+
    '<div class="frow"><button id="csave" class="mb go">Save Custom Fighter</button>'+(CFG?'<button id="cdel">Delete</button>':'')+'</div>'+
    '<div class="fstat" id="cmsg"></div><p>Saved fighters appear as a <b>Workshop</b> card on the character select screen (training, local party and story; not online).</p>';$('a3d').onclick=()=>TROPHY.open('custom',makeCustom(EDIT))}
// --- ultimate director ---
function renderDir(){DIR=DIR||{...ULTD};const o=[['','🧪 Alchemist pick','Use the Ultimate chosen in the Class Alchemist.']].concat(Object.entries(ULT_FX).map(([k,v])=>[k,v[0],v[2]]));
  $('dfx').innerHTML=o.map(([k,n,d])=>'<div class="opt'+(DIR.fx==k?' on':'')+'" data-fx="'+k+'"><b>'+n+'</b>'+d+'</div>').join('');$('dshout').value=DIR.shout||''}
function dirPreview(){const p=$('dprev');p.textContent=($('dshout').value.trim()||'FEEL THE POWER!').toUpperCase();p.classList.remove('go');void p.offsetWidth;p.classList.add('go');snd('ult')}

/* ---------- workshop wiring ---------- */
function forgeInit(){
  document.querySelectorAll('.ftabs [data-tab]').forEach(b=>b.onclick=()=>forgeTab(b.dataset.tab));$('fback').onclick=()=>show('menu');
  // doodle canvas
  const dc=$('dcv'),dpos=e=>{const r=dc.getBoundingClientRect();return[Math.round((e.clientX-r.left)/r.width*200),Math.round((e.clientY-r.top)/r.height*200)]};
  dc.onpointerdown=e=>{if(DD.strokes.flat().length>1500)return;dc.setPointerCapture(e.pointerId);DD.drawing=true;DD.strokes.push([dpos(e)]);doodleDraw()};
  dc.onpointermove=e=>{if(!DD.drawing)return;const s=DD.strokes[DD.strokes.length-1],p=dpos(e),l=s[s.length-1];if(Math.hypot(p[0]-l[0],p[1]-l[1])>2){s.push(p);doodleDraw()}};
  dc.onpointerup=dc.onpointercancel=()=>{DD.drawing=false;doodleDraw()};
  $('dundo').onclick=()=>{DD.strokes.pop();doodleDraw()};$('dclr').onclick=$('wnew').onclick=()=>{wEdit(null);forgeTab('doodle')};$('dlist').onclick=()=>forgeTab('wpn');
  $('wlist').onclick=e=>{const b=e.target.closest('[data-a]'),c=b&&b.closest('[data-w]'),w=c&&wGet(c.dataset.w);if(!w)return;const a=b.dataset.a;
    if(a=='equip'){wEquip(w);renderWpn();$('wpmsg').textContent='Equipped "'+w.name+'".'+(CFG&&CFG.j=='doodle'?' Your Custom Fighter uses it now.':' Pick Doodle Weapon as the Basic Attack in the Class Alchemist.')}
    else if(a=='edit'){wEdit(w);forgeTab('doodle')}else if(a=='yes')wDelete(w.id);else renderWpn(a=='del'?w.id:null)};$('dsave').onclick=doodleSave;$('dcol').oninput=doodleDraw;
  $('dall').onchange=()=>{if(DOODLE){DOODLE.all=$('dall').checked;wEquipSave()}};
  // alchemist (event delegation; the panel is re-rendered on changes)
  const P=$('p-alch');
  P.onclick=e=>{const t=e.target.closest('[data-body],[data-pt],#csave,#cdel');if(!t||!EDIT)return;const E=EDIT;
    if(t.dataset.body){E.body=t.dataset.body;renderAlch()}
    else if(t.dataset.pt){const k=t.dataset.pt,d=+t.dataset.d,used=Object.values(E.pts).reduce((a,b)=>a+b,0);if(d>0&&(used>=PT_MAX||E.pts[k]>=PT_CAP))return;if(d<0&&E.pts[k]<=0)return;E.pts[k]+=d;renderAlch()}
    else if(t.id=='csave'){CFG=JSON.parse(JSON.stringify(E));lsSet(WSK.fighter,CFG);buildCustom();renderAlch();$('cmsg').textContent='Saved "'+C.custom.n+'"! Pick it from the Workshop row when you choose a fighter.'}
    else if(t.id=='cdel'){CFG=null;lsSet(WSK.fighter,null);buildCustom();renderAlch();$('cmsg').textContent='Custom Fighter deleted.'}};
  P.onchange=e=>{const t=e.target;if(!EDIT)return;if(t.dataset.mv){EDIT[t.dataset.mv]=t.value;alchSum()}else if(t.dataset.st){EDIT[t.dataset.st]=t.value;alchSum()}};
  P.oninput=e=>{const t=e.target;if(!EDIT)return;if(t.id=='aname'){EDIT.name=t.value;alchSum()}else if(t.dataset.st=='col'){EDIT.col=t.value;alchSum()}};
  // architect
  $('atools').innerHTML=ATOOLS.map(([k,n])=>'<button class="tool'+(k==ARCH.tool?' on':'')+'" data-tool="'+k+'">'+n+'</button>').join('');
  $('atools').onclick=e=>{const b=e.target.closest('[data-tool]');if(!b)return;ARCH.tool=b.dataset.tool;ARCH.pend=null;document.querySelectorAll('#atools .tool').forEach(x=>x.classList.toggle('on',x==b));archDraw()};
  const ac=$('acv');
  ac.onpointerdown=e=>{const[x,y]=archSnap(e);
    if(ARCH.pend){const it=ARCH.pend;it.ex=Math.max(0,Math.min(W-it.w,x-it.w/2));it.ey=Math.max(20,Math.min(H,y));
      if(Math.abs(it.ex-it.x)>=Math.abs(it.ey-it.y))it.ey=it.y;else it.ex=it.x;ARCH.pend=null;archDraw();return}   // paths are horizontal or vertical
    if(ARCH.tool=='e'){for(let i=ARCH.items.length-1;i>=0;i--)if(archHit(ARCH.items[i],x,y)){archPush();ARCH.items.splice(i,1);break}archDraw();return}
    if(ARCH.items.length>=40){$('amsg').textContent='40 pieces max.';return}
    if('bph'.includes(ARCH.tool)&&ARCH.items.filter(q=>'bph'.includes(q.t)).length>=PROP.max){$('amsg').textContent=PROP.max+' props max.';return}
    ac.setPointerCapture(e.pointerId);ARCH.drag={x0:x,y0:y,x1:x,y1:y};archDraw()};
  ac.onpointermove=e=>{const p=archSnap(e);ARCH.mouse=p;if(ARCH.drag){ARCH.drag.x1=p[0];ARCH.drag.y1=p[1]}if(ARCH.drag||ARCH.pend)archDraw()};
  ac.onpointerup=()=>{const d=ARCH.drag;ARCH.drag=null;if(!d){archDraw();return}const it=dragItem(d);
    if(it.w>=30){archPush();if(it.t=='m'){it.ex=it.x;it.ey=it.y;ARCH.pend=it}ARCH.items.push(it)}archDraw()};
  $('aundo').onclick=()=>{if(ARCH.undo.length){ARCH.items=JSON.parse(ARCH.undo.pop());ARCH.pend=null;archDraw()}};
  $('aclr').onclick=()=>{archPush();ARCH.items=[];ARCH.pend=null;archDraw()};
  const save=()=>{ARCH.pend=null;if(!installMap(ARCH.items)){$('amsg').textContent='Add at least one platform first.';return false}
    lsSet(WSK.map,MAPS[CUST].code);$('amsg').textContent='Arena saved: pick "Custom Arena" on the map list.';return true};
  $('asave').onclick=save;
  $('atest').onclick=()=>{if(!save())return;if(peer){peer.destroy();peer=null}conn=null;conns=[];host=true;cid=0;solo=1;localMode=0;story.on=0;retTo='forge';
    if(dummyCls!==RANDOM&&!C[dummyCls])dummyCls='tank';setMap(CUST);startList([{own:0,...rollPick(C[sel]||sel===RANDOM?sel:'ninja'),ctrl:'kb'},{own:0,...dummyRoll(),ctrl:'ai'}])};
  $('aexp').onclick=()=>{if(!ARCH.items.length){$('amsg').textContent='Nothing to export yet.';return}const c=encodeMap(ARCH.items);$('acode').value=c;$('acode').select();
    copy(c);$('amsg').textContent='Map code copied ('+c.length+' characters). It is also in the box.'};   // copy(): no unhandled promise rejection
  $('aimp').onclick=()=>{const it=decodeMap($('acode').value);if(!it){$('amsg').textContent='That is not a valid map code.';return}archPush();ARCH.items=it;ARCH.pend=null;archDraw();$('amsg').textContent='Map loaded: press Save Arena to keep it.'};
  // director
  $('dfx').onclick=e=>{const o=e.target.closest('[data-fx]');if(!o)return;DIR=DIR||{...ULTD};DIR.fx=o.dataset.fx;renderDir()};
  $('dshout').oninput=()=>{DIR=DIR||{...ULTD};DIR.shout=$('dshout').value};
  $('dpv').onclick=dirPreview;
  $('dsv').onclick=()=>{DIR=DIR||{...ULTD};ULTD={fx:DIR.fx||'',shout:($('dshout').value||'').trim().slice(0,28)};lsSet(WSK.ult,ULTD);buildCustom();if(EDIT)renderAlch();
    $('dirmsg').textContent='Ultimate saved'+(CFG?': your Custom Fighter uses it now.':'. Build a Custom Fighter in the Class Alchemist to use it.')};
  $('rosb').onclick=openRoster;$('forgeb').onclick=openForge}
function loadWorkshop(){ // restore every creation from localStorage
  const d=lsGet(WSK.doodle);DOODLE=d?analyzeDoodle(d):null;if(DOODLE)DOODLE.id=d.id;wLoad(d);wCount();if(DOODLE){DD.id=DOODLE.id;$('dname').value=(wGet(DD.id)||{}).name||'';wCount();DD.strokes=DOODLE.strokes.map(s=>s.slice());$('dcol').value=DOODLE.col||'#e5e7eb';$('dall').checked=DOODLE.all}
  const mc=lsGet(WSK.map),items=mc&&decodeMap(mc);if(items){ARCH.items=items;installMap(items,mc)}
  buildCustom()}
forgeInit();loadWorkshop();

