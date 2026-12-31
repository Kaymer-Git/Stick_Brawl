/* ---------- audio (Web Audio, all synthesized) ---------- */
const ini=()=>{try{if(!AC){const A=window.AudioContext||window.webkitAudioContext;if(!A)return;AC=new A();AC.master=AC.createGain();AC.master.connect(AC.destination);applyAudio()}AC.resume()}catch(e){}};   // master gain = Settings volume / mute
addEventListener('pointerdown',ini);addEventListener('keydown',ini);
function tone(f,d,ty,v,sl,dl){if(!AC)return;const t=AC.currentTime+(dl||0),o=AC.createOscillator(),g=AC.createGain();o.type=ty||'square';
  o.frequency.setValueAtTime(f,t);if(sl)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+sl),t+d);
  g.gain.setValueAtTime(v||.1,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(AC.master||AC.destination);o.start(t);o.stop(t+d)}
function noise(d,v,fq){if(!AC)return;const n=AC.sampleRate*d|0,b=AC.createBuffer(1,n,AC.sampleRate),a=b.getChannelData(0);
  for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*(1-i/n);
  const s=AC.createBufferSource(),fl=AC.createBiquadFilter(),g=AC.createGain();s.buffer=b;fl.type='bandpass';fl.frequency.value=fq;g.gain.value=v;
  s.connect(fl);fl.connect(g);g.connect(AC.master||AC.destination);s.start()}
// filtered noise with a cutoff SWEEP (f0 -> f1) and an optional delay: whooshes, rumbles, crashes. Same master routing as tone() / noise().
function nzF(d,v,ty,f0,f1,dl,q){if(!AC)return;const t=AC.currentTime+(dl||0),n=Math.max(1,AC.sampleRate*d|0),b=AC.createBuffer(1,n,AC.sampleRate),a=b.getChannelData(0);
  for(let i=0;i<n;i++)a[i]=Math.random()*2-1;                                                        // Math.random: audio only, never the sim's seeded rnd()
  const s=AC.createBufferSource(),fl=AC.createBiquadFilter(),g=AC.createGain();s.buffer=b;fl.type=ty;fl.Q.value=q||1;
  fl.frequency.setValueAtTime(f0,t);if(f1&&f1!==f0)fl.frequency.exponentialRampToValueAtTime(f1,t+d);
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+Math.min(.02,d*.2));g.gain.exponentialRampToValueAtTime(.001,t+d);
  s.connect(fl);fl.connect(g);g.connect(AC.master||AC.destination);s.start(t);s.stop(t+d+.05)}
/* ===================== PROCEDURAL BGM ENGINE (pure Web Audio synthesis, no assets) =====================
   Routing:  track.out (per-track fade) -> AC.bgmGain (Settings "Music volume") -> AC.master (Master volume / Mute) -> speakers.
             Inside a track: drums -> out;  bass / pad / lead -> duck (kick side-chain pump) -> out;  lead + arp also -> shared echo.
   Clock:    a look-ahead step sequencer (16th notes) scheduled on AC.currentTime from the game loop + a 50 ms interval, so timing is
             sample-accurate and independent of the frame rate. A tab that fell behind resyncs instead of bursting a backlog of notes.
   Tracks:   menu   = ambient minor arpeggio (sine + triangle, low-pass), 84 BPM   (states menu / sel, Workshop, Roster, story cards)
             battle = 128 BPM synthwave: 4-on-the-floor kick, noise snare, metallic 16th hats, FM bass with rhythmic filter, 16-bar hook.
                      PINCH: any living fighter under 30% HP -> tempo glides to +15% and every filter opens up.
   Jingles:  victory fanfare (match win / stage clear) and a short defeat sting; they hold the music bus while they play.
   Autoplay: nothing exists until ini() creates AC on the first pointer / key press. Muted or music at 0% -> notes are not even scheduled. */
