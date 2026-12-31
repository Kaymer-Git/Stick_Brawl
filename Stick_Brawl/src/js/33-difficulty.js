/* ===================== CPU DIFFICULTY (Easy / Normal / Hard) =====================
   Chosen on the fighter select screen (SET.cpu, remembered) for Arcade, Survival, Expedition and the CPU fighters of a Local Party.
   It travels as `df` in a fighter's line-up entry, so rematches keep it, and replays store it as `d` (none = Normal: older replays play exactly as before).
   ag = how fast it thinks and attacks, dm = its damage, rc = how often it defends (multiplies the chance, which falls as ag rises), hp = health of Arcade / Survival / Expedition rivals.
   Online co-op, Story, Sports and Training keep their own strength. */
const DF=[{n:'Easy',ag:.4,dm:.6,rc:.8,hp:.85},{n:'Normal'},{n:'Hard',ag:1.8,dm:1.25,rc:2.4,hp:1.15}];
const okDf=d=>d===0||d===2?d:1,dfOf=d=>okDf(d)==1?{}:{df:d};                       // dfOf(): spread into a line-up entry
function dfPut(p,d){const D=DF[okDf(d)];if(!D.ag)return;p.aggr=(p.aggr||1)*D.ag;p.dmgx=(p.dmgx||1)*D.dm;p.rct=D.rc}   // spawn()
const dfFoe=(F,d)=>okDf(d)==1?F:{...F,hp:Math.max(1,Math.round(F.hp*DF[d].hp)),df:d};
const dfTag=d=>okDf(d)==1?'':'  ·  '+DF[d].n.toUpperCase(),dfKey=(m,d)=>okDf(d)==1?m:m+'_'+DF[d].n.toLowerCase();    // best scores are kept per difficulty
const dfOn=()=>state=='sel'&&!solo&&!story.on&&(!!GNT.sel||localMode&&!sportMode&&!sportCpu&&localN>2);                 // with 2 local players there is no CPU
function dfPaint(){const b=$('dfb');b.style.display=dfOn()?'':'none';b.textContent='CPU: '+DF[okDf(SET.cpu)].n}
$('dfb').onclick=()=>{if(!dfOn())return;SET.cpu=(okDf(SET.cpu)+1)%3;saveSettings();dfPaint();if(GNT.sel)gntSelText()};
