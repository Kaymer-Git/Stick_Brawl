const $=id=>document.getElementById(id),W=1200,H=675,cv=$('cv'),ctx=cv.getContext('2d');
const LAVA=615; // lava surface (feet y)
// pl: platforms {x,y,w,h?,sd:solid(no drop-through),pil:pillar body}; sp: spawn [x,y] for P1,P2; c: background gradient
// EXPANDED ARENAS (~1800-1900 px wide, ~50% taller): the original core sits in the middle (x 0..1200, cutscenes still frame it);
// wider main floors, side balconies (solid) and extra tiers of drop-through platforms extend it outward and upward.
const MAPS=[
 {n:'Standard Arena',d:'Wide main floor, side balconies + 4 tiers of floating platforms. Crumbling middle tier, crosswind levers on the balconies',col:'#3a4380',top:'#7886e0',c:'#232a5a,#0d1020',bz:[-760,1960,-1e9],
  sp:[[340,500],[860,500],[150,380],[1050,380]],
  pl:[{x:-80,y:500,w:1360,h:50,sd:1},{x:-380,y:430,w:230,h:36,sd:1},{x:1350,y:430,w:230,h:36,sd:1},
      {x:60,y:380,w:220},{x:920,y:380,w:220},{x:-240,y:300,w:200},{x:1240,y:300,w:200},
      {x:490,y:280,w:220,cr:3},{x:170,y:190,w:200,cr:3},{x:830,y:190,w:200,cr:3},
      {x:-90,y:110,w:180},{x:1110,y:110,w:180},{x:500,y:80,w:200}],
  lever:{hz:'wind',at:[[-265,430],[1465,430]]},
  props:[{t:'barrel',x:440,y:500},{t:'barrel',x:760,y:500},{t:'pendulum',x:600,y:96,len:150,a:.6,skin:'chandelier'}]},
 {n:'Sky Island',d:'Five pillars, floating stepping stones, no floor: ring-outs! Spring pads, crumbling stones and a crosswind lever up top',col:'#5b6a8f',top:'#bae6fd',c:'#0e7490,#1e1b4b',bz:[-800,2000,-1e9],
  sp:[[290,440],[910,440],[560,380],[640,380]],
  pl:[{x:195,y:440,w:190,h:300,sd:1,pil:1},{x:505,y:380,w:190,h:300,sd:1,pil:1},{x:815,y:440,w:190,h:300,sd:1,pil:1},
      {x:-230,y:480,w:180,h:300,sd:1,pil:1},{x:1250,y:480,w:180,h:300,sd:1,pil:1},
      {x:-60,y:340,w:150},{x:1110,y:340,w:150},{x:340,y:260,w:140,cr:3},{x:720,y:260,w:140,cr:3},
      {x:-210,y:200,w:150},{x:1260,y:200,w:150},{x:530,y:150,w:140}],
  pads:[{pi:3,o:8,w:60,h:330,vx:7,lk:16},{pi:4,o:112,w:60,h:330,vx:-7,lk:16}],   // edge-recovery springs: up + back toward the middle
  lever:{hz:'wind',at:[[600,150]]},
  props:[{t:'barrel',x:-90,y:480},{t:'barrel',x:1290,y:480},{t:'bar',x1:105,y1:260,x2:180,y2:260},{t:'bar',x1:1020,y1:260,x2:1095,y2:260}]},
 {n:'Lava Pit',d:'Touch the lava: 15 damage + launched upward',col:'#4a3a3a',top:'#fb923c',lava:1,c:'#3a0d0d,#0d0505',bz:[-780,1980,-1e9],
  sp:[[440,480],[760,480],[180,400],[1020,400]],
  pl:[{x:340,y:480,w:520,h:30,sd:1},{x:-320,y:450,w:230,h:30,sd:1},{x:1290,y:450,w:230,h:30,sd:1},
      {x:60,y:400,w:240},{x:900,y:400,w:240},{x:480,y:350,w:240,cr:3},
      {x:-170,y:310,w:180},{x:1190,y:310,w:180},{x:190,y:250,w:180},{x:830,y:250,w:180},
      {x:520,y:170,w:160},{x:-20,y:150,w:160},{x:1060,y:150,w:160}],
  props:[{t:'barrel',x:540,y:480},{t:'barrel',x:660,y:480},{t:'pendulum',x:600,y:186,len:120,a:.6}]},
 {n:'Ice Cavern',d:'Slippery ice: huge stage, high side ledges, icy upper tiers',col:'#3b6a8a',top:'#d4f1ff',c:'#16324a,#050c14',bz:[-780,1980,-1e9],
  sp:[[360,500],[840,500],[180,375],[1020,375]],
  pl:[{x:40,y:500,w:1120,h:50,sd:1,ice:1},{x:-340,y:440,w:250,h:40,sd:1,ice:1},{x:1290,y:440,w:250,h:40,sd:1,ice:1},
      {x:60,y:375,w:240,ice:1},{x:900,y:375,w:240,ice:1},{x:500,y:380,w:200,ice:1},
      {x:-180,y:280,w:200,ice:1},{x:1180,y:280,w:200,ice:1},{x:250,y:260,w:180,ice:1,cr:3},{x:770,y:260,w:180,ice:1,cr:3},
      {x:520,y:150,w:160,ice:1},{x:30,y:150,w:150},{x:1020,y:150,w:150}],
  props:[{t:'barrel',x:500,y:500},{t:'barrel',x:700,y:500}]},
 {n:'Moving Foundry',d:'Moving platforms over a bottomless gap, elevators, launch springs, crumbling catwalks and a lava-flood lever on each side',col:'#5a4a42',top:'#f59e0b',c:'#2a1a10,#0a0504',bz:[-780,1980,-1e9],
  sp:[[150,480],[1050,480],[150,360],[1050,360]],
  pl:[{x:-300,y:480,w:610,h:30,sd:1},{x:890,y:480,w:610,h:30,sd:1},{x:70,y:360,w:160},{x:970,y:360,w:160},
      {x:515,y:470,w:170,mv:{ax:'x',a:190,sp:.02,ph:0}},{x:530,y:300,w:140,mv:{ax:'y',a:70,sp:.03,ph:1.5}},
      {x:-230,y:310,w:150,mv:{ax:'y',a:80,sp:.025,ph:0}},{x:1280,y:310,w:150,mv:{ax:'y',a:80,sp:.025,ph:3.1}},
      {x:150,y:210,w:170,cr:3},{x:880,y:210,w:170,cr:3},{x:520,y:120,w:160,mv:{ax:'x',a:320,sp:.014,ph:0}}],
  pads:[{pi:0,o:10,w:60,h:300,vx:4,lk:18},{pi:1,o:540,w:60,h:300,vx:-4,lk:18}],   // corner launchers up to the wing elevators
  lever:{hz:'lava',at:[[92,360],[1108,360]]},
  props:[{t:'barrel',x:60,y:480},{t:'barrel',x:1140,y:480},{t:'bar',x1:350,y1:330,x2:430,y2:330},{t:'bar',x1:770,y1:330,x2:850,y2:330}]},   // (kept clear of the P3 / P4 spawns at x 150 / 1050)
 {n:'Tower Ruins',d:'Tall staggered climb, balconies, tight side blast zones. Crumbling ledges and a crosswind lever mid-tower',col:'#4a4a5c',top:'#a5b4fc',c:'#1e1838,#09080f',bz:[-260,1460,-440],
  sp:[[480,580],[720,580],[325,470],[875,470]],
  pl:[{x:380,y:580,w:440,h:40,sd:1},{x:-60,y:530,w:200,h:30,sd:1},{x:1060,y:530,w:200,h:30,sd:1},
      {x:250,y:470,w:150},{x:800,y:470,w:150},{x:0,y:400,w:150},{x:1050,y:400,w:150},{x:480,y:370,w:240},
      {x:230,y:270,w:150,cr:3},{x:820,y:270,w:150,cr:3},{x:-40,y:220,w:160},{x:1080,y:220,w:160},{x:500,y:170,w:200},
      {x:250,y:70,w:150},{x:800,y:70,w:150},{x:520,y:-30,w:160}],
  lever:{hz:'wind',at:[[600,370]]},
  props:[{t:'barrel',x:40,y:530},{t:'barrel',x:1160,y:530},{t:'pendulum',x:600,y:386,len:150,a:.6,skin:'chandelier'}]}
];
// world extent of a map (platform span, moving range included): bounds for rockets, clone runs, barriers, KO effects
function mapExt(m){let a=1e9,b=-1e9;for(const q of m.pl){const o=q.mv&&q.mv.ax=='x'?q.mv.a:0,x=q.bx!=null?q.bx:q.x;a=Math.min(a,x-o);b=Math.max(b,x+q.w+o)}return a<b?[a,b]:[0,W]}
const MX=()=>{const m=MAPS[mapId];return m.ex||(m.ex=mapExt(m))};MAPS.forEach(m=>m.pl.forEach(q=>{q.bx=q.x;q.by=q.y;q.wall=wallOf(q)}));  // base position for moving platforms
let PL=MAPS[0].pl,mapId=0;
/* ---------- map selection cards (own section, hazard icons) ---------- */
const HZ={lava:['🌋','Lava'],ice:['❄️','Ice'],mv:['⚙️','Moving platforms'],bz:['🔴','Tight blast zones'],pit:['🕳️','Pillars / ring-outs'],pad:['⏫','Jump pads'],cr:['🧱','Crumbling platforms'],lever:['🕹️','Hazard lever'],barrel:['🛢️','Explosive barrels'],pendulum:['⛓️','Swinging pendulum'],bar:['🎪','Trapeze bars']};
const tightBz=m=>{if(!m.bz)return false;const X=mapExt(m);return m.bz[0]>X[0]-300||m.bz[1]<X[1]+300};   // only blast zones close to the stage count as a hazard
const hazards=m=>[(m.lava||(m.lz&&m.lz.length))&&'lava',m.pl.some(q=>q.ice)&&'ice',m.pl.some(q=>q.mv)&&'mv',tightBz(m)&&'bz',m.pl.some(q=>q.pil)&&'pit',m.pads&&m.pads.length&&'pad',m.pl.some(q=>q.cr)&&'cr',m.lever&&'lever',...['barrel','pendulum','bar'].map(k=>(m.props||[]).some(q=>q.t==k)&&k)].filter(Boolean);
function setMap(i){if(!MAPS[i])i=0;mapId=i;PL=MAPS[i].pl;document.querySelectorAll('.map').forEach(e=>e.classList.toggle('sel',e.dataset.m==i));
  $('md').textContent=MAPS[i].n+' — '+MAPS[i].d}
