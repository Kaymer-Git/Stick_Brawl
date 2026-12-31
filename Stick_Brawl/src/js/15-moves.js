/* ===================== ⚔ DIRECTIONAL MOVES + 🛡 GUARD, THROW, COMBO BREAKER =====================
   No new input: everything is read from the ten input bits that online play and replays already carry.
     Up / Down + Attack or Special, or either one in the air  -> another move of that fighter (MV)
     hold Dodge on the ground                                 -> GUARD (drains a guard meter; the first frames are a perfect guard)
     Attack while guarding                                    -> THROW (beats every kind of block, misses airborne or stunned targets)
     Attack + Dodge while being comboed                       -> COMBO BREAKER for half of the ultimate meter
   SIM STATE on the fighter: mv (slot of the running move), asu (rising special used in this jump), gm / gd / gdT / gdc (guard meter, guarding,
   frames held, re-guard delay), brk (breaker cooldown). Replays recorded before this (no R.mv) never get these fields and keep the old rules. */
const movesOn=()=>!SPORT&&(!REP.on||!!(REP.R&&REP.R.mv));
const GUARD={max:100,perfect:6,regen:.35,base:8,per:2.2,breakStun:50,left:45,again:18,cost:50,cd:600,burst:130};
const THROW={cd:40,dmg:9,kx:11,ky:-9,w:56,h:70,off:30,dur:9,wind:5,grab:1,whiff:22,thr:1};
/* Extra fields of a move: oy = vertical shift of the hitbox, hop = own vertical speed, vx = own push (forward +), fall = at least this falling speed,
   iv = invulnerable frames, heal, util = no attack, fan = vertical speeds of several projectiles, fire = [width, frames] of a fire patch, slow */
const MV_NAME={ninja:['Rising Kunai','Leg Cut','Falling Fang','Whirl Slash'],tank:['Skull Lifter','Ankle Crusher','Iron Heel','Swinging Fist'],ranger:['Bow Uppercut','Low Kick','Heel Drop','Spin Kick'],
 mage:['Rune Flare','Frost Sweep','Comet Heel','Arcane Spin'],duelist:['Sky Thrust','Low Lunge','Diving Point','Crescent Cut'],brawler:['Rising Hook','Shin Kick','Elbow Drop','Spinning Fist'],
 reaper:['Harvest Moon','Reaping Sweep','Grave Dive','Scythe Turn'],engineer:['Wrench Lift','Pipe Sweep','Toolbox Drop','Wrench Spin'],monk:['Heaven Palm','Sweeping Leg','Stone Heel','Wheel Kick'],
 grappler:['Headbutt','Leg Hook','Body Press','Lariat'],pyro:['Flame Arc','Ember Sweep','Hot Landing','Fire Wheel'],valkyrie:['Sky Spear','Shaft Sweep','Spear Plunge','Wing Sweep'],shadow:['Dusk Rise','Night Sweep','Shade Dive','Gloom Spin'],
 samurai:['Rising Crane','Reed Cutter','Falling Leaf','Wind Circle'],pirate:['Hook Lift','Deck Sweep','Plank Drop','Broad Swing']};
