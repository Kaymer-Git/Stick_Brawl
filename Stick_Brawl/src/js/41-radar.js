/* ===== OFF-SCREEN RADAR: a magnifying bubble on the screen edge for every living fighter the camera has lost =====
   Presentation only: reads the drawn position (p.A) and the camera, writes nothing. Called from draw1() in screen space, under the HUD. */
const RDR={m:48,top:138,r:38,px:64};                                                  // edge margin (more at the top: the HUD panels are there), bubble radius, world px per metre
function drawOffScreenRadar(){
  if(SPLIT||roster.on||slowT>0||MF&&MF.t<.6||state!='count'&&state!='play'&&state!='ko')return;   // split screen has two cameras; a finish zoom leaves the others out on purpose
  const put=[];
  for(const p of players){if(!p.alive||p.cutHide||p.ctrl=='gh')continue;
    const A=anim(p),sx=(A.rx-CAM.x)*CAM.z+W/2,sy=(A.ry-40-CAM.y)*CAM.z+H/2;if(!(sx< -10||sx>W+10||sy< -10||sy>H+10))continue;
    let x=pCl(sx,RDR.m,W-RDR.m),y=pCl(sy,RDR.top,H-RDR.m);const side=sx< -10||sx>W+10;
    for(let k=0;k<4;k++){const o=put.find(q=>Math.hypot(q[0]-x,q[1]-y)<RDR.r*2+30);if(!o)break;if(side)y=o[1]+(o[1]>H/2?-1:1)*(RDR.r*2+32);else x=o[0]+(o[0]>W/2?-1:1)*(RDR.r*2+32)}   // two in the same corner: next to each other
    put.push([x,y]);
    const a=Math.atan2(sy-y,sx-x),d=Math.hypot(sx-x,sy-y),r=RDR.r,hurt=p.stun>0,col=hurt?(noFlash()||fr%16<8?'#ef4444':'#fff'):p.col,v=y>H/2?-1:1;   // v = the side for pips and label (towards the middle)
    ctx.save();ctx.translate(x,y);
    ctx.save();ctx.rotate(a);ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(r+9,0);ctx.lineTo(r-3,-11);ctx.lineTo(r-3,11);ctx.closePath();ctx.fill();ctx.restore();
    ctx.save();ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.fillStyle='#0b1028';ctx.fill();ctx.clip();ctx.drawImage(artSprite(artOf(p),p.col,p.pi,'bust',null,p.c&&p.c.head),-r,-r,r*2,r*2);ctx.restore();
    ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.strokeStyle=col;ctx.lineWidth=4;ctx.stroke();
    const n=Math.max(0,(p.c.jumps||1)-1);for(let i=0;i<n;i++){ctx.beginPath();ctx.arc((i-(n-1)/2)*13,v*(r+12),4,0,7);ctx.fillStyle=i<p.jl?'#fff':'#0b1028';ctx.fill();ctx.strokeStyle='#e2e8f0';ctx.lineWidth=1.5;ctx.stroke()}   // air jumps left
    ctx.font='bold 14px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=4;ctx.strokeStyle='#000b';ctx.fillStyle='#fff';const s=Math.round(d/(RDR.px*CAM.z))+'m',ly=v*(r+(n?28:14));ctx.strokeText(s,0,ly);ctx.fillText(s,0,ly);
    ctx.restore()}}
