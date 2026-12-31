// ===== THE SIMULATION LOOP: every fighter in players[] =====
function step(){
  if(!players.length)return;
  TK++;if(NET.on)netQuitTick();                                                             // TK = tick number (hit-stop included): inputs are keyed by it
  savePrev();if(hs>0){hs--;return} // hit-stop: freeze the simulation for a moment
  fr++;mt++;movePl();
  if(host&&fr%90==0)send({t:'clk',c:mt});
  if(fr%120==0){if(host)conns.forEach((c,k)=>c&&sendTo(k,{t:'pg',c:performance.now()}));else sendTo(0,{t:'pg',c:performance.now()})}
  fx=fx.filter(e=>--e.t>0);
  pt=pt.filter(o=>(o.x+=o.vx,o.y+=o.vy,o.vy+=.25,--o.t>0));
  nums=nums.filter(o=>(o.y-=1,--o.t>0));
  if(state=='cut'&&cut)cutTick();
  if(state=='fin'&&fin)finTick();                                                           // story finale                                                            // story cutscene: scripted poses, no simulation
  if(crate&&crate.y<crate.ty)crate.y=Math.min(crate.ty,crate.y+2.5);
  for(const p of players){p.t++;if(!isLoc(p)){p.x+=(p.tx-p.x)*.4;p.y+=(p.ty-p.y)*.4;if(p.an>0)p.an--;if(p.stun>0)p.stun--;if(p.sw&&p.sw.t>0)p.sw.t--}}
  if(state=='count'){if(cnt%60==0&&cnt>0)snd('beep');if(--cnt<=0){state='play';fm=50;snd('go')}}
  if(state=='count'||state=='play'||state=='ko'){
    for(const e of ents)updEnt(e);ents=ents.filter(e=>!e.dead);                              // ultimate entities first (they push fighters via p.ex/p.ey)
    envTick();                                                                              // 🧱 platform regrowth, 🕹️ lever timers, crosswind / lava flood
    stagePropsTick();                                                                       // 🛢️ barrels, pendulums, trapezes (before the fighters: riders move with them)
    if(TG.on)tagStep();                                                                     // 🔁 Tag Mode: point fighters + assists, tag requests, bench
    else for(const p of players)if(isLoc(p)&&p.alive)upd(p,state=='play'?sportIn(p,inputFor(p)):ZERO);
    propCarry();sportTick();                                                                // 🏆 ball physics, race triggers, scoring                                                                            // carried barrels follow their carrier
    if(fm>0)fm--;
    if(state=='play'){
      if(!SPORT&&auth()&&--nd<=0){nd=1200+(rnd()*300|0);
        if(!crate){const fp=PL.filter(q=>!q.mv&&!q.cr),s=fp[rnd()*fp.length|0];             // (never on a crumbling platform: the crate would float)
          crate={id:'c'+(pid++),x:s.x+30+rnd()*(s.w-60)|0,y:Math.min(-30,s.y-260),ty:s.y,b:rnd()*3|0};send({t:'cr',c:crate})}}
      for(const p of players)if(isLoc(p)&&p.alive&&crate&&!crate.claimed&&crateHit(p,crate)){                      // CHAOS CRATE: touch or hit it to break it
        if(auth()){const c=crate;crate=null;send({t:'gone',id:c.id});breakCrate(c)}
        else{crate.claimed=1;sendTo(0,{t:'pk',id:crate.id,pid:p.id})}}
    }
    wpnTick();                                                                              // chaos weapons on the floor + ice-cube shoves
    for(const f of fires){f.t--;if(f.cd>0)f.cd--;const s=PL[f.pi];if(s&&s.mv){f.x+=s.dx;f.y=s.y}if(s&&s.gone)f.t=0;   // its platform shattered: the fire goes out
      const o=players[f.o];
      if(f.own&&o&&(o.alive||o.bn)&&state=='play'&&!f.cd){f.cd=20;                         // (Tag Mode: a benched owner's fire keeps burning)
        for(const t of enemies(o))if(Math.abs(t.x-f.x)<f.w/2&&t.y>f.y-45&&t.y<f.y+8)dealHit(o,t,2,0,0,(o.kc=='pyro'||o.uc=='pyro')?{dot:1,slow:1}:{dot:1});mirrorHit(o,f.x-f.w/2,f.x+f.w/2,f.y-45,f.y+8,0,1)}}
    fires=fires.filter(f=>f.t>0&&f.y<H+100);
    updProps();                                                                             // severed limbs: physics + pickup
    for(const g of gad){
      const fl=PL.find(q=>!q.gone&&g.x>q.x&&g.x<q.x+q.w&&Math.abs(q.y-g.y)<=6);
      if(fl){g.y=fl.y;g.vy=0;if(fl.mv)g.x+=fl.dx}
      else{g.vy=Math.min(g.vy+.6,12);const py=g.y;g.y+=g.vy;PL.forEach(q=>{if(!q.gone&&g.x>q.x&&g.x<q.x+q.w&&py<=q.y+1&&g.y>=q.y){g.y=q.y;g.vy=0}})}
      g.t--;if(g.cd>0)g.cd--;const o=players[g.o];
      if(g.own&&o&&(o.alive||o.bn)&&state=='play'&&!g.cd){                                   // (Tag Mode: an assist's turret keeps firing from the bench)
        const t=enemies(o).filter(t=>Math.abs(t.x-g.x)<380&&Math.abs(t.y-g.y)<110).sort((a,b)=>Math.abs(a.x-g.x)-Math.abs(b.x-g.x))[0];
        if(t){g.f=Math.sign(t.x-g.x)||g.f;g.cd=g.fast?16:36;
          const q={id:nid('_'),o:g.o,x:g.x+g.f*16,y:g.y-24,vx:g.f*9,vy:0,dmg:3,kx:3,ky:-2,big:0,chi:0,spl:0,life:50,own:1};
          projs.push(q);send({t:'p',q});snd('sw')}}
    }
    gad=gad.filter(g=>g.t>0&&g.y<H+100);
    if(state=='play'&&MAPS[mapId].lava)for(const p of players)if(isLoc(p)&&p.alive&&p.y>=lavaY()&&!p.lv&&!p.us){
      p.hp-=15;p.vy=-22;p.vx=0;p.stun=18;p.dash=0;p.atk=null;p.lv=45;impact(p,15,1,1);burst(p.x,lavaY(),'#fb923c',16)}
    if(state=='play'&&!SPORT&&MAPS[mapId].lz)for(const p of players)if(isLoc(p)&&p.alive&&!p.lv&&!p.us)for(const z of MAPS[mapId].lz)if(p.x>z.x&&p.x<z.x+z.w&&p.y>z.y-SD.lv-2&&p.y-70<z.y+z.h){   // custom-arena lava zones
      p.hp-=15;p.vy=-22;p.vx=0;p.stun=18;p.dash=0;p.atk=null;p.lv=45;impact(p,15,1,1);burst(p.x,z.y,'#fb923c',16);break}
    for(const q of projs){
      if(q.bmr){bmrTick(q);continue}                                                       // Boomerang Scythe: own flight path
      q.vy=(q.vy||0)+(q.g||0);q.x+=q.vx;q.y+=q.vy;q.life--;
      if(q.life>0){const wb=wallBetween(q.x-q.vx,q.y-q.vy,q.x,q.y);                        // SOLID WALLS stop projectiles (swept test: no tunnelling)
        const onTop=wb&&q.mol&&q.vy>0&&PL.some(s=>s.sd&&wb.x>s.x&&wb.x<s.x+s.w&&Math.abs(wb.y-s.y-2)<1);   // a flask landing ON a solid top still makes its fire patch (below)
        if(wb&&!onTop){q.x=wb.x-Math.sign(q.vx)*2;q.y=wb.y-Math.sign(q.vy)*2;q.life=0;wallSpark(q.x,q.y);  // stops just in front of the wall
          if(q.mol)burst(q.x,q.y,'#fb923c',8);                                               // a flask that hits a wall side shatters (no fire patch)
          if(!(q.spl&&q.own&&state=='play'))continue}}                                       // splash orbs still burst on THEIR side of the wall (below)
      if(LEVERS.length&&q.life>0&&q.own&&state=='play')for(const L of LEVERS)                // 🕹️ any projectile flips a ready lever
        if(L.cd<=0&&leverHit(L,q.x-6,q.x+6,q.y-4,q.y+4)){leverPull(L,q.vx);q.life=0;break}
      if(q.mol&&q.vy>0&&q.life>0){
        const si=PL.findIndex(s=>!s.gone&&q.x>s.x&&q.x<s.x+s.w&&q.y-q.vy<=s.y+1&&q.y>=s.y);
        if(si>=0){q.life=0;burst(q.x,PL[si].y-6,'#fb923c',10);
          if(q.own&&state=='play')plHit(si);                                                // 🧱 the flask's blast cracks a crumbly platform
          if(q.own&&state=='play'&&!PL[si].gone)addFire({id:nid('_'),o:q.o,x:q.x,y:PL[si].y,pi:si,w:q.pw||140,t:q.pt||180,cd:0,own:1},1)}}
      if(q.mol||!q.own||state!='play')continue;const o=players[q.o];if(!o)continue;
      if(mirrorHit(o,q.x-6,q.x+6,q.y-4,q.y+4,0)){q.life=0;continue}                          // arrows / orbs shatter Hall-of-Mirrors copies
      if(stageProps.length&&propShot(q)){q.life=0;if(!q.spl)continue}                        // 🛢️ barrels / pendulums stop projectiles and take the hit
      for(const t of enemies(o)){
        const dx=Math.abs(q.x-t.x),dy=q.y-(t.y-40);
        if(q.spl){
          if(q.life<=0||Math.hypot(dx,dy)<45){q.life=0;
            for(const u of enemies(o))if(Math.hypot(q.x-u.x,q.y-(u.y-40))<q.spl&&!wallBetween(q.x,q.y,u.x,u.y-40))dealHit(o,u,q.dmg,Math.sign(q.vx)*q.kx,q.ky,{pid:q.id,fx:[q.x,q.y,q.spl]});break}
        }else if(dx<(q.big?28:22)*(t.sz||1)&&q.y>t.y-90*(t.sz||1)&&q.y<t.y+8){q.life=0;dealHit(o,t,q.dmg,Math.sign(q.vx)*q.kx,q.ky,{pid:q.id,lt:q.lt,slow:q.fl?1:0,frz:q.frz?1:0});break}
      }}
    projs=projs.filter(q=>{if(q.life>0)return 1;if(q.spl){fx.push({x:q.x,y:q.y,r:q.spl,t:15});if(q.own&&state=='play'){plBlast(q.x,q.y,q.spl);propBlast(q.x,q.y,q.spl,q.dmg,q.o)}}return 0});   // splash orb blast
    if(state=='play'){
      phTick();if(!bossOn()){sdTick();if(!(GNT.on&&(GNT.mode=='run'||GNT.mode=='daily'&&PH.tw<0)))rrTick()}if(movesOn())habTick();const B=bz();
      for(const p of players)if(isLoc(p)&&p.alive&&(p.hp<=0||p.y>H+150||p.x<B[0]||p.x>B[1]||(p.y<B[2]&&!p.us))){
        if(SPORT)sportFall(p);
        else if(p.bos&&p.hp>0&&bossBack(p)){}
        else if(p.rx&&runBack(p)){}
        else if(p.rev>0&&rxRise(p)){}
        else if(solo||COOP.on&&COOP.mode=='train'){resp(p);num(p.x,p.y-100,'RESPAWN','#fff')}
        else if(CH.on)chFall(p);                                                            // 🏃 Chaser Tag: no KOs, just respawn
        else{phDeath(p);p.alive=false;p.us=null;send({t:'dead',id:p.id});burst(p.x,Math.min(p.y,H-20)-40,p.col,14);snd('ko');if(TG.on)tagKO(p);koDeath(p)}}   // Tag: the partner comes in first
      if(roster.on)rosterTick();                                 // Roster & Moves: reset the stage after each showcase
      if(story.on)storyCheck();                                  // story: stage clear when every foe is down, defeat when the hero falls
      else if(SPORT){}                                           // 🏆 sportTick() decides rounds
      else if(CH.on)chTick();                                    // 🏃 Chaser Tag: the clock decides the match, not KOs
      else if(auth()&&!solo&&!(COOP.on&&COOP.mode=='train')){
        const al=players.filter(p=>p.alive);
        if(new Set(al.map(unit)).size<=1){if(++endT>8){const w=al.length?unit(al[0]):-1;send({t:'rend',w});applyRend(w)}}else endT=0}
    }
    if(CH.on&&CH.done)CH.bt++;                                   // explosion animation clock (sim state: replays + rollback redraw it right)
    if(state=='ko'&&--kc<=0)endKo();
  }
  if(fr%2==0&&!NET.on&&!REP.on&&state!='over'&&(host?conns.some(Boolean):conn))for(const p of players)if(isLoc(p)&&p.alive)
    send({t:'s',id:p.id,n:rn,x:Math.round(p.x),y:Math.round(p.y),vx:p.vx,f:p.f,hp:p.hp,a:p.an,k:p.k,q:p.q,r:p.par,u:p.sh,w:p.sb>0?1:0,l:p.wl,i:p.dg,ul:Math.round(p.ult||0),sw:p.sw?p.sw.tid+1:0,lb:lmBits(p)});
}
