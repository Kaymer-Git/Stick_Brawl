/* =====================  ULTIMATES: one unique scripted move per fighter  =====================
   Two building blocks:
   - ENTITIES (ents[]): things in the world (clones, waves, rain, black hole, laser, dragon, marks, mirrors...). The client that cast the
     ultimate owns them (own:1) and applies their damage; every other client gets a copy ('ue' message) and only draws / simulates the motion.
   - SCRIPTS (p.us): the caster's own timeline (leap, teleport, dive...). ultTick() runs once per step, ignores input and sets p.sv = scripted velocity. */
const near=p=>enemies(p).reduce((b,q)=>!b||Math.abs(q.x-p.x)<Math.abs(b.x-p.x)?q:b,null);
function addEnt(e,bc){e.id=e.id||nid('u');e.tk=0;ents.push(e);if(bc)send({t:'ue',e})}
function fireUlt(p){ // J + K together with a full meter
  p.ult=0;p.cd1=p.cd2=40;p.an=16;p.k=2;p.arm=Math.max(p.arm,30);shake=10;snd('ult');fx.push({x:p.x,y:p.y-40,r:100,t:18});
  shout(p.c.shout,p.col);UL[p.uc](p,near(p))}                                           // Workshop: the Custom Fighter's shout line
const UL={
  ninja:(p,t)=>{p.us={k:'cast',t:0,n:36};p.cx={};                                      // Shadow Clone Flurry
    [-1,1].forEach(s=>addEnt({k:'clone',o:p.id,own:1,x:s<0?MX()[0]-120:MX()[1]+120,y:p.y,dir:-s,tid:t?t.id:-1,hit:{}},1))},
  tank:p=>{p.us={k:'meteor',t:0}},                                                      // Colossal Meteor Slam
  ranger:(p,t)=>{p.us={k:'cast',t:0,n:30};addEnt({k:'rain',o:p.id,own:1,x:t?t.x:p.x+p.f*300,sx:p.x,sy:p.y-60},1)},   // Rain of Arrows
  mage:(p,t)=>{p.us={k:'cast',t:0,n:30};addEnt({k:'hole',o:p.id,own:1,x:t?t.x:p.x+p.f*200,y:t?t.y-50:p.y-60},1)},    // Black Hole
  duelist:p=>{p.us={k:'waltz',t:0,i:0}},                                                // Blade Waltz
  brawler:p=>{p.us={k:'volcano',t:0}},                                                  // Volcano Uppercut
  reaper:p=>{p.atk={d:{dmg:6,kx:3,ky:-4,w:110,h:80,off:-10,dur:14,mark:1},t:14,h:{}};p.dash=14;p.dsp=24},          // Death Sentence
  engineer:(p,t)=>{p.us={k:'cast',t:0,n:36};addEnt({k:'laser',o:p.id,own:1,x:t?t.x:p.x+p.f*250,tid:t?t.id:-1},1)},  // Orbital Laser
  monk:p=>{p.us={k:'cast',t:0,n:26};p.sb=120;addEnt({k:'dragon',o:p.id,own:1,x:p.x,y:p.y-45,dir:p.f,hit:{}},1)},    // Dragon Chi Strike
  grappler:p=>{p.us={k:'grab',t:0,ph:0,v:null}},                                        // Grand Slam Piledriver
  pyro:p=>{p.us={k:'slam',t:0}},                                                        // Hellfire Wave
  valkyrie:(p,t)=>{if(t)p.f=Math.sign(t.x-p.x)||p.f;p.us={k:'dive',t:0}},               // Heaven's Drop
  shadow:p=>{p.us={k:'cast',t:0,n:20};if(UN.mirrorRun)p.sb=UN.mirrorRun;[-140,140,280].forEach(dx=>addEnt({k:'mirror',o:p.id,own:1,dx,alive:1},1))},   // Hall of Mirrors
  samurai:(p,t)=>{if(t)p.f=Math.sign(t.x-p.x)||p.f;p.us={k:'iai',t:0,h:{},e:0}},        // Falling Blossom
  pirate:(p,t)=>{p.us={k:'cast',t:0,n:34};const d=t?Math.sign(t.x-p.x)||p.f:p.f,q=t||p;   // Broadside: the ship starts behind the target and sails over it
    addEnt({k:'ship',o:p.id,own:1,x:q.x-d*430,y:q.y-250,dir:d},1)}
};
function ultTick(p){ // the caster's script. Sets p.sv (scripted velocity) which upd() applies instead of normal movement.
  const u=p.us;u.t++;p.arm=Math.max(p.arm,2);p.an=Math.max(p.an,6);p.sv=null;
  switch(u.k){
  case'cast':p.sv={x:0,y:0};if(u.t>=u.n)p.us=null;break;                               // brief armored casting pose
  case'meteor':{                                                                        // leap off screen -> hang & steer -> slam
    if(u.t<=20){p.sv={x:0,y:-27}}
    else if(u.t<=42){const t=near(p);if(t)u.tid=t.id;p.sv={x:t?Math.max(-12,Math.min(12,(t.x-p.x)*.2)):0,y:0}}
    else{const t=players[u.tid];p.dr=(t&&p.y<t.y-6)?3:0;p.sv={x:0,y:32};            // falls THROUGH thin platforms until it reaches the target's height
      if(p.g&&u.t>46){
      fx.push({x:p.x,y:p.y,r:230,t:22});shake=18;snd('hit',1);
      mirrorHit(p,p.x-170,p.x+170,p.y-130,p.y+60,0,1);propBlast(p.x,p.y-30,170,22,p.id);
      let hit=null;for(const t of enemies(p))if(Math.abs(t.x-p.x)<170&&t.y>p.y-130&&t.y<p.y+60){dealHit(p,t,UN.meteor,(Math.sign(t.x-p.x)||1)*12,-15);hit=hit||t}
      if(hit)climax((p.x+hit.x)/2,p.y-50,p.id,hit.id,CLX.zoom);                             // Ultimate finisher landed
      [-1,1].forEach(d=>addEnt({k:'wave',o:p.id,own:1,dir:d,x:p.x+d*40,y:p.y,pi:p.gi,v:8,h:50,dmg:UN.quake,kx:9,ky:-9,hit:{},life:55,rock:1},1));
      p.us=null}}
    break}
  case'waltz':{p.inv=Math.max(p.inv,3);p.sv={x:0,y:0};                                  // invulnerable teleport-slashes
    if(u.t%7==1&&u.i<5){const ts=enemies(p).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));
      if(ts.length){const t=ts[u.i%Math.min(ts.length,3)],d=Math.sign(p.x-t.x)||1,last=u.i==4;
        fx.push({x:p.x,y:p.y-40,r:40,t:10});p.x=t.x+d*46;p.y=t.y;p.vy=0;p.f=-d;fx.push({x:p.x,y:p.y-40,r:55,t:10});
        dealHit(p,t,last?UN.waltzEnd:UN.waltz,-d*(last?12:3),last?-12:-3);snd('sw');shake=4;u.i++}else u.i=5}
    if(u.t>=38)p.us=null;break}
  case'volcano':{                                                                       // 6-hit rush -> fiery dragon punch
    if(u.t<=26){const t=near(p);p.sv={x:(t&&(t.x-p.x)*p.f>0&&(t.x-p.x)*p.f<50&&Math.abs(t.y-p.y)<60)?0:p.f*11,y:0};   // rush until it reaches the target
     if(u.t==1)p.atk={d:{dmg:UN.rush,kx:2,ky:-3,w:90,h:80,off:34,dur:28,hits:6,gap:4},t:28,h:{}}}
    else if(u.t==27){p.sv={x:0,y:-20};p.vy=-20;p.atk={d:{dmg:UN.fist,kx:5,ky:-19,w:90,h:170,off:20,dur:14},t:14,h:{}};   // dragon punch: high launch (was -32); applyHit caps it at -LAUNCH_MAX
      addEnt({k:'erupt',o:p.id,x:p.x,y:p.y},1);addFire({id:nid('_'),o:p.id,x:p.x,y:p.y,pi:p.gi,w:120,t:200,cd:0,own:1},1);shake=12}
    else if(u.t>44||(p.g&&u.t>32))p.us=null;
    break}
  case'grab':{                                                                          // lunge-grab -> leap -> piledrive
    if(u.ph==0){p.sv={x:p.f*14,y:0};if(u.t==1)p.atk={d:{dmg:0,kx:0,ky:0,w:70,h:80,off:34,dur:16,grab:1,hold:1},t:16,h:{}};
      if(u.v!=null){u.ph=1;u.t=0;p.atk=null}else if(u.t>18){p.us=null;p.cd1+=40;p.cd2+=40}}
    else if(u.ph==1){p.sv={x:0,y:-21};if(u.t>=16){u.ph=2;u.t=0}}
    else{p.sv={x:0,y:30};if(p.g&&u.t>3){
      const v=players[u.v];fx.push({x:p.x,y:p.y,r:260,t:22});shake=20;snd('hit',1);
      if(v&&v.alive){dealHit(p,v,UN.pile,(v.x<p.x?-1:1)*6,-14,{grab:1,rel:1});climax(p.x,p.y-50,p.id,v.id,CLX.zoom)}   // piledriver lands
      mirrorHit(p,p.x-230,p.x+230,p.y-130,p.y+60,0,1);propBlast(p.x,p.y-30,230,24,p.id);
      for(const t of enemies(p))if(t!==v&&Math.abs(t.x-p.x)<230&&t.y>p.y-130&&t.y<p.y+60)dealHit(p,t,12,(Math.sign(t.x-p.x)||1)*11,-12);
      addEnt({k:'shock',o:p.id,x:p.x,y:p.y},1);p.us=null}}
    break}
  case'slam':{p.sv={x:0,y:0};                                                           // Hellfire Wave
    if(u.t==10){[-1,1].forEach(d=>addEnt({k:'wave',o:p.id,own:1,dir:d,x:p.x+d*30,y:p.y,pi:p.gi,v:5,h:60,dmg:UN.hellwave,kx:6,ky:-9,hit:{},life:90,fire:1},1));fx.push({x:p.x,y:p.y,r:90,t:14});shake=10}
    if(u.t>=22)p.us=null;break}
  case'dive':{                                                                          // spring up & back, then a 45-degree blazing dive
    if(u.t<=12){p.sv={x:-p.f*3,y:-17}}
    else{p.sv={x:p.f*15,y:15};if(u.t==13)p.atk={d:{dmg:10,kx:8,ky:-6,w:70,h:110,off:30,dur:40},t:40,h:{}};
      if(((p.g||p.wl)&&u.t>14)||u.t>70){fx.push({x:p.x,y:p.y,r:160,t:22});shake=18;snd('hit',1);
        mirrorHit(p,p.x-170,p.x+170,p.y-210,p.y+210,0,1);propBlast(p.x,p.y-30,170,24,p.id);
        let hit=null;for(const t of enemies(p))if(Math.hypot(t.x-p.x,t.y-40-p.y)<170){dealHit(p,t,UN.dive,(Math.sign(t.x-p.x)||p.f)*10,-16);hit=hit||t}
        if(hit)climax((p.x+hit.x)/2,p.y-50,p.id,hit.id,CLX.zoom);                           // dive finisher landed
        addEnt({k:'erupt',o:p.id,x:p.x,y:p.y},1);p.atk=null;p.us=null}}
    break}
  case'iai':{p.sv={x:0,y:0};p.inv=Math.max(p.inv,3);                                    // hand on the sword, one flash through the line, sheathe
    if(u.t==16){p.k=1;p.an=18;snd('sw');u.g=p.g?1:0}
    if(u.t>=16&&!u.e){
      if(u.t>=31||u.g&&!sup(p.x+p.f*34,p.y,0))u.e=u.t;                                   // from the ground he never flies off the edge
      else{p.sv.x=p.f*30;for(const t of enemies(p))if(!u.h[t.id]&&Math.abs(t.x-p.x)<48&&Math.abs(t.y-p.y)<95){u.h[t.id]=1;addEnt({k:'cut',o:p.id,own:1,tid:t.id,dir:p.f},1)}
        mirrorHit(p,p.x-40,p.x+40,p.y-90,p.y,0);propBox(p.x-40,p.x+40,p.y-90,p.y,10,p.f*8,-6,p.id,u.h)}}
    if(u.e&&u.t>=u.e+14){p.us=null;snd('block')}break}
  }}
