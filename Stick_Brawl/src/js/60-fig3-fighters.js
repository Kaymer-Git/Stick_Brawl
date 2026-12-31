/* ===================== 🧍 FIG3: the fighters as volumetric low-poly mannequins (built from the ART table, drawn with M3) =====================
   model space: rig px, x = facing, y = down (soles at +32), z = depth (- = lead side). p = {j: 17 joints, ex: [head tip, foot pitch 0, 1, weapon angle, shaft tilt, bow pull, grip], op: [hand openness], tw: [forearm twist]} */
const FIG3=(()=>{
const{P,pr,put,cap,ball,lathe}=M3,TAU=Math.PI*2,ZW=-16,GY=32,cl=(v,a,b)=>v<a?a:v>b?b:v;let K=null,c=null,t=0,poseId='',U=1;
const J={pel:0,mid:1,chest:2,neck:3,head:4,s0:5,e0:6,a0:7,s1:8,e1:9,a1:10,h0:11,k0:12,f0:13,h1:14,k1:15,f1:16};
const trace=(q,open)=>{c.beginPath();q.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));if(!open)c.closePath()};
const c3=h=>h=='@m'?K.col:h.charCodeAt(0)==64?rigShade(K.col,+h.slice(1)):h,has=n=>K.art.accessories.includes(n);

/* ---------- head: sphere, or the Workshop's cube / pyramid / octahedron. surf(az, el) = the skin point in that direction, for visor + bands ---------- */
const SOLIDS={square:[[[.9,-.9,-.9],[.9,-.9,.9],[-.9,-.9,.9],[-.9,-.9,-.9],[.9,.9,-.9],[.9,.9,.9],[-.9,.9,.9],[-.9,.9,-.9]],[[0,1,2,3],[7,6,5,4],[4,5,1,0],[5,6,2,1],[6,7,3,2],[7,4,0,3]]],
  tri:[[[0,-1.35,0],[1.05,.85,-1.05],[1.05,.85,1.05],[-1.05,.85,1.05],[-1.05,.85,-1.05]],[[0,1,2],[0,2,3],[0,3,4],[0,4,1],[4,3,2,1]]],
  diamond:[[[0,-1.35,0],[0,1.35,0],[.88,0,-.88],[.88,0,.88],[-.88,0,.88],[-.88,0,-.88]],[[0,2,3],[0,3,4],[0,4,5],[0,5,2],[1,3,2],[1,4,3],[1,5,4],[1,2,5]]]};
for(const k in SOLIDS){const[V0,F0]=SOLIDS[k],V=[],F=[],id=new Map(),N=4,add=v=>{const q=v.map(x=>x.toFixed(4)).join();if(!id.has(q)){id.set(q,V.length);V.push(v)}return id.get(q)},mx=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);   // fine grid on every face, so gear and head sort correctly
  for(const f of F0){const v=f.map(i=>V0[i]);if(v.length==4){const g=(i,j)=>add(mx(mx(v[0],v[1],i/N),mx(v[3],v[2],i/N),j/N));for(let i=0;i<N;i++)for(let j=0;j<N;j++)F.push([g(i,j),g(i+1,j),g(i+1,j+1),g(i,j+1)])}
    else{const g=(i,j)=>add(v[0].map((x,q)=>x+(v[1][q]-x)*i/N+(v[2][q]-x)*j/N));for(let i=0;i<N;i++)for(let j=0;j<N-i;j++){F.push([g(i,j),g(i+1,j),g(i,j+1)]);if(i+j<N-1)F.push([g(i+1,j),g(i+1,j+1),g(i,j+1)])}}}SOLIDS[k].push(V,F,M3.edges(F))}
function headKit(h,r,tip){const S=SOLIDS[K.head],ct=Math.cos(tip),st=Math.sin(tip),wr=v=>[h[0]+v[0]*ct-v[1]*st,h[1]+v[0]*st+v[1]*ct,h[2]+v[2]],wp=v=>P(...wr(v));   // tip = nod
  const pl=S&&S[1].map(f=>{const[a,b,d]=f.map(i=>S[0][i]),u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);n=n.map(q=>q/l);
    let k=n[0]*a[0]+n[1]*a[1]+n[2]*a[2];if(k<0){k=-k;n=n.map(q=>-q)}return{n,k}});
  const faces=(v,n)=>{const q=wp(v),w=wp([v[0]+n[0],v[1]+n[1],v[2]+n[2]]);return{q,vis:(w.vx-q.vx)*-q.vx+(w.vy-q.vy)*-q.vy+(w.z-q.z)*-q.z>0}};   // does the skin there look at the camera?
  const surf=(az,el,lift)=>{const d=[Math.cos(el)*Math.cos(az),-Math.sin(el),Math.cos(el)*Math.sin(az)];let k=1,n=d;
    if(pl){const y=d[1],x=Math.cos(az),z=Math.sin(az);k=1e9;for(const f of pl){const q=f.n[0]*x+f.n[2]*z;if(q>1e-6&&(f.k-f.n[1]*y)/q<k){k=(f.k-f.n[1]*y)/q;n=f.n}}k*=r*(lift||1.02);return faces([x*k,y*r,z*k],n)}                      // flat-sided heads: bands and eyes stay level
    k*=r*(lift||1.02);return faces([d[0]*k,d[1]*k,d[2]*k],n)};
  const skin=(az,el,lift)=>{const d=[Math.cos(el)*Math.cos(az),-Math.sin(el),Math.cos(el)*Math.sin(az)];let k=1.02;if(pl){k=1e9;for(const f of pl){const q=f.n[0]*d[0]+f.n[1]*d[1]+f.n[2]*d[2];if(q>1e-6)k=Math.min(k,f.k/q)}}k*=r*(lift||1);return wr([d[0]*k,d[1]*k,d[2]*k])};   // the same point in model space: headgear is built on it
  return{S,wp,wr,surf,skin,pl,faces,top:S?Math.max(...S[0].map(v=>-v[1])):1.02}}
/* decal: a rounded patch (superellipse, exponent e) that lies on the head: az / el = where, ra / re = half size in radians, dome = how far its middle bulges out, tilt = slant.
   It is a real mesh: it bends with the head, is shaded by the same light, turns out of sight over the edge and is sorted with hats, hoods and hands. */
function drawHead(h,r,tip,col){const H=headKit(h,r,tip);
  if(!H.S)ball(h,r,has('wrapMask')?c3('@0'):has('gasMask')?'#292524':col);
  else M3.mesh(H.S[2].map(v=>H.wr(v.map(k=>k*r))),H.S[3],H.S[4],col);                                                       // Workshop heads: cube, pyramid, octahedron
  M3.mark('');const E=K.art.eyes,ec=c3(E.col),ty=E.type,helm=has('bucketHelm'),mid=H.skin(0,0,.001),[skr,sdy,skv]=SEAT[H.S?K.head:'circle']||SEAT.circle;
  const sf=helm?(az,el,l)=>H.wr([Math.cos(az)*1.16*l*r*skr,(-Math.sin(el)*1.16*skv+sdy)*r,Math.sin(az)*1.16*l*r*skr]):H.skin;                                                       // Tank's eyes sit on the helmet, not on the head inside it
  const decal=(az,el,ra,re,lay,m,o)=>{o=o||{};const N=M3.lod?14:26,Q=o.rings||[[1,m]],pt=[],F=[],cs=[],e=2/(o.e||2),pw1=(v,k)=>Math.sign(v)*Math.pow(Math.abs(v),k),sub=Q.length>1?1:M3.lod?2:ra>.6?6:3,X=[];      // rings: [scale x, colour, scale y], inside -> outside. Neighbours share an edge and never overlap, so nothing can flicker
    let p0=[0,0];for(const[sx,c,sy]of Q){const s1=[sx,sy==null?sx:sy];for(let k=1;k<=sub;k++){X.push([p0[0]+(s1[0]-p0[0])*k/sub,p0[1]+(s1[1]-p0[1])*k/sub]);cs.push(c)}p0=s1}
    const at1=(u,v,q)=>sf(az+u*ra/Math.max(.5,Math.cos(el)),el+v*re+(o.tilt||0)*u*ra,1.006+lay*.008+(o.dome||0)*(1-q*q));pt.push(at1(0,0,0));
    for(const[kx,ky]of X)for(let i=0;i<N;i++){const A=i/N*TAU;pt.push(at1(pw1(Math.cos(A),e)*kx,pw1(Math.sin(A),e)*ky,kx))}
    for(let k=0;k<X.length;k++)for(let i=0;i<N;i++){const j=(i+1)%N,b=1+k*N,a=b-N;F.push(k?[a+i,b+i,b+j,a+j]:[0,b+i,b+j])}
    M3.mesh(pt,F,null,cs[0],{two:1,front:1,shell:mid,norim:1,noedge:1,flat:o.flat,cs,per:N,bias:-(lay?.9+lay*.7:.3)})};
  const wh=c=>mix(c,'#ffffff',.55),glow=(az,el,k)=>{if(!K.noGlow)M3.glow(sf(az,el,1.05),r*k*.75,ec,.42+.08*Math.sin(t*3),-2.5)};
  const eye=(az,el,ra,re,o)=>{o=o||{};decal(az,el,ra,re,1,ec,{flat:1,rings:[[.6,wh(ec),.5],[1,ec]],...o});glow(az,el,Math.max(ra,re))};  const bc=has('wrapMask')?'#dc2626':has('weldHelm')?'#f59e0b':has('headband')?c3(K.art.cloth.b?K.art.cloth.b.col:'@3'):null;
  if(bc)M3.sheet([.41,.52,.63].map((e,i)=>Array.from({length:M3.lod?17:33},(_,n)=>H.skin(n/(M3.lod?16:32)*TAU-Math.PI,e,i==1?1.035:1.015))),bc,{shell:mid,front:1,norim:1});                                                  // band all the way round
  const hd=has('hoodCowl')||has('hornCowl')||has('scoutHood'),lm=has('luchaMask'),dk=mix(col,'#0a0f24',.74),vis=(ra,re,el)=>decal(0,el==null?.07:el,ra,re,0,lm?'#fef3c7':dk,{e:lm?3.2:2.7});
  if(ty!='closed'&&!helm)vis(lm?.95:hd?.8:.92,.36);
  const two=f=>{for(const s of[-1,1])f(s)};
  if(ty=='slit')two(s=>eye(s*.42,.12,.3,.105,{tilt:s*.22}));else if(ty=='cat')two(s=>{decal(s*.42,.15,.29,.17,1,ec,{flat:1,tilt:s*.2,rings:[[.16,'#14001f',.92],[.6,wh(ec),.94],[1,ec]]});glow(s*.42,.15,.29)});
  else if(ty=='rect')eye(0,.12,.62,.115,{e:4});else if(ty=='flare')eye(0,.07,.86,.075,{e:3});else if(ty=='closed')two(s=>decal(s*.4,.06,.23,poseId=='wind'?.12:.042,1,ec,{flat:1}));
  else if(ty=='furnace'){for(let i=-2;i<=2;i++)decal(i*.33,.17,.165,.21,1,ec,{e:6,flat:1,rings:[[.5,wh(ec),.4],[.78,ec,.66],[1,'#1f2937']]});glow(0,.17,.6)}
  else if(ty=='socket'||ty=='dot')two(s=>{decal(s*.4,.09,.32,.27,1,ec,{flat:1,rings:[[.34,'#ffffff'],[.56,ec,.66],[1,'#1a1626']]});glow(s*.4,.09,.17)});
  else if(ty=='dual_dot')two(s=>eye(s*.38,.07,.18,.18));else if(ty=='goggle')two(s=>decal(s*.45,.13,.38,.38,1,ec,{dome:.05,rings:[[.34,'#f97316'],[.74,ec],[1,'#a8a29e']]}));
  else if(ty=='lens'){decal(-.4,.07,.4,.4,1,ec,{dome:.05,rings:[[.32,'#083344'],[.75,ec],[1,'#475569']]});decal(.42,.05,.12,.12,1,'#f87171',{flat:1})}
  else if(ty=='monocle'){decal(-.4,.06,.35,.35,1,ec,{dome:.04,rings:[[.74,ec],[1,'#fbbf24']]});eye(.42,.07,.11,.11)}
  else if(ty=='patch'){decal(-.42,.07,.3,.3,1,'#0b1020',{flat:1});eye(.42,.07,.17,.19)}
  else if(ty=='crosshair')decal(-.26,.1,.4,.4,1,ec,{flat:1,rings:[[.28,'#ffffff'],[.78,'#101a2c'],[1,ec]]});
  else eye(0,.12,.86,.12,{e:3});  M3.mark('head');return H}

