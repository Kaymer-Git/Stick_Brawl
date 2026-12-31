/* ===================== TEXT LAYOUT: nothing on screen covers a text =====================
   Render-only. tagLayout(): fighters close together get their name plates stacked, the lower player number keeps its place; A.tl = the lift of a plate in px, eased.
   hintDraw(): the controls line at the bottom breaks into several lines next to the training toolbar, whatever the size of the window. */
const tagText=(p,mine)=>p.name+' '+p.c.n+(mine?'  ▼ YOU':'')+(p.pi?' ✦':''),tagStreak=p=>phOn()&&PH.sn>=2&&unit(p)===PH.su;
const tagY=(p,A)=>A.ry-122*(p.sz||1)-(p.carry?46:0);                           // top of the health bar over a fighter
function tagLayout(){                                                         // draw1(), before the fighters are drawn
  if(SPORT)return;const put=[];
  for(const p of players){const A=anim(p);if(!p.alive||p.cutHide){A.tl=0;continue}
    const s=tagText(p,p===me);if(A.tls!==s){ctx.save();ctx.font='12px system-ui';A.tlw=ctx.measureText(s).width;A.tls=s;ctx.restore()}
    const st=tagStreak(p),x=A.rx,w=Math.max(A.tlw,66+((p.sz||1)-1)*40,st?150:0,p.wp?110:0)/2+3,y=tagY(p,A),up=18+(st?16:0)+(p.wp?18:0);let l=0;   // plate = y-l-up .. y-l+17
    for(let k=0;k<put.length;k++)for(const q of put)if(Math.abs(q.x-x)<q.w+w&&y-l-up<q.b&&y-l+17>q.t)l=y+17-q.t+2;                        // covers a plate: go above it
    put.push({x,w,t:y-l-up,b:y-l+17});A.tl=A.tl==null?l:damp(A.tl,l,16,DT);if(Math.abs(A.tl-l)<.3)A.tl=l}}
const HNT={t:-1e9,w:0};
function hintRoom(){                                                         // free width for the line at the bottom left, in canvas px
  const t=performance.now();if(t-HNT.t<400)return HNT.w;HNT.t=t;HNT.w=W-28;
  const c=cv.getBoundingClientRect();if(c.width)for(const id of['tbar','tlab']){const e=$(id);if(e.style.display=='none')continue;const b=e.getBoundingClientRect();
    if(b.width&&b.bottom>c.bottom-c.height*.2)HNT.w=Math.min(HNT.w,(b.left-c.left)*W/c.width-28)}
  return HNT.w=Math.max(200,HNT.w)}
function hintLines(s,w){const L=[];for(const q of s.split(' · ')){const a=L.length?L[L.length-1]+' · '+q:q;if(L.length&&ctx.measureText(a).width<=w)L[L.length-1]=a;else L.push(q)}return L}
function hintDraw(s){if(!s)return;const L=hintLines(s,hintRoom());L.forEach((q,i)=>ctx.fillText(q,14,H-12-(L.length-1-i)*17))}