const BGM={cur:null,hold:0,bus:false},mtof=m=>440*Math.pow(2,(m-69)/12);
function bgmBus(){if(!AC||AC.bgmGain)return!!AC;
  AC.bgmGain=AC.createGain();AC.bgmGain.gain.value=0;AC.bgmGain.connect(AC.master);applyAudio();
  const d=AC.createDelay(1),fb=AC.createGain(),lp=AC.createBiquadFilter(),wet=AC.createGain();   // shared stereo-less echo for leads / arps
  d.delayTime.value=.351;fb.gain.value=.34;lp.type='lowpass';lp.frequency.value=2600;wet.gain.value=.5;
  d.connect(lp);lp.connect(fb);fb.connect(d);lp.connect(wet);wet.connect(AC.bgmGain);AC.bgmEcho=d;
  const n=AC.sampleRate,b=AC.createBuffer(1,n,n),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=Math.random()*2-1;AC.nzBuf=b;   // one shared noise buffer (no per-hit allocations)
  return true}
// ---- instruments (each note = a few short-lived nodes that stop themselves) ----
function iKick(T,t,v,nd){const o=AC.createOscillator(),g=AC.createGain();o.type='sine';o.frequency.setValueAtTime(165,t);o.frequency.exponentialRampToValueAtTime(44,t+.11);
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.004);g.gain.exponentialRampToValueAtTime(.001,t+.38);o.connect(g);g.connect(T.out);o.start(t);o.stop(t+.4);if(nd)return;
  T.duck.gain.cancelScheduledValues(t);T.duck.gain.setValueAtTime(.5,t);T.duck.gain.setTargetAtTime(1,t+.03,.085)}               // side-chain pump
function iNoise(T,t,dur,v,type,fq,q,dest){const s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();s.buffer=AC.nzBuf;
  f.type=type;f.frequency.value=fq;f.Q.value=q||.7;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
  s.connect(f);f.connect(g);g.connect(dest||T.out);s.start(t,Math.random()*.8,dur+.05)}
function iSnare(T,t,v){iNoise(T,t,.17,v,'highpass',1300,.8);iNoise(T,t,.09,v*.6,'bandpass',3200,1.2);
  const o=AC.createOscillator(),g=AC.createGain();o.type='triangle';o.frequency.setValueAtTime(220,t);o.frequency.exponentialRampToValueAtTime(160,t+.08);
  g.gain.setValueAtTime(v*.7,t);g.gain.exponentialRampToValueAtTime(.001,t+.11);o.connect(g);g.connect(T.out);o.start(t);o.stop(t+.12)}
function iHat(T,t,v,open){const g=T.hat.gain;g.cancelScheduledValues(t);g.setValueAtTime(v,t);g.exponentialRampToValueAtTime(.0005,t+(open?.2:.045))}   // 808-style square bank, enveloped
function iFM(T,t,m,dur,v,cut){const f=mtof(m),c=AC.createOscillator(),md=AC.createOscillator(),mg=AC.createGain(),fl=AC.createBiquadFilter(),g=AC.createGain();
  c.type='triangle';c.frequency.value=f;md.type='sine';md.frequency.value=f*2;                                                  // 2:1 FM growl
  mg.gain.setValueAtTime(f*3.2,t);mg.gain.exponentialRampToValueAtTime(f*.6,t+dur);md.connect(mg);mg.connect(c.frequency);
  fl.type='lowpass';fl.Q.value=7;fl.frequency.setValueAtTime(cut,t);fl.frequency.exponentialRampToValueAtTime(Math.max(120,cut*.18),t+dur*.9);   // rhythmic filter sweep
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.005);g.gain.setTargetAtTime(.0001,t+dur*.7,dur*.12);
  c.connect(fl);fl.connect(g);g.connect(T.duck);c.start(t);md.start(t);c.stop(t+dur+.1);md.stop(t+dur+.1)}
