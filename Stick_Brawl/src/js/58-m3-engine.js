/* ===================== 🧊 M3: smooth-toon 3D engine (software, Canvas 2D) =====================
   One mesh pipeline for the 3D viewer, the First-Person Duel and the optional 3D battle fighters. Presentation only: never reads or writes the simulation.
   vertex:   model point --view.W--> world --R·w + T--> camera space (x right, y down, z = depth, eye at 0) --> screen: x = cx + F·X/Z, y = cy + F·Y/Z
   camera:   R = Rz(roll) · Rx(pitch) · Ry(yaw) (euler), T = -R·eye
   shading:  I = N·L with L = normalize(-.5,-.8,-.4) (world, y down: the light is up, left and in front). three plateaus x 1.25 / x 1 / x .60 around I = .65 and .20, joined by a soft knee (smoothstep, +-TOON.knee)
   normals:  every vertex averages the normals of its faces; a face uses them unless its own normal is more than ~52 degrees away (= a real edge: boxes, blades). Brightness is then
             interpolated over the face as a linear gradient, so round parts show no facets
   rim:      silhouette() outlines the union of ALL faces from behind, so only the outside of the whole figure glows. fresnel() adds (1 - N·V)^3 on top, masked to a band along that same
             outer outline. No part has a glow of its own: where two parts meet inside the figure there is only a thin dark contour
   shadow:   each part is flattened onto y = floor along L: x' = x - Lx/Ly·(y - floor), z' = z - Lz/Ly·(y - floor); the hulls are filled as ONE path, so overlaps do not darken
   sorting:  painter's algorithm: faces, lines and custom draws share one list, far -> near */
const M3=(()=>{
const LN=Math.hypot(.5,.8,.4),L=[-.5/LN,-.8/LN,-.4/LN],TOON={hi:.65,lo:.2,kHi:1.25,kLo:.6,knee:.13},N12=12,TAU=Math.PI*2;
let V=null,lc=L,list=[],shadows=[],LOD=0,TAP=null,TAG='';                          // LOD 1 = battle (fewer rings, still 12 sides). TAP / TAG = the fit audit listens to every solid that is drawn
const euler=(yaw,pitch,roll)=>{const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch),e=Math.cos(roll||0),f=Math.sin(roll||0),   // rows of Rz·Rx·Ry
  X=[a,0,-b],Y=[-d*b,c,-d*a],Z=[c*b,d,c*a];return[[0,1,2].map(i=>e*X[i]-f*Y[i]),[0,1,2].map(i=>f*X[i]+e*Y[i]),Z]};
const mulV=(R,v)=>[R[0][0]*v[0]+R[0][1]*v[1]+R[0][2]*v[2],R[1][0]*v[0]+R[1][1]*v[1]+R[1][2]*v[2],R[2][0]*v[0]+R[2][1]*v[1]+R[2][2]*v[2]];
const eyeT=(R,e)=>mulV(R,e).map(v=>-v);
/* view: {R, T, F focal px, cx, cy, near, U = camera units per model px, floor (world y, null = no shadow), rimCol, tint(hex)->hex, W(x,y,z)->[x,y,z] model matrix, lc = light in camera space} */
function setView(v){V=v;V.near=v.near||2;V.U=v.U||1;lc=v.lc||mulV(v.R,L);return v}
function begin(){list=[];shadows=[]}
const camOf=w=>{const R=V.R,T=V.T;return[R[0][0]*w[0]+R[0][1]*w[1]+R[0][2]*w[2]+T[0],R[1][0]*w[0]+R[1][1]*w[1]+R[1][2]*w[2]+T[1],R[2][0]*w[0]+R[2][1]*w[1]+R[2][2]*w[2]+T[2]]};
const scr=q=>{const s=V.F/Math.max(V.near,q[2]);return{x:V.cx+q[0]*s,y:V.cy+q[1]*s,s:s*V.U,z:q[2],vx:q[0],vy:q[1]}};
const P=(x,y,z)=>scr(camOf(V.W?V.W(x,y,z):[x,y,z])),pr=(r,q)=>r*q.s;                       // model point -> {x,y screen, s px per model unit, z depth, vx,vy}; projected radius
/* ---- toon palette: colour x band x rim level, cached ---- */
const PAL=new Map(),hx=v=>/^#[0-9a-f]{6}$/i.test(v)?v:'#94a3b8',mul=(h,k)=>{const n=parseInt(h.slice(1),16),f=s=>Math.min(255,Math.round((n>>s&255)*k));return'#'+((1<<24)+(f(16)<<16)+(f(8)<<8)+f(0)).toString(16).slice(1)};
const bandOf=I=>I>TOON.hi?2:I>=TOON.lo?1:0,sst=(a,b,x)=>{x=(x-a)/(b-a);x=x<0?0:x>1?1:x;return x*x*(3-2*x)};
const knee=I=>TOON.kLo+(1-TOON.kLo)*sst(TOON.lo-TOON.knee,TOON.lo+TOON.knee,I)+(TOON.kHi-1)*sst(TOON.hi-TOON.knee,TOON.hi+TOON.knee,I);   // brightness: flat inside a band, S-curve across its border
function toon(col,I,nv){const rc=V.rimCol||col,key=col+rc;let m=PAL.get(key);if(!m){if(PAL.size>700)PAL.clear();PAL.set(key,m=[])}
  const b=Math.round((knee(I)-TOON.kLo)/(TOON.kHi-TOON.kLo)*(LOD?13:26))*(LOD?2:1),f=1-Math.max(0,Math.min(1,nv)),l=Math.round(sst(.05,.8,f*f*f)*(LOD?3:9))*(LOD?3:1),i=b*10+l;return m[i]||(m[i]=mix(mul(hx(col),b==26?TOON.kHi:b?TOON.kLo+(TOON.kHi-TOON.kLo)*b/26:TOON.kLo),hx(rc),l/9*.85))}   // 27 brightness x 10 rim steps
/* ---- near-plane clip (Sutherland-Hodgman on z = near) ---- */
function clipZ(q){const o=[],n=V.near;for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length],ia=a[2]>=n,ib=b[2]>=n;if(ia)o.push(a);if(ia!=ib){const t=(n-a[2])/(b[2]-a[2]);o.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,n])}}return o}
function hull(q){const s=q.slice().sort((a,b)=>a.x-b.x||a.y-b.y),h=[],go=L=>{const k=h.length;for(const p of L){while(h.length>=k+2){const a=h[h.length-2],b=h[h.length-1];if((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)<=0)h.pop();else break}h.push(p)}h.pop()};go(s);go(s.reverse());return h}
/* ---- mesh: star-shaped solid (normals are turned away from its centre), o.wind = closed solid with one winding (bent tubes, brims: the signed volume says which side is out) or, with o.two, a two-sided sheet.
   o.cs + o.per = one colour per band of o.per faces after the first o.skip · o.sh = shadow slices, so a bent limb does not cast its convex hull ---- */
