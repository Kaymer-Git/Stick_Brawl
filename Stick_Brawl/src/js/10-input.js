/* ---------- input: polled once per simulation step (2 keyboard layouts + mouse + gamepads) ---------- */
const kd={},mb={};
const LAY={kb1:{l:'KeyA',r:'KeyD',u:['KeyW','Space'],dn:'KeyS',a:'KeyJ',s:'KeyK',dg:'ShiftLeft',tg:'KeyL'},                    // tg = Tag Mode: tag in / assist
           kb2:{l:'ArrowLeft',r:'ArrowRight',u:'ArrowUp',dn:'ArrowDown',a:'Numpad1',s:'Numpad2',dg:['Numpad0','ShiftRight'],tg:'Numpad3'}};
const GAME_CODES=new Set(Object.values(LAY).flatMap(o=>Object.values(o).flat()));
onkeydown=e=>{if(e.target.tagName=='INPUT')return;if(GAME_CODES.has(e.code)){e.preventDefault();kd[e.code]=1}};
onkeyup=e=>{kd[e.code]=0};
onblur=()=>{for(const k in kd)kd[k]=0;mb[0]=mb[2]=0};
cv.onmousedown=e=>{mb[e.button]=1};onmouseup=e=>{mb[e.button]=0};cv.oncontextmenu=e=>e.preventDefault();
const kbRead=l=>{const o={};for(const k in l)o[k]=[].concat(l[k]).some(c=>kd[c])?1:0;return o};
const orIn=(a,b)=>{if(b)for(const k in a)a[k]=a[k]|b[k];return a};
function padRead(i){ // standard-mapping gamepad: stick/dpad = move, A/Y = jump, X = attack, B = special, bumpers/RT = dodge (Tag Mode: RB = tag)
  const g=typeof navigator!='undefined'&&navigator.getGamepads?navigator.getGamepads()[i]:null;if(!g||!g.buttons)return null;
  const b=n=>g.buttons[n]&&g.buttons[n].pressed,ax=g.axes[0]||0,ay=g.axes[1]||0,tg=!!(TG.on||SPORT&&SRV>=2);
  return{l:ax<-.4||b(14)?1:0,r:ax>.4||b(15)?1:0,u:b(0)||b(3)?1:0,dn:ay>.6||b(13)?1:0,a:b(2)?1:0,s:b(1)?1:0,dg:b(4)||(!tg&&b(5))||b(7)?1:0,tg:tg&&b(5)?1:0}}
const padFree=n=>!players.some(q=>q.ctrl=='pad'+n);                                  // keyboard players also read a pad nobody else owns
function sample(p){ // -> input object for this fighter this step (AI fighters produce theirs in aiInput)
  const c=p.ctrl;let K;
  if(c=='ai')return aiInput(p);
  if(c=='demo')return demoInput(p);                                                  // Roster & Moves: scripted test presses
  if(c=='kb')K=orIn(orIn(orIn(orIn(kbRead(LAY.kb1),kbRead(LAY.kb2)),{l:0,r:0,u:0,dn:0,a:mb[0]|0,s:mb[2]|0,dg:0,tg:0}),padRead(0)),tchRead());
  else if(c=='kb1')K=orIn(orIn(kbRead(LAY.kb1),tchRead()),players.length<=2||(TG.on&&padFree(0))?padRead(0):null);
  else if(c=='kb2')K=orIn(kbRead(LAY.kb2),players.length<=2||(TG.on&&padFree(1))?padRead(1):null);
  else K=padRead(+c.slice(3))||{...ZERO};
  K.jump=K.u&&!p.pu?1:0;p.pu=K.u;K.dodge=K.dg&&!p.pdg?1:0;p.pdg=K.dg;                 // edges: jump / dodge press
  K.tag=(TG.on||SPORT&&SRV>=2)&&K.tg&&!p.ptg?1:0;p.ptg=K.tg;                                         // edge: tag press (Tag Mode + the sport ability: elsewhere L never enters the input stream)
  for(const k of['l','r']){if(K[k]&&!p['p'+k]){const t=performance.now();if(t-(p['t'+k]||0)<220)K.dodge=1;p['t'+k]=t}p['p'+k]=K[k]} // double-tap = dodge
  return K}

/* ---------- simulation ---------- */
// Local player: simulated here, sent to the opponent ~30x/sec.
// Hits: the ATTACKER detects them (against the opponent as they see them) and sends a 'h' message;
// the victim applies damage/knockback to itself. No waiting for round trips => feels responsive at 150ms.
function fire(p,k,K){                                                        // K = the held directions (null: always the classic move)
  const v=mvPick(p,k,K),d=v?mvOf(p,v):k?p.c.sp:p.c.atk;p.mv=v;if(v=='su')p.asu=1;
  if(k){p.cd2=p.m2=p.rx?Math.round(d.cd*p.rx.cdr):d.cd;p.cd1=15}else p.cd1=d.cd;
  p.an=12+(d.wind||0);p.k=k;snd(k?'sp':'sw',k?p.kc:p.jc);                       // an > 12 = wind-up (draws the red warning ring)
  if(d.arm)p.arm=Math.max(p.arm||0,d.arm);                                  // Grappler: super-armored grab startup (hits still deal damage, but never flinch / cancel it)
  if(p.gm!=null)habFire(p,k,d);if(v){mvStart(p,d);if(d.util)return}
  if(d.par){p.par=d.par;return}
  if(d.swap){startSwap(p);return}                                             // Shadow: swap places
  if(d.boost)p.sb=d.boost;                                                 // Monk: brief speed boost
  if(d.gad){const gs=[{x:p.x,y:p.y,f:p.f,t:480,cd:40,vy:0,o:p.id,own:1}];gad=gad.filter(q=>q.o!==p.id||q.pre).concat(gs);send({t:'g',o:p.id,gs});return} // Engineer: max 1 turret
  if(d.mol){const q={id:nid('_'),o:p.id,x:p.x+p.f*18,y:p.y-55,vx:p.f*d.vx,vy:d.vy,g:d.g,mol:1,dmg:0,kx:0,ky:0,big:0,chi:0,spl:0,life:90,own:1};
    projs.push(q);send({t:'p',q});return}                                  // Pyro: lobbed flask
  if(d.proj){
    for(const a of d.fan||[0]){const q={id:nid('_'),o:p.id,vy:(d.vy||0)+a,x:p.x+p.f*20,y:p.y-50,vx:p.f*d.vx,dmg:d.dmg,kx:d.kx,ky:d.ky,big:d.big?1:0,chi:d.chi?1:0,spl:d.spl||0,
      fl:d.fl?1:0,lt:d.lt?1:0,g:d.g||0,life:d.life||90,own:1};if(d.hook)q.hook=1;if(d.keg)q.keg=1;   // Pirate: chain hook / powder keg
    projs.push(q);send({t:'p',q})}
    if(d.mag){p.sc=(p.sc||0)+1;if(p.sc>=d.mag){p.sc=0;p.cd1=d.reload;num(p.x,p.y-105,'RELOAD','#bbf7d0')}}   // Ranger: reload every 3 shots
  }else{
    if(d.tp){fx.push({x:p.x,y:p.y-40,r:40,t:15});p.x+=p.f*d.tp;p.vy=0}
    if(d.hop)p.vy=d.hop;
    p.atk={d,t:d.dur,h:{},k};if(d.dash){p.dash=10;p.dsp=0}
  }
}