function iLead(T,t,m,dur,v,cut,send,wave){const f=mtof(m),fl=AC.createBiquadFilter(),g=AC.createGain(),e=AC.createGain();
  fl.type='lowpass';fl.Q.value=2;fl.frequency.setValueAtTime(cut*1.6,t);fl.frequency.setTargetAtTime(cut,t+.02,.08);
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.012);g.gain.setTargetAtTime(v*.6,t+.03,.1);g.gain.setTargetAtTime(.0001,t+dur,.07);
  for(const dt of wave=='soft'?[0]:[-7,7]){const o=AC.createOscillator();o.type=wave=='soft'?'sine':'sawtooth';o.frequency.value=f;o.detune.value=dt;
    if(wave!='soft'){o.detune.setValueAtTime(dt,t+.12);o.detune.linearRampToValueAtTime(dt+12,t+.3)}o.connect(fl);o.start(t);o.stop(t+dur+.5)}   // + light vibrato-ish drift
  if(wave=='soft'){const o=AC.createOscillator();o.type='triangle';o.frequency.value=f*2;const h=AC.createGain();h.gain.value=.25;o.connect(h);h.connect(fl);o.start(t);o.stop(t+dur+.5)}
  fl.connect(g);g.connect(T.duck);if(send){e.gain.value=send;g.connect(e);e.connect(AC.bgmEcho)}}
function iPad(T,t,ms,dur,v,cut){const fl=AC.createBiquadFilter(),g=AC.createGain();fl.type='lowpass';fl.frequency.value=cut;fl.Q.value=.5;
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+dur*.35);g.gain.setTargetAtTime(.0001,t+dur*.8,dur*.12);fl.connect(g);g.connect(T.duck);
  for(const m of ms)for(const dt of[-5,5]){const o=AC.createOscillator();o.type='triangle';o.frequency.value=mtof(m);o.detune.value=dt;o.connect(fl);o.start(t);o.stop(t+dur*1.3)}}
// ---- songs ----
const BG_B={ // battle, A minor: i - VI - III - VII (Am F C G), hook = 16 bars of 8th notes (MIDI, 0 = rest, -1 = hold)
  bass:[45,41,48,43],chords:[[57,60,64],[53,57,60],[55,60,64],[55,59,62]],
  bpat:[1,0,1,1,2,0,1,1,1,0,1,1,2,0,1,2],                                       // 1 = root, 2 = octave (galloping synthwave bass)
  mel:[[69,0,72,76,-1,74,72,74],[77,-1,76,72,-1,0,69,72],[76,0,79,76,74,72,74,76],[74,-1,-1,71,-1,0,67,71],
       [69,0,72,76,-1,74,72,74],[77,-1,79,81,-1,79,77,76],[79,-1,76,72,76,79,84,-1],[83,-1,81,79,74,-1,71,0],
       [81,0,81,79,81,0,84,81],[77,0,77,76,77,0,81,77],[79,0,79,76,79,0,84,79],[83,-1,81,-1,79,-1,74,-1],
       [81,84,88,-1,86,84,81,-1],[84,-1,81,77,81,84,89,-1],[88,-1,86,84,79,84,86,88],[86,-1,-1,-1,83,-1,79,71]]};