let FN=new Float64Array(4096),VN=new Float64Array(4096);const CREASE=.62;                       // face normals / vertex normals of the mesh being built (reused buffers)
function mesh(pts,faces,edges,col,o){o=o||{};const n=pts.length,w=[],q=[],s=[];let cx=0,cy=0,cz=0,any=0,cs=o.cs;if(V.tint){col=V.tint(col);if(cs)cs=cs.map(V.tint)}
  for(let i=0;i<n;i++){const p=pts[i],a=w[i]=V.W&&!o.world?V.W(p[0],p[1],p[2]):p,b=q[i]=camOf(a);cx+=b[0];cy+=b[1];cz+=b[2];if(b[2]>=V.near)any=1;s[i]=scr(b)}
  if(TAP)TAP(w,faces,o,TAG);if(V.floor!=null&&!o.norim){if(o.sh)for(const h of o.sh)cast(w.slice(h[0],h[1]));else cast(w)}if(!any)return;cx/=n;cy/=n;cz/=n;const vis=[],oc=o.shell?camOf(V.W?V.W(...o.shell):o.shell):0;let sg=0,bias=(o.bias||0)-(o.joint||0)*V.U;
  if(o.wind){let v=0;for(const f of faces){const a=q[f[0]],b=q[f[1]],c=q[f[2]],d=q[f[f.length-1]],ux=c[0]-a[0],uy=c[1]-a[1],uz=c[2]-a[2],vx=d[0]-b[0],vy=d[1]-b[1],vz=d[2]-b[2],m=f.length>4?capArea(q,f):.5;v+=m*((uy*vz-uz*vy)*((a[0]+c[0])/2-cx)+(uz*vx-ux*vz)*((a[1]+c[1])/2-cy)+(ux*vy-uy*vx)*((a[2]+c[2])/2-cz))}sg=v<0?-1:1}
  const nf=faces.length;if(FN.length<nf*6)FN=new Float64Array(nf*12);if(VN.length<n*3)VN=new Float64Array(n*6);VN.fill(0,0,n*3);
  for(let i=0;i<nf;i++){const f=faces[i],k=f.length,a=q[f[0]],b=q[f[1]],c=q[f[2]],d=q[f[k-1]],e=i*6;                                                 // pass 1: normals
    let ux=c[0]-a[0],uy=c[1]-a[1],uz=c[2]-a[2],vx=(k>3?d:b)[0]-b[0],vy=(k>3?d:b)[1]-b[1],vz=(k>3?d:b)[2]-b[2];if(k==3){vx=b[0]-a[0];vy=b[1]-a[1];vz=b[2]-a[2]}   // quads: cross product of the diagonals
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz);vis[i]=0;FN[e]=FN[e+1]=FN[e+2]=0;if(l<1e-9)continue;nx/=l;ny/=l;nz/=l;
    let fx=0,fy=0,fz=0;for(const j of f){fx+=q[j][0];fy+=q[j][1];fz+=q[j][2]}fx/=k;fy/=k;fz/=k;
    if(!o.two&&(sg?sg<0:nx*(fx-cx)+ny*(fy-cy)+nz*(fz-cz)<0)){nx=-nx;ny=-ny;nz=-nz}
    FN[e]=nx;FN[e+1]=ny;FN[e+2]=nz;FN[e+3]=fx;FN[e+4]=fy;FN[e+5]=fz;for(const j of f){VN[j*3]+=nx;VN[j*3+1]+=ny;VN[j*3+2]+=nz}}
  for(let i=0;i<n*3;i+=3){const l=Math.hypot(VN[i],VN[i+1],VN[i+2])||1;VN[i]/=l;VN[i+1]/=l;VN[i+2]/=l}
  for(let i=0;i<nf;i++){const f=faces[i],e=i*6;let nx=FN[e],ny=FN[e+1],nz=FN[e+2],fl=1;const fx=FN[e+3],fy=FN[e+4],fz=FN[e+5];if(!nx&&!ny&&!nz)continue;                          // pass 2: visible faces
    if(oc){const out=nx*(fx-oc[0])+ny*(fy-oc[1])+nz*(fz-oc[2]),see=-(nx*fx+ny*fy+nz*fz);if(o.front&&out*see<=0)continue;bias=(o.bias||0)+(out*see>0?-1.6:1.6)*V.U}                  // seen from outside: in front of the skin below it. Seen from inside: behind it
    let nv=-(nx*fx+ny*fy+nz*fz)/(Math.hypot(fx,fy,fz)||1);if(nv<=0){if(!o.two)continue;fl=-1;nv=-nv}vis[i]=1;
    const fc=cs?cs[Math.max(0,Math.min(cs.length-1,Math.floor((i-(o.skip||0))/o.per)))]:col;let g,cl=0,lo=9,hi=-9,av=0,fr=0;const IV=[];
    for(const j of f){const w=j*3;let x=VN[w],y=VN[w+1],z=VN[w+2];if(o.hard||x*nx+y*ny+z*nz<CREASE){x=nx;y=ny;z=nz}const I=fl*(x*lc[0]+y*lc[1]+z*lc[2]),p=q[j];IV.push(I);av+=I;if(I<lo)lo=I;if(I>hi)hi=I;if(p[2]<V.near)cl=1;
      if(!o.two){const e=1+(x*p[0]+y*p[1]+z*p[2])/(Math.hypot(p[0],p[1],p[2])||1);fr+=e<=0?0:e>1?1:e*e*e}}av/=IV.length;fr/=IV.length;
    const c1=o.flat?fc:toon(fc,av,1);
    if(cl){const r=clipZ(f.map(j=>q[j]));if(r.length<3)continue;g=r.map(scr)}else g=f.map(j=>s[j]);const gd=!(o.flat||cl||knee(hi)-knee(lo)<(LOD?.08:.035));let ar=0;for(let k=0,m=g.length;k<m;k++){const u=g[k],v=g[k+1==m?0:k+1];ar+=u.x*v.y-v.x*u.y}if(ar<0){g.reverse();IV.reverse()}else if(!(ar>0))continue;if(LOD&&Math.abs(ar)<.6)continue;list.push({z:fz+bias,g,c:c1,gr:gd&&Math.abs(ar)>(LOD?22:36)?ramp(g,IV,av,fc):null,f:o.flat?0:fr})}
  if(edges&&!o.noedge&&!o.two){const rc=V.ink||mul(hx(col),.5);for(const e of edges)if(vis[e[2]]!==vis[e[3]]){const a=q[e[0]],b=q[e[1]];if(a[2]<V.near||b[2]<V.near)continue;list.push({z:(a[2]+b[2])/2+bias-.25*V.U,a:s[e[0]],b:s[e[1]],c:rc})}}}
