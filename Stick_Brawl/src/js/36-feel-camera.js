/* ================= ANIMATION / GAME FEEL =================
   The simulation stays a fixed 60 Hz (deterministic, same on both clients). Everything below is RENDER-ONLY:
   - positions are interpolated between the last two sim steps (alpha) => smooth at any refresh rate
   - animation uses real delta-time (DT) and exponential smoothing / a spring => frame-rate independent
   - animation states: idle | run | jump | attack | hurt (derived from sim data, so it also works for the remote player) */
let alpha=0,DT=1/60,RT=1/60,dbg=0;                     // alpha = progress to the next sim step (0..1), DT = frame time in seconds
addEventListener('keydown',e=>{if(e.key=='`')dbg^=1});   // ` toggles the animation-state debug labels
const lerp=(a,b,t)=>a+(b-a)*t,damp=(a,b,r,dt)=>a+(b-a)*(1-Math.exp(-r*dt));   // damp(): frame-rate independent smoothing
/* ================= NEW: AIR DODGE / WALL JUMP / DEBUG BOXES / CAMERA ================= */
const SKID={th:.6,fric:.66,pivot:.5,max:10};          // skid: starts at >= 60% run speed, vx x .66 per frame (~6 frames), pivots below .5 px/frame (or after 10)
const FEEL={buf:4,coyote:5,koFreeze:4,skidWin:.22};   // input buffer (frames), coyote time (frames), KO hit-stop (frames), skid: max seconds between opposite runs
const MOVE={accel:.38,fric:.3,ice:.07,air:.4,   // ground acceleration / release friction / ice / air control (share of the speed gap closed per step)
  shortHop:.55,hopV:-4,                          // releasing jump while vy < hopV multiplies vy by shortHop
  ffApex:-2,ffKick:5,ffGrav:1.5,ffMax:21,       // fast-fall: allowed once vy > ffApex (apex / falling), starts at >= ffKick, gravity x ffGrav, terminal speed ffMax (normal 17)
  legR:34,armR:28,atkR:70};                     // IK endpoint smoothing rates (1/s) for legs, arms, and the attacking hand / kick
let koFx=null,koFlash=0;                               // round-ending KO: expanding shockwave ring (world space) + white screen flash (real time)
function koDeath(p){ // call when a fighter is knocked out; only the KO that decides the round / match gets the dramatic freeze
  if(solo||new Set(players.filter(q=>q.alive).map(unit)).size>1)return;
  hs=Math.max(hs,FEEL.koFreeze);koFlash=1;shake=Math.max(shake,14);
  koFx={x:Math.max(MX()[0]-60,Math.min(MX()[1]+60,p.x)),y:Math.max(-420,Math.min(H-30,p.y-40)),t:0};
  // CLUTCH MATCH-POINT FINISHER: this KO ends the round AND gives the survivor its deciding win
  if(story.on||roster.on)return;const al=players.find(q=>q.alive),w=al?unit(al):-1;if(w<0||(wins[w]||0)+1<winNeed())return;
  hs=Math.max(hs,8);koFlash=0;shake=Math.max(shake,22);const rc=p.lha!=null&&fr-(p.lhf||0)<=300;
  const ix=Math.max(MX()[0]-40,Math.min(MX()[1]+40,rc?p.lhx:p.x)),iy=Math.max(-420,Math.min(H-40,rc?p.lhy:p.y-40));
  climax(ix,iy,p.lha,p.id,2.2);snd('thud')}                                                  // biggest zoom for the match-deciding KO