const BG_M={chords:[[57,60,64,67],[53,57,60,64],[50,53,57,60],[52,55,59,62]],arp:[0,1,2,3,4,3,2,1,0,2,4,5,4,2,1,3]};   // menu: Am7 Fmaj7 Dm7 Em7, 2 bars each
function bgmSong(T,i,t,sd){ // schedule 16th step i at time t (sd = step duration)
  if(T.kind=='battle'){const st=i&15,bar=(i>>4)&15,ch=bar&3,cut=T.cut,p=T.pinch;
    if(st%4==0)iKick(T,t,.95);
    if(st==4||st==12)iSnare(T,t,.42);else if(bar%4==3&&st>=13)iSnare(T,t,.16+.06*(st-13));                       // fill into every 4th bar
    iHat(T,t,(st&1?.055:.03)*(1+.4*p),st==14);
    const b=BG_B.bpat[st];if(b)iFM(T,t,BG_B.bass[ch]+(b==2?12:0),sd*1.6,.3,(st%4==2?1500:700)*(1+cut*1.4));          // offbeats open wider = rhythmic filter motion
    if(st==0)iPad(T,t,BG_B.chords[ch],sd*16,.035,900+cut*1500);
    if(!(st&1)){const row=BG_B.mel[bar],n=row[st>>1];if(n>0){let len=1;for(let k=(st>>1)+1;k<8&&row[k]==-1;k++)len++;
      iLead(T,t,n,sd*2*len*.92,.085,1700+cut*2600,.32)}}
    if(p>.5&&st%2==1)iLead(T,t,BG_B.chords[ch][(st>>1)%3]+24,sd*.8,.022,3000,.2,'soft');}                           // pinch: urgent 16th sparkle arp
  else{const st=i&15,bar=(i>>4)&7,ch=BG_M.chords[bar>>1],a=BG_M.arp[st],m=ch[a%4]+12*(a>>2)+12,lfo=.5+.5*Math.sin(t*.35);
    iLead(T,t,m,sd*1.6,.045+.015*(st%4==0),700+900*lfo,.45,'soft');
    if(st==0&&!(bar&1))iPad(T,t,ch,sd*32,.03,700);
    if(st==0&&!(bar&1))iLead(T,t,ch[0]-12,sd*30,.05,300,0,'soft')}}                                                   // sub-bass drone
function bgmNew(kind){const o=AC.createGain(),dk=AC.createGain(),T={kind,out:o,duck:dk,step:0,t:AC.currentTime+.08,bpm:kind=='battle'?128:84,cut:0,pinch:0,osc:[]};
  o.gain.setValueAtTime(0,AC.currentTime);o.gain.linearRampToValueAtTime(kind=='battle'?.9:.75,AC.currentTime+1.2);dk.connect(o);o.connect(AC.bgmGain);   // fade in
  if(kind=='battle'){const hv=AC.createGain(),bp=AC.createBiquadFilter(),hp=AC.createBiquadFilter();hv.gain.value=0;bp.type='bandpass';bp.frequency.value=10000;hp.type='highpass';hp.frequency.value=7000;
    for(const f of[263,400,421,474,587,845]){const q=AC.createOscillator();q.type='square';q.frequency.value=f;q.connect(bp);q.start();T.osc.push(q)}   // metallic hat bank (runs silently, gated by hv)
    bp.connect(hp);hp.connect(hv);hv.connect(o);T.hat=hv}
  return T}
function bgmStop(T,fade){if(!T)return;const t=AC.currentTime;try{T.out.gain.cancelScheduledValues(t);T.out.gain.setValueAtTime(T.out.gain.value,t);T.out.gain.linearRampToValueAtTime(0,t+fade)}catch(e){}
  setTimeout(()=>{try{for(const q of T.osc)q.stop();T.out.disconnect()}catch(e){}},fade*1000+600)}          // fade out, then free the track
function bgmWant(){if(AC.currentTime<BGM.hold)return null;                                                  // a jingle owns the bus
  if(roster.on||state=='menu'||state=='sel'||state=='intro'||state=='fin')return'menu';
  if(state=='play'||state=='count'||state=='ko'||state=='cut')return'battle';
  return null}                                                                                           // 'over' = results: silence after the jingle
let POVON=0;                                                                                              // First-Person Duel: 1 = a fight is running (battle music)
function bgmTick(){
  if(!AC||AC.state!='running'||!bgmBus())return;
  const w=POVON?'battle':bgmWant();if((BGM.cur&&BGM.cur.kind)!==w){bgmStop(BGM.cur,.9);BGM.cur=w?bgmNew(w):null}
  const T=BGM.cur;if(!T)return;const now=AC.currentTime;
  if(T.t<now-.25)T.t=now+.05;                                                                            // fell behind (hidden tab): resync, no burst
  if(T.kind=='battle'){let pin=0;if(state=='play')for(const p of players)if(p.alive&&p.hp>0&&p.hp<.3*p.mhp){pin=1;break}if(SD.on&&state=='play')pin=1;T.pinchT=pin}   // sudden death = climax too
  const silent=SET.mute||!(SET.music>0);
  while(T.t<now+.15){
    if(T.kind=='battle'){T.pinch+=((T.pinchT||0)-T.pinch)*.06;T.bpm=128*(1+.15*T.pinch);T.cut=T.pinch}         // seamless glide into the climax (~1 bar)
    const sd=60/T.bpm/4;if(!silent)try{bgmSong(T,T.step,T.t,sd)}catch(e){}
    T.t+=sd;T.step++}}