const lobbyMap=()=>typeof mapId=='string'?SPORT_BACK:mapId;                                      // the arena picked in the lobby (during a sport mapId names the sport's own map)
function mapCard(m,i){ // map card with a thumbnail (also used for the Arena Architect's custom arena)
  const d=document.createElement('div'),hz=hazards(m);d.className='map'+(i==mapId?' sel':'');d.dataset.m=i;d.title=m.d;
  d.innerHTML='<canvas width="120" height="68"></canvas><div>'+m.n+'</div><div class="hzr">'+
    (hz.length?hz.map(k=>'<span title="'+HZ[k][1]+'">'+HZ[k][0]+'</span>').join(''):'<span class="nohz">No hazards</span>')+'</div>';
  paintMap(d.firstChild,m);
  d.onclick=()=>{if(host&&!ready&&state=='sel'&&!story.on){setMap(i);updMode();if(host&&!solo&&!localMode&&!story.on)ros()}}; // host choice is sent live
  return d}
function paintMap(cv,m){ // the fighting arena (sports: sportThumb). Moving platforms are drawn at their base position, not where the last match left them
  m={...m,pl:m.pl.map(q=>q.mv&&q.bx!=null?{...q,x:q.bx,y:q.by}:q)};
  cv.width=120;cv.height=68;const g=cv.getContext('2d'),gr=g.createLinearGradient(0,0,0,68),cc=m.c.split(',');
  gr.addColorStop(0,cc[0]);gr.addColorStop(1,cc[1]);g.fillStyle=gr;g.fillRect(0,0,120,68);
  {const X=mapExt(m),x0=Math.min(0,X[0]-60),x1=Math.max(W,X[1]+60),y1=H+10,k=Math.max((x1-x0)/120,(y1-Math.min(0,...m.pl.map(q=>q.y-60)))/68),ox=(120-(x1-x0)/k)/2-x0/k,oy=68-y1/k;   // fit the whole arena
  g.setTransform(1/k,0,0,1/k,ox,oy);
  if(m.lava){g.fillStyle='#ff5a1f';g.fillRect(x0,LAVA,x1-x0,y1)}
  for(const z of m.lz||[]){g.fillStyle='#ff5a1f';g.fillRect(z.x,z.y,z.w,Math.max(20,z.h))}
  for(const q of m.pl){g.fillStyle=q.ice?'#9bd8f5':m.col;g.fillRect(q.x,q.y,q.w,Math.max(20,q.h||16));g.fillStyle=m.top;g.fillRect(q.x,q.y,q.w,Math.max(8,2*k))}
  for(const d of m.pads||[]){const q=m.pl[d.pi];if(q){g.fillStyle='#4ade80';g.fillRect(q.x+d.o,q.y-Math.max(12,3*k),d.w,Math.max(12,3*k))}}   // jump pads
  for(const q of m.pl)if(q.cr){g.fillStyle='#f97316';for(let x=q.x;x<q.x+q.w;x+=Math.max(24,8*k))g.fillRect(x,q.y,Math.max(10,4*k),Math.max(8,2*k))}   // crumbling: dashed orange top
  if(m.lever)for(const a of m.lever.at){g.fillStyle='#facc15';g.fillRect(a[0]-Math.max(10,4*k),a[1]-Math.max(40,14*k),Math.max(20,8*k),Math.max(40,14*k))}   // levers
  for(const q of m.props||[]){g.fillStyle=g.strokeStyle=q.t=='barrel'?'#ef4444':q.t=='bar'?'#22d3ee':'#fbbf24';g.lineWidth=Math.max(5,1.5*k);g.beginPath();   // props
    if(q.t=='barrel'){g.arc(q.x,q.y-22,Math.max(22,3*k),0,7);g.fill()}else if(q.t=='bar'){g.moveTo(q.x1,q.y1);g.lineTo(q.x2,q.y2);g.stroke()}
    else{g.moveTo(q.x,q.y);g.lineTo(q.x,q.y+q.len);g.stroke();g.beginPath();g.arc(q.x,q.y+q.len,Math.max(24,3*k),0,7);g.fill()}}
  g.setTransform(1,0,0,1,0,0)}}