/* ---------- body surface: every strap, belt and plate is generated FROM these functions, so it fits any class, archetype and pose ----------
   torso profile rows [height above the pelvis, half width, depth in front, depth behind]. T(h, a, lift) = the skin point at height h and angle a (0 = front, +-PI = back, + = rear-arm side) */
const NV=M3.norm,AT=M3.at,cr3=M3.cross;let BD=null,SK=null,HD=null;
const UPR=[[0,3.05,0],[.12,3.1,0],[.3,2.62,.1],[.52,2.72,.42],[.78,2.12,.15],[1,1.95,0]],                                    // deltoid, biceps, elbow
 FOR=[[0,1.95,0],[.14,2.12,.05],[.3,2.32,.18],[.55,1.88,.1],[.84,1.4,0],[1,1.32,0]],                                         // brachioradialis -> wrist
 THI=[[0,3.35,0],[.16,3.55,.15],[.4,3.35,.35],[.68,2.7,.2],[.88,2.35,0],[1,2.28,0]],                                         // quadriceps -> knee
 SHI=[[0,2.28,0],[.12,2.3,.1],[.32,2.58,.6],[.56,2.05,.35],[.8,1.5,.05],[1,1.42,0]];                                         // calf -> ankle
const PC=new Map();
function prof(P,s,k,dr){const key=(P===UPR?'u':P===FOR?'f':P===THI?'t':'s')+s+'_'+k+'_'+dr;let v=PC.get(key);if(!v){if(PC.size>400)PC.clear();   // scale; k = the class's own thickness (fades in past the joint); dr = extra cloth of sleeves and boots, with a cuff at the top
  const up=P===UPR||P===THI;v=P.map(([q,r,o])=>{const f=up?1+(k-1)*Math.min(1,(1-q)*2.2):1+(k-1)*Math.min(1,q*7);return[q,r*s*f+(dr&&q>.05?dr*s*(q<.2?1.9:1):0),o*s*f]});PC.set(key,v)}return v}
const LL=[0,.12,.26,.42,.58,.76,.9,1],TH=[0,.06,.2,.42,.62,.8,.93,1.02,1.14,1.24];
function bodySet(j){const s=K.s,Q=K.art.P,q=n=>j[J[n]],Pe=q('pel'),Ch=q('chest'),v=[Ch[0]-Pe[0],Ch[1]-Pe[1],Ch[2]-Pe[2]],H=Math.hypot(...v)||1,up=NV(v),lat=(a,b)=>{const v=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],k=M3.dot(v,up),w=[v[0]-up[0]*k,v[1]-up[1]*k,v[2]-up[2]*k];return[Math.hypot(...w)<.5?[0,0,1]:NV(w),Math.hypot(...v)/2]};
  const[lS,zS]=lat(q('s0'),q('s1')),[lH,zH]=lat(q('h0'),q('h1')),bs=Math.min(s,1.9),rb=Math.sqrt(Q.k),w=Math.sqrt(Q.waist),D=bs*rb;
  const zO=zH+2.3*bs,P=[[-5.6,zH*.45,1.7*bs,2*bs],[-4,zH*.72+1.1*bs,3*bs,3.8*bs],[-1.2,zO,3.8*bs,4.8*bs],[2.4,(zO-.3*bs)*Math.sqrt(w),3.6*bs*w,4.1*bs*w],[H*.42,Math.max(5,(zO+zS)*.5*.7)*w,3.4*bs*w,3.1*bs*w],[H-7.5,zS*.82*Math.sqrt(w),4.3*D,3.9*D],[H-3.4,zS*.93,4.9*D,4.4*D],[H-.4,zS*.86,4.2*D,4.2*D],[H+2,zS*.6,3.2*D,3.5*D],[H+4.8,Math.max(3.2*bs,zS*.27),2.9*bs,3*bs]];   // hips = hip joints + half a thigh, V-shaped ribcage, sloping trapezius
 
  for(let i=1;i<P.length;i++)if(P[i][0]<P[i-1][0]+.6)P[i][0]=P[i-1][0]+.6;
  const fr=h=>{const k=cl(h/H,0,1),l=NV(AT([0,0,0],lH,1-k*k*(3-2*k),lS,k*k*(3-2*k))),e=l;return[e,cr3(e,up)]},wd=h=>M3.spl(P,h,1),df=h=>M3.spl(P,h,2),db=h=>M3.spl(P,h,3);
  BD={Pe,Ch,up,H,P,fr,wd,df,db,s,bs,rd:UPR[1][1]*s,top:P[P.length-1][0]}}
const pw=(x,e)=>Math.sign(x)*Math.pow(Math.abs(x),e);
function T(h,a,L){const B=BD,[l,f]=B.fr(h),c=pw(Math.cos(a),.88),s=pw(Math.sin(a),.88);L=L||0;return AT(AT(B.Pe,B.up,h,l,(B.wd(h)+L)*s),f,((c>0?B.df(h):B.db(h))+L)*c,l,0)}
const bp=(h,d,z)=>{const[l,f]=BD.fr(h);return AT(AT(BD.Pe,BD.up,h,f,d),l,z,l,0)},                                             // body space: height, depth (+ = front), sideways
 dep=(h,z,back)=>{const s=Math.pow(Math.min(1,Math.abs(z)/BD.wd(h)),1/.88);return(back?BD.db(h):BD.df(h))*Math.pow(1-s*s,.44)},      // how deep the skin lies under the point (h, z)
 low=(hs,zs,back)=>{let m=1e9,x=0;for(const h of hs)for(const z of zs){const d=dep(h,z,back);m=Math.min(m,d);x=Math.max(x,d)}return[m,x]};
/* strap: path(t) -> [h, a]; a closed band that starts inside the skin and stands L above it */
function strap(path,hw,L,n,m,o){const R=[];for(let i=0;i<=n;i++){const[h,a]=path(i/n),p=path(Math.min(1,i/n+.01)),q=path(Math.max(0,i/n-.01)),r=BD.wd(h)*.6+BD.df(h)*.4,x=(p[1]-q[1])*r,y=p[0]-q[0],l=Math.hypot(x,y)||1,u=x/l,v=-y/l/r,P=(k,e)=>T(h+k*hw*u,a+k*hw*v,e);R.push([P(-1,-.5),P(-1,L*.8),P(-.4,L),P(.4,L),P(1,L*.8),P(1,-.5)])}
  M3.lathe(R,m,{sh:R.slice(1).map((_,i)=>[i*6,(i+2)*6]),bias:-1.2,fit:'strap',...o})}
const belt=(h,hw,L,m,o)=>strap(t=>[h,t*TAU-Math.PI],hw,L,M3.lod?14:24,m,o);
const plateT=(h0,h1,a0,a1,L,n,m,o)=>{const R=[];for(let i=0;i<=n;i++){const a=lerp(a0,a1,i/n),e=[];for(let k=0;k<=4;k++)e.push(T(lerp(h0(i/n),h1(i/n),k/4),a,L*(k==0||k==4?.8:1)));R.push([T(h0(i/n),a,-.6),...e,T(h1(i/n),a,-.6)])}M3.lathe(R,m,{bias:-1.2,fit:'plate',...o})};   // breastplate

/* ---------- hands and grip sockets ----------
   A held shaft runs through the tunnel of the fist. The hand turns at the wrist (65 degrees at most) until that tunnel lines up with the weapon; the weapon is then drawn from the socket, not from the wrist. */
const HZ=()=>Math.min(1.5,.95*K.s)*Math.sqrt(K.art.P.haK);
function handSet(A,E,tw,w,i,pl){let d=NV([A[0]-E[0],A[1]-E[1],A[2]-E[2]]);const z=HZ(),b0=NV(cr3(d,[0,.25,1])),b1=cr3(d,b0);let up=AT([0,0,0],b0,Math.cos(tw),b1,Math.sin(tw));const A0=[A[0]-d[0],A[1]-d[1],A[2]-d[2]];
  if(w){const a=M3.dot(d,w);let p=[d[0]-w[0]*a,d[1]-w[1]*a,d[2]-w[2]*a];const l=Math.hypot(...p),g=w[0]<0?[w[1],-w[0]]:[-w[1],w[0]],k=.4*(1-Math.min(1,l*1.6));p=NV([p[0]+g[0]*k,p[1]+g[1]*k,p[2]]);const c=Math.sign(a)*Math.min(.42,Math.abs(a));d=AT([0,0,0],w,c,p,Math.sqrt(1-c*c));const u=NV(cr3(w,d));up=M3.dot(u,up)<0?u.map(v=>-v):u}
  else{const g=i?1:-1,q=Math.min(1,Math.abs(tw)/1.4),T1=tw>0?[0,-1,.2*g]:[1,-.1,0];up=[.35,-.6,.85*g].map((v,n)=>lerp(v,T1[n],q));                                             // empty hand: palms face inwards (guard, hanging arms), a straight punch turns the palm down, an uppercut turns it to the fighter
    if(pl>0){d=NV([d[0]*.35*(1-pl)+.25*pl+d[0]*(1-pl)*.65,lerp(d[1],-1,pl),lerp(d[2],0,pl)]);up=up.map((v,n)=>lerp(v,[-1,-.25,0][n],pl))}                                       // palm strike: the wrist is bent back, fingers up
    const k=M3.dot(up,d);if(Math.hypot(up[0]-d[0]*k,up[1]-d[1]*k,up[2]-d[2]*k)<.12)up=b0;else up=NV([up[0]-d[0]*k,up[1]-d[1]*k,up[2]-d[2]*k])}
  return{A:A0,d,up,z,s:cr3(d,up),o:AT(A0,d,3.5*z,up,-.55*z)}}