/* brightness over one face: the plane I = I0 + a·dx + b·dy fitted through its corners -> a linear gradient along (a, b), three stops through the toon curve */
function ramp(g,I,I0,col){const n=g.length;let mx=0,my=0;for(const p of g){mx+=p.x;my+=p.y}mx/=n;my/=n;let xx=0,xy=0,yy=0,xi=0,yi=0;for(let i=0;i<n;i++){const x=g[i].x-mx,y=g[i].y-my,v=I[i]-I0;xx+=x*x;xy+=x*y;yy+=y*y;xi+=x*v;yi+=y*v}
  const D=xx*yy-xy*xy;if(D<1e-4*(xx+yy)*(xx+yy)+1e-9)return null;const a=(xi*yy-yi*xy)/D,b=(yi*xx-xi*xy)/D,m=Math.hypot(a,b);if(m<1e-6)return null;const ux=a/m,uy=b/m;let t0=1e9,t1=-1e9;for(const p of g){const t=(p.x-mx)*ux+(p.y-my)*uy;if(t<t0)t0=t;if(t>t1)t1=t}
  return[mx+ux*t0,my+uy*t0,mx+ux*t1,my+uy*t1,toon(col,I0+m*t0,1),toon(col,I0+m*(t0+t1)/2,1),toon(col,I0+m*t1,1)]}
