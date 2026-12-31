/* ===================== 🥊 POV: First-Person Duel (#pov / #pvcv) =====================
   A separate little game: while it is open the main loop runs POV.frame() INSTEAD of runSim() + draw(). It has its own 60 Hz tick and its own state and never
   touches a simulation variable, the seeded rnd() or the netcode, so replays and online matches cannot be affected.
   WORLD: rig px, y = 0 is the floor, y < 0 is up, ring centre at (0,0). A fighter is ~100 tall. yaw 0 looks along +z, yaw > 0 turns right, pitch > 0 looks down.
   FILES: camera() eye + spring trauma · arms() viewmodel (two-bone 3D IK) · MV player moves · FM rival moves · brain() rival AI · pose() rival body · tick() rules · render() */
const POV=(()=>{
const TAU=Math.PI*2,RING=215,EYE=62,F=520,cl=(v,a,b)=>v<a?a:v>b?b:v,ang=a=>{a=(a+Math.PI)%TAU;return(a<0?a+TAU:a)-Math.PI},ez3=t=>t<=0?0:t>=1?1:t*t*(3-2*t),out3=t=>1-Math.pow(1-cl(t,0,1),3),R=Math.random;
const LIM={yaw:80*Math.PI/180,pitch:35*Math.PI/180},SAVE='stickbrawl.pov',STEP=1/60;
/* ---- frame data (60 fps): wu wind-up, act active, rec recovery, reach in px ---- */
const MV0={jab:{wu:4,act:3,rec:9,dmg:4,reach:94,hand:0,st:8,kb:2.2,sta:7},hook:{wu:7,act:3,rec:14,dmg:9,reach:84,hand:0,st:13,kb:3.4,sta:11,side:1},cross:{wu:11,act:4,rec:18,dmg:14,reach:120,hand:1,st:15,kb:6.5,sta:17,big:1},
  upper:{wu:13,act:4,rec:22,dmg:17,reach:90,hand:1,st:22,kb:5.5,sta:21,big:1,up:1},shove:{wu:8,act:4,rec:18,dmg:3,reach:88,hand:2,st:16,kb:7,sta:8,brk:1},ult:{wu:10,act:64,rec:14,dmg:4.5,reach:250,hand:2,st:14,kb:0,sta:0}};
let MV=MV0;const BX=(k,i)=>SST.box[spKey(k)][i]-6,BA=()=>SAB.box[spKey(me)],handMV=h=>{const r={};for(const k in MV0){const m=MV0[k];r[k]=k=='ult'?m:{...m,wu:Math.max(3,Math.round(m.wu*(1-h*.08))),rec:Math.max(6,Math.round(m.rec*(1-h*.08)))}}return r};   // Hand Speed: shorter wind-up and recovery
/* rival: `wu` is added to the difficulty's base telegraph (never under 15 frames). arc: 0 straight, 1 from the side, 2 from below */
const FM={jab:{wu:0,rec:15,dmg:6,hand:0,arc:0},cross:{wu:3,rec:22,dmg:10,hand:1,arc:0},hook:{wu:4,rec:24,dmg:11,hand:0,arc:1},body:{wu:4,rec:24,dmg:9,hand:1,arc:0,low:1},heavy:{wu:14,rec:36,dmg:19,hand:1,arc:2,big:1},shove:{wu:8,rec:30,dmg:4,hand:2,arc:0,brk:1}};
const DIFF=[{n:'Easy',tel:24,cd:[55,105],grd:.12,slp:.04,cmb:.2,hp:.75,dmg:.8,lrn:.07},{n:'Normal',tel:18,cd:[26,62],grd:.22,slp:.09,cmb:.45,hp:1,dmg:1.15,lrn:.12},{n:'Hard',tel:15,cd:[12,38],grd:.3,slp:.15,cmb:.7,hp:1.1,dmg:1.3,lrn:.16}];
const TELL=15,LOCK=5,PARRY=8,SLIPD=60,SLIPT=18;
let on=0,phase='setup',paused=0,last=0,acc=0,T=0,rt=0,c=null,me='brawler',foe='ninja',dif=1,rec={w:0,l:0,s:0,b:0},P=null,O=null,KM=null,KF=null,DM=null,cam=null,parts=[],lens=[],pops=[],slow=0,stop=0,inv=0,red=0,desat=0,msg=null,relock=0,locked=0,rag=null,endT=0,flip=0,crowd=null,cvs=null;
let ND=null;                                                                  // online duel (see the end of this file); null = against the CPU
const key={},Q=[];let look=[0,0],lookIdle=0,padP=[];
try{const s=JSON.parse(localStorage.getItem(SAVE)||'null');if(s&&typeof s=='object'){if(C[s.me])me=s.me;if(C[s.foe])foe=s.foe;if(DIFF[s.dif])dif=+s.dif;for(const k of'wlsb')rec[k]=Math.max(0,s[k]|0)}}catch(e){}
const save=()=>{try{localStorage.setItem(SAVE,JSON.stringify({me,foe,dif,...rec}))}catch(e){}},sh=()=>SHAKE_MUL[SET.shake]??1;
const cast=()=>CLS().concat(C.custom?['custom']:[]);

/* ---------- set-up of one duel ---------- */
const jt=()=>Array.from({length:17},()=>[0,0,0]);
function duel(){const a=C[me],b=C[foe]||C.ninja,D=DIFF[dif],pw=k=>1+BX(k,1)*.028,sp=k=>1+BX(k,3)*.04,ch=k=>1+BX(k,2)*.04;MV=handMV(BX(me,0));
  KM=FIG3.kit(me,a,0);DM=FIG3.dress(KM);KF=FIG3.kit(foe,b,0);KF.wk=null;KF.lod=0;KF.off=null;
  P={x:0,z:-75,y:0,vy:0,vx:0,vz:0,yaw:0,lo:0,pi:0,pb:.08,hp:Math.round(146*ch(me)),sta:100,met:0,mv:null,t:0,hitN:0,stun:0,gd:0,gt:0,ga:0,slip:0,sd:1,scd:0,cnt:0,chain:0,ct:0,cb:0,cbT:0,best:0,ph:0,mo:0,pw:pw(me),sp:sp(me),lag:[0,0],broke:0,shots:0,land:0,taken:0,op:0,nx:null,inv:0,stage:0,n:0};P.mhp=P.hp;P.shp=P.hp;
  const hp=Math.round(330*ch(foe)*D.hp);O={x:0,z:75,vx:0,vz:0,yaw:Math.PI,hp,mhp:hp,shp:hp,st:'move',t:0,mv:null,mk:'',aim:0,dir:1,dT:60,goal:130,gT:50,cd:60,combo:0,gh:0,poise:100,react:0,rk:'',mem:0,chain:0,inv:0,flash:0,snap:[0,0,0,0],lean:0,lv:0,ph:0,mo:0,gd:.0,side:0,pw:pw(foe)*D.dmg,sp:sp(foe),done:0,wuN:0,P:{j:jt(),ex:[0,0,0,0,0,2,0],op:[0,0],tw:[0,0],hot:[null,null]}};
  cam={a:[0,0,0],v:[0,0,0],p:[0,0,0],pv:[0,0,0]};parts=[];lens=[];pops=[];slow=stop=inv=red=desat=0;rag=null;endT=0;flip=0;Q.length=0;look=[0,0];T=0;msg=null;if(ND)netDuel()}
const say=(s,col,t,y,big)=>{msg={s,col:col||'#fff',t:t||60,m:t||60,y:y||215,big:big||54}};
const kick=(p,y,r)=>{const k=sh();cam.v[0]+=p*k;cam.v[1]+=y*k;cam.v[2]+=r*k};                                                          // camera trauma: an impulse on pitch / yaw / roll, a damped spring brings it home
const dist=()=>Math.hypot(O.x-P.x,O.z-P.z)||1e-6,camYaw=()=>P.yaw+P.lo,camPit=()=>cl(P.pb+P.pi,-LIM.pitch,LIM.pitch),headY=()=>rag?rag.j[0][1]-32:O.P.j[4][1]-32;                          // body heading + look offset; pb = the eyes' resting line to the rival's face

/* ---------- camera ---------- */
function camera(){const s=Math.sin,c1=Math.cos,b=P.mo*sh(),yaw=camYaw()+cam.a[1],pitch=camPit()+cam.a[0]+s(T*.027)*.004*sh(),sq=P.slip?s(Math.PI*(1-P.slip/SLIPT)):0,roll=cam.a[2]+P.sd*sq*.13*sh()+s(P.ph)*.007*b;
  let ey=P.y-EYE+Math.abs(s(P.ph))*2.2*b+s(T*.045)*.55+sq*7+P.ga*2.5+cam.p[1],sx=s(P.ph)*1.3*b,fall=phase=='lose'?ez3(endT/55):0;ey=lerp(ey,-9,fall);
  const Rm=M3.euler(yaw,pitch-fall*.75,roll+fall*.5),eye=[P.x+c1(yaw)*sx+cam.p[0],ey,P.z-s(yaw)*sx+cam.p[2]];return{R:Rm,eye}}
const setCam=(q,o)=>M3.setView({R:q.R,T:M3.eyeT(q.R,q.eye),F,cx:W/2,cy:H/2,near:5,U:1,floor:0,...o});

/* ---------- first-person arms. Key poses in VIEW space (x right, y down, z into the screen), written for the RIGHT hand; the left hand mirrors x ---------- */
const KP={rest:{p:[11.8,10.6,28],u:[.75,-.35,.55],o:[.7,1,0]},guard:{p:[5.8,5.6,22],u:[.35,-.1,.95],o:[.6,1,0]},
  jab:{w:{p:[11.5,9,21],u:[.6,-.6,.4],o:[.7,1,0]},h:{p:[.8,1.6,50],u:[0,-1,0],o:[.5,1,0]}},cross:{w:{p:[15,8,14],u:[.7,-.4,.4],o:[1,.8,0]},h:{p:[.2,1.2,55],u:[0,-1,0],o:[.5,1,0]}},
  hook:{w:{p:[21,5,20],u:[.3,-1,0],o:[1,.2,-.2]},m:[19,-1,44],h:{p:[-6,.6,41],u:[0,-1,.15],o:[1,-.15,-.1]}},upper:{w:{p:[9,22,20],u:[.1,.2,1],o:[.6,1,0]},m:[5,17,42],h:{p:[-.4,-4.5,42],u:[0,.35,1],o:[.4,1,.3]}},
  shove:{w:{p:[8,8,17],u:[0,.1,-1],o:[1,1,0],op:1},h:{p:[5.4,3.5,44],u:[0,.1,-1],o:[1,.8,0],op:1}}};
const blendK=(a,b,q)=>{const l=(u,v)=>u.map((x,i)=>lerp(x,v[i],q));return{p:l(a.p,b.p),u:l(a.u,b.u),o:l(a.o,b.o),op:lerp(a.op||0,b.op||0,q),e:lerp(a.e||0,b.e||0,q)}};
function strike(name,t,m,base){const k=KP[name],h={...k.h,e:1},w0=m.wu-2.5;                                                                 // t in frames, fractional: coil -> snap (2.5 frames) -> hold -> back to guard
  if(t<w0)return blendK(base,k.w,out3(t/w0));if(t<m.wu){const q=(t-w0)/2.5,b=blendK(k.w,h,q);if(k.m)b.p=b.p.map((_,i)=>(1-q)*(1-q)*k.w.p[i]+2*q*(1-q)*k.m[i]+q*q*k.h.p[i]);return b}
  if(t<m.wu+m.act)return h;return blendK(h,base,ez3((t-m.wu-m.act)/m.rec))}
const PU=[[0,4.7,0],[.3,4.5,.2],[.55,4.7,.6],[.82,3.8,.2],[1,3.55,0]],PF=[[0,3.55,0],[.12,3.75,.1],[.3,4,.4],[.55,3.35,.2],[.84,2.5,0],[1,2.35,0]];   // muscle profiles of the viewmodel arms
function arms(f){const base=blendK(KP.rest,KP.guard,ez3(P.ga)),o=[];for(let i=0;i<2;i++){let k=base,m=P.mv&&MV[P.mv];const t=P.t+f;
    if(m){if(P.mv=='ult'){const u=t-m.wu;if(u<0)k=blendK(base,KP.cross.w,out3(t/m.wu));else if(u<m.act){const n=Math.floor(u/6),q=u/6-n,mine=(n+i)%2==0,nm=['jab','hook','cross','upper'][(n>>1)%4],K1=KP[nm],h={...K1.h,e:1,p:[K1.h.p[0]+Math.sin(n*2.4)*3,K1.h.p[1]+Math.cos(n*3.1)*2.5,K1.h.p[2]]};k=mine?q<.35?blendK(K1.w,h,q/.35):blendK(h,K1.w,ez3((q-.35)/.65)):blendK(K1.w,base,q*.4)}else k=blendK(KP.cross.w,base,ez3((u-m.act)/m.rec))}
      else if(m.hand==2||m.hand==i)k=strike(P.mv,t,m,base);else k=blendK(base,{...base,p:[base.p[0]-1.5,base.p[1]-1.5,base.p[2]-5]},Math.sin(Math.PI*cl(t/(m.wu+m.act+m.rec),0,1)))}
    if(P.op>0&&!m)k={...k,op:Math.max(k.op||0,P.op)};o.push(k)}return o}
function drawArms(f){const q=camera(),sg=[-1,1],b=P.mo*sh(),ks=arms(f),win=phase=='win'?ez3((endT-60)/50):0;if(phase=='lose'&&endT>25)return;
  M3.setView({R:[[1,0,0],[0,1,0],[0,0,1]],T:[0,0,0],F,cx:W/2,cy:H/2,near:3,U:1,floor:null,rimCol:mix(KM.col,'#ffffff',.3),lc:M3.mulV(q.R,M3.L),tint:P.stun>0&&P.fl>0?h=>mix(h,'#ff2a3d',.45):null});M3.begin();
  for(let i=0;i<2;i++){const s=sg[i],k=ks[i],e=k.e||0,sw=(1-e)*(1-P.ga*.6),A=[s*k.p[0]+(Math.sin(P.ph+(i?0:.6))*1.1*b-P.lag[0]*9)*sw,k.p[1]+(Math.abs(Math.cos(P.ph+i))*1.5*b+Math.sin(T*.045+i)*.35-P.lag[1]*7)*sw-(cam.a[0]*6),k.p[2]+Math.sin(T*.05+i*2)*.3];
    if(win){A[0]=lerp(A[0],s*11,win);A[1]=lerp(A[1],-7,win);A[2]=lerp(A[2],31,win)}if(P.stun>0){A[1]+=2.5;A[0]+=s*2}
    const S=[s*lerp(19,11,e),lerp(23,17,e),lerp(3,9,e)],[E,w]=M3.ik3(S,A,27,28,[s*k.o[0],k.o[1],k.o[2]]),d=M3.norm([w[0]-E[0],w[1]-E[1],w[2]-E[2]]),palm=(k.op||0)>.5,hd=palm?M3.norm([s*.12,-1,.35]):M3.norm([d[0]*.75,d[1]*.6,d[2]+.35]),up=palm?[0,.1,-1]:[s*k.u[0],k.u[1],k.u[2]],z=1.12*Math.sqrt(KM.art.P.haK);
    const mb=M3.norm([(S[0]+w[0])/2-E[0],(S[1]+w[1])/2-E[1]-.1,(S[2]+w[2])/2-E[2]]);M3.limb(S,E,w,PU,PF,KM.col,DM.fore,mb,mb,{fil:1});                      // one muscled skin: upper arm, elbow, forearm
    const v=q0=>M3.at(w,d,q0,d,0);{const e=M3.norm(M3.cross(d,[0,.2,1])),f1=M3.cross(d,e),B=[[-4.6,2.5],[-4.4,2.95],[-2.9,2.9],[-1.3,2.8],[-1.1,2.3]].map(([a,r])=>M3.ringAt(v(a),e,f1,r,r,14));M3.lathe(B,mix(KM.col,'#ffffff',.35),{bias:-1.6})}M3.hand(M3.at(w,d,-.5,hd,0),hd,up,z,k.op||0,DM.hand,{m:i?-1:1,bias:palm?0:-.8});                                // wrist wrap + articulated hand
    if(P.mv=='ult'||P.met>=100&&T%40<20)M3.glow([w[0]+d[0]*4,w[1]+d[1]*4,w[2]+d[2]*4],7,KM.col,P.mv=='ult'?.8:.35,3)}
  M3.silhouette(c,KM.col,1.6,P.mv=='ult'?26:12);M3.flush(c,2.2)}

/* ---------- rival: body pose in model space (x forward, y down, soles at 32, z- = lead / left side) ---------- */
const frameF=()=>{const d=[Math.sin(O.yaw),Math.cos(O.yaw)];return{d,s:[d[1],-d[0]]}};                                                              // facing + side vector in the xz plane
const toW=q=>(x,y,z)=>[O.x+x*q.d[0]+z*q.s[0],y-32,O.z+x*q.d[1]+z*q.s[1]],toM=(q,v)=>{const a=v[0]-O.x,b=v[2]-O.z;return[a*q.d[0]+b*q.d[1],v[1]+32,a*q.s[0]+b*q.s[1]]};
const foeLen=()=>{const m=FM[O.mk],D=DIFF[dif];return m?Math.max(TELL,Math.round((D.tel+m.wu)*(1-BX(foe,0)*.03))):0};
function pose(f){const Z=KF.art.P,o=O.P,j=o.j,J=FIG3.J,q=frameF(),t=O.t+f,m=O.st=='wu'||O.st=='act'||O.st=='rec'?FM[O.mk]:null,wu=O.wuN,sn=O.snap,zs=FIG3.shZ(Z),zh=FIG3.hipZ(Z),win=phase=='lose'?ez3(endT/40):0;
  let co=0,ex=0;if(m){if(O.st=='wu'){co=out3(t/(wu-3));ex=t>wu-3?ez3((t-wu+3)/3):0}else if(O.st=='act'){co=1;ex=1}else{const r=ez3(t/m.rec);co=ex=1-r}}
  const hs=m&&m.hand==0?-1:1,two=m&&m.hand==2,tw=.5+(m&&!two?hs*(co*(1-ex)*.65-ex*.62):0)*(m&&m.big?1.2:1)+sn[2]*.5,bob=Math.sin(T*.11)*.7+Math.abs(Math.sin(O.ph))*1.4*O.mo,gd=O.gd,stg=O.st=='stun'?1:0;
  const cam0=camera().eye,tg=toM(q,[lerp(cam0[0],P.x,.3),m&&m.low?-47:cam0[1]-1.5,lerp(cam0[2],P.z,.3)]),ar=Z.up+Z.fo,bk=m&&m.arc!=1?cl(20+Z.T*.45+zs*.3+Math.sqrt(Math.max(60,ar*ar*(two?.8:.9)-Math.pow(tg[1]-(36-Z.hip-Z.T),2)))-tg[0],0,18):0;                 // bk = how far the body must stay back so that a straight punch lands with a (nearly) straight arm
  const cr=1+gd*3+(m&&m.arc==2?co*(1-ex)*8:0)+(m&&m.low?co*7:0)+stg*2-win*3,lean=.13+gd*.08+ex*.34-(co*(1-ex))*.12+O.lean-win*.2-ex*bk*.012,px=ex*(7-bk*.85)-stg*2,py=36-Z.hip+cr+bob,sl=O.side*(O.st=='slip'?Math.sin(Math.PI*cl(t/SLIPT,0,1)):0);
  const set=(n,x,y,z)=>{const v=j[J[n]];v[0]=x;v[1]=y;v[2]=z};set('pel',px,py,sl*4);const cx=px+Z.T*Math.sin(lean),cy=py-Z.T*Math.cos(lean),cz=sl*13;set('chest',cx,cy,cz);set('mid',(px+cx)/2+1.2,(py+cy)/2,sl*8);
  const tip=.12+sn[0]+lean*.4,hx=cx+Z.nk*Math.sin(tip),hy=cy-Z.nk*Math.cos(tip)*.97,hz=cz+sn[1]*Z.nk*.8+sl*3;set('neck',lerp(cx,hx,.34),lerp(cy,hy,.34),lerp(cz,hz,.34));set('head',hx,hy,hz);o.ex[0]=sn[0]*1.15;
  const ct=Math.cos(tw),st=Math.sin(tw);
  for(let i=0;i<2;i++){const s=i?1:-1,sx=cx-s*zs*st,sz=cz+s*zs*ct,sy=cy+(i?1:0);set('s'+i,sx,sy,sz);const hw=.35+(tw-.5)*.4,lx=px-s*zh*Math.sin(hw),lz=s*zh*Math.cos(hw)+sl*4;set('h'+i,lx,py,lz);
    const ph=O.ph+(i?Math.PI:0),lift=Math.max(0,Math.sin(ph))*O.mo,wl=Math.cos(ph)*O.mo*5,loc=[O.vx*q.d[0]+O.vz*q.d[1],O.vx*q.s[0]+O.vz*q.s[1]],vl=Math.hypot(...loc)||1,fx=(i?-10:10)+loc[0]/vl*wl+(i?0:ex*(7-bk*.4))-stg*(i?4:0),fz=s*(zh+2.5)+loc[1]/vl*wl,fy=30.4-lift*5;
    const[k,ft]=M3.ik3([lx,py,lz],[fx,fy,fz],Z.th,Z.sh,[1,0,i?.5:-.16]);set('k'+i,...k);set('f'+i,...ft);o.ex[1+i]=lift*.35+(i?.12:0);
    let A=[cx+lerp(i?13:18,11,gd),cy-lerp(i?9:8,15,gd)+Math.sin(T*.09+i)*.6,lerp(i?6:-7,s*3.4,gd)+cz],pole=[-.1,1,s*lerp(.3,.16,gd)],op=0;
    if(win)A=[cx+lerp(14,2,win),lerp(cy-9,cy-34,win),s*lerp(6,17,win)];if(stg)A=[A[0]-4,A[1]+7,A[2]+s*7];
    if(m&&(two||m.hand==i)){const w=m.arc==2?[cx-3,cy+22,s*(zs*.8)]:m.arc==1?[cx-1,cy-5,s*(zs+15)]:two?[cx+4,cy-3,s*7]:[cx-10,cy-6,s*(zs+3)],v=[tg[0]-sx,tg[1]-sy,tg[2]-sz],L=Math.hypot(...v)||1,r=Math.max(8,Math.min(L-13,Z.up+Z.fo-.5)),h=[sx+v[0]/L*r+(m.arc==1?1:0),sy+v[1]/L*r+(two?-3:0),sz+v[2]/L*r+(two?s*6:0)];
      const mid=m.arc==1?[h[0]*.8,h[1]-1,s*(zs+20)]:m.arc==2?[h[0]*.85,cy+16,h[2]]:[(w[0]+h[0])/2,(w[1]+h[1])/2,(w[2]+h[2])/2],G=A,a1=O.st=='rec'?ex:co,B=[0,1,2].map(n=>lerp(G[n],w[n],a1));
      A=O.st=='rec'?[0,1,2].map(n=>lerp(G[n],h[n],ex)):[0,1,2].map(n=>(1-ex)*(1-ex)*B[n]+2*ex*(1-ex)*mid[n]+ex*ex*h[n]);if(m.arc==1)pole=[-.2,.1,s];if(two)op=co}
    {const v=[A[0]-sx,A[1]-sy,A[2]-sz],l=Math.hypot(...v)||1,n=ar*.36;if(l<n){const w=M3.norm([v[0]+n*.9,v[1],v[2]]);A=[sx+w[0]*n,sy+w[1]*n,sz+w[2]*n]}}                      // an elbow never folds tighter than about 40 degrees
    const[e,a]=M3.ik3([sx,sy,sz],A,Z.up,Z.fo,pole);set('e'+i,...e);set('a'+i,...a);o.op[i]=op;(o.pw||(o.pw=[0,0]))[i]=op;o.ff=null;o.tw[i]=m&&m.hand==i?ex*1.4*(m.arc==2?-1:1):0;
    const act=m&&(two||m.hand==i)&&(O.st=='wu'||O.st=='act'),bl=.5+.5*Math.sin(T*.9);o.hot[i]=act?mix(m.brk?'#fbbf24':m.big?'#ff2a3d':'#ff8a3d','#ffffff',.15+.5*bl):null}
  return o}

/* ---------- rival AI ---------- */
const rr=(a,b)=>a+R()*(b-a);
function attack(k){O.mk=k;O.st='wu';O.t=0;O.done=0;O.wuN=foeLen();O.gd=0;O.wuAt=T;if(!FM[k].big)tone(FM[k].brk?300:950,.07,'triangle',.045,FM[k].brk?160:380);else tone(150,.25,'sawtooth',.06,130)}          // audible tell on the same frame as the glint
function pick(){const h=O.hp/O.mhp,g=P.ga>.5||P.gd;const w=[['jab',4],['cross',2.6],['hook',2],['body',1.5],['heavy',h<.5?1.9:1.1],['shove',g?3.5:.5]];let s=0;for(const q of w)s+=q[1];s*=R();for(const q of w)if((s-=q[1])<=0)return q[0];return'jab'}
function brain(){const D=DIFF[dif],d=dist(),to=Math.atan2(P.x-O.x,P.z-O.z),q=frameF();let ax=0,az=0,sp=1.75*O.sp;const inA=O.st=='wu'||O.st=='act';
  if(!(O.st=='wu'&&O.t>O.wuN-LOCK||O.st=='act'||O.st=='down'))O.yaw+=ang(to-O.yaw)*(O.st=='stun'?.05:.16);
  if(O.st=='move'||O.st=='guard'){
    if(--O.dT<=0){O.chain=0;O.dT=rr(55,170);O.dir=R()<.7?-O.dir:O.dir}if(--O.gT<=0){O.gT=rr(45,120);O.goal=O.cd<30?68:rr(70,205)}O.cd--;                  // circle-strafe: orbit direction and preferred range keep changing
    const u=[Math.sin(to),Math.cos(to)],e=cl((d-O.goal)/28,-1,1),g=O.st=='guard'?.45:1;ax=(u[0]*e*1.15+u[1]*O.dir*(1-Math.abs(e)*.55))*sp*g;az=(u[1]*e*1.15-u[0]*O.dir*(1-Math.abs(e)*.55))*sp*g;
    if(Math.hypot(O.x,O.z)>RING-14&&(ax*O.x+az*O.z)>0){O.dir=-O.dir;O.goal=80;O.dT=60}
    if(O.st=='guard'){if(--O.t<=0){O.st='move';O.cd=Math.min(O.cd,8)}}
    if(P.mv&&P.t==1&&d<MV[P.mv].reach+25&&O.react<=0&&P.mv!='ult'){const x=R()-O.mem*.75;if(x<D.slp){O.react=4;O.rk='slip'}else if(x<D.slp+D.grd){O.react=4;O.rk='guard'}}
    if(O.react>0&&--O.react==0){if(O.rk=='slip'){O.st='slip';O.t=0;O.side=R()<.5?-1:1;O.inv=12}else{O.st='guard';O.t=rr(24,50);O.gh=0}}
    else if(O.cd<=0&&d<98&&phase=='fight'&&P.hp>0&&O.st=='move'){if(O.combo<=0&&R()<D.cmb)O.combo=1+(R()<.4?1:0);attack(pick())}}
  else if(O.st=='slip'){const s=O.side*3.1*(1-O.t/SLIPT);ax=q.s[0]*s;az=q.s[1]*s;if(++O.t>=SLIPT){O.st='move';O.cd=Math.min(O.cd,R()<.5?1:20)}}
  else if(O.st=='wu'){O.t++;if(O.t>O.wuN-12&&d>56){ax=q.d[0]*cl((d-54)*.16,0,4.6);az=q.d[1]*cl((d-54)*.16,0,4.6)}else if(O.t<=O.wuN-12&&d<74){ax=-q.d[0]*.6;az=-q.d[1]*.6}if(O.t==O.wuN-LOCK)O.aim=O.yaw;if(O.t>=O.wuN){O.st='act';O.t=0;snd('sw')}}
  else if(O.st=='act'){O.t++;if(d>55){ax=q.d[0]*2.4;az=q.d[1]*2.4}if(O.t==1)strikeMe();if(O.st=='act'&&O.t>4){O.st='rec';O.t=0}}
  else if(O.st=='rec'){const m=FM[O.mk];if(++O.t>=m.rec*(O.miss?1.25:1)){O.st='move';O.combo--;O.cd=O.combo>0?1:rr(...D.cd);if(O.combo<=0)O.goal=rr(80,185),O.gT=rr(24,70)}else if(O.combo>0&&O.t>m.rec*.45&&d<96&&P.hp>0){O.combo--;attack(['cross','hook','body','jab'][R()*4|0])}}
  else if(O.st=='stun'){if(--O.t<=0){O.st='move';O.cd=rr(2,24-dif*7);if(R()<.3+dif*.2)O.chain=0;O.poise=Math.max(O.poise,50)}}
  const k=O.st=='stun'?.1:.24;O.vx+=(ax-O.vx)*k;O.vz+=(az-O.vz)*k;O.x+=O.vx;O.z+=O.vz;const v=Math.hypot(O.vx,O.vz);O.mo+=(cl(v/1.7,0,1)-O.mo)*.2;O.ph+=.06+v*.1;
  O.mem*=.9965;if(O.st=='move'){O.gd+=(0-O.gd)*.2;O.poise=Math.min(100,O.poise+.25)}else if(O.st=='guard')O.gd+=(1-O.gd)*.4;else O.gd+=(0-O.gd)*.3;if(O.inv>0)O.inv--;if(O.flash>0)O.flash--}
function strikeMe(){const m=FM[O.mk],d=dist(),a=O.aim,rx=P.x-O.x,rz=P.z-O.z,off=Math.abs(rx*Math.cos(a)-rz*Math.sin(a)),near=d<(ND?ND.reach:82)&&rx*Math.sin(a)+rz*Math.cos(a)>0&&off<(m.arc==1?27:20),slip=P.slip>3;O.miss=0;
  if(phase!='fight'||P.inv>0)return;if(!near||slip){O.miss=1;O.combo=0;if(slip&&d<110){P.cnt=34;slow=Math.max(slow,16);pop('SLIPPED!','#7dd3fc');tone(880,.12,'sine',.08,500);P.met=Math.min(100,P.met+8)}return}
  const side=m.hand==0?1:-1,D=O.pw;                                                                                                                        // their left hand arrives on the right of the screen
  if(P.gd&&P.gt<=PARRY&&!m.brk){P.op=1;O.st='stun';O.t=46;O.lv=-.09;O.snap[3]=-.05;P.cnt=50;slow=Math.max(slow,22);stop=5;P.met=Math.min(100,P.met+15);pop('PARRY!','#fde047');snd('block');tone(1760,.3,'triangle',.1,300);burst([0,-2,34],'#fde047',18,1);lensHit('#fde047',side*.4,0,10);return}
  if(P.gd&&!m.brk){const g=m.big?.45:.18;hurt(m.dmg*D*g,side,m,1);P.sta-=m.dmg*2.1;snd('block');lensHit('#93c5fd',side*.5,.2,7);if(P.sta<=0){P.sta=30;P.stun=42;P.gd=0;P.broke=42;pop('GUARD BROKEN','#f87171');tone(120,.4,'sawtooth',.12,-60)}return}
  if(P.gd&&m.brk){P.stun=34;P.broke=34;pop('GUARD BROKEN','#f87171')}hurt(m.dmg*D,side,m,0)}
function hurt(v,side,m,blk){P.hp=Math.max(0,P.hp-v);P.taken+=v;P.met=Math.min(100,P.met+v*.9);const k=m.big?1.5:blk?.4:1;
  if(m.arc==2)kick(-.075*k,0,side*.02);else if(m.arc==1)kick(.006,-side*.06*k,-side*.07*k);else kick(m.low?.05:-.045*k,-side*.02*k,side*.028*k);const q=frameF();P.vx+=q.d[0]*(m.brk?5.5:2.2*k);P.vz+=q.d[1]*(m.brk?5.5:2.2*k);cam.p[1]+=m.low?3*sh():0;
  if(!blk){P.mv=null;P.stun=Math.max(P.stun,Math.round((m.big?20:11)*(1-BX(me,2)*.05)));P.cb=0;P.fl=6;P.chain=0;red=Math.min(1,red+v/22);if(v>12)desat=1;stop=Math.max(stop,m.big?6:3);snd('hit',m.big?1:0);lensHit('#ff3b4e',side*.7,m.low?.6:-.1,m.big?20:12)}
  if(P.hp<=0&&phase=='fight')over(0)}
const pop=(s,col,x,y)=>pops.push({s,col,t:0,x:x||W/2+(R()-.5)*90,y:y||250});

/* ---------- player ---------- */
function start(k){const m=MV[k];if(k!='ult'&&P.sta<m.sta){if(P.tired!==T){P.tired=T;pop('TIRED','#94a3b8')}return}P.mv=k;P.n++;P.t=0;P.done=0;P.sta-=m.sta;P.gd=0;P.shots++;if(k=='ult'){P.met=0;P.ult=0;P.inv=m.wu+m.act+8+(BA().inv||0);snd('ult');say(BA().n.toUpperCase(),KM.col,50,190)}}
function press(a){                                                                                                                                            // one buffered action; a combo press replaces the punch that only just started
  if(phase!='fight')return;if(a=='jab'&&key.gd){a='shove'}
  const fresh=P.mv&&P.t<=5&&P.mv!='ult'&&P.mv!='shove';
  if(a=='ult'||(a=='cross'&&key.j&&P.met>=100)||(a=='jab'&&key.k&&P.met>=100)){if(P.met<100){pop('METER '+Math.floor(P.met)+'%','#94a3b8');return}if(!P.stun&&(!P.mv||fresh)){P.mv=null;start('ult')}else Q[0]=['ult',T];return}
  Q[0]=[a,T]}
function act(){if(!Q.length)return;const[a,t]=Q[0];if(T-t>16){Q.length=0;return}if(P.stun>0)return;
  if(a=='slip'){if(P.slip||P.scd>0||P.mv&&P.t>2&&P.t<MV[P.mv].wu+MV[P.mv].act||P.mv=='ult')return;Q.length=0;if(P.sta<8)return;P.mv=null;P.sta-=8;P.slip=SLIPT;P.scd=SLIPT+8;P.sd=key.l&&!key.r?-1:key.r&&!key.l?1:autoSide();snd('dodge');return}
  if(a=='hop'){if(P.y==0&&!P.mv){P.vy=-5.2;Q.length=0;snd('jump')}return}
  const m=P.mv&&MV[P.mv];if(m&&P.t<m.wu+m.act+Math.min(6,m.rec*.45))return;if(P.slip>7)return;Q.length=0;
  if(a=='jab'){P.chain=P.ct>0?P.chain+1:1;if(P.chain>=3){P.chain=0;start('hook')}else start('jab');P.ct=34}else if(a=='cross'){start(key.d||P.pi>.24?'upper':'cross')}else if(a=='ult'){if(P.met>=100)start('ult')}else start(a)}
const autoSide=()=>{const m=(O.st=='wu'||O.st=='act')&&FM[O.mk];if(m&&m.arc==1)return m.hand==0?-1:1;const yw=camYaw(),rx=Math.cos(yw),rz=-Math.sin(yw);return P.x*rx+P.z*rz>0?-1:1};                       // away from a hook, else towards the middle of the ring
function aimAt(m){const e=camera().eye,yw=camYaw(),d=Math.hypot(O.x-e[0],O.z-e[2])||1,off=ang(Math.atan2(O.x-e[0],O.z-e[2])-yw),as=(m.side?30:23)/d+.05;                                      // aim ray from the camera, with a little assist
  const y=e[1]+Math.tan(camPit())*d;return{d,ok:d<m.reach&&Math.abs(off)<as,head:m.up||y<headY()+13,off}}
function land(m,n,name){if(ND)return 1;                                      // online the defender's game decides, see netStrike()
  const a=aimAt(m);if(!a.ok||O.st=='down')return 0;if(O.inv>0&&P.mv!='ult'){pop('DODGED','#94a3b8');return 1}
  const q=[(O.x-P.x)/dist(),(O.z-P.z)/dist()],yw=camYaw(),side=m.hand==1?-1:m.side?1:.2,cn=P.cnt>0,late=O.st=='act'||O.st=='wu'&&O.t>O.wuN*.5,arm=(O.st=='wu'||O.st=='act')&&!cn&&P.mv!='ult'&&(m.big?FM[O.mk].big&&late:late||FM[O.mk].big);         // a committed swing goes through light punches
  if(O.st=='guard'&&P.mv!='ult'){O.poise-=m.dmg*(m.brk?9:2.4);const br=O.poise<=0;O.hp-=m.dmg*P.pw*.2;snd('block');burstW(a.head,'#93c5fd',8);kick(-.012,0,side*.01);if(br){O.st='stun';O.t=52;O.poise=100;pop('GUARD CRUSH!','#fde047');tone(120,.4,'sawtooth',.12,-60);P.cnt=50}O.vx+=q[0]*m.kb*.5;O.vz+=q[1]*m.kb*.5;if(!br&&!m.brk&&++O.gh>=2&&R()<.35+dif*.22){O.st='move';O.cd=0;O.combo=1}return 1}
  let v=m.dmg*P.pw*(a.head?1:.85)*(cn&&!n?1.5:1);O.hp=Math.max(P.mv=='ult'&&n<9?1:0,O.hp-v);O.flash=3;P.land++;P.met=P.mv=='ult'?P.met:Math.min(100,P.met+v*1.15);P.cb++;P.cbT=80;P.best=Math.max(P.best,P.cb);
  if(cn&&!n){pop('COUNTER!','#fb923c');P.cnt=0;tone(660,.15,'square',.07,440)}O.lv-=a.head?.012+m.dmg*.0022:-.028-m.dmg*.002;                                                            // head shots rock the body back, body shots fold it
  if(a.head){O.snap[3]-=m.up?.2:.09+m.dmg*.004;O.snap[1]+=side*(m.side?.55:.16);O.snap[2]+=side*(m.side?.6:.2)}else{O.snap[3]+=.09}
  if(!n)O.mem=Math.min(.8,O.mem+DIFF[dif].lrn);if(!arm){O.chain++;if(O.chain>3&&P.mv!='ult'){O.st='slip';O.t=0;O.side=R()<.5?-1:1;O.inv=22;O.chain=0;O.vx+=q[0]*6;O.vz+=q[1]*6}else{const s=m.st*(cn?1.5:1)*(1-BX(foe,2)*.04);O.t=O.st=='stun'?Math.max(O.t,s):s;O.st='stun';O.gd=0;O.combo=0}}
  O.vx+=q[0]*m.kb*(arm?.2:1);O.vz+=q[1]*m.kb*(arm?.2:1);O.ph+=1.4;burstW(a.head,mix(KF.col,'#ffffff',.35),m.big?26:14);lensHit(mix(KF.col,'#ffffff',.3),side*-.12,a.head?-.05:.25,m.big?13:6);
  stop=Math.max(stop,P.mv=='ult'?1:m.big?6:3);kick(m.up?-.03:.014+(m.big?.014:0),side*(m.side?.026:.008),side*(m.big?.03:.014));snd('hit',m.big?1:0);
  if(!SET||SET.nums!==false)pop(Math.max(1,Math.round(v))+'',m.big?'#fde047':'#fff',W/2+side*-60+(R()-.5)*50,a.head?235:350);if(O.hp<=0)over(1);return 1}
function player(){const yw=camYaw(),fx=Math.sin(yw),fz=Math.cos(yw),rx=fz,rz=-fx;let mx=(key.r?1:0)-(key.l?1:0)+(key.ax||0),mf=(key.u?1:0)-(key.d?1:0)+(key.ay||0);const l=Math.hypot(mx,mf);if(l>1){mx/=l;mf/=l}
  const m=P.mv&&MV[P.mv],sp=(P.stun?.25:key.gd?.5:m?.45:1)*2.05*P.sp;let ax=(rx*mx+fx*mf)*sp,az=(rz*mx+fz*mf)*sp;P.vx+=(ax-P.vx)*.2;P.vz+=(az-P.vz)*.2;P.x+=P.vx;P.z+=P.vz;
  if(P.slip){const a=SLIPT-P.slip,g=(ez3((a+1)/SLIPT)-ez3(a/SLIPT))*SLIPD*P.sd;P.x+=Math.cos(P.yaw)*g;P.z-=Math.sin(P.yaw)*g;P.slip--}else if(P.scd>0)P.scd--;
  const v=Math.hypot(P.vx,P.vz);P.mo+=((P.y<0?0:cl(v/1.6,0,1))-P.mo)*.15;const o=P.ph;P.ph+=v*.085;if(Math.floor(o/Math.PI)!=Math.floor(P.ph/Math.PI)&&P.mo>.4)noise(.04,.05,260);                // footsteps
  if(P.vy||P.y<0){P.vy+=.42;P.y+=P.vy;if(P.y>=0){kick(.03+P.vy*.006,0,(R()-.5)*.03);cam.p[1]+=4*sh();noise(.1,.25,170);P.y=0;P.vy=0}}                                          // landing: dip + pitch trauma
  if(P.stun>0)P.stun--;if(P.inv>0)P.inv--;if(P.cnt>0)P.cnt--;if(P.ct>0)P.ct--;if(P.cbT>0&&--P.cbT==0)P.cb=0;if(P.broke>0)P.broke--;P.op*=.93;if(P.fl>0)P.fl--;
  const g=key.gd&&!P.stun&&!P.slip&&(!m||P.t>=m.wu+m.act||(P.mv=='jab'&&P.t<3))&&P.mv!='ult'&&phase=='fight';if(g){if(P.mv)P.mv=null;P.gt=P.gd?P.gt+1:1;P.gd=1}else{P.gd=0;P.gt=0}P.ga+=((g?1:0)-P.ga)*.38;P.rst=P.mv?0:(P.rst||0)+1;P.sta=Math.min(100,P.sta+(P.gd?.16:P.mv?.04:P.rst>18?.75:.2));
  if(P.mv){const m=MV[P.mv];P.t++;if(P.mv=='ult'){const u=P.t-m.wu,d=dist();if(u>-8&&d>58&&d<m.reach){const s=Math.min(9,(d-56)*.3);P.x+=(O.x-P.x)/d*s;P.z+=(O.z-P.z)/d*s}if(u>0&&u<=60&&u%6==3){const n=(u/6)|0;snd('sw');if(P.x==P.x&&aimAt({reach:92,side:1}).ok)land({...MV.jab,dmg:n==9?16*(BA().fin||1):m.dmg*(BA().dm||1),st:18+(n==9?BA().st||0:0),kb:n==9?8:.4,big:n==9,side:n%2,hand:n%2,reach:92,up:n==9},n,'ult');if(n==9){const a=BA();if(a.heal){P.hp=Math.min(P.mhp,P.hp+a.heal);pop('+'+a.heal+' HP','#4ade80')}if(a.met)P.met=a.met}}}
    else{if(P.t==m.wu-2)snd('sw');if(P.t>=m.wu&&P.t<m.wu+m.act&&!P.done){P.done=land(m,0,P.mv);if(P.t==m.wu)kick(-.004,0,m.hand==1?-.012:.008)}}
    if(P.t>=m.wu+m.act+m.rec)P.mv=null}
  act()}

/* ---------- particles (world) + sparks on the lens (screen) ---------- */
function burst(v,col,n,away){const q=camera(),R0=q.R,wv=v=>[0,1,2].map(i=>R0[0][i]*v[0]+R0[1][i]*v[1]+R0[2][i]*v[2]),o=wv(v);for(let i=0;i<n;i++){const d=wv([(R()-.5)*3.4,(R()-.75)*3,-R()*2.6+(away?2.4:0)]);parts.push({p:o.map((x,k)=>x+q.eye[k]),v:d,t:0,m:20+R()*18,col:R()<.3?'#ffffff':col,r:.5+R()*.8})}if(parts.length>220)parts.splice(0,parts.length-220)}
function burstW(head,col,n){const q=camera(),h=[O.x,head?-EYE+1:-44,O.z],d=[q.eye[0]-h[0],q.eye[1]-h[1],q.eye[2]-h[2]],l=Math.hypot(...d)||1;for(let i=0;i<n;i++){const s=1.2+R()*3.2;parts.push({p:h.map((x,k)=>x+d[k]/l*11+(R()-.5)*4),v:d.map(x=>x/l*s+(R()-.5)*2.6).map((x,k)=>k==1?x-.8:x),t:0,m:18+R()*20,col:R()<.3?'#ffffff':col,r:.5+R()*.9})}if(parts.length>220)parts.splice(0,parts.length-220)}
function lensHit(col,dx,dy,n){const a0=Math.atan2(dy,dx||.001);for(let i=0;i<n;i++){const a=a0+(R()-.5)*1.7,s=120+R()*430;lens.push({x:W/2+dx*330+(R()-.5)*90,y:H/2+dy*240+(R()-.5)*90,vx:Math.cos(a)*s,vy:Math.sin(a)*s,t:0,col:R()<.25?'#ffffff':col,r:1.5+R()*5,bl:R()<.3})}if(lens.length>140)lens.splice(0,lens.length-140)}

/* ---------- KO: verlet ragdoll of the rival's 17 joints (model space, floor at y = 32), or the camera hits the canvas ---------- */
const BONES=[['pel','mid'],['mid','chest'],['chest','neck'],['neck','head'],['pel','chest'],['chest','head'],['chest','s0'],['chest','s1'],['s0','s1'],['neck','s0'],['neck','s1'],['s0','e0'],['e0','a0'],['s1','e1'],['e1','a1'],['pel','h0'],['pel','h1'],['h0','h1'],['mid','h0'],['mid','h1'],['s0','h0'],['s1','h1'],['s0','h1'],['s1','h0'],['h0','k0'],['k0','f0'],['h1','k1'],['k1','f1']];
function ragStart(){const J=FIG3.J,j=pose(0).j.map(v=>v.slice()),up=O.last=='upper';rag={j,o:j.map((v,i)=>{const h=(32-v[1])/70;return[v[0]+(1.1+h*2.5)*(up?.75:1),v[1]+(up?4:1.8)*(.4+h*.6),v[2]+(R()-.5)*1.5]}),b:BONES.map(([a,b])=>{const u=J[a],v=J[b];return[u,v,Math.hypot(j[u][0]-j[v][0],j[u][1]-j[v][1],j[u][2]-j[v][2])]}),m:[['s0','a0',.55*(KF.art.P.up+KF.art.P.fo)],['s1','a1',.55*(KF.art.P.up+KF.art.P.fo)],['h0','f0',.6*(KF.art.P.th+KF.art.P.sh)],['h1','f1',.6*(KF.art.P.th+KF.art.P.sh)],['k0','k1',7],['f0','f1',7],['e0','mid',8],['e1','mid',8],['a0','mid',7],['a1','mid',7],['a0','head',KF.hr+1.5],['a1','head',KF.hr+1.5],['pel','head',Math.sqrt(KF.art.P.T**2+KF.art.P.nk**2+1.5*KF.art.P.T*KF.art.P.nk)]].map(([a,b,l])=>[J[a],J[b],l]),q:frameF(),x:O.x,z:O.z};KF.noCloth=1;O.st='down'}
// knee limit of the ragdoll: g = the front of the leg (leg direction x hip axis). A knee behind the hip-ankle line is pushed back to the front, hip and ankle take the counter-push
function kneeHinge(j){const J=FIG3.J,a=j[J.h0],b=j[J.h1],S=M3.norm([b[0]-a[0],b[1]-a[1],b[2]-a[2]]);for(let i=0;i<2;i++){const h=j[J['h'+i]],k=j[J['k'+i]],f=j[J['f'+i]],u=M3.norm([f[0]-h[0],f[1]-h[1],f[2]-h[2]]),g=M3.norm(M3.cross(u,S)),e=.8-((k[0]-h[0])*g[0]+(k[1]-h[1])*g[1]+(k[2]-h[2])*g[2]);
  if(e>0)for(let n=0;n<3;n++){k[n]+=g[n]*e*.5;h[n]-=g[n]*e*.25;f[n]-=g[n]*e*.25}}}
function ragStep(){const{j,o,b}=rag;for(let i=0;i<17;i++){const v=j[i],p=o[i],g=v[1]>=30.5;for(let k=0;k<3;k++){const d=(v[k]-p[k])*(g&&k!=1?.8:.992);p[k]=v[k];v[k]+=d}v[1]+=.3}
  for(let n=0;n<7;n++){for(const[u,v,l]of b){const a=j[u],q=j[v],x=q[0]-a[0],y=q[1]-a[1],z=q[2]-a[2],d=Math.hypot(x,y,z)||1e-6,s=(d-l)/d*.5;a[0]+=x*s;a[1]+=y*s;a[2]+=z*s;q[0]-=x*s;q[1]-=y*s;q[2]-=z*s}
    kneeHinge(j);for(const[u,v,l]of rag.m){const a=j[u],q=j[v],x=q[0]-a[0],y=q[1]-a[1],z=q[2]-a[2],d=Math.hypot(x,y,z)||1e-6;if(d<l){const s=(d-l)/d*.5;a[0]+=x*s;a[1]+=y*s;a[2]+=z*s;q[0]-=x*s;q[1]-=y*s;q[2]-=z*s}}for(let i=0;i<17;i++){const fl=32-(i==4?KF.hr:i<4||i==5||i==8||i==11||i==14?3.4:1.6);if(j[i][1]>fl)j[i][1]=fl}}
  const y0=j[0][1];if(!rag.hit&&y0>26){rag.hit=1;kick(.022,0,.008);snd('thud');noise(.25,.5,120)}}
function ragPose(){const o=O.P,J=FIG3.J,j=rag.j,a=j[J.neck],h=j[J.head];o.j=j;o.ex[0]=Math.atan2(h[0]-a[0],a[1]-h[1]);for(let i=0;i<2;i++){const k=j[J['k'+i]],f=j[J['f'+i]];o.ex[1+i]=Math.atan2(k[0]-f[0],f[1]-k[1]);o.op[i]=.45;o.tw[i]=0;o.hot[i]=null;if(o.pw)o.pw[i]=0}
  const S=M3.norm([0,1,2].map(n=>j[J.h1][n]-j[J.h0][n]));o.ff=[0,1].map(i=>{const h=j[J['h'+i]],k=j[J['k'+i]],f=j[J['f'+i]],u=M3.norm([f[0]-k[0],f[1]-k[1],f[2]-k[2]]);let g=M3.cross(M3.norm([f[0]-h[0],f[1]-h[1],f[2]-h[2]]),S);const e=M3.dot(g,u);g=M3.norm([g[0]-u[0]*e,g[1]-u[1]*e,g[2]-u[2]*e]);return[M3.norm(M3.at([0,0,0],g,.8,u,.6)),M3.norm(M3.at([0,0,0],u,.8,g,-.6))]});return o}
function over(w){phase=w?'win':'lose';endT=0;P.gd=0;slow=95;stop=4;inv=9;Q.length=0;P.slip=0;snd('ko');if(w){O.hp=0;O.last=P.mv=='upper'?'upper':'';ragStart();if(!ND){rec.w++;rec.s++;rec.b=Math.max(rec.b,rec.s);progDuel(me,dif)}say('K.O.','#fff',150,150,110)}else{P.mv=null;if(!ND){rec.l++;rec.s=0}O.st='move';O.mk='';O.t=0;kick(-.12,0,.06);say('DOWN!','#ff5a6c',130,150,100)}if(!ND)save()}

/* ---------- one 60 Hz step ---------- */
function tick(){T++;const k=cam;for(let i=0;i<3;i++){k.v[i]+=-k.a[i]*.075;k.v[i]*=.8;k.a[i]=cl(k.a[i]+k.v[i],-.6,.6);k.pv[i]+=-k.p[i]*.12;k.pv[i]*=.74;k.p[i]+=k.pv[i]}
  for(const q of parts){q.t++;q.v[1]+=.09;for(let i=0;i<3;i++)q.p[i]+=q.v[i];if(q.p[1]>0){q.p[1]=0;q.v[1]*=-.4;q.v[0]*=.7;q.v[2]*=.7}}parts=parts.filter(q=>q.t<q.m);
  if(O.st!='down'){const s=O.snap;s[3]+=-s[0]*.13;s[3]*=.8;s[0]=cl(s[0]+s[3],-1.05,.8);s[1]*=.86;s[2]*=.88;O.lv+=-O.lean*.07;O.lv*=.82;O.lean=cl(O.lean+O.lv,-.55,.6)}
  if(phase=='ready'){readyT--;if(readyT==60)say('READY',KF.col,40,230,90),tone(440,.12,'square',.06);if(readyT<=0){phase='fight';say('FIGHT!','#fde047',40,230,110);snd('go')}}
  if(phase=='setup'){O.gd+=(0-O.gd)*.2;return}if(!rag)pose(0);
  looking();const live=phase!='lose'&&phase!='win';if(live){player();if(ND)netOut()}else{endT++;P.ga*=.9;P.mo*=.9;P.sta=100;if(P.mv&&++P.t>MV[P.mv].wu+MV[P.mv].act+MV[P.mv].rec)P.mv=null;if(phase=='win'){ragStep();if(O.flash>0)O.flash--}
    if(endT==110)result()}
  if(phase=='ready')O.cd=40;if(O.st!='down'&&phase!='lose')(ND?netBrain:brain)();else if(phase=='lose'){O.vx*=.9;O.vz*=.9;O.mo*=.9;O.gd*=.8}
  for(const q of[P,O]){const r=Math.hypot(q.x,q.z);if(r>RING){q.x*=RING/r;q.z*=RING/r}}if(O.st!='down'){const d=dist(),mn=47;if(d<mn){const nx=(O.x-P.x)/d,nz=(O.z-P.z)/d,s=(mn-d)*.5;O.x+=nx*s;O.z+=nz*s;P.x-=nx*s;P.z-=nz*s;for(const q of[P,O]){const r=Math.hypot(q.x,q.z);if(r>RING){q.x*=RING/r;q.z*=RING/r}}}}
  if(ND&&live)netPlace()}
let readyT=0,warm=0;
function looking(){const s=look;look=[0,0];const ar=.032,dx=s[0]*.0024+((key.lr?1:0)-(key.ll?1:0))*ar+(key.px||0)*.045,dy=s[1]*.0024+((key.ld?1:0)-(key.lu?1:0))*ar*.7+(key.py||0)*.03;                       // mouse / arrows / right stick: +-80 deg yaw, +-35 deg pitch
  if(phase=='win'||phase=='lose'){const b=rag?toW(rag.q)(...rag.j[0]):[O.x,headY(),O.z],a=ang(Math.atan2(b[0]-P.x,b[2]-P.z)-camYaw());P.lo+=a*.06;P.pi+=(cl(Math.atan2(b[1]+EYE-(rag?14:0),Math.hypot(b[0]-P.x,b[2]-P.z)),-.3,.5)-P.pb-P.pi)*.07;return}   // follow the fall
  P.pb+=(cl(Math.atan2(headY()+EYE,dist()),-.12,.3)-P.pb)*.07;
  P.lo=cl(P.lo+dx,-LIM.yaw,LIM.yaw);P.pi=cl(P.pi+dy,-LIM.pitch-P.pb,LIM.pitch-P.pb);P.lag[0]+=(cl(dx*8,-1,1)-P.lag[0])*.25;P.lag[1]+=(cl(dy*8,-1,1)-P.lag[1])*.25;if(Math.abs(dx)+Math.abs(dy)>.0006)lookIdle=0;else lookIdle++;
  P.yaw=ang(P.yaw+ang(Math.atan2(O.x-P.x,O.z-P.z)-P.yaw)*(P.slip?.06:.13));if(lookIdle>45){P.lo*=.965;P.pi*=.975}}                                                   // the body keeps squaring up to the rival; an idle look drifts back to centre

/* ---------- drawing ---------- */
function world(q){const g=c.createLinearGradient(0,0,0,H),roll=Math.atan2(q.R[1][0]*0-q.R[0][1],q.R[1][1]),pit=Math.asin(cl(q.R[2][1],-1,1)),hy=H/2-F*Math.tan(pit);g.addColorStop(0,'#04050d');g.addColorStop(1,'#04050d');c.fillStyle='#04050d';c.fillRect(0,0,W,H);
  c.save();c.translate(W/2,H/2);c.rotate(-roll);c.translate(-W/2,-H/2);const s=c.createLinearGradient(0,hy-420,0,hy);s.addColorStop(0,'#05060f');s.addColorStop(.7,mix(KF.col,'#0c1030',.8));s.addColorStop(1,mix(KF.col,'#171d48',.66));c.fillStyle=s;c.fillRect(-300,-600,W+600,hy+600);
  const f=c.createLinearGradient(0,hy,0,hy+430);f.addColorStop(0,'#0c1028');f.addColorStop(1,'#1c2350');c.fillStyle=f;c.fillRect(-300,hy,W+600,H*2);c.restore();
  if(!crowd)crowd=Array.from({length:150},(_,i)=>{const r=i%3;return{a:i/150*TAU+R()*.04,r:330+r*42,h:22+r*24+R()*8,p:R()*7,c:['#1a2048','#222a5c','#161b3e'][r]}}).sort((a,b)=>b.r-a.r);
  c.save();for(let i=0;i<7;i++){const a=i/7*TAU+.2,b=M3.P(Math.cos(a)*420,-330,Math.sin(a)*420),e=M3.P(Math.cos(a)*40,0,Math.sin(a)*40);if(b.z<30||e.z<8)continue;const w=26*b.s,w2=80*e.s;c.globalAlpha=.055;c.fillStyle=i%2?KF.col:KM.col;c.beginPath();c.moveTo(b.x-w,b.y);c.lineTo(b.x+w,b.y);c.lineTo(e.x+w2,e.y);c.lineTo(e.x-w2,e.y);c.fill()}c.restore();   // stage beams
  const ex=phase=='win'?2.2:P.cb>4?1.4:.6;for(const o of crowd){const b=M3.P(Math.cos(o.a)*o.r,-o.h-Math.abs(Math.sin(rt*3.1+o.p))*4*ex,Math.sin(o.a)*o.r);if(b.z<60||b.x<-60||b.x>W+60)continue;const r=9*b.s;c.fillStyle=o.c;c.beginPath();c.arc(b.x,b.y,r,0,TAU);c.fill();c.beginPath();c.ellipse(b.x,b.y+r*2.6,r*1.9,r*1.9,0,0,TAU);c.fill();c.fillRect(b.x-r*1.9,b.y+r*2.5,r*3.8,r*9);if(((o.p*97+rt*.7)%9)<.03*ex){c.fillStyle='#fff';c.beginPath();c.arc(b.x+r,b.y,r*.7,0,TAU);c.fill()}}
  const ci=(r,n)=>Array.from({length:n},(_,i)=>{const a=i/n*TAU;return[Math.cos(a)*r,0,Math.sin(a)*r]}),line=(pts,col,w,al,bl)=>{c.strokeStyle=c.shadowColor=col;c.shadowBlur=bl||0;c.lineWidth=w;c.globalAlpha=al;c.beginPath();for(let i=0;i<pts.length;i+=2)M3.line3(c,pts[i],pts[i+1]);c.stroke()},loop=p=>p.flatMap((v,i)=>[v,p[(i+1)%p.length]]);
  c.save();if(M3.poly3(c,ci(252,24))){const o=M3.P(0,0,0),g=o.z>20?c.createRadialGradient(o.x,o.y,10,o.x,o.y,Math.max(60,300*o.s)):null;if(g){g.addColorStop(0,'#3a4478');g.addColorStop(1,'#1b2148')}c.fillStyle=g||'#262e5c';c.fill()}
  const G=[];for(let i=-5;i<=5;i++){const v=i*42,h=Math.sqrt(Math.max(0,240*240-v*v));G.push([v,0,-h],[v,0,h],[-h,0,v],[h,0,v])}line(G,'#8ea2ff',1,.16);line(loop(ci(238,40)),KF.col,4,.85,14);line(loop(ci(70,28)),KM.col,2.5,.45,10);line(loop(ci(12,12)),'#ffffff',1.5,.35);
  const N=8,po=ci(262,N),h3=[-22,-40,-58];for(let k=0;k<3;k++){const p=po.map(v=>[v[0],h3[k],v[2]]);line(loop(p),k==1?'#e2e8f0':k?KF.col:KM.col,3,.75,8)}line(po.flatMap(v=>[v,[v[0],-68,v[2]]]),'#5b6699',9,1);line(po.flatMap(v=>[[v[0],-66,v[2]],[v[0],-72,v[2]]]),KF.col,11,1,14);c.restore()}
function rival(f){if(!O)return;const p=rag?ragPose():pose(f),fr3=rag?rag.q:frameF(),q=camera0;setCam(q,{W:toW(fr3),rimCol:O.flash?'#ffffff':mix(KF.col,'#ffffff',.3),tint:O.flash>1?h=>mix(h,'#ffffff',.75):null});M3.begin();FIG3.model(c,KF,p,rt,O.gd>.5?'guard':'fight');
  const m=O.st=='wu'&&FM[O.mk];if(m){const k=O.t+f,g=k<5?1:.55+.45*Math.sin(T*.6),col=m.brk?'#fbbf24':m.big?'#ff2a3d':'#ff9a4d';for(let i=0;i<2;i++)if(m.hand==2||m.hand==i){const a=p.j[FIG3.J['a'+i]];M3.glow(a,m.big?17:12,col,g,-14);const v=M3.P(...a);if(v.z>5)M3.put(v.z-16,c=>{const r=(k<7?34*(1-k/9):9)*v.s*(m.big?1.3:1);c.save();c.globalCompositeOperation='lighter';c.strokeStyle='#fff';c.shadowColor=col;c.shadowBlur=16;c.lineWidth=Math.max(1.5,1.2*v.s);c.beginPath();for(let n=0;n<4;n++){const a=n*Math.PI/4+.4,l=n%2?r*.45:r;c.moveTo(v.x-Math.cos(a)*l,v.y-Math.sin(a)*l);c.lineTo(v.x+Math.cos(a)*l,v.y+Math.sin(a)*l)}c.stroke();c.restore()})}}   // emissive warning glint on the coiled fist
  M3.drawShadow(c,.35);M3.silhouette(c,O.flash?'#ffffff':KF.col,1.8,m&&m.big?26:15);M3.flush(c,1.8);M3.fresnel(c,O.flash?'#ffffff':mix(KF.col,'#ffffff',.35),16,.85)}
function sparks(){setCam(camera0);c.save();c.globalCompositeOperation='lighter';c.lineCap='round';for(const q of parts){const a=M3.P(...q.p),b=M3.P(q.p[0]-q.v[0]*1.6,q.p[1]-q.v[1]*1.6,q.p[2]-q.v[2]*1.6);if(a.z<6||b.z<6)continue;c.globalAlpha=1-q.t/q.m;c.strokeStyle=q.col;c.lineWidth=Math.min(14,q.r*a.s*1.2);c.beginPath();c.moveTo(b.x,b.y);c.lineTo(a.x,a.y);c.stroke()}c.restore()}
function lensDraw(){c.save();c.globalCompositeOperation='lighter';c.lineCap='round';for(const q of lens){const k=1-q.t/.4,l=.05+.05*k;c.globalAlpha=k*.85;c.strokeStyle=c.fillStyle=q.col;if(q.bl){c.globalAlpha=k*.35;c.beginPath();c.arc(q.x,q.y,q.r*3.4,0,TAU);c.fill();continue}c.lineWidth=q.r*k+.6;c.beginPath();c.moveTo(q.x-q.vx*l,q.y-q.vy*l);c.lineTo(q.x,q.y);c.stroke()}c.restore()}
let camera0=null;
const font=(z,w)=>(w||700)+' '+z+"px 'Rajdhani','Chakra Petch',sans-serif";
function bar(x,y,w,h,v,g,col,flipX){c.fillStyle='rgba(6,8,22,.75)';c.fillRect(x-3,y-3,w+6,h+6);const d=(k,cc)=>{c.fillStyle=cc;const l=w*cl(k,0,1);c.fillRect(flipX?x+w-l:x,y,l,h)};d(g,'rgba(255,255,255,.55)');d(v,col)}
function hud(){c.save();c.textBaseline='middle';const lo=P.hp/P.mhp<.3;
  c.textAlign='center';c.font=font(26);c.fillStyle='#fff';c.fillText(String((C[foe]||{}).n||foe).toUpperCase(),W/2,24);bar(W/2-260,42,520,15,O.hp/O.mhp,O.shp/O.mhp,KF.col);
  c.textAlign='left';c.font=font(20);c.fillStyle='#fff';c.fillText(String(C[me].n).toUpperCase()+'  '+Math.ceil(P.hp),30,H-86);bar(30,H-70,300,17,P.hp/P.mhp,P.shp/P.mhp,lo&&T%30<15?'#ffffff':lo?'#ff3b4e':'#4ade80');bar(30,H-44,220,8,P.sta/100,P.sta/100,P.broke?'#f87171':'#7dd3fc');c.font=font(14,600);c.fillStyle='rgba(255,255,255,.75)';c.fillText('STAMINA',258,H-40);
  c.textAlign='right';c.font=font(20);const full=P.met>=100;c.fillStyle=full?'#fde047':'#fff';c.fillText(BA().n.toUpperCase()+(full?'  READY'+(TCH.on?'':'  ('+keyName(KEYB.duel.kj[0])+'+'+keyName(KEYB.duel.kk[0])+')'):''),W-30,H-86);bar(W-330,H-70,300,17,P.met/100,P.met/100,full&&T%20<10?'#ffffff':'#facc15',1);
  if(P.cb>1){c.font='italic '+font(50,800);c.fillStyle='#fff';c.fillText(P.cb+' HITS',W-34,190);c.fillStyle=KM.col;c.fillRect(W-34-150*P.cbT/80,222,150*P.cbT/80,4)}
  c.textAlign='center';if(phase=='fight'){const a=aimAt(MV.cross),r=a.ok?9:14;c.strokeStyle=P.cnt>0?'#fb923c':a.ok?'#ffffff':'rgba(255,255,255,.5)';c.lineWidth=2.5;c.beginPath();for(let i=0;i<4;i++){const g=i*Math.PI/2+.45;c.moveTo(W/2+Math.cos(g)*r,H/2+Math.sin(g)*r);c.arc(W/2,H/2,r,g,g+.67)}c.stroke();c.fillStyle='#fff';c.beginPath();c.arc(W/2,H/2,1.8,0,TAU);c.fill();
    const m=O.st=='wu'&&FM[O.mk];if(m){const k=cl(O.t/O.wuN,0,1),col=m.brk?'#fbbf24':m.big?'#ff2a3d':'#ff9a4d';for(const s of m.hand==2?[-1,1]:[m.hand==0?1:-1]){const x=W/2+s*lerp(150,86,k);c.strokeStyle=c.shadowColor=col;c.shadowBlur=14;c.lineWidth=5+4*k;c.beginPath();c.moveTo(x+s*15,H/2-26);c.lineTo(x,H/2);c.lineTo(x+s*15,H/2+26);c.stroke();c.shadowBlur=0}if(m.big||m.brk){c.font=font(20);c.fillStyle=col;c.fillText(m.brk?'SLIP! BREAKS GUARD':'HEAVY',W/2,H/2+70)}}
    if(O.st=='wu'||O.st=='act'){const e=ang(Math.atan2(O.x-P.x,O.z-P.z)-camYaw());if(Math.abs(e)>.8){c.fillStyle='#ff5a6c';c.font=font(60);c.fillText(e>0?'▶':'◀',e>0?W-60:60,H/2)}}}
  for(const q of pops){const k=q.t/.8;c.globalAlpha=1-k*k;c.font=font(/^\d/.test(q.s)?34:30,800);c.lineWidth=5;c.strokeStyle='rgba(4,5,14,.8)';const y=q.y-k*46;c.strokeText(q.s,q.x,y);c.fillStyle=q.col;c.fillText(q.s,q.x,y)}c.globalAlpha=1;
  if(msg){const k=msg.t/msg.m,z=msg.big*(1+Math.max(0,k-.85)*3);c.globalAlpha=Math.min(1,k*4);c.font='italic '+font(z|0,800);c.lineWidth=10;c.strokeStyle='rgba(4,5,14,.75)';c.strokeText(msg.s,W/2,msg.y);c.fillStyle=msg.col;c.fillText(msg.s,W/2,msg.y)}c.restore()}
function vignette(){const lo=phase=='fight'?Math.max(0,1-P.hp/P.mhp/.3)*.55:0,a=Math.max(red*.85,lo)*(.78+.22*Math.sin(rt*9));if(a<.01)return;const g=c.createRadialGradient(W/2,H/2,H*.36,W/2,H/2,H*.98);g.addColorStop(0,'rgba(220,10,34,0)');g.addColorStop(1,'rgba(200,6,28,'+a.toFixed(3)+')');c.fillStyle=g;c.fillRect(0,0,W,H)}
const WARM=['jab','cross','hook','upper'];
function warmUp(f){const n=warm--,s=[O.st,O.mk,O.t,O.wuN,O.flash,P.stun,P.fl,P.mv,P.t,P.op,P.ga,P.met,P.cb,red,desat,inv,phase,msg,T];T=n*7;O.st='wu';O.mk=n%2?'heavy':'shove';O.t=n*3;O.wuN=30;O.flash=n%3;P.stun=n%4==1?5:0;P.fl=3;P.mv=n%4?WARM[n%4]:'ult';P.t=9+n*3;P.met=100;P.cb=6;red=.7;desat=n%3/3;inv=n==4?1:0;phase='fight';  // behind the black entry fade: draw every effect once, so the browser prepares them before the bell
  burst([0,0,40],KF.col,20);burst([0,0,40],'#fde047',10,1);lensHit(KF.col,.4,0,14);pop('123','#fff');say('K.O.','#fff',9,150,110);try{render(f)}finally{[O.st,O.mk,O.t,O.wuN,O.flash,P.stun,P.fl,P.mv,P.t,P.op,P.ga,P.met,P.cb,red,desat,inv,phase,msg,T]=s;parts=[];lens=[];pops=[]}}
function render(f){const k=cl((cvs.clientWidth||W)*(window.devicePixelRatio||1)/W,.5,1.75),w=Math.round(W*k),h=Math.round(H*k);if(cvs.width!=w||cvs.height!=h){cvs.width=w;cvs.height=h}c=cvs.getContext('2d');c.setTransform(k,0,0,k,0,0);c.globalAlpha=1;c.shadowBlur=0;
  if(phase=='setup'){const a=rt*.25,e=[O.x+Math.sin(a)*112+0,-58,O.z-Math.cos(a)*112];camera0={R:M3.euler(-a,.04,0),eye:e}}else camera0=camera();
  setCam(camera0);world(camera0);rival(f);sparks();if(phase!='setup'){drawArms(f);lensDraw();vignette();hud()}
  const s=Math.max(0,desat)*.55,fl=inv>0&&!noFlash()?'invert(1) contrast(1.7) saturate(.35)':s>.02?'saturate('+(1-s).toFixed(2)+')':'';if(cvs._f!==fl){cvs._f=fl;cvs.style.filter=fl}}                                              // inverted impact frame / subtle desaturation

/* ---------- loop ---------- */
function pad(){const g=typeof navigator!='undefined'&&navigator.getGamepads?[...navigator.getGamepads()].find(q=>q&&q.buttons):null;if(!g){if(padP.length){key.ax=key.ay=key.px=key.py=0;padP=[];gsync()}return}
  const b=n=>!!(g.buttons[n]&&g.buttons[n].pressed),x=n=>Math.abs(g.axes[n]||0)>.18?g.axes[n]:0,e=(n,a)=>{if(b(n)&&!padP[n])press(a)};key.ax=x(0);key.ay=-x(1);key.px=x(2);key.py=x(3);
  if(phase=='fight'){key.pj=b(2);key.pk=b(1);if(b(2)&&b(1)&&!(padP[2]&&padP[1]))press('ult');else{e(2,'jab');e(1,'cross')}if(b(3)&&!padP[3]){key.d=1;Q[0]=['cross',T];act();key.d=0}e(0,'slip');e(4,'ult');key.pg=b(5)||b(7);gsync()}if(b(9)&&!padP[9])pause(!paused);padP=g.buttons.map((_,i)=>b(i))}
const gsync=()=>{key.gd=key.sh||key.m0&&key.m2||key.pg?1:0;key.j=key.kj||key.pj;key.k=key.kk||key.pk};
function frame(now){if(!on)return;if(state!=(ND?'sel':'menu')){shut();return}                                                                                               // an online room started the match: step aside
  const dt=cl((now-last)/1000,0,.1);last=now;rt+=dt;pad();if(paused&&!ND){render(0);return}if(ND&&phase=='fight')slow=0;
  const run=phase!='setup'&&phase!='done';for(const q of lens){q.t+=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.vy+=260*dt}lens=lens.filter(q=>q.t<.4);for(const q of pops)q.t+=dt;pops=pops.filter(q=>q.t<.8);
  if(inv>0)inv-=dt*60;red=Math.max(0,red-dt*1.1);desat=Math.max(0,desat-dt*.5);if(msg&&(msg.t-=dt*60)<=0)msg=null;P.shp+=(P.hp-P.shp)*(1-Math.exp(-dt*4));O.shp+=(O.hp-O.shp)*(1-Math.exp(-dt*4));
  let sc=1;if(slow>0){slow-=dt*60;sc=phase=='win'||phase=='lose'?.28:.4}acc+=dt*sc;let n=0;while(acc>=STEP&&n++<6){acc-=STEP;if(stop>0){stop--;continue}tick()}if(n>6)acc=0;if(warm>0&&phase=='ready')warmUp(0);else render(run?cl(acc/STEP,0,1)*(stop>0?0:1):0)}

/* ---------- panels, entry and exit ---------- */
const pan=id=>['pvset','pvpau','pvend'].forEach(k=>$(k).classList.toggle('on',k==id)),fade=fn=>{const f=$('pvfade');f.classList.add('on');clearTimeout(fade.h);fade.h=setTimeout(()=>{try{fn()}finally{fade.h=setTimeout(()=>f.classList.remove('on'),160)}},280)};
function lock(){relock=1;try{const p=cvs.requestPointerLock&&cvs.requestPointerLock();if(p&&p.catch)p.catch(()=>{})}catch(e){}}
const unlock=()=>{relock=0;try{if(document.pointerLockElement)document.exitPointerLock()}catch(e){}};
const clear=()=>{for(const k in key)key[k]=0;look=[0,0]};
function cards(){for(const[id,cur,set]of[['pvme',me,k=>me=k],['pvfoe',foe,k=>foe=k]]){const el=$(id);el.innerHTML=cast().map(k=>'<button data-k="'+k+'" class="'+(k==cur?'on':'')+'" aria-pressed="'+(k==cur)+'"><i style="'+artBg(C[k],C[k].col)+'"></i>'+esc(C[k].n)+'</button>').join('');
    el.onclick=e=>{const b=e.target.closest('[data-k]');if(!b)return;set(b.dataset.k);snd('clk');save();cards();duel()}}$('pvst').innerHTML=boxCard(me)+boxCard(foe);
  document.querySelectorAll('#pvdif [data-d]').forEach(b=>{b.classList.toggle('on',+b.dataset.d==dif);b.onclick=()=>{dif=+b.dataset.d;save();cards();duel()}});$('pvrec').textContent=rec.w+rec.l?rec.w+' wins, '+rec.l+' losses, best streak '+rec.b:'No duels yet'}
function setup(){phase='setup';paused=0;POVON=0;unlock();clear();if(!C[me])me='brawler';if(!C[foe])foe='ninja';duel();cards();pan('pvset');const f=document.activeElement;if(!f||!$('pvset').contains(f))$('pvgo').focus({preventScroll:true})}
function open(){if(on||state!='menu')return;ini();on=1;last=performance.now();acc=0;cvs=$('pvcv');show('pov');$('pvfade').classList.add('on');setup();setTimeout(()=>$('pvfade').classList.remove('on'),30)}
function begin(){lock();fade(()=>{if(!on)return;duel();clear();pan('');phase='ready';readyT=85;warm=8;POVON=1;paused=0;last=performance.now()})}
function pause(v){if(!on||(phase!='fight'&&phase!='ready'))return;paused=v?1:0;clear();pan(v?'pvpau':'');if(v){unlock();$('pvres').focus({preventScroll:true})}else{lock();last=performance.now()}}
function result(){const w=phase=='win',acy=P.shots?Math.round(P.land/P.shots*100):0;phase='done';POVON=0;unlock();clear();bgmJingle(w?'win':'lose');$('pvt').textContent=w?'You won by knockout':(C[foe].n+' knocked you out');
  if(ND&&P.hp<=0&&O.hp<=0)$('pvt').textContent='Double knockout';$('pvs').textContent=(w&&!ND?'Win streak: '+rec.s+'. ':'')+'Hits landed: '+P.land+' from '+P.shots+' attacks. Best combo: '+P.best+'. Damage taken: '+Math.round(P.taken)+'.';pan('pvend');$(ND&&!ND.h.host?'pvc2':w&&!ND?'pvn':'pvrm').focus({preventScroll:true})}
function next(){const l=CLS().filter(k=>k!=me),i=l.indexOf(foe);foe=l[(i+1)%l.length];save();begin()}
function shut(){if(!on)return;on=0;POVON=0;paused=0;unlock();clear();pan('');clearTimeout(fade.h);$('pvfade').classList.remove('on');M3.begin();parts=[];lens=[];if(cvs){cvs.style.filter='';cvs._f=''}$('pov').classList.remove('on');if(ND){[me,foe,dif]=ND.old;ND=null;netUi()}}
function close(){if(!on)return;if(ND){const N=ND;N.send({k:'q'});shut();N.h.leave();return}fade(()=>{if(!on)return;const m=state=='menu';shut();if(m){show('menu');$('pvb').focus({preventScroll:true})}})}
$('pvb').onclick=open;$('pvx').onclick=$('pvq').onclick=$('pvm2').onclick=close;$('pvgo').onclick=$('pvre').onclick=begin;$('pvrm').onclick=()=>ND?ND.h.again():begin();$('pvres').onclick=()=>pause(0);$('pvch').onclick=$('pvc2').onclick=()=>ND?close():fade(()=>on&&setup());$('pvn').onclick=next;
/* ---------- 🥊 ONLINE DUEL: two people, each in their own first-person view =====================
   Each game simulates its own boxer (P) and shows the other one as the rival (O), so the rival's place, guard and punches come from messages instead of brain().
   A punch is announced the moment it starts; on the other screen it is wound up with the usual glint and telegraph and lands by the same rules as a CPU punch
   (strikeMe). So the DEFENDER's game decides what hit, with exactly what that player saw, and reports it back: slips and parries work at any ping.
   Both boxers get the same health, and wind-ups are longer than against the CPU because a person has to be able to react to them.
   The ring is point-symmetric: my (x, z) is (-x, -z) for the other one. Messages: p place, a punch, c cancelled, s slip, r result, q left the duel. */
const NMK={jab:'jab',hook:'hook',cross:'cross',upper:'heavy',shove:'shove'},NWU={jab:13,hook:17,cross:17,upper:24,shove:18,ult:14},NUL=['cross','hook','jab','heavy'],num0=(v,a,b)=>{v=+v;return v>=a&&v<=b?v:v>b?b:a};
function netUi(){$('pov').classList.toggle('net',!!ND);$('pov').classList.toggle('guest',!!ND&&!ND.h.host);$('pvch').textContent=$('pvc2').textContent=ND?'Back to the room':'Change fighters';$('pvpau').querySelector('p').textContent=ND?'The duel goes on without you!':'Click Resume to lock the mouse again.'}
function openNet(a,b,send,h){const old=ND?ND.old:[me,foe,dif];if(!on){ini();on=1;last=performance.now();acc=0;cvs=$('pvcv')}show('pov');ND={send,h,old,lat:null,rx:null,age:0,n:0,wu:0,sl:0,reach:82,dm:1,seq:[]};me=a;foe=b;dif=1;netUi();phase='ready';readyT=85;duel();begin()}
function netDuel(){const m={};for(const k in MV)m[k]={...MV[k],wu:Math.round(NWU[k]*(k=='ult'?1:1-BX(me,0)*.03))};MV=m;O.hp=O.mhp=O.shp=Math.round(146*(1+BX(foe,2)*.04));O.pw=1+BX(foe,1)*.028;Object.assign(ND,{rx:null,age:0,n:0,wu:0,sl:0,seq:[],dm:1})}
function netOut(){const S=ND.send,m=P.mv&&MV[P.mv];                           // after every tick of my boxer
  if(P.n!==ND.n){ND.n=P.n;if(m){ND.wu=1;S({k:'a',m:P.mv,w:m.wu})}}else if(ND.wu){if(!m){ND.wu=0;S({k:'c'})}else if(P.t>=m.wu)ND.wu=0}
  if(P.slip&&!ND.sl)S({k:'s',d:P.sd});ND.sl=P.slip}
/* Where the other boxer is NOW: every message is already old when it arrives. n / e / w measure the round trip (my clock, the last clock I got from you, how long ago that was);
   netAim() moves the reported place on by that age. Place messages may overtake the others or get lost on a relay (RelayConn.fast), so an older one is dropped. */
const EXT=11,EXC=3;                                                           // at most this many ticks ahead: apart / chest to chest
function netPlace(){if(T%2)return;const r=v=>Math.round(v*100)/100,n=performance.now();
  ND.send({k:'p',x:r(-P.x),z:r(-P.z),u:r(-P.vx),v:r(-P.vz),g:P.gd?1:0,h:Math.round(P.hp*10)/10,n:Math.round(n),...(ND.rx?{e:ND.rx.n,w:Math.round(n-ND.rx.at)}:{})})}
function netAim(r){let k=(performance.now()-r.at+ND.lat)/1000*60+2.3;k=Math.min(k,EXC+(EXT-EXC)*cl((dist()-50)/40,0,1));return[r.x+r.u*k,r.z+r.v*k]}      // + 2.3: what the smoothing in netBrain() is behind. Chest to chest a long look ahead would push the pair across the ring
function netAct(k,w){O.mk=k;attack(k);O.wuN=w}
function netBrain(){const r=ND.rx,to=Math.atan2(P.x-O.x,P.z-O.z),ox=O.x,oz=O.z;if(!(O.st=='wu'&&O.t>O.wuN-LOCK||O.st=='act'))O.yaw+=ang(to-O.yaw)*.25;ND.age++;
  if(r){const a=netAim(r);O.x+=(a[0]-O.x)*.3;O.z+=(a[1]-O.z)*.3}O.vx=O.x-ox;O.vz=O.z-oz;
  if(O.st=='wu'){O.t++;if(O.t==O.wuN-LOCK)O.aim=O.yaw;if(O.t>=O.wuN){O.st='act';O.t=0;snd('sw')}}
  else if(O.st=='act'){O.t++;if(O.t==1)netStrike();if(O.st=='act'&&O.t>4){if(ND.seq.length&&phase=='fight')netAct(ND.seq.shift(),10);else{O.st='rec';O.t=0}}}
  else if(O.st=='rec'){if(++O.t>=FM[O.mk].rec)O.st='move'}
  else if(O.st=='slip'){if(++O.t>=SLIPT)O.st='move'}
  else if(O.st=='stun'){if(--O.t<=0)O.st='move'}
  else O.st=r&&r.g?'guard':'move';
  const v=Math.hypot(O.vx,O.vz);O.mo+=(cl(v/1.7,0,1)-O.mo)*.2;O.ph+=.06+v*.1;O.gd+=((O.st=='guard'?1:0)-O.gd)*.35;if(O.flash>0)O.flash--;
  if(ND.age>600&&phase=='fight'){toast('Your friend does not answer');close()}}
function netStrike(){const hp=P.hp,g=P.gd,b=FM[O.mk].brk,pw=O.pw;O.pw*=ND.dm;O.miss=0;strikeMe();O.pw=pw;const w=O.st=='stun'?'p':hp===P.hp?'m':g&&!b?'g':'h';if(w=='p')ND.seq=[];ND.send({k:'r',w,m:O.mk,d:Math.round((hp-P.hp)*10)/10,h:Math.round(P.hp*10)/10})}
function net(q){if(!on||!ND||!O)return;const k=q.k;                           // a message from the other player
  if(k=='q'){toast('Your friend left the duel');const N=ND;shut();N.h.leave();return}
  if(k=='p'){if(ND.rx&&!(q.n>ND.rx.n))return;ND.rx={x:num0(q.x,-RING,RING),z:num0(q.z,-RING,RING),u:num0(q.u,-12,12),v:num0(q.v,-12,12),g:q.g?1:0,n:num0(q.n,0,1e12)||0,at:performance.now()};ND.age=0;
    if(q.e>0){const d=num0(ND.rx.at-q.e-num0(q.w,0,1e6),0,1000)/2;ND.lat=ND.lat==null?d:ND.lat+(d-ND.lat)*.1}if(phase=='fight'){O.hp=num0(q.h,0,O.mhp);if(O.hp<=0)over(1)}return}
  if(phase!='fight'||O.st=='down'){if(k=='r'&&phase=='lose')O.hp=num0(q.h,0,O.mhp);return}
  if(k=='a'){const u=q.m=='ult';if(!u&&!Object.prototype.hasOwnProperty.call(NMK,q.m))return;ND.seq=u?NUL.slice():[];ND.dm=u?.7:1;ND.reach=u?110:MV0[q.m].reach;netAct(u?'jab':NMK[q.m],Math.round(num0(q.w,8,40)));if(u)snd('ult')}
  else if(k=='c'){if(O.st=='wu'){O.st='move';O.t=0;ND.seq=[]}}
  else if(k=='s'){O.st='slip';O.t=0;O.side=q.d<0?1:-1;ND.seq=[]}
  else if(k=='r')netRes(q)}
function netRes(q){const big=q.m=='heavy'||q.m=='cross',side=q.m=='cross'||q.m=='heavy'?-1:.6,d=num0(q.d,0,80),low=0;O.hp=num0(q.h,0,O.mhp);
  if(q.w=='m'){P.cb=0;pop('MISSED','#94a3b8');return}
  if(q.w=='p'){P.mv=null;P.stun=46;P.gd=0;P.cb=0;Q.length=0;pop('PARRIED!','#f87171');snd('block');kick(-.05,0,side*.03);lensHit('#fde047',side*.4,0,10);return}
  if(q.w=='g'){pop('BLOCKED','#93c5fd');snd('block');burstW(1,'#93c5fd',8);kick(-.012,0,side*.01)}
  else{P.land++;P.cb++;P.cbT=80;P.best=Math.max(P.best,P.cb);O.flash=3;if(O.st!='act'){O.st='stun';O.t=big?20:11;O.gd=0}O.snap[3]-=.09+d*.004;O.snap[1]+=side*.2;O.snap[2]+=side*.25;O.lv-=.012+d*.002;burstW(1,mix(KF.col,'#ffffff',.35),big?26:14);stop=Math.max(stop,2);kick(.014,side*.008,side*.014);snd('hit',big?1:0);if(SET.nums!==false)pop(Math.max(1,Math.round(d))+'',big?'#fde047':'#fff',W/2+side*-60,235)}
  if(P.mv!='ult')P.met=Math.min(100,P.met+d*1.4);if(O.hp<=0){O.last=q.m=='heavy'?'upper':'';over(1)}}
/* ---------- input ---------- */
let KEYS={},ACT={};
function setKeys(d){KEYS={ArrowLeft:'ll',ArrowRight:'lr',ArrowUp:'lu',ArrowDown:'ld'};ACT={};                    // d = KEYB.duel (11-keys)
  for(const a in d)for(const c of d[a]){if(a=='slip'||a=='hop'){delete KEYS[c];ACT[c]=a}else{KEYS[c]=a;if(a=='kj')ACT[c]='jab';if(a=='kk')ACT[c]='cross'}}}
setKeys(KEYB.duel);
function touch(k,v){if(!live()){if(!v&&k in TK_)key[TK_[k]]=0;return}                                                 // on-screen buttons (13-touch)
  if(k in TK_){key[TK_[k]]=v;gsync()}if(v&&TA_[k])press(TA_[k])}
const TK_={l:'l',r:'r',fw:'u',bk:'d',a:'kj',s:'kk',dg:'sh'},TA_={a:'jab',s:'cross',u:'slip',tg:'hop',ult:'ult'};
const live=()=>on&&!paused&&(phase=='fight'||phase=='ready');
for(const n of['keydown','keyup'])addEventListener(n,e=>{if(!on)return;e.stopImmediatePropagation();const d=n=='keydown';if(d)ini();                                                               // no key reaches the game behind the duel
  if(e.key=='Escape'){if(d&&!e.repeat){e.preventDefault();if(phase=='setup'||phase=='done')close();else pause(!paused)}return}
  if(!live()){if(!d&&KEYS[e.code]){key[KEYS[e.code]]=0;gsync()}return}if(!KEYS[e.code]&&!ACT[e.code])return;e.preventDefault();if(KEYS[e.code]){key[KEYS[e.code]]=d?1:0;gsync()}if(d&&!e.repeat&&ACT[e.code])press(ACT[e.code])},true);
{const v=$('pvcv');v.onmousedown=e=>{if(!live())return;e.preventDefault();ini();if(!document.pointerLockElement&&!locked)lock();if(e.button==1){press('ult');return}key['m'+e.button]=1;gsync();if(key.m0&&key.m2){Q.length=0;if(P.mv&&P.mv!='ult'&&P.t<=6)P.mv=null;return}press(e.button==2?'cross':'jab')};
 addEventListener('mouseup',e=>{if(on){key['m'+e.button]=0;gsync()}},true);v.oncontextmenu=e=>e.preventDefault();v.onauxclick=e=>e.preventDefault();
 addEventListener('mousemove',e=>{if(!live())return;look[0]+=cl(e.movementX||0,-160,160);look[1]+=cl(e.movementY||0,-160,160)});
 document.addEventListener('pointerlockchange',()=>{const l=document.pointerLockElement===v;if(l&&!live()&&!(on&&relock))unlock();if(!l&&locked&&relock&&live())pause(1);locked=l});document.addEventListener('pointerlockerror',()=>{});
 addEventListener('blur',()=>{if(live())pause(1)});document.addEventListener('visibilitychange',()=>{if(document.hidden&&live())pause(1)})}
return{open,close,shut,openNet,net,frame,setKeys,touch,isLive:()=>!!live(),pauseToggle:()=>pause(!paused),isOpen:()=>!!on,get MV(){return MV},FM,DIFF,TELL,LIM,dbg:()=>({P,O,cam,key,Q,phase,paused,parts,lens,rag,T,rec,KF,KM,inv,slow,desat,red,camera,pose,arms,toW,frameF,aimAt,foeLen,camera0,attack,tick,press,begin,setup,shut,duel,gsync,over,hurt,land,rel:v=>{phase=v||'fight'},set:(a,b,d)=>{me=a;foe=b;dif=d;duel()},look:(x,y)=>{look=[x,y]},render,strikeMe,clearQ:()=>{Q.length=0},nostop:()=>{stop=slow=inv=0}})}})();