const MV_SP={
 ninja:{su:['Dragonfly',{cd:190,dmg:8,kx:4,ky:-11,w:70,h:120,off:18,oy:-20,dur:14,hop:-15}],sd:['Smoke Step',{cd:170,util:1,vx:-13,iv:18}],sa:['Shuriken Fan',{cd:170,dmg:4,kx:4,ky:-3,proj:1,vx:12,fan:[-2,1.5,5],life:50}]},
 tank:{su:['Rocket Shoulder',{cd:300,dmg:11,kx:6,ky:-13,w:90,h:110,off:16,oy:-15,dur:16,hop:-17,arm:12}],sd:['Bulwark',{cd:330,util:1,arm:60}],sa:['Anvil Drop',{cd:280,dmg:13,kx:10,ky:-10,w:130,h:80,off:0,oy:25,dur:24,fall:17}]},
 ranger:{su:['Vault Shot',{cd:220,dmg:7,kx:5,ky:-5,proj:1,vx:9,vy:9,hop:-15}],sd:['Backstep Shot',{cd:220,dmg:9,kx:8,ky:-4,proj:1,vx:17,big:1,vx0:-12,hop:-6}],sa:['Split Arrow',{cd:230,dmg:5,kx:5,ky:-3,proj:1,vx:13,fan:[-3,0,3]}]},
 mage:{su:['Levitate',{cd:230,dmg:7,kx:7,ky:-7,w:130,h:90,off:0,oy:15,dur:10,hop:-15}],sd:['Frost Ring',{cd:230,dmg:6,kx:6,ky:-4,w:200,h:60,off:0,oy:15,dur:10,wind:6,slow:1}],sa:['Falling Star',{cd:240,dmg:10,kx:8,ky:-8,proj:1,vx:6,vy:7,spl:85}]},
 duelist:{su:['Rising Lunge',{cd:220,dmg:9,kx:4,ky:-10,w:70,h:120,off:26,oy:-20,dur:14,hop:-15}],sd:['Feint',{cd:150,util:1,vx:-12,iv:10}],sa:['Falling Point',{cd:210,dmg:10,kx:9,ky:-5,w:80,h:84,off:30,oy:15,dur:20,vx:9,fall:10}]},
 brawler:{su:['Sky Hook',{cd:270,dmg:9,kx:3,ky:-13,w:70,h:120,off:18,oy:-20,dur:14,hop:-16}],sd:['Ground Pound',{cd:270,dmg:11,kx:8,ky:-10,w:170,h:60,off:0,oy:15,dur:18,wind:10}],sa:['Haymaker',{cd:250,dmg:11,kx:13,ky:-5,w:76,h:70,off:34,dur:12,vx:12}]},
 reaper:{su:['Soul Rise',{cd:220,dmg:8,kx:4,ky:-10,w:100,h:120,off:10,oy:-20,dur:14,hop:-15}],sd:['Grave Pull',{cd:230,dmg:7,kx:-11,ky:-4,w:220,h:60,off:60,oy:15,dur:16,wind:8}],sa:['Scythe Wheel',{cd:230,dmg:4,kx:4,ky:-4,w:120,h:120,off:0,dur:16,hits:3,gap:5}]},
 engineer:{su:['Jet Hop',{cd:240,dmg:6,kx:4,ky:-6,w:80,h:80,off:0,oy:30,dur:10,hop:-17}],sd:['Hot Rivets',{cd:270,util:1,fire:[120,170]}],sa:['Rivet Gun',{cd:220,dmg:6,kx:5,ky:-3,proj:1,vx:13,fan:[2,5]}]},
 monk:{su:['Crane Kick',{cd:190,dmg:8,kx:5,ky:-11,w:80,h:120,off:18,oy:-20,dur:14,hop:-15.5}],sd:['Meditate',{cd:480,util:1,heal:9,rest:34}],sa:['Falling Chi',{cd:200,dmg:9,kx:7,ky:-6,proj:1,vx:9,vy:8,big:1,chi:1}]},
 grappler:{su:['Suplex Leap',{cd:270,dmg:10,kx:5,ky:-12,w:70,h:110,off:22,oy:-15,dur:14,hop:-15,grab:1}],sd:['Stomp',{cd:260,dmg:10,kx:6,ky:-12,w:180,h:56,off:0,oy:16,dur:18,wind:10}],sa:['Air Grab',{cd:270,dmg:12,kx:10,ky:8,w:76,h:84,off:26,dur:14,grab:1}]},
 pyro:{su:['Rocket Burst',{cd:240,dmg:7,kx:5,ky:-8,w:96,h:100,off:0,oy:20,dur:12,hop:-17}],sd:['Ember Ring',{cd:260,util:1,fire:[170,170]}],sa:['Fire Rain',{cd:230,dmg:4,kx:3,ky:-2,proj:1,vx:7,fan:[4,7,10],life:40,fl:1}]},
 valkyrie:{su:['Wing Lift',{cd:200,dmg:8,kx:4,ky:-10,w:80,h:120,off:16,oy:-20,dur:14,hop:-16}],sd:['Shield Wall',{cd:240,dmg:4,kx:9,ky:-3,w:70,h:100,off:30,dur:22,refl:22}],sa:['Javelin',{cd:210,dmg:10,kx:9,ky:-4,proj:1,vx:16,vy:5,big:1}]},
 shadow:{su:['Umbral Rise',{cd:210,dmg:7,kx:4,ky:-10,w:70,h:120,off:14,oy:-20,dur:14,hop:-15,iv:8}],sd:['Sink into Shade',{cd:230,util:1,iv:26}],sa:['Night Blades',{cd:200,dmg:5,kx:4,ky:-3,proj:1,vx:12,fan:[0,4],life:50}]},
 samurai:{su:['Rising Moon',{cd:210,dmg:9,kx:4,ky:-11,w:80,h:124,off:20,oy:-22,dur:14,hop:-15}],sd:['Low Draw',{cd:210,dmg:9,kx:9,ky:-4,w:140,h:46,off:58,oy:18,dur:18,wind:8}],sa:['Swallow Cut',{cd:220,dmg:10,kx:7,ky:-6,w:96,h:92,off:26,oy:12,dur:18,vx:9,fall:8}]},
 pirate:{su:['Rigging Leap',{cd:250,dmg:9,kx:5,ky:-11,w:84,h:116,off:16,oy:-18,dur:14,hop:-16.5}],sd:['Powder Keg',{cd:270,dmg:10,kx:9,ky:-9,proj:1,vx:6,vy:-6,g:.45,spl:80,life:32,keg:1}],sa:['Flintlock',{cd:220,dmg:9,kx:9,ky:-4,proj:1,vx:17,vy:5,big:1}]}};