// jingles: kind 'win' = triumphant fanfare, 'lose' = short sting. They pause the music for their length (then the state decides).
function bgmJingle(kind){if(!AC||AC.state!='running'||!bgmBus())return;const t0=AC.currentTime+.05,len=kind=='win'?2.8:1.8;
  BGM.hold=t0+len;if(BGM.cur){bgmStop(BGM.cur,.15);BGM.cur=null}
  if(SET.mute||!(SET.music>0))return;
  const T={out:AC.createGain(),duck:null};T.duck=T.out;T.out.gain.value=1;T.out.connect(AC.bgmGain);setTimeout(()=>{try{T.out.disconnect()}catch(e){}},len*1000+1500);
  const brass=(m,t,d,v)=>{iLead(T,t0+t,m,d,v,1400,.25);iLead(T,t0+t,m-12,d,v*.6,900,0)};
  if(kind=='win'){
    [[69,0,.1],[69,.13,.1],[69,.26,.1],[73,.4,.3],[71,.75,.14],[73,.9,.14]].forEach(([m,t,d])=>brass(m,t,d,.11));
    for(const m of[76,81,85,88])iLead(T,t0+1.05,m,1.5,.075,2200,.35);iLead(T,t0+1.05,57,1.6,.12,500,0);           // big A-major chord
    iKick(T,t0+1.05,.9,1);iNoise(T,t0+1.05,1.4,.12,'highpass',5000,.5);                                               // timpani + cymbal swell
    for(let k=0;k<3;k++)iSnare(T,t0+.4+k*.12,.12)}
  else{[[64,0,.35],[63,.35,.35],[62,.7,.35],[61,1.05,.7]].forEach(([m,t,d])=>iLead(T,t0+t,m,d,.09,900,.2,'soft'));iLead(T,t0+1.05,49,.9,.1,400,0,'soft')}}
setInterval(()=>{try{bgmTick()}catch(e){}},50);
const SP={ninja:900,tank:90,ranger:600,mage:500,duelist:1300,brawler:250,reaper:700,engineer:200,monk:1000,grappler:150,pyro:350,valkyrie:800,shadow:450,samurai:1150,pirate:300};
/* SOUND IS PRESENTATION: snd() never touches simulation state, so the sim calls it freely. During a rollback re-simulation (NET.re)
   sounds are muted; the discrete EVENT sounds below are queued instead and, once the rollback finishes, played if the live timeline
   never played them (e.g. a remote player's tag-in that arrived late), so online players still hear what the other side did. */