const bent=(S,E,W)=>{const m=[E[0]-(S[0]+W[0])/2,E[1]-(S[1]+W[1])/2,E[2]-(S[2]+W[2])/2],l=Math.hypot(...m);return l<.05?[0,0,0]:m.map(v=>v/l*Math.min(1,l/3))};   // which way the joint points (0 = straight limb)

/* ---------- cloth: Verlet in 3D (120 Hz sub-steps, 4 relaxation passes, pushed out of torso, limbs and floor), drawn through Catmull-Rom splines ---------- */
function verlet(key,nx,ny,anchor,rest,lx,ly,o){const S=K.sim||(K.sim=new Map()),n=nx*ny;let C=S.get(key);const dt=C?t-C.t:-1,fresh=!C||C.n!=n||dt<0||dt>.3;if(fresh)S.set(key,C={n,p:[],o:[],t,a:null});
  const P=C.p,O=C.o,id=(i,j)=>i*nx+j,A1=Array.from({length:nx},(_,j)=>anchor(j));if(fresh)for(let i=0;i<ny;i++)for(let j=0;j<nx;j++){P[id(i,j)]=i?rest(i,j):A1[j].slice();O[id(i,j)]=P[id(i,j)].slice()}
  const h=1/120,steps=fresh?110:Math.min(14,Math.round(dt*120)),A0=C.a&&!fresh?C.a:A1,caps=limbCaps(),g=o.g||260;
  for(let q=1;q<=steps;q++){const k=q/steps,tt=C.t+(t-C.t)*k,wd=(o.w||55)*(1.1*Math.sin(tt*2)+.45*Math.sin(tt*5.3+1.3));
    for(let j=0;j<nx;j++)for(let c=0;c<3;c++)P[j][c]=O[j][c]=lerp(A0[j][c],A1[j][c],k);
    for(let i=1;i<ny;i++)for(let j=0;j<nx;j++){const p=P[id(i,j)],v=O[id(i,j)],ph=i*.8+j*.5,ax=-(o.b||60)-wd*(.6+.4*Math.sin(tt*3-ph)),az=(o.w||55)*.8*Math.sin(tt*2.3-ph);for(let c=0;c<3;c++){const e=(p[c]-v[c])*.965+(c==0?ax:c==1?g:az)*h*h;v[c]=p[c];p[c]+=e}}
    for(let it=0;it<4;it++){const pull=(a,b,L,w)=>{const u=P[a],v=P[b],dx=v[0]-u[0],dy=v[1]-u[1],dz=v[2]-u[2],d=Math.hypot(dx,dy,dz)||1e-4,e=(d-L)/d;if(e<0&&w)return;const m=a<nx?0:.5,r=a<nx&&b<nx?0:b<nx?0:1-m;u[0]+=dx*e*m;u[1]+=dy*e*m;u[2]+=dz*e*m;v[0]-=dx*e*r;v[1]-=dy*e*r;v[2]-=dz*e*r};
      for(let i=1;i<ny;i++)for(let j=0;j<nx;j++)pull(id(i-1,j),id(i,j),ly,0);if(nx>1)for(let i=1;i<ny;i++)for(let j=1;j<nx;j++)pull(id(i,j-1),id(i,j),lx(i),0)}
    for(let i=1;i<ny;i++)for(let j=0;j<nx;j++)push(P[id(i,j)],caps,o.cape,o.m)}
  C.t=t;C.a=A1;return C}
function limbCaps(){const j=K.jj,s=K.s,q=n=>j[J[n]],o=[];for(let i=0;i<2;i++)o.push([q('h'+i),q('k'+i),3.6*s,2.6*s],[q('k'+i),q('f'+i),2.9*s,1.7*s]);return o}
function push(p,caps,cape,mg){const B=BD,v=[p[0]-B.Pe[0],p[1]-B.Pe[1],p[2]-B.Pe[2]],h=M3.dot(v,B.up);
  if(h>B.P[0][0]&&h<B.top+1.5){const[l,f]=B.fr(h),z=M3.dot(v,l),w=B.wd(h)+2.4;if(Math.abs(z)<w){const d=M3.dot(v,f),m=dep(h,Math.min(Math.abs(z),B.wd(h)*.93),1)+(cape?1.5:mg||2.6);if(cape?d>-m:d>-m&&d<m){const e=-m-d;p[0]+=f[0]*e;p[1]+=f[1]*e;p[2]+=f[2]*e}}}
  for(const[a,b,r0,r1]of caps){const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],k=cl(((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1]+(p[2]-a[2])*d[2])/(M3.dot(d,d)||1),0,1),x=p[0]-a[0]-d[0]*k,y=p[1]-a[1]-d[1]*k,z=p[2]-a[2]-d[2]*k,r=lerp(r0,r1,k)+.5,l=Math.hypot(x,y,z);if(l<r){if(cape){p[0]=a[0]+d[0]*k-Math.sqrt(Math.max(0,r*r-y*y-z*z))}else if(l>.01){const e=r/l;p[0]=a[0]+d[0]*k+x*e;p[1]=a[1]+d[1]*k+y*e;p[2]=a[2]+d[2]*k+z*e}}}
  if(p[1]>GY-.6)p[1]=GY-.6}
function cape3(len,w0,w1,m){const nx=5,ny=7,H=BD.H,zw=BD.wd(H+1.5)*.8,ly=len/(ny-1),wi=i=>lerp(Math.min(w0,zw)*2,w1*2,i/(ny-1))/(nx-1),an=j=>{const z=(j/(nx-1)*2-1)*Math.min(w0,zw);return bp(H+1.4-Math.abs(z)*.12,-dep(H+1.2,z,1)-.35,z)};
  const C=verlet('cape',nx,ny,an,(i,j)=>{const a=an(j);return[a[0]-2-i*1.2,a[1]+i*ly*.97,(j-(nx-1)/2)*wi(i)]},wi,ly,{cape:1,g:300,b:70}),g=[];for(let i=0;i<ny;i++)g.push(M3.crom(C.p.slice(i*nx,i*nx+nx),2));
  const G=[],sm=g[0].map((_,j)=>M3.crom(g.map(r=>r[j]),2));for(let i=0;i<sm[0].length;i++)G.push(sm.map(c=>c[i]));M3.sheet(G,m)}
function tail(key,o0,n,l,r,m,ph){const C=verlet(key,1,n+1,()=>o0,i=>[o0[0]-i*l*.8,o0[1]+i*l*.5,o0[2]+Math.sin(ph)*i],()=>0,l,{m:Math.max(2.6,r*1.25),g:key[0]=='s'?430:190,b:key[0]=='s'?40:120}),p=M3.crom(C.p,3),g=p.map((q,i)=>{const k=i/(p.length-1),w=r*(1.45-k*.95),a=Math.sin(t*2.2-k*3+ph)*.6,u=p[Math.max(0,i-1)],v=p[Math.min(p.length-1,i+1)],d=NV([v[0]-u[0],v[1]-u[1],v[2]-u[2]]);let e=cr3(d,[0,Math.sin(a),Math.cos(a)]);e=Math.hypot(...e)<.05?[0,1,0]:NV(e);return[AT(q,e,-w,e,0),AT(q,e,w,e,0)]});M3.sheet(g,m)}

/* ---------- head gear space: shells follow the skin of whatever head is worn; hats are re-seated per head shape [radius, y shift, height] ---------- */
const SEAT={circle:[1,0,1],square:[1.08,-.36,.95],tri:[.8,-.02,1.02],diamond:[.94,-.03,1.02]};
const ELS=[-1.2,-.95,-.785,-.615,-.35,-.1,.16,.35,.615,.785,1.1,1.35,Math.PI/2];                                                      // includes the corners of cube, pyramid and octahedron
function shell(el0,el1,open,lift,m,o){const E=ELS.filter(e=>e>el0+.04&&e<el1-.04);E.unshift(el0);E.push(el1);const N=M3.lod&&!HD.S?8:16,g=E.map(e=>{const a0=open(e),st=(TAU-2*a0)/N;return Array.from({length:N+1},(_,i)=>{let a=a0+st*i;if(HD.S&&i&&i<N){const q=(Math.round(a/(TAU/4)-.5)+.5)*TAU/4;if(Math.abs(a-q)<=st*.501)a=q}                 // a column of the shell always lies on the corners of the head
    return HD.skin(a,e,lift(a,e))})});M3.sheet(g,m,{shell:HD.skin(0,0,.001),fit:'shell',...o})}
const hoodCut=w=>e=>e>.98?0:e>.5?w*(1-(e-.5)/.48*.75):w,back=a=>Math.max(0,-Math.cos(a));