function mvBasic(A){const n=Math.max(4,Math.min(12,Math.round(A.dmg*(A.hits||1)))),cd=Math.max(20,A.cd|0);          // the four basic variants follow the fighter's own basic attack
  return{au:{cd:cd+4,dmg:n,kx:2,ky:-10,w:86,h:100,off:14,oy:-45,dur:8},ad:{cd:cd+2,dmg:Math.ceil(n*.8),kx:4,ky:-6,w:Math.max(90,A.w||0),h:36,off:40,oy:24,dur:8},
    ap:{cd:cd+8,dmg:n,kx:3,ky:7,w:62,h:80,off:8,oy:40,dur:12,fall:9},aa:{cd:cd+2,dmg:Math.ceil(n*.9),kx:5,ky:-5,w:112,h:90,off:8,oy:0,dur:10}}}
const MV={};for(const k in MV_SP){MV[k]=mvBasic(C[k].atk);for(const s in MV_SP[k])MV[k][s]=MV_SP[k][s][1]}
const MV_POSE={au:'upper',ad:'sweep',ap:'slam',aa:'hook',su:'upper',sd:'slam',sa:'line',th:'bash'};                     // drawing only: which strike the body performs
function mvOf(p,v){const B=v[0]=='a'?MV[p.jc]:MV[p.kc];return B?B[v]:v[0]=='a'?mvBasic(p.c.atk)[v]:MV.ninja[v]}          // (a drawn Workshop weapon has no table of its own)
function mvPick(p,k,K){                                                       // which slot do the held directions ask for? '' = the classic move
  if(!K||p.gm==null||p.bos)return'';const air=!p.g;
  if(K.u&&!K.dn&&!(k&&p.asu))return k?'su':'au';if(K.dn)return k?'sd':air?'ap':'ad';return air?(k?'sa':'aa'):''}
