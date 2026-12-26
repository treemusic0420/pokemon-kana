(()=>{
const tracks={"kana":{"tempo":112,"roots":[48,55,57,52,53,48,53,55],"bars":[[72,76,79,76],[74,77,79,74],[72,76,81,79],[76,74,71,76],[77,81,84,81],[79,76,72,76],[77,76,74,72],[71,74,67,0]]},"math":{"tempo":132,"roots":[50,50,55,57,59,55,52,57],"bars":[[74,78,81,78],[76,74,69,74],[79,83,81,79],[76,81,85,81],[83,81,78,74],[79,74,71,74],[76,79,83,79],[81,76,73,0]]},"clock":{"tempo":120,"roots":[48,53,50,55,48,57,53,55],"bars":[[72,72,76,79],[77,77,81,77],[74,74,77,81],[79,74,71,74],[76,79,84,79],[81,76,72,76],[77,81,79,77],[74,71,67,0]]},"english":{"tempo":124,"roots":[53,48,50,57,58,53,55,48],"bars":[[77,81,84,81],[79,76,72,76],[77,74,81,77],[76,81,84,81],[82,79,77,74],[81,77,72,77],[79,82,86,82],[84,79,76,0]]}};
const bass=[50,45,47,42,43,38,43,45],chords=[[62,66,69],[61,64,69],[59,62,66],[57,61,66],[59,62,67],[57,62,66],[59,62,67],[57,61,64]],melody=[[78,76],[74,73],[71,69],[71,73],[74,73],[71,69],[67,66],[67,69],[74,73,71,69],[67,66,67,64],[66,69,66,64],[62,66,69,71],[67,71,69,67],[66,69,74,73],[71,67,69,71],[73,71,69,73]];
function tone(n,t,d,type,vol){if(!n)return;const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=440*2**((n-69)/12);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(gain);o.start(t);o.stop(t+d+.01)}
function studyTick(){if(!playing||ctx.state!=='running')return;if(next<ctx.currentTime-.25)next=ctx.currentTime+.04;const beat=60/song.tempo;while(next<ctx.currentTime+.18){const bar=Math.floor(step/8)%8,i=step%8,phrase=Math.floor(step/64)%2,root=song.roots[bar];if(i%2===0){let note=song.bars[bar][i/2];if(phrase&&i===6&&note)note+= (bar===7?0:12);tone(note,next,beat*.78,'square',.022)}if(i%2===0)tone(root+(i%4===2?7:0),next,beat*.7,'triangle',.045);if(i%2===1)tone(root+12+(i%4===3?7:0),next,beat*.24,'square',.009);next+=beat/2;step++}}
function homeTone(n,t,vol){const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=440*Math.pow(2,(n-69)/12);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+1.25);o.connect(g);g.connect(gain);o.start(t);o.stop(t+1.3)}
function homeTick(){if(!playing||ctx.state!=='running')return;if(next<ctx.currentTime-.25)next=ctx.currentTime+.05;while(next<ctx.currentTime+.25){const i=bar%8;const beat=.68;homeTone(bass[i],next,.025);chords[i].forEach((n,j)=>homeTone(n,next+j*beat/2,.018));const notes=melody[bar%16];notes.forEach((n,j)=>homeTone(n,next+j*beat*2/notes.length,.045));next+=beat*2;bar++}}
const track=document.currentScript.dataset.track;
const home=track==='home', song=tracks[track], b=document.getElementById('bgm');
let ctx,gain,timer,playing=false,wanted=true,step=0,bar=0,next=0;
let pageActive=true,everStarted=false,retryTimer=null,retryAttempt=0,speechActive=false,speechToken=0,speechTimer=null;
const retryDelays=[100,300,700,1500,3000];
try{wanted=localStorage.getItem('pokemon-bgm')!=='off'}catch(e){}
const visible=()=>pageActive&&!document.hidden;
const canPlay=()=>wanted&&visible();
function label(){
  b.textContent=playing?'🎵 BGM ON':wanted?'🎵 BGM ON ▶':'🎵 BGM OFF';
  b.setAttribute('aria-pressed',String(wanted));
}
function clearRecovery(reset=false){
  if(retryTimer!==null)clearTimeout(retryTimer);
  retryTimer=null;
  if(reset)retryAttempt=0;
}
function scheduleRecovery(){
  if(!canPlay()||!everStarted||speechActive||playing||retryTimer!==null||retryAttempt>=retryDelays.length)return;
  retryTimer=setTimeout(()=>{
    retryTimer=null;
    retryAttempt++;
    start();
    scheduleRecovery();
  },retryDelays[retryAttempt]);
}
function getContext(){
  if(!ctx||ctx.state==='closed'){
    const C=window.AudioContext||window.webkitAudioContext;
    if(!C)return null;
    ctx=new C();
    ctx.addEventListener('statechange',syncState);
  }
  return ctx;
}
function halt(){
  playing=false;
  clearInterval(timer);timer=null;
  if(gain){gain.disconnect();gain=null}
  label();
}
function activate(){
  if(playing||!canPlay()||ctx.state!=='running')return;
  clearRecovery(true);
  gain=ctx.createGain();
  gain.gain.value=home?1:.65;
  gain.connect(ctx.destination);
  playing=true;everStarted=true;
  if(home)bar=0;
  next=ctx.currentTime+(home ? .05 : .04);
  const tick=home?homeTick:studyTick;
  tick();timer=setInterval(tick,home?100:80);label();
}
function syncState(){
  if(canPlay()&&ctx?.state==='running'){activate();return}
  halt();
  scheduleRecovery();
}
function resumeContext(){
  if(!visible()||!ctx||ctx.state==='closed')return;
  if(ctx.state==='running'){syncState();return}
  try{ctx.resume().then(syncState,()=>{scheduleRecovery()})}catch(e){scheduleRecovery()}
}
function start(){
  if(!canPlay())return;
  try{
    if(!getContext())return;
    if(ctx.state==='running'){activate();return}
    if(!speechActive)resumeContext();
    scheduleRecovery();
  }catch(e){label()}
}
// Use the same output context for effects and BGM, with a separate BGM gain.
function effectContext(){
  if(!visible())return null;
  const c=getContext();
  if(c&&c.state!=='running')resumeContext();
  return c;
}
// iOS can interrupt Web Audio during speech; retry when speech completes.
function beginSpeech(){
  const token=++speechToken;
  speechActive=true;clearRecovery(true);
  if(speechTimer!==null)clearTimeout(speechTimer);
  const finish=()=>{
    if(token!==speechToken||!speechActive)return;
    speechActive=false;
    if(speechTimer!==null)clearTimeout(speechTimer);
    speechTimer=null;
    clearRecovery(true);
    if(canPlay())start();
    else if(visible()&&ctx)resumeContext();
  };
  speechTimer=setTimeout(finish,8000);
  return finish;
}
window.StudyAudio={effectContext,beginSpeech};
function pausePage(){
  clearRecovery(true);halt();
  if(ctx&&ctx.state!=='closed')ctx.suspend().catch(()=>{});
}
function recoverOnGesture(){
  if(!canPlay())return;
  clearRecovery(true);start();
}
b.onclick=()=>{
  wanted=!playing;
  try{localStorage.setItem('pokemon-bgm',wanted?'on':'off')}catch(e){}
  clearRecovery(true);
  if(wanted)start();else halt();
  label();
};
document.addEventListener('pointerdown',e=>{if(e.target!==b)recoverOnGesture()});
document.addEventListener('click',e=>{if(e.target!==b&&!playing)recoverOnGesture()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pausePage();else recoverOnGesture()});
window.addEventListener('pagehide',()=>{pageActive=false;pausePage()});
window.addEventListener('pageshow',()=>{pageActive=true;recoverOnGesture()});
label();start();
})();
