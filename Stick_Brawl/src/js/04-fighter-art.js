/* ===================== 🎨 FIGHTER ART: one visual design per class (C[cls].art) =====================
   Every screen draws fighters from this table through artFig(): battle, menu relay, select card, roster, Workshop, cutscenes, finale, HUD, 3D viewer.
   Presentation only: hitboxes, speeds and damage never read it (the hurtbox stays 32 x 80 px for everybody).
     proportions  boneThick = limb line width in px (4 = standard) · scale = bulk of torso, armour and headgear (height is NOT scaled: heads would stick out of the
                  hurtbox) · torsoLen, neck, headR in px · limbLen {thigh,shin,upper,fore} · shoulder / hip = half widths · waist, thighK, foreK, handK = local thickness x
     stance       stanceW = half the foot spacing · crouch px (negative = hovering) · spineAngle rad (+ forward) · leadHandPose / rearHandPose = hands relative to the chest
                  [forward, down] · feet = [[x, y, toe pitch] x2] overrides stanceW · kneeOut 1 = wide squat: in 3D the knees turn outwards (they never bend backwards) · weaponAngle rad (0 forward, -1.57 up) · grip = px slid along the shaft
                  carry = weapon angle while moving · motion = idle animation (see stanceEval) · fist [lead, rear] 1 = clenched, 0 = open
     accessories  names of draw routines in GEAR · weapon = a routine in WEAPON · eyes = {type, col} · cloth = Verlet chains (b head / neck, s belt, c back) */
