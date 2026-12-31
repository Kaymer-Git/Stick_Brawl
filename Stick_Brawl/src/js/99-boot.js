ARTOK=1;buildCats();updPI();menuBest();                                                       // portraits can be drawn from here on
/* No error may stop the game: the next frame is requested first, and every part of a frame runs in guard(). An error is logged (each message once) and
   costs that part of one frame. fix() puts the part back into a clean state. */
const GUARD_ERR=new Set();
function guard(f,fix){try{f();return true}catch(e){const k=String(e&&e.message||e);if(GUARD_ERR.size<50&&!GUARD_ERR.has(k)){GUARD_ERR.add(k);console.error(e)}if(fix)try{fix()}catch(x){}return false}}
const simFix=()=>{acc=0},                                                                      // do not fast-forward afterwards
  drawFix=()=>{if(ctx.reset)ctx.reset();else ctx.setTransform(1,0,0,1,0,0)};                   // drop the save() levels, alpha and clip the broken draw left behind
(function loop(now){
  requestAnimationFrame(loop);
  const ms=Math.max(0,Math.min(now-last,100));last=now;gfxTick(ms);guard(touchTick);                       // >= 0: a rAF stamp can precede the last performance.now() (negative DT would make damp() overshoot)
  if(POV.isOpen()){guard(bgmTick);guard(()=>POV.frame(now));return}                            // 🥊 First-Person Duel: own loop, own state
  if(TROPHY.isOpen()){guard(bgmTick);guard(()=>TROPHY.frame(now));return}                      // 🔍 3D viewer: the game is frozen behind it
  guard(()=>runSim(ms),simFix);guard(tutTick);guard(progTick);guard(emoTick);guard(bgmTick);if(state=='menu')PH.sig='';   // main menu = the rivalry session ends; bgmTick = music sequencer (look-ahead, see BGM)
  if($('menu').classList.contains('on'))guard(()=>drawBg(now));
  guard(draw,drawFix);guard(()=>artDolls(now));
})(last);