const capArea=(q,f)=>{const a=q[f[0]],b=q[f[1]],c=q[f[2]],d=q[f[f.length-1]],X=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],S=(u,v)=>[u[0]-v[0],u[1]-v[1],u[2]-v[2]],n=X(S(c,a),S(d,b)),l=Math.hypot(n[0],n[1],n[2]);if(l<1e-9)return 0;let s=[0,0,0];for(let i=1;i<f.length-1;i++){const k=X(S(q[f[i]],a),S(q[f[i+1]],a));s[0]+=k[0];s[1]+=k[1];s[2]+=k[2]}return Math.hypot(s[0],s[1],s[2])/2/l};   // polygon area / length of its diagonal cross product
function cast(w){const f=V.floor,q=[];for(const a of w){const h=Math.min(0,a[1]-f),b=camOf([a[0]-L[0]/L[1]*h,f,a[2]-L[2]/L[1]*h]);if(b[2]<V.near)return;q.push(scr(b))}const h=hull(q);if(h.length>2)shadows.push(h)}
/* ---- solids ---- */
const TP=new Map();function topo(n,m){const k=n*100+m;let t=TP.get(k);if(t)return t;const F=[Array.from({length:n},(_,i)=>n-1-i),Array.from({length:n},(_,i)=>(m-1)*n+i)],E=[],sd=(j,i)=>2+j*n+(i+n)%n;
  for(let j=0;j<m-1;j++)for(let i=0;i<n;i++)F.push([j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i]);
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){E.push([j*n+i,j*n+(i+1)%n,j?sd(j-1,i):0,j<m-1?sd(j,i):1]);if(j<m-1)E.push([j*n+i,(j+1)*n+i,sd(j,i-1),sd(j,i)])}TP.set(k,t={F,E});return t}
function lathe(rings,col,o){const t=topo(rings[0].length,rings.length);mesh([].concat(...rings),t.F,t.E,col,rings[0].length>4||o&&o.wind?{wind:1,skip:2,per:rings[0].length,...o}:o)}      // stack of rings with equal point counts: prisms, cones, boxes, domes, blades
const norm=v=>{const d=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/d,v[1]/d,v[2]/d]},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  at=(o,u,a,v,b,w,c)=>[o[0]+u[0]*a+v[0]*b+(w?w[0]*c:0),o[1]+u[1]*a+v[1]*b+(w?w[1]*c:0),o[2]+u[2]*a+v[2]*b+(w?w[2]*c:0)];
const ringAt=(o,u,v,ru,rv,n,ph)=>Array.from({length:n},(_,i)=>{const a=(i+(ph||0))/n*TAU;return at(o,u,Math.cos(a)*ru,v,Math.sin(a)*rv)});
function cap(a,b,r0,r1,col,o){                                                             // tapered cylinder with rounded ends: 12 sides (thin shafts 6 - 8). o.m = belly, o.n = extra cuts so long shafts sort well
  const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d);if(l<.05){ball(a,Math.max(r0,r1),col,o);return}const u=norm(d),e1=norm(cross(u,Math.abs(u[2])<.9?[0,0,1]:[1,0,0])),e2=cross(u,e1),big=Math.max(r0,r1),n=big<1?5:big<1.7?6:big<2.6?8:N12,R=[],m=Math.max(o&&o.n||1,o&&o.m?6:1);if(LOD&&big<2&&!(o&&o.noedge))o={...o,noedge:1};
  const add=(q,r)=>R.push(ringAt([a[0]+d[0]*q,a[1]+d[1]*q,a[2]+d[2]*q],e1,e2,Math.max(.08,r),Math.max(.08,r),n,.5)),end=(q,r,s)=>{const E=n<8||LOD?[[.5,.6]]:[[.62,.45],[.36,.82]];if(s>0)E.reverse();if(r>=.8)for(const[h,k]of E)add(q+s*r*h/l,r*k)};
  end(0,r0,-1);for(let i=0;i<=m;i++){const q=i/m;add(q,lerp(r0,r1,q)*(1+(o&&o.m||0)*Math.sin(Math.PI*Math.pow(q,.7))))}end(1,r1,1);
  lathe(R,col,o)}
/* ---- splines: P = [[x, v1, v2...]...] sorted by x -> Hermite value of column c at x (muscle and torso profiles) · crom = Catmull-Rom resampling of a list of points, k pieces per link (cloth) ---- */
function spl(P,x,c){const n=P.length;if(x<=P[0][0])return P[0][c];if(x>=P[n-1][0])return P[n-1][c];let i=0;while(x>P[i+1][0])i++;const a=P[Math.max(0,i-1)],b=P[i],d=P[i+1],e=P[Math.min(n-1,i+2)],h=d[0]-b[0],m0=(d[c]-a[c])/((d[0]-a[0])||1)*h,m1=(e[c]-b[c])/((e[0]-b[0])||1)*h,t=(x-b[0])/h,t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*b[c]+(t3-2*t2+t)*m0+(3*t2-2*t3)*d[c]+(t3-t2)*m1}
function crom(p,k){const n=p.length,o=[];for(let i=0;i<n-1;i++){const a=p[i?i-1:0],b=p[i],c=p[i+1],d=p[i+2<n?i+2:n-1];for(let j=0;j<k;j++){const t=j/k,t2=t*t,t3=t2*t;o.push(b.map((v,q)=>.5*(2*v+(c[q]-a[q])*t+(2*a[q]-5*v+4*c[q]-d[q])*t2+(3*v-a[q]-3*c[q]+d[q])*t3)))}}o.push(p[n-1].slice());return o}
/* ---- one continuous 12-sided skin along a bent centre line. C = centres, R = radii, cs = colour per interval, e = start direction of the ring (parallel transport: no twist) ---- */
function skin(C,R,cs,e,o){const n=C.length,rings=[],sh=[],N12=o&&o.n||12;for(let i=0;i<n;i++){const a=C[Math.max(0,i-1)],b=C[Math.min(n-1,i+1)],u=norm([b[0]-a[0],b[1]-a[1],b[2]-a[2]]),k=dot(e,u);e=[e[0]-u[0]*k,e[1]-u[1]*k,e[2]-u[2]*k];if(Math.hypot(...e)<1e-3)e=cross(u,Math.abs(u[2])<.9?[0,0,1]:[1,0,0]);e=norm(e);rings.push(ringAt(C[i],e,cross(u,e),R[i],R[i],N12,.5))}
  for(let i=0;i<n-1;i+=3)sh.push([i*N12,Math.min(n,i+4)*N12]);lathe(rings,cs[0],{cs,sh,...o})}