// the cards show what will be played: the arena itself, or the course / court / pitch built in it. Each card is repainted only when that changes
function cardPaint(){if(state!='sel')return;const k=story.on?'':okSport(sportMode);document.querySelectorAll('#maps .map').forEach(e=>{const i=+e.dataset.m,m=MAPS[i],key=k+'|'+(m&&m.code||'');if(!m||(e.shown||'|'+(m.code||''))===key)return;
  e.shown=key;if(k)sportThumb(e.firstChild,k,i);else paintMap(e.firstChild,m);e.title=k?arenaText(k,i):m.d})}
function refreshMapCard(i){const old=document.querySelector('.map[data-m="'+i+'"]'),d=mapCard(MAPS[i],i);if(old)old.replaceWith(d);else $('maps').appendChild(d);cardPaint()}
MAPS.forEach((m,i)=>$('maps').appendChild(mapCard(m,i)));
setMap(0);
// Class stats. Times are in frames (60 per second).
// role/role2 = tags, rng = 1-5 range rating, mv = move text for the preview panel (speed/HP bars use the real numbers).
// JUMP PHYSICS NOTES (60 fps): apex height = jv^2 / (2*gv). Tank: jv -16, gv .72 => ~178px apex with heavier gravity
// and air:1.45 (air-speed multiplier) so its slow walk speed can still cross the gaps. Other classes use the default gravity .6.
// Ultimates (J+K) are no longer data: each fighter has its own scripted ultimate in UL{} (see the ULTIMATES section).
const C={
 ninja:{n:'Ninja',col:'#3b9cff',role:'Rushdown',rng:2,spd:6,hp:70,jumps:2,jv:-13,
  atk:{cd:20,dmg:5,kx:6,ky:-5,w:70,h:60,off:35,dur:6,whiff:14},
  sp:{cd:150,dmg:9,kx:9,ky:-6,w:80,h:70,off:35,dur:14,dash:16},
  mv:{j:['Slash','Fast cut. Missing it adds extra recovery.'],k:['Dash Strike','Dash through the enemy.'],u:['Shadow Clone Flurry','Two clones dash in from both screen edges; anyone hit by both takes a cross-slash.']}},
 tank:{n:'Tank',col:'#ef4444',role:'Heavy',rng:1,spd:3.2,hp:138,jumps:1,jv:-16,gv:.72,air:1.45,
  atk:{cd:42,dmg:12,kx:13,ky:-7,w:70,h:70,off:40,dur:8},
  sp:{cd:300,dmg:12,kx:12,ky:-14,w:230,h:110,off:0,dur:20,wind:14},
  mv:{j:['Heavy Punch','Slow, big knockback.'],k:['Ground Slam','Roots for 14f (red ring), then a wide shockwave. Hit him to cancel it.'],u:['Colossal Meteor Slam','Leaps off screen, slams down on a target and sends two rock waves along the floor.']}},
 ranger:{n:'Ranger',col:'#22c55e',role:'Zoner',rng:5,spd:4.6,hp:100,jumps:1,jv:-13,
  atk:{cd:30,dmg:6,kx:5,ky:-3,proj:1,vx:12,g:.05,mag:3,reload:60},
  sp:{cd:240,dmg:15,kx:11,ky:-6,proj:1,vx:20,big:1,g:.03},
  mv:{j:['Arrow Shot','Arcs downward at long range. Reloads after 3 shots.'],k:['Power Arrow','Fast, heavy arrow.'],u:['Rain of Arrows','A golden flare marks a zone; arrows rain on it for 4 seconds.']}},
 mage:{n:'Mage',col:'#a855f7',role:'Control',rng:4,spd:4.6,hp:80,jumps:1,jv:-13,
  atk:{cd:36,dmg:8,kx:6,ky:-5,proj:1,vx:6,spl:75},
  sp:{cd:270,dmg:10,kx:10,ky:-10,w:200,h:100,off:0,dur:11,tp:180,wind:5},   // wind = 5f telegraph ring at the destination, then 6 active frames
  mv:{j:['Splash Orb','Slow orb with area damage.'],k:['Blink Shockwave','Teleport forward; a ring flashes for 5f, then the shockwave detonates.'],u:['Black Hole','A gravity well pulls everyone in, then detonates.']}},
 duelist:{n:'Duelist',col:'#eab308',role:'Hybrid',rng:3,spd:5.4,hp:95,jumps:1,jv:-13,
  atk:{cd:30,dmg:4,kx:3,ky:-2,w:90,h:44,off:48,dur:12,hits:2,gap:5},
  sp:{cd:240,par:30,cdmg:6,ckx:15,cky:-10},
  mv:{j:['Rapier','Long 2-hit thrust.'],k:['Parry & Counter','Brief parry; a hit is blocked and countered.'],u:['Blade Waltz','Invulnerable: teleports between enemies for 5 rapier strikes.']}},
 brawler:{n:'Brawler',col:'#f97316',role:'Rushdown',rng:1,spd:5.4,hp:120,jumps:1,jv:-13,
  atk:{cd:22,dmg:4,kx:2.5,ky:-2,w:58,h:56,off:30,dur:10,hits:2,gap:5},
  sp:{cd:270,dmg:10,kx:0,ky:-13,w:70,h:100,off:28,dur:8,hop:-6},   // Uppercut: juggle launcher (was -19)
  mv:{j:['1-2 Combo','Two quick punches.'],k:['Uppercut','Launches the enemy straight up.'],u:['Volcano Uppercut','A 6-hit body rush ending in a fiery dragon punch that launches targets skyward.']}},
 reaper:{n:'Reaper',col:'#cbd5e1',role:'Rushdown',rng:3,spd:5.4,hp:75,jumps:1,jv:-13,
  atk:{cd:30,dmg:7,kx:-4,ky:-3,w:130,h:70,off:30,dur:8},
  sp:{cd:210,dmg:10,kx:8,ky:-6,w:90,h:70,off:-35,dur:16,dash:22},
  mv:{j:['Scythe Sweep','Wide arc that pulls enemies in.'],k:['Shadow Dash','Dash that cuts through enemies.'],u:['Death Sentence','Dash-marks an enemy with a skull; 2.5 s later it detonates for execute damage. Each hit the marked enemy lands on Reaper removes 2 damage.']}},
 engineer:{n:'Engineer',col:'#06b6d4',role:'Control',rng:3,spd:3.6,hp:115,jumps:1,jv:-13.5,
  atk:{cd:34,dmg:9,kx:9,ky:-6,w:70,h:60,off:38,dur:8},
  sp:{cd:360,gad:1},
  mv:{j:['Wrench','Heavy swing, big knockback.'],k:['Auto-Turret','Deploys 1 turret for 8 s.'],u:['Orbital Laser','A beam from the sky slowly tracks the nearest enemy.']}},
 monk:{n:'Monk',col:'#ec4899',role:'Hybrid',rng:2,spd:6.4,hp:100,jumps:1,jv:-13.5,
  atk:{cd:26,dmg:3,kx:2.5,ky:-2,w:56,h:56,off:30,dur:12,hits:3,gap:4},
  sp:{cd:200,dmg:11,kx:9,ky:-5,proj:1,vx:15,big:1,chi:1,boost:90},
  mv:{j:['Palm Combo','Rapid 3-hit combo.'],k:['Chi Blast','Projectile plus a 1.5 s speed boost.'],u:['Dragon Chi Strike','A golden dragon sweeps across the whole screen.']}},
 grappler:{n:'Grappler',col:'#b8864b',role:'Heavy',role2:'Brawler',rng:1,spd:3.6,hp:140,jumps:1,jv:-13.5,air:1.3,
  atk:{cd:36,dmg:7,kx:8,ky:-4,w:66,h:56,off:36,dur:9},
  sp:{cd:280,dmg:14,kx:11,ky:-13,w:64,h:70,off:34,dur:18,wind:10,grab:1,whiff:26,arm:10},   // arm = super-armor frames during the grab's startup
  mv:{j:['Clothesline','Slow, heavy swing.'],k:['Command Grab','Very short range. Super-armored startup (10f). Throws for 14 and beats parry, shield and guard. Extra recovery if it misses.'],u:['Grand Slam Piledriver','Lunge-grab, leap high and drive the victim into the floor.']}},
 pyro:{n:'Pyro',col:'#f43f5e',role:'Zoner',role2:'Control',rng:3,spd:4.4,hp:100,jumps:1,jv:-13,
  atk:{cd:16,dmg:3,kx:1.5,ky:-1,proj:1,vx:9,life:18,fl:1,lt:1,rg:170},
  sp:{cd:240,mol:1,vx:7,vy:-9,g:.45,dmg:0,kx:0,ky:0},
  mv:{j:['Flame Burst','Rapid short-range fire. Chip damage, no flinch, slows 25% for 0.5 s.'],k:['Fire Flask','Lobbed flask leaves a fire patch for 3 s (2 dmg every 1/3 s, slows 25%).'],u:['Hellfire Wave','Slams the ground: two creeping fire waves run along the platform.']}},
 valkyrie:{n:'Valkyrie',col:'#2dd4bf',role:'Rushdown',role2:'Skirmisher',rng:3,spd:5.2,hp:95,jumps:2,jv:-12.5,
  atk:{cd:24,dmg:6,kx:6,ky:-3,w:112,h:40,off:62,dur:9},
  sp:{cd:200,dmg:5,kx:12,ky:-4,w:64,h:90,off:30,dur:14,refl:8},
  mv:{j:['Spear Thrust','Long, quick thrust.'],k:['Shield Bash','Short bash. Reflects projectiles during the first 8 frames.'],u:["Heaven's Drop",'Springs up, then dives at 45° with a blazing spear and explodes on impact.']}},
 shadow:{n:'Shadow',col:'#818cf8',role:'Control',role2:'Trickster',rng:2,spd:5.6,hp:85,jumps:1,jv:-13,
  atk:{cd:20,dmg:6,kx:4,ky:-3,w:64,h:56,off:30,dur:6},
  sp:{cd:220,swap:1},
  mv:{j:['Shadow Strike','Quick close-range slash.'],k:['Swap','12f purple tether, then swaps with the nearest enemy within 320px. Getting hit cancels it. Airborne victims regain a jump. Swaps with a mirror instantly.'],u:['Hall of Mirrors','Three false copies strike along with you (+3 damage each) and vanish on any damage. The real Shadow has glowing violet eyes and a dark trail.']}},
 samurai:{n:'Samurai',col:'#d946ef',role:'Rushdown',rng:3,spd:5.6,hp:92,jumps:1,jv:-13,
  atk:{cd:26,dmg:7,kx:5,ky:-4,w:100,h:54,off:48,dur:8,whiff:8},
  sp:{cd:240,dmg:15,kx:12,ky:-7,w:110,h:70,off:36,dur:28,wind:14,draw:[24,6],whiff:20},   // draw = [speed, frames]: the dash starts when the wind-up ends
  mv:{j:['Katana Cut','Long, clean cut.'],k:['Iaido Draw','Stands still for 14f, then cuts straight through. Hit them first to stop it.'],u:['Falling Blossom','Flashes past every enemy in a line. The cuts land when the sword is sheathed.']}},
 pirate:{n:'Pirate',col:'#a3e635',role:'Heavy',role2:'Brawler',rng:4,spd:4.2,hp:120,jumps:1,jv:-13.5,air:1.1,
  atk:{cd:32,dmg:8,kx:9,ky:-5,w:86,h:62,off:42,dur:9},
  sp:{cd:230,dmg:7,kx:-13,ky:-6,proj:1,vx:16,life:24,hook:1},                              // negative kx = towards the Pirate
  mv:{j:['Cutlass','Broad, heavy swing.'],k:['Harpoon','A hook on a chain: drags the enemy to you.'],u:['Broadside','A ghost ship sails past and drops cannonballs.']}}
};
