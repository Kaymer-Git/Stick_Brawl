/* ===================== 🔍 TROPHY ROOM: software-3D fighter showcase (#trophy / #tcv) =====================
   Isolated viewer: while it is open the main loop runs TROPHY.frame() INSTEAD of runSim() + draw(), so no tick, netcode or combat code runs, and
   nothing here writes a simulation variable. It only reads the class object (colour, gear, head, stats), LIMB (bone lengths), DOODLE and, once
   on opening from the roster, the live fighter's RIG pose.
   SPACE: rig px around the neutral pelvis (0,0,0): x = the way the fighter faces, y = down (soles at +32), z = depth (- = near / lead side).
   PIPELINE: rig point -> world (x FACE, x MODEL) -> yaw about Y -> pitch about X -> perspective -> canvas. Larger z2 = farther from the camera.
   MODEL + VIEW only decide how big the ~100 px tall fighter appears; the rotation and perspective formulas are the plain textbook ones. */
const TROPHY=(()=>{
const FACE=-1,MODEL=2.6,VIEW=2.7,GY=32,CX=W/2,CY=392,TAU=Math.PI*2;              // FACE -1: at the default yaw the fighter looks toward the camera
const cam={yaw:.4,pitch:.2,distance:450,fov:500},LIM={p0:-.4,p1:.8,d0:250,d1:800},SPIN=.005,REST=1.2,TWEEN=.25;
const cl=(v,a,b)=>v<a?a:v>b?b:v,ez3=t=>t*t*(3-2*t);
let on=0,ret='menu',K=null,F=null,last=0,t=0,idle=0,drag=null,cur=null,from=null,to=null,tw=1,poseId='guard',c=null,cy=1,sy=0,cp=1,sp=0,motes=null;

/* ---------- projection ---------- */
function camSet(){cy=Math.cos(cam.yaw);sy=Math.sin(cam.yaw);cp=Math.cos(cam.pitch);sp=Math.sin(cam.pitch)}
function project(x,y,z){                                                          // world vertex -> {x,y: canvas, k: scale, z: camera depth, vx,vy: camera space}
  const x1=x*cy-z*sy,z1=x*sy+z*cy,y2=y*cp-z1*sp,z2=y*sp+z1*cp,k=cam.fov/Math.max(60,cam.fov+z2+cam.distance);
  return{x:x1*k*VIEW+CX,y:y2*k*VIEW+CY,k,z:z2,vx:x1,vy:y2}}
const P=(x,y,z)=>project(x*FACE*MODEL,y*MODEL,z*MODEL),pr=(r,q)=>r*MODEL*VIEW*q.k;  // rig point -> screen; projected radius = r x scale
const area=q=>{let a=0;for(let i=0;i<q.length;i++){const u=q[i],v=q[(i+1)%q.length];a+=u.x*v.y-v.x*u.y}return a};

const trace=(q,open)=>{c.beginPath();q.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));if(!open)c.closePath()};
const view=()=>M3.setView({R:M3.euler(cam.yaw,cam.pitch,0),T:[0,0,cam.fov+cam.distance],F:cam.fov*VIEW,cx:CX,cy:CY,near:40,U:MODEL,floor:GY*MODEL,rimCol:mix(K.col,'#ffffff',.35),W:(x,y,z)=>[x*FACE*MODEL,y*MODEL,z*MODEL]});   // same camera as project(), as an M3 view