/* ---------- gear ---------- */
function gear(p,H){const g=K.gear,j=p.j,h=j[J.head],a=SK[0].o,b=SK[1].o,col=K.col,wa=p.ex[3],ca=Math.cos(wa),sa=Math.sin(wa),ct=Math.cos(p.ex[4]),st=Math.sin(p.ex[4]),r=K.hr,ZW=a[2];
  const B=(d,q)=>[a[0]+ca*d-sa*(q||0),a[1]+sa*d+ca*(q||0),ZW],S=(x,y)=>[a[0]+x*ct-y*st,a[1]+x*st+y*ct,ZW];                       // blade space (along the strike angle) / shaft space (upright staffs), both from the grip socket
  const curve=(f,n,r0,r1,m)=>{for(let i=0;i<n;i++)cap(f(i/n),f((i+1)/n),lerp(r0,r1,i/n),lerp(r0,r1,(i+1)/n),m)},quad=(q,A,C,E)=>[0,1].map(k=>(1-q)*(1-q)*A[k]+2*q*(1-q)*C[k]+q*q*E[k]);
  const fist=2.35*SK[0].z+.5;                                                                                                       // half the width of the fist: guards and blades start outside it
  M3.mark('doodle');if(g=='doodle'&&DOODLE){const D=DOODLE,s=DOODLE_INFO[D.type][2]/D.len,co=Math.cos(-D.ang),si=Math.sin(-D.ang),R=Math.max(1.1,3.5*s),all=D.strokes.reduce((n,q)=>n+q.length,0),skip=Math.max(1,Math.ceil(all/90));
    const m=v=>{const x=(v[0]-D.gx)*s,y=(v[1]-D.gy)*s;return B(x*co-y*si,x*si+y*co)};                                              // the drawing itself, stroke by stroke, as tubes
    for(const q of D.strokes){const w=q.filter((_,i)=>i%skip==0||i==q.length-1);if(w.length==1)ball(m(w[0]),R,D.col||'#e5e7eb');for(let i=1;i<w.length;i++)cap(m(w[i-1]),m(w[i]),R,R,D.col||'#e5e7eb')}}
  const at=(x,y,z)=>HD.wr([x*r,y*r,z*r]),Pt=v=>P(...v),E=j[J.pel],s=K.s,bs=BD.bs,BH=BD.H,[kr,dy,kv]=SEAT[HD.S?K.head:'circle']||SEAT.circle,hp=(x,y,z)=>at(x*kr,y*kv+dy,z*kr),sk=(az,el,l)=>HD.skin(az,el,l||1);
  const hatR=(ys,m,o)=>lathe(ys.map(([y,R,w])=>Array.from({length:16},(_,i)=>{const A=i/16*TAU;return hp(Math.cos(A)*R,y+(w||0)*Math.cos(A*2),Math.sin(A)*R)})),m,o);                       // lathe in head space
  const disc=(y,R,m,o)=>hatR([[y+.07,R*.96,.1],[y+.01,R,.1],[y-.05,R*.97,.1]],m,o),dome=(y,R,H1,m,o)=>hatR([[y+.02,R],[y-H1*.28,R*.98],[y-H1*.56,R*.86],[y-H1*.8,R*.62],[y-H1*.95,R*.32],[y-H1,R*.08]],m,o);
  const drape=(top,len,f0,f1,legs,m,o)=>{const NC=M3.lod?16:24,rows=M3.lod?[0,.45,1]:[0,.3,.62,1],e0=BD.fr(0),caps=limbCaps(),g=rows.map((q,i)=>{const y=q*len;return Array.from({length:NC},(_,n)=>{const A=n/NC*TAU,c=Math.cos(A),z=Math.sin(A);if(!i)return T(top,A,.55);let R=lerp(f0,f1,q)*(1/Math.hypot(c/.86,z));
      for(const[u,v,r0,r1]of caps.slice(0,legs))for(let k=0;k<=1;k+=.2){const Y=lerp(u[1],v[1],k);if(Y<E[1]-top+y-6||Y>E[1]-top+y+7)continue;R=Math.max(R,Math.min(17,(lerp(u[0],v[0],k)-E[0])*c+(lerp(u[2],v[2],k)-E[2])*z+lerp(r0,r1,k)+.7))}                 // the cloth hangs over the thighs instead of cutting them
      const pl=i==rows.length-1&&n%2?1.05:1;return[E[0]+c*R*pl+(q>.9?.8*Math.sin(t*2.6+A):0),E[1]-top+y+(pl>1?1.2:0),E[2]+z*R*pl]})});M3.sheet(g.map(r=>r.concat([r[0]])),m,o)};
  const plate=(a,b,w0,w1,m)=>{const d=NV([b[0]-a[0],b[1]-a[1],b[2]-a[2]]),e=NV(cr3(d,[0,0,1])),f=(o,w,k)=>[AT(o,e,w,[0,0,1],k),AT(o,e,0,[0,0,1],k*2),AT(o,e,-w,[0,0,1],k),AT(o,e,0,[0,0,1],-k)];const q=[lerp(a[0],b[0],.45),lerp(a[1],b[1],.45),lerp(a[2],b[2],.45)];lathe([f(a,w0*.6,.5),f(q,w0,.6),f(b,w1,.2)],m)};   // feather / blade plate
  const boxB=(h0,h1,d0,d1,z0,z1,m,o)=>lathe([h0,h1].map(h=>[bp(h,d0,z0),bp(h,d1,z0),bp(h,d1,z1),bp(h,d0,z1)]),m,o);                 // box in body space
  const stud=(h,a,R,H,m,o)=>{const c=T(h,a,0),n=NV(AT([0,0,0],T(h,a,1),1,c,-1)),u=NV(cr3(n,BD.up)),v=cr3(n,u),q=(k,e)=>M3.ringAt(AT(c,n,e,u,0),u,v,k,k,12);let sink=.4;for(const e of[-1,1])sink=Math.max(sink,-Math.min(0,M3.dot(NV(n),AT([0,0,0],T(h,a+e*Math.asin(Math.min(1,R/(BD.wd(h)+.1)))*.9,0),1,c,-1))));lathe([q(R*.9,-Math.min(sink,R)),q(R,H*.35),q(R*.93,H*.8),q(R*.6,H),q(R*.12,H*1.04)],m,{fit:'stud',...o,bias:-1.4+(o&&o.bias||0)});return AT(c,n,H,u,0)};   // round fitting on the skin, sunk until its edge touches
  const G3={
   backDaggers(){for(const z of[-3.6,3.6]){const d=-low([-3,-1,2.5],[z],1)[0]-.75;cap(bp(2.5,d,z),bp(8,d-3.2,z*1.25),1.35,1.35,'#7f1d1d');cap(bp(2.6,d,z),bp(-9.5,d-1.6,z*1.7),1.5,.25,'#e2e8f0');ball(bp(2.4,d,z),1.7,'#fbbf24',{norim:1})}},
   wrapMask(){ball(at(-.2,.74,0),r*.7,c3('@0'));ball(sk(Math.PI,.5,1.04),2.2,'#dc2626')},                                              // cowl gathered round the neck, knot of the headband
   hoodCowl(){shell(-.95,Math.PI/2,hoodCut(.98),(a,e)=>1.1+.13*back(a)*Math.cos(e),c3('@0'));ball(at(-.3,.92,0),r*.74,col)},
   hornCowl(){shell(-1.1,Math.PI/2,hoodCut(.9),(a,e)=>1.1+.15*back(a)*Math.cos(e),'#1e2433');ball(at(-.34,.95,0),r*.7,'#1e2433');for(const z of[-1,1])curve(q=>at(.12-.5*Math.sin(q*3),-.92-1.45*q,z*(.42+.35*q)),5,2.4,.4,'#e7e5e4')},
   scoutHood(){shell(-1.05,Math.PI/2,hoodCut(.95),(a,e)=>1.1+.15*back(a)*Math.cos(e),c3('@0'));const o=sk(Math.PI,.55,1.05);cap(o,[o[0]-r*1.05,o[1]-r*.3,o[2]],r*.62,.8,c3('@0'),{n:3})},
   ribs(){for(let i=0;i<3;i++)strap(q=>[BH-3-i*3.4-Math.abs(q-.5)*2.4,lerp(-1.35,1.35,q)],.6,.45,10,'#475569')},
   wingHelm(){const n=ELS.filter(e=>e>.2).length;shell(.16,Math.PI/2,()=>0,()=>1.08,'#fbbf24',{cs:['#d97706'].concat(Array(n).fill('#fbbf24'))});
     for(const z of[-1,1])for(let i=0;i<4;i++){const o=sk(z*(1.7+i*.1),.5+i*.1,1.04);plate(o,[o[0]-(1.15+i*.04)*r,o[1]-(1.65-i*.45)*r,o[2]+z*(.4+.08*i)*r],2.5,.5,i%2?'#fde68a':'#f59e0b')}plate(sk(0,.72,1.1),sk(0,-.3,1.14),1.4,.6,'#fef3c7')},
   kilt(){drape(1.2,14,6,12,2,'#f0fdfa');belt(1.6,1.6,1,'#fbbf24')},
   breastplate(){plateT(q=>BH-8.4+1.8*Math.sin(q*Math.PI),q=>BH+1.6-1.9*Math.sin(q*Math.PI),-1.32,1.32,1.1,12,'#fbbf24');strap(q=>[BH-3.6,lerp(1.25,TAU-1.25,q)],1.1,.7,12,'#b45309')},
   roundShield(){const z=SK[1].z,n=[.8,0,.6],u=[-.6,0,.8],o=AT(b,n,1.7*z+.8,u,0),R=(q,k)=>M3.ringAt(AT(o,n,k,u,0),u,[0,1,0],q,q,20);lathe([R(12,-.9),R(12.7,-.3),R(12.7,.8),R(10.4,1.5)],'#fde68a');lathe([R(10.6,1),R(8.6,2.1),R(5.6,3),R(2.5,3.4)],'#0f766e',{bias:-1});ball(AT(o,n,3.6,u,0),2.8,'#fde68a',{norim:1,bias:-2});cap(AT(o,n,-1.1,u,3.2),AT(o,n,-1.1,u,-3.2),.9,.9,'#78350f',{norim:1})},
   bucketHelm(){const oc=[[-1.2,.42],[-1.14,.78],[-.95,1.08],[-.3,1.14],[.55,1.14],[.98,1.15],[1.2,.98],[1.24,.8]].map(([y,R])=>Array.from({length:16},(_,i)=>{const A=(i+.5)/16*TAU;return hp(Math.cos(A)*R,y,Math.sin(A)*R)}));lathe(oc,'#94a3b8');for(const y of[-.74,.8])for(let i=0;i<8;i++){const A=(i+.5)/8*TAU;ball(hp(Math.cos(A)*1.14,y,Math.sin(A)*1.14),1.1,'#e2e8f0',{norim:1})}plate(hp(.55,-1.19,0),hp(-.6,-1.19,0),2.6,2.4,col)},
   pauldrons(){for(const i of[0,1]){if(K.off&&K.off['a'+i])continue;const S0=j[J['s'+i]],E0=j[J['e'+i]],z=i?1:-1,[l]=BD.fr(BH),d=NV([E0[0]-S0[0],E0[1]-S0[1],E0[2]-S0[2]]);let u=NV(AT([0,0,0],l,z*.6,BD.up,.85));const k=M3.dot(u,d);if(k>-.72){let q=[u[0]-d[0]*k,u[1]-d[1]*k,u[2]-d[2]*k];q=Math.hypot(...q)<.1?l.map(v=>v*z):NV(q);u=AT([0,0,0],d,-.72,q,.694)}   // a cap strapped to the upper arm: it always turns its open side to the arm
     const e=NV(cr3(u,[1,.1,.2])),f=cr3(u,e),Rd=BD.rd,Rp=Rd*1.18+1.5,ro=[[.12,Rp],[.42,Rp],[.75,Rp],[1.08,Rp*1.01],[1.4,Rp*1.03],[1.5,Rp*1.1],[1.68,Rp*1.09],[1.78,Rd*.98]],g=ro.map(([q,R])=>Array.from({length:17},(_,n)=>{const A=n/16*TAU;return AT(AT(S0,u,Math.cos(q)*R,e,Math.sin(q)*R*Math.cos(A)),f,Math.sin(q)*R*Math.sin(A),f,0)}));
     M3.sheet([g[0].map(()=>AT(S0,u,Rp,u,0))].concat(g),'#94a3b8',{shell:S0,fit:'cap'+i,cs:['#94a3b8','#94a3b8','#94a3b8','#94a3b8','#94a3b8',col,col,'#64748b']});for(let n=0;n<5;n++)ball(g[4][n*3+1],1,'#e2e8f0',{norim:1})}},
   chestCore(){const h=BH-4.4;stud(h,0,Math.min(7,BD.wd(h)*.62),1.6,'#64748b');const c=stud(h,0,Math.min(4.8,BD.wd(h)*.42),2.8,'#fbbf24',{bias:-1});M3.glow(c,9,'#f59e0b',.8,-2)},
   chainBelt(){for(let i=0;i<18;i++){const A=i/18*TAU;ball(T(1.2-Math.max(0,Math.cos(A))*2,A,.7),1.9,i%2?'#cbd5e1':'#94a3b8',{norim:1})}},
   champBelt(){belt(1.4,2.6,1.3,'#b45309');stud(1.4,0,4.8,2.1,'#fbbf24');stud(1.4,0,2.6,2.9,'#fef3c7',{bias:-.5});for(const z of[-1,1])stud(1.4,z*.95,2.2,1.9,'#fbbf24')},
   luchaMask(){for(const z of[-1,1])curve(q=>at(-.1+.5*q,-.82-.95*q,z*(.5+.25*q)),4,3,.4,'#fbbf24');shell(-1.2,Math.PI/2,hoodCut(1.2),()=>1.045,'#7c2d12')},
   kneeBraces(){for(const i of[0,1]){if(K.off&&K.off['l'+i])continue;const k=j[J['k'+i]],h=j[J['h'+i]],f=j[J['f'+i]],q=bent(h,k,f),u=NV([h[0]-k[0],h[1]-k[1],h[2]-k[2]]),v=NV([f[0]-k[0],f[1]-k[1],f[2]-k[2]]),R=THI[5][1]*s;cap(AT(k,u,2.6*s,v,0),AT(k,v,2.6*s,u,0),R*1.02+.5,R*1.02+.5,'#1c1917',{n:2,norim:1});ball(AT(k,q,R*.55,q,0),R*.86,'#fbbf24',{norim:1})}},
   cavalier(){disc(-.5,1.95,'#7f1d1d');dome(-.5,.98,1.15,'#7f1d1d',{bias:-.3});hatR([[-.52,1.01],[-.62,1.02],[-.72,1]],'#facc15',{bias:-.5});curve(q=>hp(-.1-2.3*q,-1.15-1.6*Math.sin(q*2.6)*(1-.35*q),.7),8,2.6,.9,'#fef9c3')},
   ruff(){const o=j[J.neck],n=12;for(let i=0;i<n;i++){const A=i/n*TAU,q=T(BD.top-1.2,A,0),k=[q[0]-BD.Pe[0],q[1]-BD.Pe[1],q[2]-BD.Pe[2]];ball(T(BD.top-1.4,A,1.1),2.1,'#fef9c3',{norim:1})}},
   quiver(){const d=-low([BH-9,BH-5,BH-1],[-2,2],1)[1]-3.4,u=bp(BH+1,d-1,-6),v=bp(BH-15,d+.6,5);cap(v,u,3.7,4.2,'#78350f',{n:4});cap(AT(v,NV([u[0]-v[0],u[1]-v[1],u[2]-v[2]]),16,[0,0,0],0),u,4.5,4.6,'#d6a26a');for(let i=0;i<4;i++){const o=bp(BH,d-2+i%2*2,-7+i*1.1),e=bp(BH+8+i%2,d-5+i%2*2,-11.5+i*1.3);cap(o,e,.6,.6,'#d6a26a');ball(e,1.7,i%2?'#fef3c7':'#f87171',{norim:1})}},
   strap(){strap(q=>[lerp(BH+1.8,3.2,q),lerp(-.95,1.05,q)],1.15,.6,14,'#78350f');strap(q=>[lerp(3.2,BH+1.8,q),lerp(1.05,TAU-.95,q)],1.15,.6,14,'#78350f');stud(BH*.55,.08,1.6,1.3,'#fbbf24')},
   wizardHat(){disc(-.42,2,col);hatR([[-.44,1.06],[-.8,.93],[-1.3,.7],[-1.8,.47],[-2.2,.3],[-2.35,.24]],c3('@0'));curve(q=>hp(...[0,1,2].map(k=>k==2?0:quad(q,[0,-2.25],[-.3,-3.1],[-1.5,-2.6])[k])),6,r*.25*kr,.9,c3('@0'));hatR([[-.52,1.06],[-.64,1.05],[-.76,1.01]],'#fbbf24',{bias:-.5});ball(hp(-1.55,-2.55,0),2,'#fef08a');ball(hp(.98,-.88,0),2.2,'#fef08a',{bias:-1})},
   robe(){drape(2,21,6.5,11.5,4,c3('@0'));belt(2.2,1.1,.9,'#fbbf24')},spellbook(){const o=bp(BH-4+Math.sin(t*1.7)*3,-22-Math.sin(t*1.1),6),box=(f,x0,y0,z0,x1,y1,z1,m,b)=>lathe([x0,x1].map(x=>[f(x,y0,z0),f(x,y1,z0),f(x,y1,z1),f(x,y0,z1)]),m,{bias:b||0});for(const k of[-1,1]){const f=(x,y,z)=>[o[0]+x,o[1]+y-Math.abs(z)*.3,o[2]+z*k];box(f,-6,-1.2,0,6,1.2,9,'#6b21a8');box(f,-5,-2.4,.3,5,-1.2,8,'#faf5ff',-.5)}},
   runes(){for(const q of[a,b]){const o=Pt([q[0]+2,q[1]-1,q[2]]);put(o.z-4,()=>{c.save();c.globalCompositeOperation='lighter';c.strokeStyle='#d8b4fe';c.lineWidth=2;c.globalAlpha=.75;for(const R of[8,5]){const rr=pr(R,o);c.beginPath();c.ellipse(o.x,o.y,rr*.7,rr,0,0,TAU);c.stroke()}c.beginPath();for(let i=0;i<4;i++){const A=t*1.5+i*TAU/3;c.lineTo(o.x+Math.cos(A)*pr(8,o)*.7,o.y+Math.sin(A)*pr(8,o))}c.stroke();c.restore()})}},
   fuelTanks(){const d=-low([BH-11,BH-6,BH-2],[5],1)[1]-2.9-(HD.S?3.3:0);for(const z of[-4.6,4.6]){cap(bp(BH-11.2,d,z),bp(BH-1.5,d-.6,z),4,4,'#dc2626',{n:3});cap(bp(BH+.5,d-.8,z),bp(BH+4,d-1.8,z),2,1.6,'#a8a29e');const l=10+Math.sin(t*13+z)*3;cap(bp(BH+5,d-2.4,z),bp(BH+5+l*.75,d-2.4-l*.75+Math.sin(t*9+z)*1.5,z*1.3),2.4,.3,'#fb923c',{norim:1});cap(bp(BH+5,d-2.4,z),bp(BH+5+l*.42,d-2.4-l*.42,z*1.15),1.4,.3,'#fef08a',{norim:1,bias:-1})}
     for(const h of[BH-11,BH-4]){const w=Math.min(6.5,BD.wd(h)*.72);boxB(h-.7,h+.7,d-1,-low([h],[0,w],1)[0]+.7,-w,w,'#57534e')}for(const z of[-1,1])strap(q=>[lerp(8,BH+1.6,q),z*(.62+.12*q)],.9,.55,8,'#57534e')},                      // tank rack against the back + shoulder straps
   gasMask(){shell(.46,Math.PI/2,()=>0,()=>1.06,col,{norim:1});for(const z of[-1,1]){ball(sk(z*.68,-.62,1.12),r*.42,'#78716c',{bias:-2});ball(sk(z*.68,-.62,1.42),r*.25,'#fb923c',{glow:'#f97316',bias:-3})}},
   toolPack(){const hs=[BH-8,BH-3,BH+2],[d,x]=low(hs,[0,7],1),D0=-d+.5,D1=-x-9;boxB(BH-8.5,BH+4,D1,D0,-7,7,'#475569');boxB(BH-4.5,BH-2,D1-.5,D0+.2,-7.4,7.4,'#f59e0b',{bias:-.3});boxB(BH-7,BH-5.4,D1-1.6,D1+.2,-4,4,'#64748b',{bias:-.2});for(const[z,l]of[[-5,16],[5,10]]){cap(bp(BH+3,(D0+D1)/2,z),bp(BH+3+l,(D0+D1)/2-4,z),.7,.7,'#cbd5e1');ball(bp(BH+4+l,(D0+D1)/2-4.1,z),1.9,z<0?'#f87171':'#fbbf24',z<0?{glow:'#f87171'}:0)}},
   harness(){for(const z of[-1,1])strap(q=>[lerp(2.4,BH+2,q),z*(.7-.14*q)],1.1,.6,10,'#78350f');strap(q=>[BH-5.5,lerp(-.66,.66,q)],.9,.6,8,'#78350f');stud(BH-5.5,0,1.7,1.4,'#fbbf24')},
   toolBelt(){belt(1.2,1.9,1.1,'#78350f');for(const z of[-1,1]){const w=BD.wd(-1.5);boxB(-6,1.6,-2.6,2.8,z*(w-1),z*(w+3.4),'#92400e');boxB(-.4,1.9,-2.9,3.1,z*(w-1),z*(w+3.8),'#b45309',{bias:-.2})}stud(1.2,0,2,1.7,'#fbbf24')},
   weldHelm(){const lid=[[-.55,-.78],[.9,-1.18],[1.5,-1.78],[1.1,-2.3],[.3,-2.2],[-.1,-1.95]],dyl=HD.S?-(HD.top-1.02):0,L=(x,y,z)=>at(x,y+dyl*.9,z);lathe([-.85,-.6,.6,.85].map(z=>lid.map(([x,y])=>L(x,y+(Math.abs(z)>.7?.08:0),z))),'#475569',{wind:1});lathe([-.55,.55].map(z=>[[1.36,-1.62],[1.56,-1.72],[1.24,-2.2],[1.06,-2.14]].map(([x,y])=>L(x,y,z))),'#0e7490',{bias:-1});
     for(const z of[-1,1]){const o=sk(z*Math.PI/2,.42,1.03);ball(o,2.3,'#f59e0b',{norim:1});cap(o,L(-.35,-1,z*.86),1.1,1.1,'#64748b',{norim:1})}},                                                                      // the raised visor hangs on two hinges
   monkHead(){for(const z of[-1,1])ball(sk(z*1.65,-.02,1),2,col);for(let i=0;i<3;i++)ball(sk(0,.75+i*.24,1.005),.85,'#7c2d12',{norim:1})},
   robeSash(){strap(q=>[lerp(BH+2,2,q),lerp(-.85,.8,q)],2.7,.8,14,'#f59e0b');strap(q=>[lerp(2,BH+2,q),lerp(.8,TAU-.85,q)],2.7,.8,14,'#f59e0b');belt(1.2,1.9,1.3,'#dc2626')},
   prayerBeads(){for(let i=0;i<18;i++){const A=i/18*TAU+t*.3,f=(1+Math.cos(A))/2,R=i%6?1.7:2.5;ball(T(lerp(BD.top-1.6,BH-6.5,f*f*(3-2*f)),A,R*.6),R,i%6?'#b45309':'#fbbf24',{norim:1})}},
   chiAura(){for(const i of[0,1]){const e=j[J['e'+i]],w=j[J['a'+i]];for(let k=0;k<4;k++){const o=Pt([lerp(e[0],w[0],k/3),lerp(e[1],w[1],k/3),lerp(e[2],w[2],k/3)]);put(o.z-3,()=>{c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.13+.07*Math.sin(t*5-k);c.fillStyle='#fde047';c.beginPath();c.arc(o.x,o.y,pr(6.5,o),0,TAU);c.fill();c.restore()})}}},
   smoke(){for(let i=0;i<14;i++){const f=j[J[(i<8?'f':'e')+i%2]],q=(t*.7+i*.137)%1,o=Pt([f[0]-3-q*13,f[1]-q*8,f[2]+Math.sin(t*2+i)*3]);put(o.z,()=>{c.save();c.globalAlpha=.4*(1-q);c.fillStyle='#4c1d95';c.beginPath();c.arc(o.x,o.y,pr(3+q*5,o),0,TAU);c.fill();c.restore()})}},
   spikeHair(){shell(.42,Math.PI/2,e=>e<.6?.8:0,()=>1.05,'#312e81',{norim:1});for(let i=0;i<13;i++){const A=i/13*TAU,e=i%2?.55:1.05,l=1.75+.3*Math.sin(i*7),x=Math.cos(e)*Math.cos(A)-.25,y=-Math.sin(e),z=Math.cos(e)*Math.sin(A);if(x>.35)continue;cap(at(x*.8,y*.8,z*.8),at(x*l,y*l+Math.sin(t*3+i)*.06,z*l),4,.3,'#312e81')}},
   kabuto(){const d='#2e2452';shell(.3,Math.PI/2,()=>0,()=>1.1,d);shell(-.6,.3,()=>1.35,(a,e)=>1.08+.3*back(a)*(.3-e),d,{norim:1});for(let i=0;i<9;i++){const o=[...Array(2)].map((_,k)=>sk(1.5+(i+k)/9*(TAU-3),-.1,1.24+.05*back(1.5+(i+k)/9*(TAU-3))));cap(o[0],o[1],.7,.7,'#dc2626',{norim:1})}
     for(const z of[-1,1])plate(sk(z*.3,.62,1.06),at(.95,-2.15,z*.95),2.4,.5,'#fbbf24');ball(sk(0,.55,1.12),1.9,'#fbbf24',{norim:1,bias:-1});for(let i=0;i<8;i++)cap(sk(-1.2+i*.3,.4,1.13),sk(-.9+i*.3,.4,1.13),1.05,1.05,'#dc2626',{norim:1,bias:-1})},
   lamellar(){const d='#2e2452';drape(1,9.5,6,10,2,'#3d3170');plateT(q=>2.6,q=>BH+1.2-1.7*Math.sin(q*Math.PI),-1.45,1.45,1.05,12,d);for(const k of[.3,.6])strap(q=>[lerp(2.6,BH,k),lerp(-1.4,1.4,q)],.5,1.5,12,'#dc2626');strap(q=>[BH-3.4,lerp(1.35,TAU-1.35,q)],1,.7,12,d);belt(1.6,1.3,1.5,'#fbbf24')},
   tricorn(){const d='#1e3a5f',N=24,up=A=>1-Math.pow(Math.abs(Math.cos(A*1.5)),1.4),rg=(y,R,k,u)=>Array.from({length:N},(_,i)=>{const A=i/N*TAU;return hp(Math.cos(A)*(R+k*(1-up(A))),y-u*up(A),Math.sin(A)*(R+k*(1-up(A))))});
     lathe([rg(-.42,1,0,0),rg(-.44,1.28,.6,.5),rg(-.52,1.27,.58,.52),rg(-.52,.98,0,0)],d);dome(-.48,.98,.95,d,{bias:-.3});for(let i=0;i<N;i++){const r1=rg(-.5,1.3,.6,.52);cap(r1[i],r1[(i+1)%N],.75,.75,'#fbbf24',{norim:1})}ball(sk(0,.72,1.36),2.5,'#f8fafc',{norim:1,bias:-3})},
   pirateBeard(){for(let i=0;i<7;i++){const A=(i-3)*.33,o=sk(A,-.62,.98),l=.95-.13*Math.abs(i-3);cap(o,[o[0]+r*.12,o[1]+r*l+Math.sin(t*2+i)*.4,o[2]*1.02],r*.27,.5,'#7c2d12')}},
   seaCoat(){const d='#1e3a5f';for(const z of[-1,1])plateT(q=>2.2,q=>BH+1.4,z*.55,z*(Math.PI-.02),1,10,d);for(const z of[-1,1])strap(q=>[lerp(2.4,BH+.6,q),z*.55],.55,1.5,8,'#fbbf24');belt(1.4,1.7,1.5,'#451a03');stud(1.4,0,2.6,2.1,'#fbbf24')},
   hookHand(){if(K.off&&K.off.a1)return;const H=SK[1],z=H.z,o=H.o,p=(x,y)=>AT(o,H.d,x,H.up,y);cap(p(-1.2*z,0),p(1.6*z,0),3.1*z,2.9*z,'#451a03');cap(p(1.2*z,0),p(4*z,0),.95,.95,'#e2e8f0');curve(q=>{const A=Math.PI*.5-q*Math.PI*1.25;return p(4*z+4.2*Math.cos(A),4.2-4.2*Math.sin(A))},9,.95,.4,'#e2e8f0')},
   ragScarf(){shell(-1.2,-.12,()=>0,(a,e)=>1.1+.1*back(a),'#1e1b4b');ball(at(-.1,.95,0),r*.72,'#1e1b4b')},
   floatRings(){for(let i=0;i<3;i++){const q=(t*.6+i/3)%1,R=7+q*10,y=GY-6+q*5,rr=.8*(1-q)+.1;for(let n=0;n<16;n++){const A=n/16*TAU,Z=(n+1)/16*TAU;cap([E[0]+Math.cos(A)*R,y,Math.sin(A)*R],[E[0]+Math.cos(Z)*R,y,Math.sin(Z)*R],rr,rr,col,{norim:1})}}}};
  for(const n of K.art.accessories)if(G3[n]){M3.mark(n);G3[n]()}
  M3.mark('cloth');if(K.art.cloth.c&&!K.noCloth)cape3(K.art.cloth.c.seg*7*.75,7,K.art.cloth.c.r1*.95,c3(K.art.cloth.c.col));
  // ----- weapons: same shapes as the 2D WEAPON table, d = along the weapon from the grip socket, q = across it -----
  M3.mark('weapon');const gr=p.ex[6]||0,W=(d,q)=>B(d-gr,q),k=K.wk;
  if(k=='bow'){curve(q=>S(...quad(q,[-7,-26],[8.6,0],[-7,26]).map((v,i)=>i?v:v-.8)),14,1.6,1.6,'#92400e');cap(S(0,-4.4),S(0,4.4),2,2,'#451a03',{bias:-.2});const n0=S(-7-p.ex[5],0),k1=cl((p.ex[5]-8)/22,0,1),nock=p.ex[5]>8?[lerp(n0[0],b[0],k1),lerp(n0[1],b[1],k1),lerp(ZW,b[2],k1*.35)]:n0;
    for(const e of[-26,26])cap(S(-7.8,e),nock,.45,.45,'#e5e7eb',{norim:1,n:2});if(p.ex[5]>8){cap(nock,S(16,0),.6,.6,'#d6a26a',{n:5});cap(S(16,0),S(22,0),1.7,.2,'#e2e8f0')}}
  if(k=='staff'){const fl=poseId=='guard',O=fl?bp(BH+1+Math.sin(t*1.7+1)*2.4,-13-BD.db(BH-3)*.4,-15):0,Y=y=>fl?[O[0]+y*.06,O[1]+y,O[2]]:S(0,y);cap(Y(fl?Math.min(32,GY-2-O[1]):32),Y(-42),1.4,1.4,'#7c4a21',{n:8});for(const z of[-4,4])cap(Y(-42),[Y(-53)[0],Y(-53)[1],Y(-53)[2]+z],1.1,.9,'#fbbf24');ball(Y(-52),4.6,'#e9d5ff',{glow:'#c084fc'})}
  if(k=='rapier'){const g=Math.max(2,fist);cap(W(-g-3.5),W(g),1.4,1.4,'#451a03');ball(W(-g-4),2,'#fbbf24');for(let i=0;i<12;i++){const A=i/12*TAU,o=W(g,Math.cos(A)*4.6);ball([o[0],o[1],o[2]+Math.sin(A)*4.6],1.25,'#fbbf24',{norim:1})}curve(q=>{const o=W(lerp(g,-g-3,q),4.4*Math.sin(q*Math.PI)+.6);return o},6,.8,.8,'#fbbf24');cap(W(g),W(46),1.1,.3,'#fef9c3',{n:4})}
  if(k=='scythe'){cap(W(-32),W(50),1.6,1.6,'#57534e',{n:9});curve(q=>W(...quad(q,[48,0],[68,14],[42,44])),14,3,.4,'#e2e8f0');cap(W(46),W(52,-9),2.4,.4,'#94a3b8')}
  if(k=='hammer'){cap(W(-13),W(32),2.1,2.1,'#78350f',{n:5});ball(W(-14),2.8,'#94a3b8');const f=(x,y,z)=>{const o=W(x,y);return[o[0],o[1],o[2]+z]},box=(x0,y0,z0,x1,y1,z1,m,b)=>lathe([x0,x1].map(x=>[f(x,y0,z0),f(x,y1,z0),f(x,y1,z1),f(x,y0,z1)]),m,{bias:b||0});box(30,-14,-7,45,14,7,'#94a3b8');box(29.4,-4,-7.4,45.6,4,7.4,col,-.5)}
  if(k=='spear'){cap(W(-24),W(55),1.4,1.4,'#e2e8f0',{n:8});ball(W(-24.5),2.3,'#fbbf24');cap(B(-fist-3),B(fist+3),2,2,'#0f766e',{n:2});cap(W(55),W(71),3.4,.2,'#fef9c3');ball(W(57),2.6,'#fbbf24',{glow:'#5eead4'})}
  if(k=='wrench'){cap(W(-6),W(22),2,2,'#64748b',{n:3});cap(W(-fist-2.5),W(fist+2),2.5,2.5,'#dc2626',{bias:-.3});ball(W(24),4,'#cbd5e1');for(const e of[-1,1]){cap(W(24,e*4),W(31,e*6.5),2.6,2.4,'#cbd5e1');cap(W(31,e*6.5),W(36,e*3.6),2.4,1.6,'#cbd5e1')}}
  if(k=='torch'){cap(W(-6),W(15),3,3,'#78716c',{n:2});cap(W(fist+1),W(fist+7),3.4,3.4,'#dc2626',{bias:-.3});cap(W(15),W(24),2.1,2.1,'#44403c');const l=8+Math.sin(t*17)*2;cap(W(25),W(25+l),2.6,.3,'#fb923c',{norim:1});ball(W(26),1.7,'#fef08a',{glow:'#f97316'})}
  if(k=='katana'){const g=Math.max(2,fist);cap(W(-g-6),W(g),1.4,1.4,'#1f1a38');ball(W(-g-6.2),1.5,'#fbbf24',{norim:1});cap(W(g+.4,-3.2),W(g+.4,3.2),1,1,'#fbbf24');curve(q=>W(...quad(q,[g+.6,0],[30,2.2],[50,-5.2])),10,1.5,.4,'#f1f5f9')}
  if(k=='cutlass'){const g=Math.max(2,fist);cap(W(-g-3),W(g),1.5,1.5,'#451a03');cap(W(g+.4,-3.6),W(g+.4,4),1.1,1.1,'#fbbf24');curve(q=>W(lerp(g,-g-3,q),4.6*Math.sin(q*Math.PI)+1),6,.9,.9,'#fbbf24');curve(q=>W(...quad(q,[g+.6,0],[26,6],[39,-6])),9,2.6,.5,'#cbd5e1')}
  const kn=(o,A)=>{const u=Math.cos(A),v=Math.sin(A),e=d=>[o[0]+u*d,o[1]+v*d,o[2]],g=Math.max(4,fist);cap(e(-g),e(g),1.3,1.3,'#312e81');cap(e(g),e(g+4),.8,2.8,'#c7d2fe');cap(e(g+4),e(g+14),2.8,.2,'#c7d2fe');ball(e(-g-1.8),1.7,'#a5b4fc')};
  if(k=='kunai'){kn(a,wa);kn(b,K.w1)}
  if(k=='dagger'&&poseId!='guard'){const g=Math.max(3,fist);cap(W(-g-1),W(g),1.4,1.4,'#7f1d1d');cap(W(g,-2.8),W(g,2.8),1,1,'#fbbf24');cap(W(g),W(g+19),1.9,.2,'#e0f2fe')}M3.mark('')}