function mvStart(p,d){                                                        // fire(): the extra effects of a directional move
  if(d.iv)p.inv=Math.max(p.inv||0,d.iv);if(d.heal){const h=Math.min(d.heal,p.mhp-p.hp);if(h>0){p.hp+=h;num(p.x,p.y-100,'+'+Math.round(h),'#4ade80')}}
  if(d.rest){p.atk={d:{dmg:0,kx:0,ky:0,w:0,h:0,off:0,dur:d.rest,wind:d.rest},t:d.rest,h:{},k:1};p.an=12+d.rest;p.vx=0}const v=d.vx0||(!d.proj&&d.vx)||0;if(v){p.vx=p.f*v;p.wk=Math.max(p.wk||0,8)}
  if(d.hop){p.vy=d.hop;p.g=0;p.cy=0;p.jh=0;p.ff=0}if(d.fall&&!p.g)p.vy=Math.max(p.vy,d.fall);
  if(d.fire&&p.g)addFire({id:nid('_'),o:p.id,x:p.x+p.f*30,y:p.y,pi:p.gi,w:d.fire[0],t:d.fire[1],cd:0,own:1},1);
  if(d.iv||d.arm)fx.push({x:p.x,y:p.y-40,r:46,t:12})}
/* ---------- guard ---------- */
function guardInit(p,q){if(!movesOn())return;p.gm=GUARD.max;p.gd=p.gdT=p.gdc=p.brk=p.asu=0;p.mv='';if(p.ctrl!='ai')p.hb=q&&q.hb?q.hb:habNew()}   // hb = habits the CPU reads (33-adapt)
function guardTick(p,K){                                                      // upd(), before the fighter moves
  if(p.gdc>0)p.gdc--;if(p.brk>0)p.brk--;if(p.g)p.asu=0;if(state!='play'){p.gd=0;return}
  if(p.stun>0&&!p.gd&&K.dg&&K.a&&p.cbN>=2&&fr-p.cbT<=45&&p.ult>=GUARD.cost&&!p.brk&&!p.held&&!(p.ice>0)&&!p.us&&!p.gbk){breaker(p);return}
  if(p.gbk>0&&p.stun<=0)p.gbk=0;
  const ok=K.dg&&p.g&&!p.bos&&(p.stun<=0||p.gd&&p.stun<=6)&&!p.atk&&!p.us&&!(p.par>0)&&!p.sw&&!p.carry&&!p.rk&&!p.wp1&&!(p.dash>0)&&!(p.dg>0)&&!p.swinging&&!p.held&&!(p.ice>0);
  if(ok){if(!p.gd){p.gd=1;p.gdT=p.gdc>0?99:0}else p.gdT++;p.blk=Math.max(p.blk,2);p.sk=0;if(K.l!=K.r&&p.stun<=0)p.f=K.r?1:-1}
  else{if(p.gd){p.gd=0;p.gdc=GUARD.again}if(p.gm<GUARD.max)p.gm=Math.min(GUARD.max,p.gm+GUARD.regen)}}
function guardHit(t,a,m){                                                     // applyHit(): 1 = the hit is over, 0 = go on (blk already lowers the damage)
  if(a&&a!==t&&Math.abs(a.x-t.x)>8&&(a.x-t.x)*t.f<0){t.gd=0;t.blk=0;return 0}  // struck from behind
  if(t.gdT<=GUARD.perfect+(t.rx&&t.rx.gpw||0)){t.gdT=Math.min(t.gdT,3);snd('block');chargeUlt(t,8);num(t.x,t.y-100,'PERFECT GUARD!','#fde047',1);fx.push({x:t.x+t.f*22,y:t.y-46,r:52,t:14});
    if(t.rx&&t.rx.pgh&&t.hp<t.mhp)t.hp=Math.min(t.mhp,t.hp+t.rx.pgh);
    if(a&&a!==t&&m.pid==null&&!a.sa&&!a.us&&Math.abs(a.x-t.x)<190){a.stun=Math.max(a.stun,22);a.atk=null;a.dash=0;a.vx=(Math.sign(a.x-t.x)||t.f)*4}return 1}
  t.gm-=(GUARD.base+m.d*GUARD.per)/(t.rx&&t.rx.gmx||1);if(t.gm>0)return 0;
  t.gm=GUARD.left;t.gd=0;t.blk=0;t.gdc=60;t.gbk=1;t.stun=GUARD.breakStun;t.vx=(a&&Math.sign(t.x-a.x)||-t.f)*4;t.atk=null;shake=Math.max(shake,8);snd('shatter');
  num(t.x,t.y-110,'GUARD BREAK!','#f87171',1);burst(t.x,t.y-45,'#93c5fd',16);return 1}