function updEnt(e){ // runs on every client; only the owner (e.own) applies damage
  e.tk++;const o=players[e.o];
  switch(e.k){
  case'clone':{e.x+=e.dir*22;const tg=players[e.tid];if(tg)e.y+=(tg.y-e.y)*.12;
    if(e.own&&o&&state=='play')for(const t of enemies(o)){if(e.hit[t.id])continue;
      if(Math.abs(t.x-e.x)<34&&t.y>e.y-90&&t.y-80<e.y){e.hit[t.id]=1;dealHit(o,t,UN.clone,e.dir*5,-6);
        o.cx[t.id]=(o.cx[t.id]|0)+1;if(o.cx[t.id]==2){dealHit(o,t,UN.cross,0,-16);fx.push({x:t.x,y:t.y-40,r:80,t:16});shake=10}}}   // both clones connected: cross-slash
    if(e.own&&o&&state=='play'){mirrorHit(o,e.x-34,e.x+34,e.y-90,e.y,0);propBox(e.x-34,e.x+34,e.y-90,e.y,7,e.dir*5,-6,e.o,e.hit)}
    if(e.x<MX()[0]-220||e.x>MX()[1]+220)e.dead=1;break}
  case'wave':{e.x+=e.dir*e.v;const s=PL[e.pi];if(s)e.y=s.y;if(s&&s.gone)e.dead=1;          // its platform shattered under it
    if(e.own&&o&&state=='play'){for(const t of enemies(o))if(!e.hit[t.id]&&Math.abs(t.x-e.x)<28&&t.y>e.y-e.h&&t.y<e.y+10){e.hit[t.id]=1;dealHit(o,t,e.dmg,e.dir*e.kx,e.ky)}
      if(e.fire&&e.tk%10==0)addFire({id:nid('_'),o:e.o,x:e.x,y:e.y,pi:e.pi,w:60,t:150,cd:0,own:1,cap:12},1)}
    if(e.own&&o&&state=='play'){mirrorHit(o,e.x-28,e.x+28,e.y-e.h,e.y+10,0);propBox(e.x-28,e.x+28,e.y-e.h,e.y+10,e.dmg,e.dir*e.kx,e.ky,e.o,e.hit)}
    if(!s||e.x<s.x||e.x>s.x+s.w||e.tk>e.life)e.dead=1;break}
  case'rain':if(e.tk>=25&&e.tk<265&&e.own&&o&&state=='play'&&e.tk%12==0)for(const t of enemies(o))if(Math.abs(t.x-e.x)<150)dealHit(o,t,UN.rain,0,-2,{lt:1});
    if(e.tk>=25&&e.tk<265&&e.own&&o&&state=='play'&&e.tk%12==0){mirrorHit(o,e.x-150,e.x+150,-9999,9999,0,1);propBox(e.x-150,e.x+150,-9999,9999,3,0,-2,e.o)}
    if(e.tk>=270)e.dead=1;break;
  case'hole':{for(const p of players)if(isLoc(p)&&p.alive&&p.id!==e.o&&e.tk<100){            // pull (each client moves its own fighters)
      const dx=e.x-p.x,dy=e.y-(p.y-40),d=Math.hypot(dx,dy)||1;if(d<300){const f=UN.holePull*(1-d/300)+.6;p.ex=(p.ex||0)+dx/d*f;p.ey=(p.ey||0)+dy/d*f*.6}}
    if(e.tk==100){fx.push({x:e.x,y:e.y,r:170,t:20});shake=12;
      if(e.own&&o&&state=='play')for(const t of enemies(o))if(Math.hypot(e.x-t.x,e.y-(t.y-40))<170)dealHit(o,t,UN.hole,(t.x<e.x?-1:1)*14,-10)}
    if(e.tk==100&&e.own&&o&&state=='play'){mirrorHit(o,e.x-170,e.x+170,e.y-210,e.y+210,0,1);propBlast(e.x,e.y,170,20,e.o)}
    if(e.tk>=112)e.dead=1;break}
  case'mark':{const t=players[e.tid];if(!t||!t.alive){e.dead=1;break}
    if(e.tk>=150){if(e.own&&o&&state=='play'){const dm=Math.round(UN.markBase+Math.max(0,t.mhp-t.hp)*.3+(t.hp<t.mhp*.3?14:0))-(e.red||0);   // execute damage, minus 3 per hit the victim landed on Reaper
        if(dm>0)dealHit(o,t,dm,0,-14);else num(t.x,t.y-110,'SENTENCE BROKEN','#e2e8f0',1)}
      fx.push({x:t.x,y:t.y-60,r:90,t:18});burst(t.x,t.y-60,'#e2e8f0',24);e.dead=1}break}
  case'laser':{const tg=players[e.tid];if(tg&&tg.alive&&e.tk>20)e.x+=Math.max(-2.2,Math.min(2.2,tg.x-e.x));            // slow tracking
    if(e.tk>=45&&e.tk<165&&e.own&&o&&state=='play'&&e.tk%10==0)for(const t of enemies(o))if(Math.abs(t.x-e.x)<22)dealHit(o,t,UN.laser,0,-3,{lt:1});
    if(e.tk>=45&&e.tk<165&&e.own&&o&&state=='play'&&e.tk%10==0){mirrorHit(o,e.x-22,e.x+22,-9999,9999,0,1);propBox(e.x-22,e.x+22,-9999,9999,4,0,-3,e.o)}
    if(e.tk>=170)e.dead=1;break}
  case'dragon':{e.x+=e.dir*14;
    if(e.own&&o&&state=='play')for(const t of enemies(o))if(!e.hit[t.id]&&Math.abs(t.x-e.x)<50&&Math.abs(t.y-40-e.y)<75){e.hit[t.id]=1;dealHit(o,t,UN.dragon,e.dir*12,-9)}
    if(e.own&&o&&state=='play'){mirrorHit(o,e.x-50,e.x+50,e.y-35,e.y+115,0,1);propBox(e.x-50,e.x+50,e.y-75,e.y+75,20,e.dir*12,-9,e.o,e.hit)}
    if(e.x<MX()[0]-320||e.x>MX()[1]+320)e.dead=1;break}
  case'mirror':if(e.tk>420||!o||!o.alive)e.dead=1;break;
  case'cut':{const t=players[e.tid];if(!t||!t.alive){e.dead=1;break}                        // the cut opens when the sword is back in its sheath
    if(e.tk>=26){if(e.own&&o&&state=='play'){dealHit(o,t,UN.cut,e.dir*9,-13);climax(t.x,t.y-50,o.id,t.id,CLX.zoom)}fx.push({x:t.x,y:t.y-40,r:90,t:16});burst(t.x,t.y-40,'#f5d0fe',18);e.dead=1}break}
  case'ship':{e.x+=e.dir*7;if(e.own&&o&&state=='play'&&e.tk>=10&&e.tk<=130&&e.tk%12==0)addEnt({k:'ball',o:e.o,own:1,x:e.x,y:e.y+34,vy:2},1);
    if(e.tk>190)e.dead=1;break}
  case'ball':{const y0=e.y;e.vy=Math.min(e.vy+.5,16);e.y+=e.vy;const s=PL.find(q=>!q.gone&&e.x>q.x&&e.x<q.x+q.w&&y0<=q.y&&e.y>=q.y);if(s)e.y=s.y;
    if(s||o&&enemies(o).some(t=>Math.abs(t.x-e.x)<32&&e.y>t.y-88&&e.y<t.y+6)){e.dead=1;fx.push({x:e.x,y:e.y,r:78,t:15});burst(e.x,e.y-6,'#d9f99d',12);shake=Math.max(shake,5);snd('hit',1);
      if(e.own&&o&&state=='play'){for(const t of enemies(o))if(Math.hypot(t.x-e.x,t.y-40-e.y)<82)dealHit(o,t,UN.ball,(Math.sign(t.x-e.x)||e.o%2||-1)*5,-8);
        mirrorHit(o,e.x-60,e.x+60,e.y-70,e.y+60,0);propBlast(e.x,e.y,78,UN.ball,e.o)}}
    else if(e.y>H+260)e.dead=1;break}
  case'zone':zoneTick(e,o);break;                                                      // 👹 announced boss attack
  case'erupt':if(e.tk>40)e.dead=1;break;
  case'shock':if(e.tk>24)e.dead=1;break;
  }}