/* ---------- poses: hand / foot targets, solved with the game's own bone lengths -> 17 joints with real depth ---------- */
const J={pel:0,mid:1,chest:2,neck:3,head:4,s0:5,e0:6,a0:7,s1:8,e1:9,a1:10,h0:11,k0:12,f0:13,h1:14,k1:15,f1:16},ZS=14,ZH=10,ZW=-16,IK3=[0,0,0,0];
// p pelvis, c chest, h head, a0 / a1 lead / rear hand, f0 / f1 ankles; ex = [head tip, foot pitch 0, 1, blade angle, shaft tilt, bow pull]
const DEF={
  guard:{p:[0,2],c:[2,-16],h:[5,-35],a0:[17,-28],a1:[11,-27],f0:[10,30.4],f1:[-10,30.4],ex:[0,0,.12,-.62,.06,2],hold:{a0:[19,-16]}},
  wind:{p:[-4,5],c:[-9,-12],h:[-6,-31],a0:[-25,-20],a1:[11,-24],f0:[15,30.4],f1:[-15,30.4],ex:[-.06,-.1,.3,-2.05,-.5,2],hold:{a0:[-21,-26]},ranger:{a0:[26,-17],a1:[-12,-17],ex:[0,-.1,.3,-.1,0,30]}},
  win:{p:[0,0],c:[-1,-18],h:[-1,-37],a0:[7,-54],a1:[-3,-3],f0:[8,30.4],f1:[-8,30.4],ex:[-.2,0,0,-1.45,0,2],hold:{a0:[17,-14],a1:[5,-54]}},
  jump:{p:[0,-22],c:[5,-39],h:[10,-57],a0:[27,-50],a1:[-22,-47],f0:[10,1],f1:[-9,4],ex:[.06,.45,.75,-.42,.3,2]}};
function build(id){const D=DEF[id],V=id=='wind'&&K.wk=='bow'?D.ranger:K.hold?D.hold:null,g=k=>V&&V[k]||D[k],j=[],A=K.art,Q=A.P;
  let p,ch,h,a2,f2,ko=0,ex=g('ex').concat(0);const p0=g('p'),c0=g('c'),h0=g('h'),n=(a,b,l)=>{const x=b[0]-a[0],y=b[1]-a[1],d=Math.hypot(x,y)||1;return[a[0]+x/d*l,a[1]+y/d*l]};
  if(id=='guard'){const S=stanceEval(A,.6);p=[S.px,GY+4+S.cr-Q.hip];ch=[p[0]+Q.T*Math.sin(S.lean),p[1]-Q.T*Math.cos(S.lean)];h=[ch[0]+Q.nk*.6*Math.sin(S.lean),ch[1]-Q.nk*Math.sqrt(1-.36*Math.sin(S.lean)**2)];ko=S.ko;   // the fighter's signature stance
    a2=[0,1].map(i=>[ch[0]+S.h[i][0],ch[1]+S.h[i][1]]);f2=[0,1].map(i=>[S.f[i][0],30.4+S.f[i][1]]);ex=[S.tip,S.f[0][2],S.f[1][2],S.wa,K.wk=='bow'?S.wa:0,2,S.gr]}
  else{p=[p0[0],p0[1]+32-Q.hip];ch=n([0,0],[c0[0]-p0[0],c0[1]-p0[1]],Q.T);ch=[p[0]+ch[0],p[1]+ch[1]];h=n([0,0],[h0[0]-c0[0],h0[1]-c0[1]],Q.nk);h=[ch[0]+h[0],ch[1]+h[1]];a2=[0,1].map(i=>{const a=g('a'+i);return[a[0]+ch[0]-c0[0],a[1]+ch[1]-c0[1]]});f2=[g('f0'),g('f1')];if(K.wk=='hammer'&&id=='win')ex[3]=-1.2}
  const set=(n,x,y,z)=>j[J[n]]=[x,y,z];
  set('pel',p[0],p[1],0);set('chest',ch[0],ch[1],0);set('mid',(p[0]+ch[0])/2+1.6,(p[1]+ch[1])/2,0);set('neck',lerp(ch[0],h[0],.34),lerp(ch[1],h[1],.34),0);set('head',h[0],h[1],0);
  const zs=FIG3.shZ(Q),zh=FIG3.hipZ(Q);for(let i=0;i<2;i++){const s=i?1:-1,a=a2[i],f=f2[i],sx=ch[0]+(i?-1.5:1.5),sy=ch[1]+(i?1:0),hx=p[0]+(i?-1:1);
    ik2(IK3,sx,sy,a[0],a[1],Q.up,Q.fo,LIMB.elbowBend);set('s'+i,sx,sy,s*zs);set('e'+i,IK3[0],IK3[1],s*zs);set('a'+i,IK3[2],IK3[3],i?K.wk=='hammer'&&id=='guard'?-13:K.wk?11:8:K.hold||K.wk?ZW:-8);
    legIK(IK3,hx,p[1],f[0],f[1],Q.th,Q.sh,1);set('h'+i,hx,p[1],s*zh);set('k'+i,IK3[0],IK3[1],s*zh);set('f'+i,IK3[2],IK3[3],s*zh);FIG3.kneeTurn(j[J['h'+i]],j[J['k'+i]],j[J['f'+i]],s,.14+.42*ko)}
  const fi=id=='guard'?K.art.stance.fist:id=='win'?[.2,1]:[1,1];return{j,ex,op:[0,1].map(i=>i||!K.wk||K.wk=='dagger'||K.wk=='staff'?1-Math.min(1,fi[i]*1.4):0)}}