/* ---- arm or leg: S -> J -> A as ONE skin. U, L = anatomical profiles [[q along the bone, radius, belly offset]...], bu / bl = which way the belly bulges. The joint itself is a fillet: the centre line runs through a Bezier there ---- */
const LQ=[[[0,.1,.22,.36,.5,.64,.76],[.1,.36,.64,.9],[.24,.34,.46,.6,.74,.88,1]],[[0,.24,.5,.76],[.1,.5,.9],[.28,.5,.76,1]]];
function limb(S,J,A,U,L,c0,c1,bu,bl,o){const Q=LQ[LOD],C=[],R=[],cs=[],W=o&&o.fil?.7:.86,FT=o&&o.fil?[.06,.18,.3,.42,.54,.66,.78,.9]:Q[1],on=(a,b,q,P,v)=>{const f=spl(P,q,2);return[a[0]+(b[0]-a[0])*q+v[0]*f,a[1]+(b[1]-a[1])*q+v[1]*f,a[2]+(b[2]-a[2])*q+v[2]*f]},put1=(c,r,m)=>{C.push(c);R.push(Math.max(.1,r));cs.push(m)};
  const u=norm([J[0]-S[0],J[1]-S[1],J[2]-S[2]]),w=norm([A[0]-J[0],A[1]-J[1],A[2]-J[2]]),r0=U[0][1],r1=L[L.length-1][1],E=LOD?[[.5,.62]]:[[.66,.4],[.38,.8]];
  for(const[h,k]of E)put1(at(on(S,J,0,U,bu),u,-r0*h,u,0),r0*k,c0);for(const q of Q[0])if(q<W)put1(on(S,J,q,U,bu),spl(U,q,1),c0);
  const p0=on(S,J,W,U,bu),p1=on(J,A,1-W,L,bl),c=[0,1,2].map(i=>J[i]+(o&&o.fil?.3:.7)*(J[i]-(p0[i]+p1[i])/2));for(const t of FT){const a=(1-t)*(1-t),b=2*t*(1-t),d=t*t;put1([0,1,2].map(i=>a*p0[i]+b*c[i]+d*p1[i]),t<.5?spl(U,W+(1-W)*t*2,1):spl(L,(1-W)*(t*2-1),1),t<.7?c0:c1)}
  for(const q of Q[2])if(q>1-W)put1(on(J,A,q,L,bl),spl(L,q,1),c1);for(const[h,k]of E.slice().reverse())put1(at(on(J,A,1,L,bl),w,r1*h,w,0),r1*k,c1);
  skin(C,R,cs,Math.hypot(...bu)>.1?bu:[0,0,1],o)}
/* icospheres: 80 faces, 320 for heads; 20 for small knobs, octahedron for beads */
const ICO=(()=>{const g=(1+Math.sqrt(5))/2,v=[[-1,g,0],[1,g,0],[-1,-g,0],[1,-g,0],[0,-1,g],[0,1,g],[0,-1,-g],[0,1,-g],[g,0,-1],[g,0,1],[-g,0,-1],[-g,0,1]].map(norm),
  f=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  const ed=F=>{const m=new Map();F.forEach((q,i)=>q.forEach((a,k)=>{const b=q[(k+1)%q.length],s=Math.min(a,b)+'_'+Math.max(a,b);m.has(s)?m.get(s).push(i):m.set(s,[Math.min(a,b),Math.max(a,b),i])}));return[...m.values()].filter(e=>e.length==4)};
  const sub=(v,f)=>{const v2=v.slice(),f2=[],mid=new Map(),mp=(a,b)=>{const k=Math.min(a,b)+'_'+Math.max(a,b);if(!mid.has(k)){mid.set(k,v2.length);v2.push(norm([0,1,2].map(i=>v[a][i]+v[b][i])))}return mid.get(k)};
  for(const[a,b,c]of f){const x=mp(a,b),y=mp(b,c),z=mp(c,a);f2.push([a,x,z],[b,y,x],[c,z,y],[x,y,z])}return[v2,f2]},[v2,f2]=sub(v,f),[v3,f3]=sub(v2,f2);
  const ov=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],of=[[0,2,4],[2,1,4],[1,3,4],[3,0,4],[2,0,5],[1,2,5],[3,1,5],[0,3,5]];return{lo:[ov,of,ed(of)],md:[v,f,ed(f)],hi:[v2,f2,ed(f2)],ul:[v3,f3,ed(f3)],ed}})();
