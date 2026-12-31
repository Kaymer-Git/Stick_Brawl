/* ===================== GRAPHICS QUALITY (Settings: Auto / High / Low) + CHEAP GLOWS =====================
   Render-only. A canvas blur is recalculated every time it is drawn and its price grows with the area, so:
   glowSpr() paints a glowing shape once and reuses the picture; glowStroke() replaces the blur of big rings and lines with a few soft, wide strokes.
   Low: no glows on the battle canvas and no match-point colour split. Auto starts on High and drops to Low for this visit when fights keep missing frames. */
const GFX={low:0,auto:0,n:0,slow:0};
{const D=Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype,'shadowBlur');                              // battle canvas only: portraits, menus, the duel and the 3D viewer keep their look
  if(D&&D.set)Object.defineProperty(ctx,'shadowBlur',{configurable:true,get(){return D.get.call(ctx)},set(v){D.set.call(ctx,GFX.low?0:v)}})}
function gfxSet(){GFX.low=SET.gfx=='low'||SET.gfx=='auto'&&GFX.auto?1:0;GFX.n=GFX.slow=0}                                // Settings changed
function gfxTick(ms){                                                        // main loop, ms = real time since the last frame
  if(SET.gfx!='auto'||GFX.low||state!='play'||ms>=100){if(state!='play')GFX.n=GFX.slow=0;return}                      // 100+ = the tab was away or a one-off hitch
  if(ms>24)GFX.slow++;if(++GFX.n<180)return;                                 // every 180 frames of a fight: over a third of them late?
  if(GFX.slow>60){GFX.auto=1;gfxSet()}else GFX.n=GFX.slow=0}
const GSPR=new Map();
function glowSpr(c,key,w,h,paint){                                           // draws the w x h picture `key`, centred on 0,0. paint(g) runs once, at 2x: blurs ignore the scale, so it gives them doubled
  key+=GFX.low?'|low':'';let q=GSPR.get(key);
  if(!q){if(GSPR.size>150)GSPR.clear();q=document.createElement('canvas');q.width=Math.ceil(w*2);q.height=Math.ceil(h*2);const g=q.getContext('2d');g.scale(2,2);g.translate(w/2,h/2);paint(g,GFX.low?0:2);GSPR.set(key,q)}
  c.drawImage(q,-w/2,-h/2,w,h)}
function glowStroke(c,col,blur){                                             // strokes the current path softly in `col`: call right before the real stroke()
  if(GFX.low)return;const lw=c.lineWidth,st=c.strokeStyle,al=c.globalAlpha,k=al*Math.min(1,lw/(blur*1.25));c.strokeStyle=col;
  for(const[w,a]of[[2,.14],[1.6,.18],[1.2,.2],[.8,.22],[.4,.22]]){c.lineWidth=lw+blur*w;c.globalAlpha=a*k;c.stroke()}
  c.lineWidth=lw;c.strokeStyle=st;c.globalAlpha=al}