const rig=(k,id)=>{const K0=K;K=k;try{return build(id)}finally{K=K0}};                // the same solved pose for another fighter (badges)
function livePose(p){                                                            // the roster fighter's pose on screen right now: redraw it with DT = 0 and read RIG
  const d=DT,B=build('guard');try{DT=0;drawP(p,false)}catch(e){return null}finally{DT=d}
  const R=RIG,A=p.A,f=R.f,y0=A.ry-32,x0=R.px,set=(n,x,y)=>{const q=B.j[J[n]];q[0]=(x-x0)*f;q[1]=y-y0};
  set('pel',R.px,R.py);set('mid',R.mx,R.my);set('chest',R.cx,R.cy);set('neck',R.nx,R.ny);set('head',R.hx,R.hy);
  for(let i=0;i<2;i++){const a=R.arm[i],l=R.leg[i];if(a.on&&!a.stump){set('s'+i,a.rx,a.ry);set('e'+i,a.jx,a.jy);set('a'+i,a.ex,a.ey)}if(l.on&&!l.stump){set('h'+i,l.rx,l.ry);set('k'+i,l.jx,l.jy);set('f'+i,l.ex,l.ey)}}
  return B.j.every(q=>q.every(isFinite))?B:null}
const blend=(a,b,q)=>({j:a.j.map((v,i)=>[lerp(v[0],b.j[i][0],q),lerp(v[1],b.j[i][1],q),lerp(v[2],b.j[i][2],q)]),ex:a.ex.map((v,i)=>lerp(v,b.ex[i],q)),op:[0,1].map(i=>lerp(a.op[i],b.op[i],q))});
function setPose(id){if(!DEF[id]||!K)return;from=cur;to=build(id);tw=0;poseId=id;document.querySelectorAll('#trp [data-p]').forEach(b=>{const s=b.dataset.p==id;b.classList.toggle('on',s);b.setAttribute('aria-pressed',s)})}

/* ---------- pedestal, shadow, backdrop ---------- */
const poly=(n,r,y,o)=>Array.from({length:n},(_,i)=>{const a=(i+(o||0))/n*TAU;return P(Math.cos(a)*r,y,Math.sin(a)*r)});
function tier(r,y0,y1,a,b,edge){const T=poly(8,r,y0,.5),B=poly(8,r,y1,.5),up=area(T)*FACE<0;                                      // octagonal slab: culled side quads, then the top (or the underside)
  const lid=Q=>{let x=0,y=0;for(const q of Q){x+=q.x/8;y+=q.y/8}const g=c.createRadialGradient(x,y,10,x,y,pr(r,Q[0]));g.addColorStop(0,'#46507a');g.addColorStop(1,a);c.fillStyle=g;trace(Q);c.fill()};
  for(let i=0;i<8;i++){const k=(i+1)%8,q=[T[i],T[k],B[k],B[i]];if(area(q)*FACE<0)continue;const m=(i+1)/8*TAU,o=P(0,0,0),n=P(Math.cos(m),0,Math.sin(m)),L=cl(.5+.5*((n.vx-o.vx)*-.75+(n.z-o.z)*-.65)/MODEL,0,1),g=c.createLinearGradient(0,T[i].y,0,B[i].y);
    g.addColorStop(0,mix(b,'#c3ccf5',L*.5));g.addColorStop(1,mix('#080a18',b,.3+L*.4));c.fillStyle=g;trace(q);c.fill();c.strokeStyle='rgba(200,212,255,.18)';c.lineWidth=1;c.stroke()}
  if(up){lid(T);c.strokeStyle=edge;c.lineWidth=2;trace(T);c.stroke()}else if(area(B)*FACE>0){c.fillStyle='#0a0d1e';trace(B);c.fill()}return up}
