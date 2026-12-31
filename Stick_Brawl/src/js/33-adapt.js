/* ===================== 🧠 THE CPU LEARNS YOUR HABITS =====================
   Every human fighter carries p.hb: counters that rise when a habit shows and fade with a half-life of about 12 seconds. They are part of the simulation
   (snapshots, replays), start empty in every match and survive its rounds; an Arcade / Survival / Expedition run carries them from fight to fight.
   The CPU answers only habits it has really seen:   jumping in -> up attack   guarding -> throw   shooting -> perfect guard
   swinging nonstop -> perfect guard, punish a miss   air-dodging -> wait for the end.   Story Mode keeps its own hand-tuned opponents. */
const habNew=()=>({air:0,gd:0,pj:0,ml:0,dg:0,g:1});
const HAB_FADE=.99904,HAB_TXT={air:'jumps',gd:'guard',pj:'shots',ml:'swings',dg:'dodges'};
function habTick(){                                                           // step(), while playing
  for(const p of players){const H=p.hb;if(!H||!p.alive)continue;for(const k in HAB_TXT)H[k]*=HAB_FADE;
    const near=players.some(q=>q.ctrl=='ai'&&q.alive&&Math.abs(q.x-p.x)<330);
    if(near){if(H.g&&!p.g&&p.vy<0&&p.stun<=0)H.air++;if(p.gd&&fr%20==0)H.gd+=.35;if(p.dg==DODGE.frames)H.dg++}H.g=p.g?1:0}}
function habFire(p,k,d){if(p.hb){if(d.proj)p.hb.pj++;else if(!k)p.hb.ml++}}      // fire()
function aiRead(p,h){if(fr-(p.rdT||-999)>300){p.rdT=fr;num(p.x,p.y-125*(p.sz||1),'👁 Reads your '+HAB_TXT[h],'#c4b5fd')}}
function aiAdapt(p,K,A,t,ad,dy){                                              // aiInput(): a full answer (input) or null = think as usual
  const H=t.hb;if(!H||p.gm==null||story.on||p.stun>0||!p.g||p.aggr<1&&rnd()>p.aggr-.35)return null;const fw=Math.sign(t.x-p.x)||p.f;
  if(H.air>=2.5&&!t.g&&ad<100&&dy<-25&&dy>-170&&!p.cd1&&!(t.inv>0)&&rnd()<.22){aiRead(p,'air');K.u=K.a=1;A.pause=16;return K}
  if(H.gd>=1.2&&t.gd&&ad<120){if(ad>44){if(sup(p.x+fw*8,p.y,0)){if(fw>0)K.r=1;else K.l=1}return K}
    if(!p.cd1&&rnd()<.1){aiRead(p,'gd');K.dg=K.a=1;A.pause=20}return K}
  if(H.pj>=3&&!(p.gdc>0)&&projs.some(q=>q.o===t.id&&!q.mol&&Math.sign(q.vx)==Math.sign(p.x-q.x)&&Math.abs(q.x-p.x)<Math.abs(q.vx)*5+24&&Math.abs(q.y-(p.y-45))<60)&&rnd()<.3){aiRead(p,'pj');A.gd=8;K.dg=1;return K}
  if(H.ml>=6&&t.g&&t.stun<=0&&t.cd1>0&&t.cd1<=3&&ad<130&&!(p.gdc>0)&&rnd()<.16){aiRead(p,'ml');A.gd=7;K.dg=1;return K}                // it knows your rhythm: guard up right before the next swing
  if(H.ml>=5&&t.g&&!t.atk&&t.cd1>2&&t.an<9&&ad<p.c.spd*8+70&&!p.cd1&&!p.c.atk.proj&&rnd()<.25){if(ad<(p.c.atk.off||30)+(p.c.atk.w||60)/2+10){aiRead(p,'ml');K.a=1;A.pause=8;return K}
    if(sup(p.x+fw*10,p.y,0)){if(fw>0)K.r=1;else K.l=1}return K}
  if(H.dg>=2&&(t.dg>0||t.inv>0)&&ad<220){A.pause=Math.max(A.pause|0,4);aiRead(p,'dg');return K}
  return null}