/* ---------- fighter ---------- */
const DRESS={ninja:{fore:'@0',shin:'@0'},brawler:{fore:'#fef3c7',hand:'#fffbeb',shin:'#292524'},valkyrie:{shin:'#fbbf24'},tank:{fore:'#64748b',hand:'#94a3b8',shin:'#64748b'},grappler:{shin:'#7c2d12'},duelist:{shin:'#451a03',fore:'#fef9c3'},ranger:{fore:'#78350f',shin:'#78350f'},mage:{fore:'@0'},pyro:{fore:'#44403c',hand:'#57534e',shin:'#292524'},engineer:{fore:'#92400e',shin:'#92400e'},monk:{fore:'#fef3c7',shin:'#fef3c7',foot:'@m'},shadow:{fore:'#312e81',shin:'#312e81'},samurai:{fore:'#2e2452',shin:'#2e2452',foot:'#f8fafc'},pirate:{fore:'#1e3a5f',shin:'#292524'}};   // sleeves, gloves, boots
function fighter(p){const s=K.s,Q=K.art.P,D3=DRESS[K.art.dress3]||{},cS=D3.shin?c3(D3.shin):K.col,cA=D3.fore?c3(D3.fore):K.col,cH=D3.hand?c3(D3.hand):null,cF=D3.foot?c3(D3.foot):cS,col=K.col,skinL=mix(col,'#ffffff',.3),off=K.off||{},wk=K.wk,free=wk=='dagger'&&poseId=='guard'||wk=='staff'&&poseId=='guard';
  p={...p,j:p.j.slice()};const j=p.j,q=n=>j[J[n]],wa=p.ex[3],ax=wk=='bow'||wk=='staff'?[-Math.sin(p.ex[4]),Math.cos(p.ex[4]),0]:[Math.cos(wa),Math.sin(wa),0];K.jj=j;bodySet(j);
  const e1=q('e1'),a1=q('a1');K.w1=poseId=='guard'?wa:Math.atan2(a1[1]-e1[1],a1[0]-e1[0]);
  const w0=(wk||K.gear=='doodle'&&DOODLE)&&!free?ax:null;SK=[handSet(q('a0'),q('e0'),p.tw?p.tw[0]:0,w0,0,p.pw?p.pw[0]:0),handSet(a1,e1,p.tw?p.tw[1]:0,wk=='kunai'?[Math.cos(K.w1),Math.sin(K.w1),0]:null,1,p.pw?p.pw[1]:0)];
  if(wk=='hammer'&&!off.a1&&(poseId=='guard'||poseId=='play')){const o=SK[0].o,k=-2*2.35*SK[0].z-.6,g=[o[0]+ax[0]*k,o[1]+ax[1]*k,o[2]],S=q('s1'),l1=Math.hypot(e1[0]-S[0],e1[1]-S[1],e1[2]-S[2]),l2=Math.hypot(a1[0]-e1[0],a1[1]-e1[1],a1[2]-e1[2]),b0=SK[1].o,ds=Math.hypot(b0[0]-g[0],b0[1]-g[1]);   // two-handed weapon: the rear fist closes round the shaft next to the lead fist
    if(ds<13){let A=a1,E=e1;for(let i=0;i<5;i++){const c=SK[1].o,T0=[A[0]+g[0]-c[0],A[1]+g[1]-c[1],A[2]+g[2]-c[2]],[e,a]=M3.ik3(S,T0,l1,l2,AT([0,0,0],bent(S,e1,a1),1,[0,.1,.05],1));E=e;A=a;SK[1]=handSet(A,E,0,ax,1)}j[J.e1]=E;j[J.a1]=A;K.two=Math.hypot(...[0,1,2].map(i=>SK[1].o[i]-g[i]))}}
  // ---- torso: ONE lofted 12-sided skin, pelvis -> waist -> ribcage -> trapezius (twists between the real hip and shoulder lines)
  M3.mark('torso');const B=BD,hs=(M3.lod?[0,.06,.2,.42,.68,.86,1]:[0,.05,.14,.24,.36,.48,.6,.72,.83,.92,1]).map(k=>lerp(B.P[0][0],B.top,k)),shade=mix(col,'#000000',.2),rings=hs.map(h=>Array.from({length:12},(_,i)=>T(h,(i+.5)/12*TAU,0)));
  lathe(rings,col,{cs:hs.slice(1).map((h,i)=>(h+hs[i])/2<3?shade:col)});
  const hd=q('head'),nk=q('neck'),nb=AT(B.Pe,B.up,B.H+1,B.up,0),hb=(M3.mark('neck'),1)&&[lerp(nk[0],hd[0],.5),lerp(nk[1],hd[1],.5),lerp(nk[2],hd[2],.5)];M3.skin(M3.crom([nb,nk,hb],3),[3.7,3.25,2.9,2.7,2.65,2.75,2.9].map(v=>v*B.bs*Math.min(1.1,K.hr/10)),[col],[0,0,1]);        // neck: trapezius -> under the skull
  for(let i=0;i<2;i++){const S=q('s'+i),E=q('e'+i),A=q('a'+i),h=q('h'+i),k=q('k'+i),f=q('f'+i),pf=p.ex[1+i];M3.mark('arm'+i);
    if(off['a'+i])cap(S,[lerp(S[0],E[0],.4),lerp(S[1],E[1],.4),lerp(S[2],E[2],.4)],3*s,2.4*s,col);
    else{const v=bent(S,E,A),bi=AT([0,0,0],v,-1,[.15,0,0],1);M3.limb(S,E,A,prof(UPR,s,1,0),prof(FOR,s,Q.foK,D3.fore?.2:0),col,cA,bi,bi);                                                  // biceps in the crook of the elbow
      const H=SK[i];M3.mark('hand'+i);{const u=NV([A[0]-E[0],A[1]-E[1],A[2]-E[2]]),fp=prof(FOR,s,Q.foK,D3.fore?.2:0),r=fp[fp.length-1][1]*1.1;M3.cap(AT(A,u,-1.7*s,u,0),AT(A,u,.1*s,u,0),r,r,p.hot&&p.hot[i]?p.hot[i]:cH||skinL,{joint:1.1*s})}                      // wrist joint: the rounded end of the glove, laid over the seam with the sleeve
      M3.hand(H.A,H.d,H.up,H.z,p.op?p.op[i]:0,p.hot&&p.hot[i]?p.hot[i]:cH||skinL,{lod:K.lod|0,m:i?1:-1})}
    M3.mark('leg'+i);if(off['l'+i]){cap(h,[lerp(h[0],k[0],.45),lerp(h[1],k[1],.45),lerp(h[2],k[2],.45)],3.4*s,2.8*s,col);continue}
    const v=bent(h,k,f),fw=AT([0,0,0],v,1,[.35,0,0],1);M3.limb(h,k,f,prof(THI,s,Q.thK,0),prof(SHI,s,1,D3.shin?.22:0),col,cS,fw,fw.map(x=>-x));                                          // quadriceps in front, calf behind
    M3.mark('foot'+i);const z=Math.min(1.5,s),ff=p.ff&&p.ff[i],yw=ff?0:cl(Math.atan2(v[2],Math.max(.2,v[0])),-.6,.6)*Math.min(1,Math.hypot(v[0],v[2])),toe=ff?0:pf-cl(pf*.7,-.5,.5),F0=ff?ff[0]:[Math.cos(yw),0,Math.sin(yw)],D0=ff?ff[1]:[0,1,0],S0=ff?NV(cr3(F0,D0)):[-Math.sin(yw),0,Math.cos(yw)],   // the foot points where the knee points; the ball of the foot bends 30 degrees at most
      dr=a=>[AT([0,0,0],F0,Math.cos(a),D0,Math.sin(a)),AT([0,0,0],F0,Math.sin(a),D0,-Math.cos(a))],[Fa,Na]=dr(ff?0:pf),[Fb,Nb]=dr(toe),bx=(k0,hh,ww)=>{const b=Math.min(k0,5),t=Math.max(0,k0-5),o=AT(f,Fa,b*z,Fb,t*z),n=t>0?Nb:Na,so=1.35;return[[-1,-so],[-1.08,-so*.55],[-.92,hh*.45],[-.45,hh*.95],[.45,hh*.95],[.92,hh*.45],[1.08,-so*.55],[1,-so]].map(([w,u])=>AT(o,n,u*z,S0,w*ww*z))};
    lathe([bx(-3.2,.5,1),bx(-2.5,1.7,1.6),bx(-.6,2.1,1.75),bx(1.6,1.7,1.9),bx(4,.9,2.25),bx(6.2,.45,2.1),bx(7.8,-.1,1.5),bx(8.5,-.6,.8)],cF)}                                                          // shoe: heel, instep, ball, toe
  M3.mark('head');const h=hd,H=drawHead(h,K.hr,p.ex[0],col);HD=H;M3.mark('cloth');
  const cb=K.noCloth?null:K.art.cloth.b,cs=K.noCloth?null:K.art.cloth.s;if(cb){const o=cb.at=='n'?AT(q('neck'),[-1,0,0],2.4*B.bs,[0,1,0],-1):H.skin(Math.PI,.5,1.02),m=c3(cb.col),R=Math.max(1.6,cb.r0*.62);tail('b',o,5,cb.seg*.95,R*(cb.cape?1.7:1),m,0);if(cb.twin||cb.cape)tail('b2',[o[0],o[1]+1,o[2]-.6],4,cb.seg*.88,R,m,2)}
  if(cs){const o=T(1.2,Math.PI*.94,.5);tail('s',o,4,cs.seg*1.1,1.8,c3(cs.col),1);if(cs.twin)tail('s2',T(1.2,-Math.PI*.94,.5),4,cs.seg,1.5,c3(cs.col),2.4)}
  gear(p,H)}