const ART={
 ninja:{proportions:{boneThick:3.7,torsoLen:17,limbLen:{thigh:16,shin:16,upper:18.5,fore:19},headR:9.6,neck:17.5,waist:.85},
  stance:{stanceW:16,crouch:6,kneeOut:1,spineAngle:.42,tip:.1,leadHandPose:[17,3],rearHandPose:[-10,13],weaponAngle:-.3,carry:-.3,motion:'stalk',fist:[0,.2]},
  accessories:['backDaggers','wrapMask','splitToe'],weapon:'dagger',eyes:{type:'slit',col:'#67e8f9'},
  cloth:{b:{at:'h',x:-.94,y:-.42,seg:8,r0:3,r1:.9,col:'#dc2626',twin:1},s:{at:'p',x:-3.6,y:.5,seg:2.8,r0:2.2,r1:1,col:'#991b1b'}}},
 brawler:{proportions:{boneThick:5,scale:1.12,torsoLen:18,limbLen:{thigh:15,shin:15,upper:19,fore:19},headR:9.6,neck:14.5,shoulder:12,hip:7,foreK:1.4,handK:1.35},
  stance:{stanceW:10,crouch:0,spineAngle:.24,tip:-.18,leadHandPose:[20,-8],rearHandPose:[14,-4],motion:'bob',fist:[1,1]},
  accessories:['hoodCowl','handWraps','tapedBoots','hoodPocket'],eyes:{type:'rect',col:'#fed7aa'},cloth:{}},
 reaper:{proportions:{boneThick:3.1,torsoLen:24,limbLen:{thigh:18,shin:18,upper:21,fore:21},headR:9.4,neck:18,waist:.7,fingers:1.9},
  stance:{stanceW:4,crouch:-9,spineAngle:.12,tip:-.3,feet:[[5,-3,.75],[-4,1,1]],leadHandPose:[13,2],rearHandPose:[-13,-3],weaponAngle:-2.25,grip:-6,carry:-1.9,motion:'hover',fist:[1,0]},
  accessories:['hornCowl','ribs'],weapon:'scythe',eyes:{type:'socket',col:'#ffffff'},
  cloth:{c:{at:'c',x:-2,y:-5,seg:12,r0:5,r1:15,col:'#1e2433',cape:1,ragged:7,grav:300}}},
 valkyrie:{proportions:{boneThick:3.9,torsoLen:19.5,limbLen:{thigh:18,shin:18,upper:19,fore:19},headR:9.6,neck:18.5,shoulder:10},
  stance:{stanceW:3.5,crouch:-5.5,spineAngle:-.04,tip:.06,leadHandPose:[15,-1],rearHandPose:[9,11],weaponAngle:-1.57,grip:27,carry:-.35,motion:'noble',fist:[1,1]},
  accessories:['kilt','greaves','breastplate','wingHelm','roundShield'],weapon:'spear',eyes:{type:'flare',col:'#5eead4'},
  cloth:{b:{at:'h',x:-.8,y:.3,seg:6.5,r0:2.8,r1:.8,col:'#fde68a'}}},
 tank:{proportions:{boneThick:7.5,scale:1.45,torsoLen:20,limbLen:{thigh:17,shin:17,upper:19,fore:19},headR:12,neck:17,shoulder:13,hip:8.5,waist:.95,handK:1.05},
  stance:{stanceW:18,crouch:1,kneeOut:1,spineAngle:.08,tip:0,leadHandPose:[21,8],rearHandPose:[14,4],weaponAngle:1.57,grip:0,carry:-2.3,motion:'anchor',fist:[1,1]},
  accessories:['sabatons','chestCore','chainBelt','bucketHelm','pauldrons'],weapon:'hammer',eyes:{type:'furnace',col:'#fbbf24'},cloth:{}},
 grappler:{proportions:{boneThick:7,scale:1.5,torsoLen:19,limbLen:{thigh:16.5,shin:16,upper:19,fore:19},headR:12.4,neck:14.5,shoulder:13,hip:8,waist:1.1,thighK:1.25,handK:1.45,fingers:1.2},
  stance:{stanceW:18,crouch:6,kneeOut:1,spineAngle:.5,tip:.25,leadHandPose:[25,0],rearHandPose:[21,9],motion:'prowl',fist:[0,0]},
  accessories:['champBelt','kneeBraces','luchaMask','tapeWrists'],eyes:{type:'dot',col:'#ffffff'},
  cloth:{b:{at:'h',x:-.9,y:-.2,seg:5,r0:2.2,r1:1.2,col:'#fde68a',twin:1}}},
 duelist:{proportions:{boneThick:3.7,torsoLen:19,limbLen:{thigh:17.5,shin:17.5,upper:19,fore:19},headR:9.2,neck:20.5,waist:.62,shoulder:6},
  stance:{stanceW:13,crouch:3,spineAngle:-.05,tip:.08,feet:[[17,0,0],[-12,0,0]],leadHandPose:[28,-3],rearHandPose:[-23,-25],weaponAngle:-.16,carry:-.4,motion:'fence',fist:[1,.2]},
  accessories:['cavalier','ruff','tallBoots'],weapon:'rapier',eyes:{type:'monocle',col:'#fde047'},
  cloth:{c:{at:'c',x:-1.5,y:-4,seg:6.5,r0:4,r1:9.5,col:'#7f1d1d',cape:1,ragged:0,grav:420}}},
 ranger:{proportions:{boneThick:3.4,torsoLen:18,limbLen:{thigh:17,shin:17,upper:20.5,fore:21},headR:9.4,neck:18,waist:.8},
  stance:{stanceW:8,crouch:-2.5,spineAngle:-.05,tip:-.05,feet:[[10,0,0],[-6,0,.25]],leadHandPose:[23,7],rearHandPose:[4,-1],weaponAngle:.72,carry:.5,motion:'easy',fist:[1,1]},
  accessories:['quiver','strap','bracer','scoutHood'],weapon:'bow',eyes:{type:'crosshair',col:'#bbf7d0'},
  cloth:{b:{at:'h',x:-1.5,y:-1.15,seg:8.5,r0:3.4,r1:.8,col:'@0'}}},
 mage:{proportions:{boneThick:3.1,torsoLen:18,limbLen:{thigh:16.5,shin:16.5,upper:18.5,fore:19},headR:10,neck:18,waist:.8},
  stance:{stanceW:4,crouch:-9,spineAngle:.04,tip:0,feet:[[-7,-5,.55],[8,-2,.7]],leadHandPose:[20,-2],rearHandPose:[13,9],weaponAngle:-1.57,carry:-1.3,motion:'float',fist:[.1,.1]},
  accessories:['robe','spellbook','wizardHat','runes'],weapon:'staff',eyes:{type:'dual_dot',col:'#d8b4fe'},cloth:{}},
 pyro:{proportions:{boneThick:4,torsoLen:17,limbLen:{thigh:16.5,shin:16.5,upper:19,fore:19.5},headR:9.8,neck:14.5},
  stance:{stanceW:10,crouch:2,spineAngle:.44,tip:.22,leadHandPose:[17,17],rearHandPose:[5,13],weaponAngle:.28,carry:.1,motion:'twitch',fist:[1,.6]},
  accessories:['fuelTanks','fireGauntlet','gasMask'],weapon:'torch',eyes:{type:'goggle',col:'#fbbf24'},cloth:{}},
 engineer:{proportions:{boneThick:4.6,scale:1.1,torsoLen:18,limbLen:{thigh:17,shin:17,upper:19,fore:19},headR:9.8,neck:17.5,waist:1.1},
  stance:{stanceW:9,crouch:-2,spineAngle:-.13,tip:.05,feet:[[12,-.5,-.4],[-7,0,0]],leadHandPose:[13,16],rearHandPose:[-10,16],weaponAngle:-1.05,carry:-1.1,motion:'tinker',fist:[1,1]},
  accessories:['toolPack','harness','toolBelt','weldHelm','workBoots'],weapon:'wrench',eyes:{type:'lens',col:'#67e8f9'},cloth:{}},
 monk:{proportions:{boneThick:4.1,torsoLen:18.5,limbLen:{thigh:17,shin:17,upper:19,fore:19},headR:9.8,neck:18},
  stance:{stanceW:6,crouch:-3,spineAngle:.02,tip:0,feet:[[7,-17,.75],[-1,0,0]],leadHandPose:[26,-6],rearHandPose:[-7,14],motion:'crane',fist:[0,1]},
  accessories:['ankleWraps','robeSash','prayerBeads','monkHead','chiAura'],eyes:{type:'closed',col:'#fbbf24'},
  cloth:{s:{at:'p',x:-3.6,y:.5,seg:4,r0:2.8,r1:1.3,col:'#dc2626',twin:1}}},
 shadow:{proportions:{boneThick:3.5,torsoLen:19.5,limbLen:{thigh:17.5,shin:17,upper:19.5,fore:19.5},headR:9.4,neck:18,waist:.75},
  stance:{stanceW:16,crouch:6,kneeOut:1,spineAngle:.5,tip:.2,leadHandPose:[-7,19],rearHandPose:[-15,15],weaponAngle:2.75,carry:2.75,motion:'flicker',fist:[1,1]},
  accessories:['smoke','spikeHair','ragScarf'],weapon:'kunai',eyes:{type:'cat',col:'#c084fc'},
  cloth:{b:{at:'n',x:-3,y:-1,seg:9,r0:3.2,r1:4.4,col:'#1e1b4b',cape:1,ragged:5,twin:0,grav:150}}},
 samurai:{proportions:{boneThick:3.9,torsoLen:18.5,limbLen:{thigh:17,shin:17,upper:19,fore:19},headR:9.6,neck:18.5,shoulder:9.5,waist:.9},
  stance:{stanceW:14,crouch:3,kneeOut:1,spineAngle:.1,tip:.05,leadHandPose:[17,5],rearHandPose:[9,10],weaponAngle:-.95,carry:2.7,motion:'noble',fist:[1,1]},
  accessories:['suneate','lamellar','kabuto'],weapon:'katana',eyes:{type:'slit',col:'#fde047'},
  cloth:{s:{at:'p',x:-3.6,y:.5,seg:4.2,r0:2.6,r1:1.2,col:'#dc2626',twin:1},b:{at:'h',x:-.95,y:-.1,seg:5,r0:2.2,r1:.8,col:'#dc2626'}}},
 pirate:{proportions:{boneThick:5.4,scale:1.2,torsoLen:19,limbLen:{thigh:16.5,shin:16.5,upper:19,fore:19},headR:10.2,neck:16.5,shoulder:11.5,hip:7,waist:1.05,handK:1.15},
  stance:{stanceW:13,crouch:1,spineAngle:-.02,tip:-.04,leadHandPose:[20,9],rearHandPose:[-12,11],weaponAngle:-.55,carry:-.8,motion:'sway',fist:[1,1]},
  accessories:['seaBoots','seaCoat','hookHand','pirateBeard','tricorn'],weapon:'cutlass',eyes:{type:'patch',col:'#ecfccb'},
  cloth:{c:{at:'c',x:-2,y:3,seg:6.4,r0:5.5,r1:9,col:'#1e3a5f',cape:1,ragged:2,grav:420}}},
 doodle:{proportions:{},stance:{stanceW:7,leadHandPose:[17,-8],rearHandPose:[4,-9],weaponAngle:-.75,carry:-.6,motion:'easy',fist:[1,.5]},accessories:['headband','belt'],weapon:'doodle',eyes:{type:'visor',col:'@2'},
  cloth:{b:{at:'h',x:-.94,y:-.42,seg:8,r0:3,r1:.8,col:'@3'},s:{at:'p',x:-3.6,y:.5,seg:6.4,r0:2.5,r1:1,col:'@4'}}}};