function throwStart(p){p.gd=0;p.gdc=GUARD.again;p.blk=0;p.cd1=THROW.cd;p.an=12+THROW.wind;p.k=0;p.mv='th';p.atk={d:THROW,t:THROW.dur,h:{},k:0};p.ba=0;snd('sw',p.jc)}
function breaker(p){p.ult-=GUARD.cost;p.brk=GUARD.cd;p.stun=0;p.cbN=0;p.lau=0;p.inv=Math.max(p.inv||0,24);p.vx=0;p.vy=-6;p.ba=p.bs=0;p.pa=p.ps=1;p.cd1=Math.max(p.cd1,8);
  fx.push({x:p.x,y:p.y-40,r:GUARD.burst,t:16});burst(p.x,p.y-40,'#fde047',22);shake=Math.max(shake,9);snd('tagin','tag');num(p.x,p.y-130,'COMBO BREAKER!','#fde047',1);
  const u=p.ult;for(const t of enemies(p))if(Math.abs(t.x-p.x)<GUARD.burst&&Math.abs(t.y-p.y)<120)dealHit(p,t,2,(Math.sign(t.x-p.x)||p.f)*12,-7);p.ult=u}
/* ---------- drawing ---------- */
function guardDraw(){for(const p of players){if(!p.alive||p.gm==null||p.cutHide)continue;const a=anim(p),x=a.rx,y=a.ry,z=p.sz||1;
  if(p.gd){const q=Math.max(.15,p.gm/GUARD.max),pf=p.gdT<=GUARD.perfect;ctx.save();ctx.translate(x+p.f*4*z,y-42*z);ctx.scale(p.f*z,z);ctx.lineCap='round';ctx.shadowBlur=12;ctx.shadowColor=ctx.strokeStyle=pf?'#fde047':q>.35?'#7dd3fc':'#f87171';
    ctx.lineWidth=5;ctx.globalAlpha=.9;ctx.beginPath();ctx.arc(0,0,32,-1.25*q,1.25*q);ctx.stroke();ctx.globalAlpha=.18;ctx.fillStyle=ctx.strokeStyle;ctx.beginPath();ctx.arc(0,0,32,-1.25,1.25);ctx.fill();ctx.restore()}
  else if(p.gm<GUARD.max-.5&&!p.bos){ctx.fillStyle='#000a';ctx.fillRect(x-21,y+6,42,5);ctx.fillStyle=p.gm>35?'#7dd3fc':'#f87171';ctx.fillRect(x-20,y+7,40*p.gm/GUARD.max,3)}
  if(p===me&&p.stun>0&&!p.gd&&p.cbN>=2&&fr-p.cbT<=45&&p.ult>=GUARD.cost&&!p.brk&&!p.held&&!p.gbk){ctx.save();ctx.font='bold 15px system-ui';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#000';ctx.fillStyle='#fde047';
    const s=(TCH.on?'HIT + DODGE':keyOf(p,'a')+'+'+keyOf(p,'dg'))+': break the combo';ctx.strokeText(s,x,y+28);ctx.fillText(s,x,y+28);ctx.restore()}}}
function mvList(c){const N=MV_NAME[c],S=MV_SP[c];if(!N||!S)return'';const a=esc(key('a')),s=esc(key('s'));     // select screen: names of the directional moves
  return'<div class="mv2"><span><b>↑ '+a+'</b>'+N[0]+'</span><span><b>↓ '+a+'</b>'+N[1]+'</span><span><b>Air '+a+'</b>'+N[3]+'</span><span><b>Air ↓ '+a+'</b>'+N[2]+'</span><span><b>↑ '+s+'</b>'+S.su[0]+'</span><span><b>↓ '+s+'</b>'+S.sd[0]+'</span><span><b>Air '+s+'</b>'+S.sa[0]+'</span></div>'}
