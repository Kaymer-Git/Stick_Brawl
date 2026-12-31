/* ===================== STATE OF THE NEWER MODES =====================
   Declared before everything else, because the menu and lobby code below reads it while the page is still loading.
   GNT = Arcade / Survival (43-gauntlet), TUT = interactive tutorial (37-tutorial), TRN = training tools (35-training-lab). None of them ever runs online or in a replay (their online versions are in 59-coop). */
const GNT={on:0,sel:''},TUT={on:0},TRN={rec:0,play:0,buf:[],i:0,side:1,flip:0,ult:0,cd:0,hits:0,dmg:0,last:0,best:0,f:-999,ed:{ctrl:'kb'}};
// online link state (55-net-recovery): tok = host's secret per guest slot, mine = this guest's own token, hold = slots waiting for a reconnect, rj = my running reconnect
const LINK={tok:[],mine:'',room:'',hold:{},rj:null,rx:0,rxk:[],bye:0};
// online co-op (59-coop): coopMode = lobby choice, COOP = the running fight (the same on every client), CO = the host's run
let coopMode='',CO=null;const COOP={on:0,mode:'',hud:'',ttl:'',pre:null,pan:null};
let BO=2;                                                                     // lobby choice: rounds needed to win a match (2 = best of 3, 3 = best of 5)
function modeReset(){                                                        // back on the main menu: every special mode is over
  coEnd();GNT.on=0;GNT.sel='';if(TUT.on)tutOff();TRN.rec=TRN.play=TRN.ult=TRN.cd=0}