function kit(cls,k,dd){const art=k.art||ART.doodle,wk=dd?'doodle':art.weapon||null,s=art.P.s;art.dress3=(art.id+'').split('~')[art.id.startsWith('custom')?1:0];              // class object -> everything the model needs
  return{col:/^#[0-9a-f]{6}$/i.test(k.col)?k.col:'#94a3b8',gear:dd?'doodle':k.gear||cls,head:k.head,art,wk,s:s>1.5?s:1.15*s,hr:art.P.hr,hold:!!wk&&wk!='dagger'&&wk!='kunai'}}
function model(ctx,K2,p,time,pose){const sv=[K,c,t,poseId,U];K=K2;c=ctx;t=time;poseId=pose||'';U=M3.V.U;const lod=M3.lod;M3.setLod(K.lod?1:0);try{fighter(p)}finally{M3.setLod(lod);const d=c;[K,c,t,poseId,U]=sv;c=d}}      // queues the faces; the custom draws keep this canvas until flush
const dress=K=>{const d=DRESS[K.art.dress3]||{},f=(h,e)=>h?h=='@m'?K.col:h[0]=='@'?rigShade(K.col,+h.slice(1)):h:e;return{fore:f(d.fore,K.col),hand:f(d.hand,mix(K.col,'#ffffff',.3))}};
// 3D pole vector of the knee: the side-view solution (h, k, f share one depth) is swung about the hip-ankle axis by `a` rad towards the outside of the body (s = -1 lead, 1 rear leg). Bone lengths stay exact
const shZ=Q=>12.6*Math.max(.8,Q.shW/9),hipZ=Q=>Math.max(6.4*Math.max(.8,Q.hpW/6),3.75*(Q.s>1.5?Q.s:1.15*Q.s)*Q.thK);        // half shoulder / hip width: thighs start side by side under the pelvis
function kneeTurn(h,k,f,s,a){const x=f[0]-h[0],y=f[1]-h[1],q=((k[0]-h[0])*x+(k[1]-h[1])*y)/(x*x+y*y||1),px=h[0]+x*q,py=h[1]+y*q,nx=k[0]-px,ny=k[1]-py,l=Math.hypot(nx,ny),c=Math.cos(a);k[0]=px+nx*c;k[1]=py+ny*c;k[2]=h[2]+s*l*Math.sin(a)}
/* ---- battle fighters in 3D (Settings > Fighter models): the solved 2D rig gets depth, a 3/4 camera and planar shadows. No simulation value is touched ---- */
const VB={R:null,T:[0,0,760],F:760,cx:0,cy:0,near:60,U:1,floor:0,rimCol:null,tint:null,W:null},BP={j:Array.from({length:17},()=>[0,0,0]),ex:[0,0,0,0,0,2,0],op:[0,0]},KB=new Map();let tmp=null;
function battle(ctx,R,A,p,floor){const art=A.art,key=art.id+A.col+(A.head||'')+A.wk;let k=KB.get(key);if(!k){if(KB.size>60)KB.clear();k=kit(p.jc,{art,col:A.col,head:A.head},0);k.lod=1;k.noCloth=1;KB.set(key,k)}
  k.wk=A.wp=='hand'?A.wk:null;const f=R.f<0?-1:1,x0=R.px,y0=p.A.ry,Q=art.P,j=BP.j,zs=shZ(Q),zh=hipZ(Q),set=(n,x,y,z)=>{const q=j[J[n]];q[0]=(x-x0)*f;q[1]=y-y0+32;q[2]=z};
  set('pel',R.px,R.py,0);set('mid',R.mx,R.my,0);set('chest',R.cx,R.cy,0);set('neck',R.nx,R.ny,0);set('head',R.hx,R.hy,0);k.off={};
  for(let i=0;i<2;i++){const s=i?1:-1,a=R.arm[i],l=R.leg[i];if(!a.on||a.stump)k.off['a'+i]=1;if(!l.on||l.stump)k.off['l'+i]=1;
    set('s'+i,a.rx,a.ry,s*zs);set('e'+i,a.jx,a.jy,s*zs);set('a'+i,a.ex,a.ey,k.wk?i?11:ZW:s*8);set('h'+i,l.rx,l.ry,s*zh);set('k'+i,l.jx,l.jy,s*zh);set('f'+i,l.ex,l.ey,s*zh);if(l.on&&!l.stump)kneeTurn(j[J['h'+i]],j[J['k'+i]],j[J['f'+i]],s,.14+.42*(art.stance.kneeOut||0)*(A.iw||0));BP.op[i]=1-Math.min(1,a.fist*1.6);BP.ex[1+i]=l.pf||0}
  if(k.off.a0&&k.wk)k.wk=null;for(const q of j)if(!isFinite(q[0]+q[1]))return false;
  BP.ex[0]=R.tip;BP.ex[3]=A.wa;BP.ex[4]=A.wk=='bow'?A.wa:0;BP.ex[5]=2+A.pull*26;BP.ex[6]=A.gr||0;
  VB.R=M3.euler(-.42*f,.1,0);VB.W=(x,y,z)=>[x*f,y-32,z];VB.floor=floor==null?null:floor;VB.rimCol=A.flash?'#ffffff':mix(A.col,'#ffffff',.35);VB.tint=A.flash?()=>'#ffffff':A.pi?h=>h.toLowerCase()==A.col.toLowerCase()||h.length!=7?h:pcol(h,A.pi):null;
  const al=ctx.globalAlpha,run=(c,a)=>{M3.setView(VB);M3.begin();model(c,k,BP,A.t,A.iw>.5?'guard':'play');if(floor!=null)M3.drawShadow(c,.35*a);M3.silhouette(c,A.blur?A.gcol:VB.rimCol,A.blur?1.5:.8,A.blur||0);M3.flush(c,1.1,1)};
  ctx.save();ctx.translate(x0,y0);
  if(al<.99){if(!tmp){tmp=document.createElement('canvas');tmp.width=tmp.height=600}const c=tmp.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,600,600);c.setTransform(2,0,0,2,300,430);run(c,1);ctx.drawImage(tmp,-150,-215,300,300)}   // see-through fighters are flattened first, so hidden faces stay hidden
  else run(ctx,1);
  ctx.restore();return true}
/* ---- profile badges: head and shoulders of the 3D model, drawn at 2x and filtered down (supersampling). The cloth is simulated until it settles before the picture is taken ---- */
const H3={kabuto:2.5,tricorn:1.8,cavalier:2.95,weldHelm:2.75,hornCowl:2.75,wingHelm:2.4,wizardHat:3.2,luchaMask:2.1,spikeHair:2.1,scoutHood:1.4,bucketHelm:1.4};                       // how far each headgear reaches above the head, in head radii: sets the framing
function bust(art,col,pi,head,size){const S=size*2,big=document.createElement('canvas'),q=document.createElement('canvas'),g=big.getContext('2d');big.width=big.height=S;q.width=q.height=size;const k=kit('badge',{art,col,head},0);k.wk=null;k.gear='badge';k.hold=false;const p=TROPHY.rig(k,'guard'),h=p.j[J.head],Q=art.P,arms=[0,1].forEach(i=>{const S=p.j[J['s'+i]];p.j[J['e'+i]]=[S[0]-4,S[1]+Q.up*.96,S[2]*1.12];p.j[J['a'+i]]=[S[0]+5,S[1]+Q.up*.96+Q.fo*.9,S[2]*1.1]}),hat=Math.max(1.3,...art.accessories.map(n=>H3[n]||0)),
    un=Math.max(43,Q.hr*Math.min(5.2,hat+2)),off=Math.max(0,Math.min(1.1,(hat-1.6)/2)),R=M3.euler(-.68,.06,0),cx=M3.mulV(R,[h[0]-1.5,h[1]-32-Q.hr*(off-.2),h[2]]),Z=260,V0=M3.V;
  M3.setView({R,T:[-cx[0],-cx[1],Z-cx[2]],F:S/un*Z,cx:S*.5,cy:S*.5,near:40,U:1,floor:null,lc:M3.norm([-.42,-.72,-.62]),rimCol:mix(col,'#ffffff',.35),tint:pi?h=>h.toLowerCase()==col.toLowerCase()||h.length!=7?h:pcol(h,pi):null,W:(x,y,z)=>[x,y-32,z]});M3.begin();
  try{model(g,k,p,.9,'badge');M3.silhouette(g,mix(col,'#ffffff',.15),S*.006,S*.045);M3.flush(g,S*.008);M3.fresnel(g,mix(col,'#ffffff',.4),S*.045,.9)}finally{M3.begin();if(V0)M3.setView(V0)}
  const o=q.getContext('2d');o.imageSmoothingEnabled=true;o.imageSmoothingQuality='high';o.drawImage(big,0,0,size,size);return q}
return{model,kit,dress,battle,bust,kneeTurn,shZ,hipZ,J,dbg:()=>({BD,SK,K,T,HD})}})();
const model3D=()=>SET.model3d===true;