// fills the defaults in and precomputes what the renderers read every frame (art.P)
function artMake(a,id){const p=a.proportions,l=p.limbLen||{},S=a.stance,P={s:(p.boneThick||4)/4,k:p.scale||1,T:p.torsoLen||18,th:l.thigh||17,sh:l.shin||17,up:l.upper||19,fo:l.fore||19,hr:p.headR||10,nk:p.neck||19,
    shW:p.shoulder||9,hpW:p.hip||6,waist:p.waist||1,thK:p.thighK||1,foK:p.foreK||1,haK:p.handK||1,fin:p.fingers||1};
  P.hip=32*(P.th+P.sh)/34;P.dy=P.hip+P.T-50;                                          // hip height scales with the legs; dy = how much taller the chest sits than the standard rig
  S.crouch=S.crouch||0;S.kneeOut=S.kneeOut||0;S.spineAngle=S.spineAngle||0;S.tip=S.tip||0;S.weaponAngle=S.weaponAngle||0;S.grip=S.grip||0;S.carry=S.carry==null?S.weaponAngle:S.carry;S.fist=S.fist||[.6,.6];
  a.cloth=a.cloth||{};a.P=P;a.id=id;return a}
for(const k in ART){artMake(ART[k],k);if(C[k])C[k].art=ART[k]}
// Workshop fighter: gear, stance and eyes come from the class whose basic attack was picked, the frame from the body archetype, the head from the chosen shape
const ART_FULLHEAD=['wrapMask','hoodCowl','hornCowl','bucketHelm','luchaMask','gasMask','monkHead','spikeHair'];
function customArt(j,body,head){const a=JSON.parse(JSON.stringify(ART[j]||ART.doodle)),p=a.proportions,S=a.stance,sq=head&&head!='circle';delete a.P;
  if(sq)a.accessories=a.accessories.filter(n=>!ART_FULLHEAD.includes(n));                                    // a mask would hide the head shape
  if(body=='heavy'){p.boneThick=Math.max(6.6,p.boneThick||4);p.scale=Math.max(1.35,p.scale||1);p.headR=Math.max(12,p.headR||10);p.shoulder=Math.max(12.5,p.shoulder||9);p.hip=8;S.stanceW=(S.stanceW||6)+4;if(!a.accessories.includes('pauldrons'))a.accessories.push('pauldrons')}
  else if(body=='agile'){p.boneThick=Math.min(4.4,(p.boneThick||4)*.92);p.waist=.75;const l=p.limbLen||(p.limbLen={thigh:17,shin:17,upper:19,fore:19});l.thigh+=.7;l.shin+=.7;if(!a.accessories.includes('headband')&&sq&&!['wingHelm','cavalier','wizardHat','scoutHood','weldHelm','ragScarf'].some(n=>a.accessories.includes(n)))a.accessories.push('headband')}
  else if(body=='float'){p.boneThick=Math.min(4,(p.boneThick||4)*.85);if(S.crouch>-7){S.crouch=-10;S.feet=[[5,-4,.6],[-6,0,.85]];if(a.weapon=='hammer')S.weaponAngle=-2.2}if(S.motion!='float')S.motion='hover';a.accessories.push('floatRings')}
  return artMake(a,'custom~'+j+'~'+body+'~'+head)}
let ARTOK=0;                                                                          // 1 once the whole script has run (portraits need the renderer below)