function orb(a,r,col,o){const c=V.W?V.W(a[0],a[1],a[2]):a,R=r*1.02*V.U,e=norm(cross(L,[0,0,1])),f=cross(L,e),g=[];const m=LOD?9:17,n=LOD?14:28;for(let j=0;j<=m;j++){const A=.04+(Math.PI-.08)*j/m;g.push(ringAt(at(c,L,Math.cos(A)*R,e,0),e,f,Math.sin(A)*R,Math.sin(A)*R,n,0))}lathe(g,col,{...o,world:1})}
function ball(a,r,col,o){if(r>=(LOD?6:7)&&!(o&&o.lod)){orb(a,r,col,o);return}const m=o&&o.lod||(r<1.5?'lo':r<(LOD?4.5:2.7)?'md':r<7||LOD?'hi':'ul'),I=ICO[m],k=r*(m=='lo'?1.15:m=='md'?1.06:1.02);mesh(I[0].map(v=>[a[0]+v[0]*k,a[1]+v[1]*k,a[2]+v[2]*k]),I[1],r<2||LOD&&r<3.4?null:I[2],col,o);if(o&&o.glow)glow(a,r*2.2,o.glow,.8,o.bias)}
function obox(c,x,y,z,col,o){const p=(a,b,d)=>at(c,x,a,y,b,z,d);lathe([[p(-1,-1,-1),p(-1,1,-1),p(-1,1,1),p(-1,-1,1)],[p(1,-1,-1),p(1,1,-1),p(1,1,1),p(1,-1,1)]],col,o)}   // x, y, z = half-extent vectors
function sheet(g,col,o){const m=g.length,n=g[0].length,F=[],sh=[];for(let i=0;i<m-1;i++){for(let j=0;j<n-1;j++)F.push([i*n+j,i*n+j+1,(i+1)*n+j+1,(i+1)*n+j]);sh.push([i*n,(i+2)*n])}mesh([].concat(...g),F,null,col,{two:1,sh,per:n-1,...o})}   // cloth and open shells: two-sided quads (o.cs = colour per row)
function glow(a,r,col,al,bias){const q=P(...a);if(q.z<V.near)return;const R=Math.min(400,pr(r,q));put(q.z+(bias||0)-.4*V.U,c=>{const g=c.globalAlpha;c.save();c.globalCompositeOperation='lighter';c.fillStyle=col;for(const[k,v]of[[1,.16],[.62,.22],[.34,.4]]){c.globalAlpha=g*al*v;c.beginPath();c.arc(q.x,q.y,R*k,0,TAU);c.fill()}c.restore()})}
/* jointed hand: rounded palm, 4 fingers with 3 phalanges each and a thumb. d = hand direction, up = back of the hand, open 0 = fist .. 1 = flat palm, o.m = side of the thumb (+1 / -1 along d x up), so left and right hands mirror each other */
function hand(A,d,up,s,open,col,o){d=norm(d);up=norm([0,1,2].map(i=>up[i]-d[i]*dot(up,d)));const m=o&&o.m||-1,sd=cross(d,up).map(v=>v*m),q=Math.max(0,Math.min(1,open)),c=(a,b,e)=>at(A,d,a*s,sd,b*s,up,e*s),lod=o&&o.lod?1:0,wn=o&&o.wn,L1=(a,b)=>lerp(a,b,q);
  const slab=(rows,n)=>lathe(rows.map(([a,b,e,z])=>Array.from({length:n},(_,i)=>{const t=(i+.5)/n*TAU,x=Math.cos(t),y=Math.sin(t);return c(a,b*Math.sign(x)*Math.pow(Math.abs(x),.75),(z||0)+e*Math.sign(y)*Math.pow(Math.abs(y),.75))})),col,o);   // b = across the hand (+ = thumb side), e = towards the back of the hand
  slab(lod?[[-1.8,1.3,1.2],[1.2,2.15,1.35],[4.3,2.25,1]]:[[-1.9,1.3,1.2],[-.7,1.5,1.25],[.8,2,1.4],[2.6,2.4,1.35],[3.9,2.4,1.1,.05],[4.6,2,.6,.15]],lod?8:12);
  if(lod){slab([[L1(3,4),L1(2.1,2.15),L1(1.6,.7),L1(-.7,.1)],[L1(4.4,6.4),2.35,L1(1.85,.65),L1(-.75,0)],[L1(5.4,8.6),L1(2.2,1.8),L1(1.6,.5),L1(-.8,-.1)],[L1(5.9,9.2),L1(1.6,1.1),L1(1.05,.3),L1(-.8,-.1)]],8);skin([[L1(.8,.6),L1(1.7,1.6),L1(-.9,-.3)],[L1(3.2,2.8),L1(2.1,3.5),L1(-2.4,-.5)],[L1(4.4,5),L1(.6,4.6),L1(-2.9,-.4)]].map(v=>c(...v)),[.9,.85,.5].map(v=>v*s),[col],up,{...o,n:6});return}
  const TIP=[.12,.55,.86,1];                                                                                                           // rounded finger tip
  const tube=(P,rr)=>{const C=crom(P.map(v=>c(...v)),2),Q=C.map((_,i)=>spl(rr.map((v,k)=>[k,v]),i/2,1)*s),z=C.length-1,u=norm([0,1,2].map(i=>C[z][i]-C[z-1][i])),r=Q[z];for(const[h,k]of[[.55,.8],[.9,.35]]){C.push(at(C[z],u,h*r,u,0));Q.push(r*k)}skin(C,Q,[col],up,{...o,n:8})};
  const a1=L1(1.42,.1),a2=a1+L1(1.68,.14),a3=a2+L1(1.05,.12),sp=L1(1.17,1.24);
  for(let i=0;i<4;i++){const b=(1.5-i)*sp,l=[.95,1.05,.98,.8][i],sl=(1.5-i)*.085*q,P=[[L1(2.6,2.8)+[0,.2,.1,-.2][i],b*.96,.12]];let x=L1(4.1,4)+[0,.22,.1,-.25][i],y=L1(.42,.12),z=b;P.push([x,z,y]);for(const[g,w]of[[a1,2.35],[a2,1.75],[a3,1.25]]){x+=Math.cos(g)*w*l;y-=Math.sin(g)*w*l;z+=sl*w*l;P.push([x,z,y])}tube(P,[.6,.72,.68,.6,.5])}
  tube([[L1(.3,.2),1,-.5],[L1(1.5,1.6),L1(1.95,2.3),L1(-1.5,-.6)],[L1(3.3,3.3),L1(2.1,3.65),L1(-2.7,-.75)],[L1(4.5,4.9),L1(.75,4.5),L1(-3.05,-.6)]],[1.1,1,.82,.62])}