function pedestal(p){const col=K.col;tier(60,GY+13,GY+20,'#1b2140','#262e55','rgba(160,176,240,.35)');const up=tier(49,GY,GY+13,'#232a4d','#39436f',col);
  if(!up)return;c.save();c.lineCap='round';                                                                                      // everything on the top face is flat in the world, so it turns with the turntable
  for(const[r,n,gap,w,al]of[[43,8,.16,3,.95],[33,3,.5,2.2,.8],[22,48,0,1.6,.55]]){c.strokeStyle=c.shadowColor=col;c.shadowBlur=14;c.lineWidth=w;c.globalAlpha=al;c.beginPath();
    for(let i=0;i<n;i++)for(let k=0;k<=8;k++){const a=(i+k/8*(1-gap))/n*TAU,q=P(Math.cos(a)*r,GY,Math.sin(a)*r);k?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y)}c.stroke()}
  c.restore()}
function backdrop(){const g=c.createRadialGradient(CX,CY-60,30,CX,CY-20,760);g.addColorStop(0,mix(K.col,'#141a3a',.74));g.addColorStop(.42,'#0f1430');g.addColorStop(1,'#04050d');c.fillStyle=g;c.fillRect(0,0,W,H);
  c.save();c.lineCap='round';for(let i=0;i<14;i++){const a=i/14*TAU,x=Math.cos(a)*215,z=Math.sin(a)*215,u=P(x,-105,z),v=P(x,GY+14,z);if(u.z<90)continue;const k=cl((u.z-90)/380,0,1);              // ring of neon pillars: only the far half, for parallax
    c.globalAlpha=k*.16;c.strokeStyle=i%2?K.col:'#7c8cff';c.lineWidth=pr(5,u);c.beginPath();c.moveTo(u.x,u.y);c.lineTo(v.x,v.y);c.stroke();c.globalAlpha=k*.5;c.lineWidth=pr(.8,u);c.stroke()}
  c.globalAlpha=1;const f=c.createLinearGradient(0,0,0,CY+120);f.addColorStop(0,'rgba(220,230,255,.13)');f.addColorStop(1,'rgba(220,230,255,0)');c.fillStyle=f;c.beginPath();c.moveTo(CX-60,0);c.lineTo(CX+60,0);c.lineTo(CX+270,CY+120);c.lineTo(CX-270,CY+120);c.fill();c.restore()}
function embers(dt,front){if(!motes)motes=Array.from({length:54},()=>({x:(Math.random()-.5)*230,y:60-Math.random()*190,z:(Math.random()-.5)*230,v:6+Math.random()*13,r:.35+Math.random()*.75,p:Math.random()*7}));
  c.save();c.globalCompositeOperation='lighter';for(const m of motes){if(dt){m.y-=m.v*dt;m.x+=Math.sin(t*.8+m.p)*3*dt;if(m.y<-130){m.y=60;m.x=(Math.random()-.5)*230;m.z=(Math.random()-.5)*230}}
    const q=P(m.x,m.y,m.z);if((q.z<0)!=front)continue;const r=pr(m.r,q);c.globalAlpha=cl((60-m.y)/25,0,1)*cl((m.y+130)/50,0,1)*(.45+.35*Math.sin(t*2+m.p));c.fillStyle=m.p<2?'#ffd9a0':K.col;c.beginPath();c.arc(q.x,q.y,r*2.6,0,TAU);c.globalAlpha*=.3;c.fill();c.globalAlpha*=3.3;c.beginPath();c.arc(q.x,q.y,r,0,TAU);c.fill()}c.restore()}

/* ---------- frame ---------- */
function render(dt){const cvs=$('tcv'),k=cl((cvs.clientWidth||W)*(window.devicePixelRatio||1)/W,.5,2),w=Math.round(W*k),h=Math.round(H*k);if(cvs.width!=w||cvs.height!=h){cvs.width=w;cvs.height=h}
  c=cvs.getContext('2d');c.setTransform(k,0,0,k,0,0);c.globalAlpha=1;camSet();backdrop();embers(dt,false);
  const br=Math.sin(t*2.1)*.55,p={j:cur.j.map((q,i)=>i>=J.mid&&i<=J.a1?[q[0],q[1]+br*(i==J.mid?.4:1),q[2]]:q),ex:cur.ex,op:cur.op};
  const above=area(poly(8,49,GY,.5))*FACE<0;                                                                                      // camera above the top face: pedestal first; below it: the pedestal hides the feet
  if(above)pedestal(p);view();M3.begin();FIG3.model(c,K,p,t,poseId);
  if(above){c.save();trace(poly(8,49,GY,.5));c.clip();M3.drawShadow(c,.35);c.restore()}                                               // projected shadow, cut off at the edge of the pedestal
  M3.silhouette(c,mix(K.col,'#ffffff',.25),1.8,20);M3.flush(c,2);M3.fresnel(c,mix(K.col,'#ffffff',.4),15,.9);                                                                      // neon halo, then the cel-shaded faces far -> near
  if(!above)pedestal(p);embers(0,true)}