const SFX_RB=new Set(['chtag','tagin','assist','pad','kaboom','crack','shatter','regrow','lever','flood','wind','kabarrel','clang','fuse','chain','bargrab','warp','chime','fanfare','whistle','cheer','goal','spike','bump','kick','post']),SFXR={live:[],q:null};
const sfxSeen=(n,t)=>SFXR.live.some(e=>e[1]===n&&Math.abs(e[0]-t)<=4);
function sfxFlush(q,cur){for(const[t,n,x]of q)if(cur-t<=12&&!sfxSeen(n,t)){SFXR.live.push([t,n]);snd(n,x)}}   // only recent events: a stale sound is worse than none
function snd(n,x){
  if(NET.re){if(SFXR.q&&SFX_RB.has(n))SFXR.q.push([TK,n,x]);return}                          // silent while a rollback re-simulates (events queued)
  if(NET.on&&SFX_RB.has(n)){SFXR.live.push([TK,n]);if(SFXR.live.length>48)SFXR.live.shift()}
  switch(n){
  case'jump':tone(260,.14,'square',.06,420);break;
  case'clang':tone(210,.16,'square',.09,-90);tone(640,.12,'triangle',.07,-200);noise(.07,.35,1400);break;          // 🛢️ metal barrel
  case'fuse':nzF(.22,.22,'highpass',5000,7500,0,1);tone(1500,.04,'square',.03);break;
  case'chain':tone(1250,.1,'triangle',.07,-300);tone(1760,.14,'triangle',.05,-500,.04);nzF(.18,.25,'bandpass',3200,2200,0,4);break;
  case'bargrab':tone(420,.08,'square',.06,160);tone(900,.12,'triangle',.05,0,.04);break;
  case'warp':nzF(.35,.35,'bandpass',4000,500,0,2);tone(1200,.3,'sine',.09,-950);tone(300,.25,'triangle',.08,900,.16);break;                          // 🏆 sports
  case'chime':[784,1047,1319].forEach((f,i)=>tone(f*(1+(x|0)*.04),.22,'triangle',.1,0,i*.07));break;
  case'fanfare':[523,659,784,1047,1319].forEach((f,i)=>tone(f,.3,'triangle',.11,0,i*.08));noise(.5,.25,3000);break;
  case'whistle':tone(2350,.16,'square',.05,120);tone(2420,.34,'square',.055,-60,.2);nzF(.5,.1,'bandpass',2400,2400,0,8);break;
  case'cheer':nzF(1.5,.3,'bandpass',700,1500,0,.8);nzF(1.2,.18,'bandpass',1800,2600,.15,1);break;
  case'goal':for(const f of[311,392,466]){tone(f,1.1,'sawtooth',.075);tone(f,.7,'sawtooth',.06,0,1.2)}nzF(2.4,.5,'bandpass',600,1500,0,.7);nzF(2.2,.3,'bandpass',1700,2600,.2,1);break;   // stadium horn + crowd
  case'spike':tone(170,.18,'square',.16,-110);noise(.14,.6,1700);nzF(.25,.35,'bandpass',3500,700,.02,1);break;
  case'bump':tone(300,.1,'sine',.18,-120);noise(.05,.25,1200);break;
  case'bounce':tone(170,.09,'sine',.13,-60);break;
  case'kick':tone(x==2?90:130,.16,'sine',x==2?.4:.26,-55);noise(.08,x?.5:.3,x==2?900:1500);if(x==2)nzF(.4,.35,'bandpass',900,3200,0,1);break;
  case'post':tone(880,.4,'triangle',.12,-60);tone(1320,.3,'sine',.07);break;
  case'kabarrel':nzF(.06,.8,'bandpass',2600,1400,0,.7);tone(120,.7,'sine',.5,-80);nzF(.9,.8,'lowpass',1100,110,0,.8);[1900,2500,1600].forEach((f,i)=>tone(f,.09,'triangle',.03,-500,.18+i*.09));break;
  case'sw':noise(.09,.25,2500);break;
  case'sp':tone(SP[x]||400,.3,'sawtooth',.09,x=='tank'?-50:SP[x]);noise(.2,.3,x=='tank'?300:1500);break;
  case'hit':tone(x?110:180,.12,'square',x?.18:.12,-80);noise(x?.18:.1,.5,x?500:1200);break;
  case'block':tone(1400,.15,'triangle',.12,-600);tone(2100,.1,'sine',.06);break;
  case'pick':[660,880,1320].forEach((f,i)=>tone(f,.12,'triangle',.1,0,i*.07));break;
  case'ult':[392,523,659,784,1047].forEach((f,i)=>tone(f,.18,'sawtooth',.1,0,i*.06));noise(.3,.35,900);break;
  case'dodge':noise(.12,.25,3500);tone(900,.1,'sine',.05,-500);break;
  case'wall':tone(300,.08,'square',.06,200);noise(.06,.2,1500);break;
  case'fan':[392,494,587,784,988,1175].forEach((f,i)=>tone(f,.35,'triangle',.12,0,i*.12));[523,659,784].forEach(f=>tone(f,.9,'sawtooth',.06,0,.9));noise(.4,.25,2500);break;
  case'hov':tone(1200,.04,'sine',.035);break;
  case'clk':tone(520,.06,'square',.06,300);tone(1040,.05,'triangle',.05,0,.04);break;
  case'beep':tone(520,.12,'sine',.1);break;
  case'thud':tone(48,.6,'sine',.5,-18);tone(90,.28,'triangle',.28,-50);noise(.35,.5,140);break;   // cutscene bass hit
  case'go':tone(880,.3,'square',.1,600);break;
  case'siren':for(let i=0;i<3;i++){tone(520,.42,'sawtooth',.06,480,i*.84);tone(1000,.42,'sawtooth',.06,-480,i*.84+.42)}break;   // sudden-death wail
  case'alarm':tone(880,.12,'square',.05);tone(660,.12,'square',.05,0,.16);break;
  case'frz':tone(1500,.22,'sine',.08,-1000);tone(2400,.12,'triangle',.04,-1200);noise(.15,.2,7000);break;
  case'frz2':noise(.35,.35,5200);tone(2600,.25,'triangle',.06,-1800);tone(180,.2,'sine',.12,-60);break;   // ice crackle
  case'rocket':noise(.9,.4,420);tone(80,.8,'sawtooth',.12,260);tone(160,.5,'square',.05,400);break;
  case'crate':noise(.22,.45,900);tone(240,.16,'square',.07,-90);tone(520,.12,'triangle',.05,300,.05);break;
  case'tick':tone(1800,.04,'square',.05);tone(900,.03,'square',.03,0,.05);break;
  case'pass':tone(500,.1,'triangle',.08,500);tone(1000,.1,'triangle',.06,500,.06);break;
  case'bomb':noise(.8,.6,700);tone(70,.7,'sawtooth',.16,-40);tone(140,.4,'square',.08,-80);break;
  case'bounty':[784,988,1175,1568,2093].forEach((f,i)=>tone(f,.18,'square',.07,0,i*.06));[1568,2093,2637].forEach((f,i)=>tone(f,.4,'triangle',.08,0,.32+i*.05));noise(.25,.25,6000);break;   // cha-ching!
  case'win':[523,659,784,1047].forEach((f,i)=>tone(f,.25,'triangle',.12,0,i*.12));break;
  case'ko':[392,330,262,196].forEach((f,i)=>tone(f,.3,'sawtooth',.1,0,i*.15));noise(.5,.4,200);break;
  // ---- 🏃 Chaser Tag ----
  case'chtick':{const k=Math.max(0,Math.min(9,10-(x|0)));                                     // x = seconds left: the tick climbs in pitch as the clock runs out
    tone(900+k*110,.07,'square',.07);tone(450+k*55,.05,'triangle',.05,0,.07);
    if(x==10){tone(330,.55,'sawtooth',.07,330);tone(660,.55,'sawtooth',.045,330);noise(.3,.2,1800)}break}   // "10 seconds!" warning whoop
  case'chsiren':{const m=x==1?1.25:1;                                                          // last 3 s: two-tone wail + heartbeat thump
    tone(620*m,.42,'sawtooth',.06,520*m);tone(1140*m,.42,'sawtooth',.06,-520*m,.45);tone(60,.16,'sine',.3,-20);tone(55,.16,'sine',.22,-20,.2);break}
  case'chtag':                                                                                 // TAG, YOU'RE IT!: zip, slide whistle, honk-HONK, crash
    tone(260,.12,'square',.07,1100);tone(1600,.42,'sine',.1,-1300,.1);tone(1650,.42,'triangle',.04,-1340,.1);
    tone(185,.18,'sawtooth',.09,0,.5);tone(196,.18,'sawtooth',.08,0,.5);tone(370,.18,'square',.035,0,.5);
    tone(185,.3,'sawtooth',.1,-40,.72);tone(196,.3,'sawtooth',.09,-40,.72);tone(370,.3,'square',.04,-60,.72);
    nzF(.3,.35,'highpass',5000,9000,0,.7);break;
  case'kaboom':                                                                                // timer hit zero: crack + sub drop + long rumble + debris
    nzF(.08,.9,'bandpass',2500,1200,0,.6);tone(110,1.3,'sine',.6,-80);tone(62,1.6,'sawtooth',.22,-30);
    nzF(1.8,.9,'lowpass',900,90,0,.8);nzF(.9,.55,'bandpass',700,250,.02,.9);nzF(1.2,.18,'highpass',6000,2500,.15,.5);
    [2637,3136,2349,2794].forEach((f,i)=>tone(f,.12,'triangle',.03,-400,.35+i*.11));break;
  // ---- 🔁 2v2 Tag Mode ----
  case'tagin':{const b=x=='ko'?.75:1;                                                          // tag-in (x='tag') / KO replacement (x='ko', lower): whoosh + rising chime
    nzF(.32,.4,'bandpass',400,4000,0,1.4);[1047,1319,1568,2093].forEach((f,i)=>tone(f*b,.28,'triangle',.08,0,.12+i*.05));
    tone(2093*b,.6,'sine',.04,0,.32);tone(4186*b,.4,'sine',.02,0,.34);tone(98,.25,'sine',.25,-40,.1);break}
  case'assist':                                                                                // assist leap: quick zip, rising leap, "ting-ting" call, punchy stab
    nzF(.18,.35,'bandpass',1200,6000,0,2);tone(330,.16,'sawtooth',.07,1300);
    tone(1760,.09,'square',.06,0,.15);tone(2637,.12,'square',.04,0,.19);tone(140,.14,'square',.1,-70,.16);break;
  // ---- stage gimmicks ----
  case'crack':noise(.1,.4,1800);tone(160,.08,'square',.08,-60);tone(2400,.05,'triangle',.03,-900,.03);break;   // platform takes a hit
  case'shatter':                                                                              // platform bursts: glassy hiss, stone crunch, thud, tinkling shards
    nzF(.5,.6,'highpass',2500,6000,0,.8);nzF(.35,.8,'bandpass',900,300,0,1);tone(90,.4,'sine',.4,-50);
    [3000,3800,2600,4200,3300].forEach((f,i)=>tone(f,.08,'triangle',.04,-800,.05+i*.07));break;
  case'regrow':[523,784,1047,1568].forEach((f,i)=>tone(f,.25,'sine',.08,0,i*.05));tone(2093,.5,'triangle',.04,0,.2);nzF(.25,.15,'highpass',6000,9000,0,.5);break;   // reform chime
  case'lever':                                                                                // heavy mechanical clank-clunk, then a two-tone alarm
    tone(140,.09,'square',.15,-60);nzF(.06,.6,'bandpass',2200,1800,0,3);tone(90,.12,'square',.1,-30,.07);nzF(.05,.4,'bandpass',3000,2500,.07,3);
    for(let i=0;i<4;i++)tone(i%2?554:740,.17,'square',.055,0,.2+i*.2);break;
  case'flood':nzF(1.6,.6,'lowpass',200,700,.2,.8);nzF(1.4,.25,'highpass',3000,5000,.4,.5);tone(55,1.2,'sawtooth',.12,40,.2);break;   // magma surge + steam hiss
  case'wind':nzF(2.2,.35,'bandpass',300,1400,.1,2.5);nzF(1.8,.25,'bandpass',900,300,.9,2);break;   // gust
  case'pad':tone(150,.32,'sine',.22,600);tone(300,.2,'triangle',.08,900);tone(620,.18,'sine',.05,-200,.12);nzF(.08,.25,'bandpass',300,900,0,1);break;   // BOING
}}