/* two-bone IK in 3D: joint bends towards `pole`. -> [joint, reachable end] */
function ik3(s,t,l1,l2,pole){const v=[t[0]-s[0],t[1]-s[1],t[2]-s[2]],D=Math.hypot(...v)||1e-6,u=v.map(q=>q/D),d=Math.max(Math.abs(l1-l2)+.01,Math.min(l1+l2-.01,D)),a=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-a*a)),k=dot(pole,u);
  let p=[pole[0]-u[0]*k,pole[1]-u[1]*k,pole[2]-u[2]*k];if(Math.hypot(...p)<1e-4)p=cross(u,[0,0,1]);p=norm(p);return[at(s,u,a,p,h),at(s,u,d,p,0)]}
const put=(z,draw)=>list.push({z,draw});
/* ---- output ---- */
function drawShadow(c,al){if(!shadows.length)return;c.save();c.fillStyle='#000';c.globalAlpha*=al==null?.35:al;c.shadowColor='#000';c.shadowBlur=6;c.beginPath();for(const h of shadows){h.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath()}c.fill('nonzero');c.restore()}
/* ---- the outside of the figure ---- */
const fillFaces=c=>{let n=0;c.beginPath();for(const o of list)if(o.g){const g=o.g;c.moveTo(g[0].x,g[0].y);for(let i=1;i<g.length;i++)c.lineTo(g[i].x,g[i].y);if(++n%40==0){c.fill();c.beginPath()}}c.fill()};       // all faces filled in one colour = the silhouette (in batches: one huge path is far slower)
const FC=[0,1,2].map(()=>({c:null,w:0,h:0}));
function layer(i,w,h){const q=FC[i];if(!q.c)q.c=document.createElement('canvas');if(q.w<w||q.h<h){q.c.width=q.w=Math.max(q.w,Math.ceil(w/64)*64);q.c.height=q.h=Math.max(q.h,Math.ceil(h/64)*64)}const g=q.c.getContext('2d');g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-over';g.globalAlpha=1;g.shadowBlur=0;g.shadowColor='transparent';g.clearRect(0,0,q.w,q.h);return g}
function bounds(c,m){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const o of list)if(o.g)for(const p of o.g){if(p.x<x0)x0=p.x;if(p.x>x1)x1=p.x;if(p.y<y0)y0=p.y;if(p.y>y1)y1=p.y}
  const T=c.getTransform(),k=Math.min(2,Math.hypot(T.a,T.b));let ax=-1e9,ay=-1e9,bx=1e9,by=1e9;if(Math.abs(T.b)<1e-6&&T.a>0){ax=-T.e/T.a;ay=-T.f/T.d;bx=ax+c.canvas.width/T.a;by=ay+c.canvas.height/T.d}      // clipped to the canvas (unless it is rotated)
  x0=Math.max(ax,x0-m);y0=Math.max(ay,y0-m);x1=Math.min(bx,x1+m);y1=Math.min(by,y1+m);return x1-x0>1&&y1-y0>1&&x1-x0<4e3&&y1-y0<4e3?{x0,y0,x1,y1,k,ww:x1-x0,hh:y1-y0}:null}
/* call before flush(): the union of all faces as one mask, stamped w px outwards in 8 directions + its blur. The figure is then drawn on top, so only the outside is left */
function silhouette(c,col,w,blur){const b=bounds(c,w+2);if(!b)return;const k=b.k,W1=Math.ceil(b.ww*k),H1=Math.ceil(b.hh*k),M=layer(1,W1,H1),E=layer(2,W1,H1);M.setTransform(k,0,0,k,-b.x0*k,-b.y0*k);M.fillStyle=col;fillFaces(M);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;E.drawImage(M.canvas,0,0,W1,H1,Math.cos(a)*w*k,Math.sin(a)*w*k,W1,H1)}
  c.save();c.shadowColor=col;c.shadowBlur=blur;c.drawImage(E.canvas,0,0,W1,H1,b.x0,b.y0,W1/k,H1/k);c.restore()}