// Hall of Mirrors: a copy shatters when an enemy's attack box touches it; the attacker is briefly stunned.
// Hall of Mirrors: a copy has 1 HP. ANY damage that overlaps it shatters it (melee, projectiles, fire, waves, beams, explosions).
// stun: melee attackers are briefly stunned (default); area/entity damage passes 0. feet: y0/y1 test the feet position instead of the body box.
function mirrorHit(att,x0,x1,y0,y1,stun,feet){let hit=0;
  for(const e of ents)if(e.k=='mirror'&&e.alive&&e.o!==att.id){const o=players[e.o];if(!o||(TM()&&o.team===att.team))continue;
    const mx=o.x+e.dx;if(mx+16>x0&&mx-16<x1&&(feet?(o.y>y0&&o.y<y1):(o.y>y0&&o.y-80<y1))){e.alive=0;e.dead=1;send({t:'ush',id:e.id});burst(mx,o.y-40,o.col,12);snd('block');if(stun!==0)att.stun=Math.max(att.stun,14);hit=1}}
  return hit}
// Valkyrie Shield Bash: turns projectiles around (our own, or remote ones by telling their owner to drop them and re-firing a copy)
function reflect(p,D){const cx=p.x+p.f*D.off,x0=cx-D.w/2-10,x1=cx+D.w/2+10;
  for(const q of projs){if(q.o===p.id||q.mol||q.reflected)continue;const sh=players[q.o];
    if(!sh||(TM()&&sh.team===p.team)||!(q.x>x0&&q.x<x1&&q.y>p.y-110&&q.y<p.y+10))continue;
    if(q.own){q.vx=-q.vx;q.vy=-(q.vy||0);q.o=p.id;q.reflected=1}
    else{projs=projs.filter(z=>z!==q);sendTo(sh.own,{t:'rm',pid:q.id});const r={...q,id:nid('_'),vx:-q.vx,vy:-(q.vy||0),o:p.id,own:1,reflected:1,life:80};projs.push(r);send({t:'p',q:r})}
    snd('block');fx.push({x:q.x,y:q.y,r:40,t:10})}}