function frame(now){if(!on)return;const dt=cl((now-last)/1000,0,.1);last=now;t+=dt;
  if(drag)idle=0;else idle+=dt;if(!drag&&idle>=REST)cam.yaw+=SPIN*60*dt;if(cam.yaw>TAU)cam.yaw-=TAU;else if(cam.yaw<-TAU)cam.yaw+=TAU;
  if(tw<1){tw=Math.min(1,tw+dt/TWEEN);cur=tw>=1?to:blend(from,to,ez3(tw))}
  render(dt)}
const orbit=(dx,dy)=>{cam.yaw+=dx*.008;cam.pitch=cl(cam.pitch-dy*.008,LIM.p0,LIM.p1);idle=0},zoom=d=>{cam.distance=cl(cam.distance+d,LIM.d0,LIM.d1);idle=0};

/* ---------- open / close ---------- */
function open(cls,k,o){if(on||!k)return;const dd=o&&o.live&&DOODLE&&DOODLE.all;                       // same rules as drawP (incl. "show my doodle with ANY fighter")
  K=FIG3.kit(cls,k,dd);K.lod=0;ret=(document.querySelector('.ov.on')||{id:'menu'}).id;
  cam.yaw=.4;cam.pitch=.2;cam.distance=450;idle=REST;drag=null;t=0;cur=build('guard');const L=o&&o.live&&o.p?livePose(o.p):null;if(L)cur=L;setPose('guard');
  $('trophy').style.setProperty('--c',K.col);$('trn').innerHTML='<h2>'+esc(k.n)+'</h2><div class="tags">'+tag(k.role)+(k.role2?tag(k.role2,'#94a3b8'):'')+'</div>';
  $('trs').innerHTML=bar('HP',k.hp/160,k.hp)+bar('Speed',k.spd/6.8,k.spd)+bar('Range',k.rng/5,RNG[k.rng]);
  on=1;last=performance.now();show('trophy');$('trb').focus({preventScroll:true})}
function close(){if(!on)return;on=0;drag=null;M3.begin();show(ret)}
{const v=$('tcv');v.onpointerdown=e=>{if(e.button||drag)return;try{v.setPointerCapture(e.pointerId)}catch(_){}drag={id:e.pointerId,x:e.clientX,y:e.clientY};v.classList.add('grab')};
 v.onpointermove=e=>{if(!drag||e.pointerId!=drag.id)return;orbit(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY};
 v.onpointerup=v.onpointercancel=v.onlostpointercapture=e=>{if(drag&&e.pointerId==drag.id){drag=null;v.classList.remove('grab')}};
 v.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY*(e.deltaMode==1?16:e.deltaMode==2?300:1)*.4)},{passive:false});
 $('trb').onclick=close;$('trp').onclick=e=>{const b=e.target.closest('[data-p]');if(b)setPose(b.dataset.p)};
 for(const n of['keydown','keyup'])addEventListener(n,e=>{if(!on)return;e.stopImmediatePropagation();if(n=='keyup')return;                                          // no key reaches the game behind the viewer
   if(e.key=='Escape'){e.preventDefault();close()}else{const m={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]}[e.key];if(m){e.preventDefault();orbit(...m)}else if(e.key=='+'||e.key=='=')zoom(-40);else if(e.key=='-')zoom(40)}},true)}
return{open,close,frame,setPose,project,cam,rig,isOpen:()=>!!on,dbg:()=>({cur,to,tw,poseId,list:M3.list,K,ret,camSet,build,drag:!!drag})}})();

