/* ===================== ⚖ BALANCE: every number that was retuned, with its old value =====================
   BAL: 'path': [old, new]. The path starts at a fighter (C), at 'mv' (MV, a directional move) or at 'un' (UN, damage of the ultimates).
   setBal() writes one of the two columns into those tables. startList() calls it, so a replay recorded before a change (header mv < 2) is played
   with the numbers it was recorded with, and so is the CPU (balV). To tune: edit the second column, never the tables themselves. */
const UN={clone:7,cross:14,meteor:22,quake:12,waltz:5,waltzEnd:12,rush:4,fist:16,pile:30,hellwave:8,dive:24,hole:20,holePull:2.1,markBase:16,markRed:3,laser:4,dragon:20,rain:3,mirrorRun:0,mirrorHit:0,swapStun:12,cut:26,ball:11};
const BAL={
 'un.pile':[30,21],'un.rush':[4,3],'un.fist':[16,10],
 'un.waltz':[5,3],'un.waltzEnd':[12,8],'duelist.hp':[95,90],'duelist.atk.cd':[30,32],
 'grappler.hp':[140,134],'brawler.hp':[120,110],'engineer.atk.dmg':[9,8],'engineer.hp':[115,102],'ranger.hp':[100,90],
 'ninja.hp':[70,80],
 'ninja.atk.whiff':[14,10],
 'un.clone':[7,10],'un.cross':[14,18],
 'mage.hp':[80,94],'un.holePull':[2.1,6],
 'un.hole':[20,24],'reaper.hp':[75,96],'reaper.sp.dash':[22,18],'reaper.sp.dmg':[10,13],'un.markBase':[16,24],'un.markRed':[3,2],'reaper.atk.dmg':[7,8],
 'pyro.hp':[100,115],
 'pyro.atk.dmg':[3,4],
 'pyro.sp.cd':[240,190],
 'pyro.atk.cd':[16,13],
 'pyro.spd':[4.4,5],
 'pyro.atk.rg':[170,200],
 'pyro.atk.life':[18,21],'un.hellwave':[8,16],
 'shadow.hp':[85,106],'mv.shadow.su.dmg':[7,10],'mv.shadow.su.cd':[210,180],
 'shadow.atk.dmg':[6,8],
 'shadow.atk.w':[64,88],
 'shadow.atk.off':[30,38],
 'shadow.spd':[5.6,5.9],'un.swapStun':[12,20],'un.mirrorRun':[0,240],'un.mirrorHit':[0,3]};
let balV=2;
function setBal(v,boot){balV=v;const i=v>=2?1:0;
  const put=mv=>{for(const k in BAL){const q=k.split('.');if((q[0]=='mv')!=mv)continue;let o=q[0]=='mv'?MV:q[0]=='un'?UN:C;if(q[0]=='mv'||q[0]=='un')q.shift();const l=q.pop();for(const s of q)o=o[s];o[l]=BAL[k][i]}};
  put(false);for(const k in MV_SP)Object.assign(MV[k],mvBasic(C[k].atk));put(true);                     // the basic variants follow the basic attack
  if(!boot&&CFG&&C.custom)C.custom=makeCustom(CFG)}                                                      // the Workshop fighter borrows attacks
setBal(2,1);