// Shadow K: swap with one of our mirrors, otherwise with the nearest enemy in range
// Shadow K. Enemy swap = 12-frame telegraph (purple tether), max range 320px, cancelled if Shadow takes a hit, airborne victims regain a jump.
const SWAP={range:320,wind:12};
function doSwap(p){const m=ents.find(e=>e.k=='mirror'&&e.o===p.id&&e.alive);                        // instant swap with one of our own mirrors
  if(!m)return 0;fx.push({x:p.x,y:p.y-40,r:40,t:10});p.x+=m.dx;m.dx=-m.dx;fx.push({x:p.x,y:p.y-40,r:40,t:10});snd('dodge');return 1}
function startSwap(p){
  if(doSwap(p))return;
  const t=near(p);if(!t||Math.hypot(t.x-p.x,t.y-p.y)>SWAP.range){p.cd2=40;num(p.x,p.y-105,'NO TARGET','#c4b5fd');return}
  p.sw={tid:t.id,t:SWAP.wind};snd('dodge')}
function cancelSwap(t){if(t.sw){t.sw=null;t.cd2=Math.max(t.cd2,80);num(t.x,t.y-105,'SWAP CANCELED','#c4b5fd');snd('block')}}
function execSwap(p,t){
  if(!t||!t.alive||Math.hypot(t.x-p.x,t.y-p.y)>SWAP.range*1.15){num(p.x,p.y-105,'OUT OF RANGE','#c4b5fd');return}
  const ox=p.x,oy=p.y,air=!onPlat({x:ox,y:oy});                                                      // victim lands where Shadow stood: in the air?
  fx.push({x:ox,y:oy-40,r:40,t:10});p.x=t.x;p.y=t.y;p.vy=0;p.vx=0;
  if(mine(t)){t.x=ox;t.y=oy;t.vx=t.vy=0;t.stun=UN.swapStun;t.g=0;if(air)t.jl=Math.max(t.jl,1)}
  else sendTo(t.own,{t:'tp',tid:t.id,x:ox,y:oy,j:air?1:0});
  fx.push({x:p.x,y:p.y-40,r:40,t:10});snd('dodge')}

function grant(p,b){equip(p,(b|0)%3)}   // legacy (non-rollback) online pickup: the host's crate goes straight into the picker's hands