/* call after flush(): A = the faces again, painted with their Fresnel term · C = blurred outside of the silhouette, which reaches `band` px into the figure · A x C is added to the picture (soft, so half resolution is enough on big figures) */
function fresnel(c,col,band,al){const b=bounds(c,band*2+2);if(!b)return;const k=b.k*(b.ww*b.k>260?.5:1),x0=b.x0,y0=b.y0,w=Math.ceil(b.ww*k),h=Math.ceil(b.hh*k),A=layer(0,w,h),B=layer(1,w,h),C=layer(2,w,h),put1=g=>g.setTransform(k,0,0,k,-x0*k,-y0*k);
  put1(A);A.lineWidth=.8;let cur=-1;const end=()=>{if(cur>=0){A.fillStyle=A.strokeStyle=cur?mix('#000000',col,cur/6):'#000000';A.fill();A.stroke()}};for(const o of list)if(o.g){const q=Math.round(Math.min(1,o.f*1.5)*6);if(q!==cur){end();cur=q;A.beginPath()}const g=o.g;A.moveTo(g[0].x,g[0].y);for(let i=1;i<g.length;i++)A.lineTo(g[i].x,g[i].y);A.closePath()}end();
  B.fillStyle='#000';B.fillRect(0,0,w,h);B.globalCompositeOperation='destination-out';B.drawImage(A.canvas,0,0);
  C.shadowColor='#000';C.shadowBlur=band*k;C.shadowOffsetX=w+64;for(let i=0;i<2;i++)C.drawImage(B.canvas,0,0,w,h,-w-64,0,w,h);C.shadowOffsetX=0;
  A.setTransform(1,0,0,1,0,0);A.globalCompositeOperation='destination-in';A.drawImage(C.canvas,0,0);
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=al==null?1:al;c.drawImage(A.canvas,0,0,w,h,x0,y0,w/k,h/k);c.restore()}
function flush(c,lw,fast){if(fast){for(const o of list){o.q=Math.round(o.z*1.4);o.k=o.draw||o.gr?'':(o.g?'1':'2')+o.c}list.sort((a,b)=>b.q-a.q||(a.k<b.k?-1:a.k>b.k?1:0))}else list.sort((a,b)=>b.z-a.z);     // fast (battle): depth in steps of 0.7 px, one colour after the other inside a step
  c.lineCap=c.lineJoin='round';let k=0,col=null;                                 // k = kind of the open path: 1 faces, 2 silhouette lines
  const end=()=>{if(k==1){c.fillStyle=c.strokeStyle=col;c.lineWidth=.7;c.fill();c.stroke()}else if(k==2){c.strokeStyle=col;c.lineWidth=(lw||1.6)*.6;c.stroke()}k=0};
  for(const o of list){const q=o.draw?0:o.g?1:2;if(!q||q!=k||o.c!==col||o.gr)end();
    if(o.gr){const g=o.g,r=o.gr,G=c.createLinearGradient(r[0],r[1],r[2],r[3]);G.addColorStop(0,r[4]);G.addColorStop(.5,r[5]);G.addColorStop(1,r[6]);c.beginPath();c.moveTo(g[0].x,g[0].y);for(let i=1;i<g.length;i++)c.lineTo(g[i].x,g[i].y);c.closePath();c.fillStyle=c.strokeStyle=G;c.lineWidth=.7;c.fill();c.stroke();continue}
    if(!q){o.draw(c);c.lineCap=c.lineJoin='round';continue}if(!k){k=q;col=o.c;c.beginPath()}
    if(q==1){const g=o.g;c.moveTo(g[0].x,g[0].y);for(let i=1;i<g.length;i++)c.lineTo(g[i].x,g[i].y);c.closePath()}else{c.moveTo(o.a.x,o.a.y);c.lineTo(o.b.x,o.b.y)}}end()}
/* ---- world-space helpers for floors, ropes and sparks ---- */
function poly3(c,pts){const q=clipZ(pts.map(camOf));if(q.length<3)return 0;c.beginPath();q.forEach((p,i)=>{const s=scr(p);i?c.lineTo(s.x,s.y):c.moveTo(s.x,s.y)});c.closePath();return 1}
function line3(c,a,b){let p=camOf(a),q=camOf(b);const n=V.near;if(p[2]<n&&q[2]<n)return 0;if(p[2]<n||q[2]<n){const t=(n-p[2])/(q[2]-p[2]),m=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,n];if(p[2]<n)p=m;else q=m}p=scr(p);q=scr(q);c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);return 1}
return{L,TOON,euler,mulV,eyeT,setView,begin,P,pr,put,mesh,lathe,cap,ball,obox,sheet,glow,spl,crom,skin,limb,knee,setLod:v=>LOD=v,setTap:f=>TAP=f,mark:v=>TAG=v,get lod(){return LOD},hand,ik3,ringAt,hull,toon,bandOf,edges:ICO.ed,norm,cross,dot,at,drawShadow,silhouette,fresnel,flush,poly3,line3,scr,camOf,
  get list(){return list},get shadows(){return shadows},get V(){return V}}})();

