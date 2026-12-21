(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const TYPES = {
    opinion: {title:'Opinion｜意見・感情', seconds:15},
    description: {title:'Description｜絵の描写', seconds:20},
    request: {title:'Request｜お願い', seconds:10},
    questions: {title:'Questions｜3つ質問する', seconds:30},
    directions: {title:'Directions｜手順説明', seconds:30},
    narration: {title:'Narration｜物語説明', seconds:30}
  };
  const composition = {
    basic: [['opinion',2],['description',1],['request',1]],
    advanced: [['questions',2],['directions',1],['narration',1]]
  };
  const mode = document.body.dataset.speakingMode;
  const bank = window.ToeflSpeakingQuestions || [];
  const count = 4;
  const SEQUENCE_MS = 2500;
  const $welcome = $('welcome'), $game = $('game'), $done = $('done');
  let plan = [], index = 0, question = null, phase = 'welcome';
  let phaseTimer = null, phaseToken = 0, speechTimer = null, speechToken = 0;
  let mediaEpoch = 0, micPending = false, stream = null, capture = null;
  let recordingUrl = null, preparation = 5, rate = 0.9, interrupted = false;
  let micMessage = '', rewardGiven = false, seqIndex = 0, finishingTimer = null;

  function shuffle(list){
    const a = [...list];
    for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
    return a;
  }
  function buildPlan(){
    const result = [];
    for(const [type,needed] of composition[mode]){
      const candidates = shuffle(bank.filter(q=>q.type===type && TYPES[q.type] &&
        Array.isArray(q.pictures) && q.pictures.length && typeof q.prompt==='string' && typeof q.model==='string'));
      if(!candidates.length)throw new Error('Missing '+type);
      for(let i=0;i<needed;i++)result.push({q:candidates[i % candidates.length],repeat:i>=candidates.length});
    }
    return result;
  }
  function showNotice(text=''){
    $('notice').textContent=text;$('notice').hidden=!text;
  }
  function clearPhaseTimer(){
    phaseToken++;
    if(phaseTimer!==null)clearTimeout(phaseTimer);
    phaseTimer=null;
  }
  function clearFinishingTimer(){
    if(finishingTimer!==null)clearTimeout(finishingTimer);
    finishingTimer=null;
  }
  function cancelSpeech(){
    speechToken++;
    if(speechTimer!==null)clearTimeout(speechTimer);
    speechTimer=null;
    try{window.speechSynthesis?.cancel()}catch(e){}
  }
  function pausePlayback(){try{$('playback').pause()}catch(e){}}
  function discardPlayback(){
    pausePlayback();
    const audio=$('playback');
    audio.removeAttribute('src');audio.hidden=true;
    try{audio.load()}catch(e){}
    if(recordingUrl){URL.revokeObjectURL(recordingUrl);recordingUrl=null}
  }
  function getUSVoice(){
    try{
      const voices=window.speechSynthesis.getVoices();
      const us=voices.filter(v=>/^en[-_]US$/i.test(v.lang));
      const local=us.filter(v=>v.localService);
      const pool=local.length?local:us;
      return pool.find(v=>/premium|enhanced|natural/i.test(v.name)) ||
        pool.find(v=>/Samantha|Ava|Allison|Evan|Tom|Alex/i.test(v.name)) ||
        pool.find(v=>v.default) || pool[0] || null;
    }catch(e){return null}
  }
  function speak(text,onFinish=()=>{}){
    cancelSpeech();pausePlayback();
    const ticket=speechToken;
    let settled=false;
    const finish=ok=>{
      if(settled||ticket!==speechToken)return;
      settled=true;
      if(speechTimer!==null)clearTimeout(speechTimer);
      speechTimer=null;
      onFinish(ok);
    };
    try{
      if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){finish(false);return}
      const utterance=new SpeechSynthesisUtterance(text);
      utterance.lang='en-US';utterance.rate=rate;
      const voice=getUSVoice();if(voice)utterance.voice=voice;
      utterance.onend=()=>finish(true);utterance.onerror=()=>finish(false);
      // Safari may fail to emit an end event. Leave a visible manual escape.
      speechTimer=setTimeout(()=>{
        if(ticket!==speechToken||settled)return;
        settled=true;speechTimer=null;cancelSpeech();onFinish(false);
      },Math.max(15000, text.length*120));
      window.speechSynthesis.speak(utterance);
    }catch(e){finish(false)}
  }

  // Crop only by CSS; the static 4x4 original illustration atlas is shared by all pictures.
  const XS=[0,313,627,940,1254], YS=[0,313,627,918,1254], ATLAS=1254;
  function pictureElement(pic, caption){
    const fig=document.createElement('figure');fig.className='picture';
    let visual;
    if(Number.isInteger(pic.tile)&&pic.tile>=0&&pic.tile<16){
      const col=pic.tile%4,row=Math.floor(pic.tile/4);
      const x=XS[col]+2,y=YS[row]+2,w=XS[col+1]-XS[col]-4,h=YS[row+1]-YS[row]-4;
      visual=document.createElement('div');visual.className='picture-img';
      visual.setAttribute('role','img');visual.setAttribute('aria-label',pic.alt||'Illustration');
      visual.style.aspectRatio=w+' / '+h;
      visual.style.backgroundSize=(ATLAS/w*100)+'% '+(ATLAS/h*100)+'%';
      visual.style.backgroundPosition=(x/(ATLAS-w)*100)+'% '+(y/(ATLAS-h)*100)+'%';
    }else{
      visual=document.createElement('img');visual.className='picture-img local';
      visual.src=pic.src;visual.alt=pic.alt||'Illustration';visual.draggable=false;
    }
    fig.append(visual);
    if(caption){const label=document.createElement('figcaption');label.lang='en';label.textContent=caption;fig.append(label)}
    return fig;
  }
  function drawPictures(pictures,layout='single',numbered=false){
    const target=$('pictures');target.className=layout;target.replaceChildren();
    pictures.forEach((pic,i)=>target.append(pictureElement(pic,numbered?String(i+1):pic.label)));
  }
  function isSequence(){return question.type==='directions'||question.type==='narration'}
  function showAnswerPictures(){
    $('frameCount').hidden=true;
    if(question.type==='directions')drawPictures(question.pictures,'directions',true);
    else if(question.type==='narration')drawPictures(question.pictures.slice(-1));
    else if(question.type==='opinion')drawPictures(question.pictures,'opinion');
    else drawPictures(question.pictures);
  }
  function renderWords(enabled){
    const target=$('wordList');target.replaceChildren();
    for(const text of question.words||[]){
      const button=document.createElement('button');button.type='button';button.className='word';button.lang='en';
      button.textContent=(enabled?'🔊 ':'')+text;button.disabled=!enabled;
      button.onclick=()=>{if(phase==='preview'||phase==='review')speak(text,ok=>{if(!ok)showNotice('読み上げを利用できません。文字を見て練習できます。')})};
      target.append(button);
    }
  }

  function hasMic(){return !!stream && stream.getAudioTracks().some(t=>t.readyState==='live')}
  function muteMic(){if(stream)for(const track of stream.getAudioTracks())track.enabled=false}
  function releaseMic(){
    mediaEpoch++;micPending=false;
    if(stream){for(const track of stream.getTracks())track.stop();stream=null}
  }
  function updateMicControls(){
    if(phase!=='preview')return;
    $('micState').textContent=micPending?'マイクを確認中…':hasMic()?'マイクの準備ができました。':(micMessage||'録音なしでも練習できます。');
    $('enableMic').hidden=hasMic();
    $('enableMic').textContent=micPending?'録音なしで すすむ':'マイクを使う';
  }
  async function requestMic(fromWelcome){
    if(micPending)return;
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){
      micMessage='この端末では録音を利用できません。';
      if(fromWelcome)beginSet();else updateMicControls();
      return;
    }
    const ticket=++mediaEpoch;micPending=true;
    if(fromWelcome){phase='permission';$('welcomeActions').hidden=true;$('permission').hidden=false}
    else updateMicControls();
    try{
      const next=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
      if(ticket!==mediaEpoch||document.hidden||(!fromWelcome && phase!=='preview')){
        for(const track of next.getTracks())track.stop();return;
      }
      stream=next;muteMic();micMessage='';
    }catch(e){
      if(ticket!==mediaEpoch)return;
      micMessage='マイクを利用できないため、録音なしで続けます。';
    }
    if(ticket!==mediaEpoch)return;
    micPending=false;
    if(fromWelcome)beginSet();else updateMicControls();
  }
  function chooseMime(){
    if(!MediaRecorder.isTypeSupported)return '';
    return ['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t))||'';
  }
  function beginRecording(){
    capture=null;
    if(!hasMic())return false;
    try{
      for(const track of stream.getAudioTracks())track.enabled=true;
      const mime=chooseMime();
      const recorder=mime?new MediaRecorder(stream,{mimeType:mime}):new MediaRecorder(stream);
      const own={recorder,chunks:[],stopped:false,error:false};
      recorder.ondataavailable=event=>{if(event.data&&event.data.size>0)own.chunks.push(event.data)};
      recorder.onerror=()=>{own.error=true;muteMic();if(phase==='answer'&&capture===own){$('recordStatus').textContent='録音できません。タイマーは続きます。';$('recordStatus').className=''}};
      recorder.onstop=()=>{
        own.stopped=true;
        if(capture!==own)return;
        muteMic();
        if(phase==='finishing')finalizeAnswer(own);
        else if(phase==='answer'){$('recordStatus').textContent='録音が停止しました。タイマーは続きます。';$('recordStatus').className=''}
      };
      capture=own;recorder.start();return true;
    }catch(e){capture=null;muteMic();releaseMic();micMessage='録音を開始できませんでした。';return false}
  }
  function stopCapture(){
    if(!capture)return;
    const own=capture;
    try{if(own.recorder.state!=='inactive')own.recorder.stop()}catch(e){own.error=true}
  }
  function abandonCapture(){
    const old=capture;capture=null;clearFinishingTimer();
    if(old){
      old.recorder.ondataavailable=null;old.recorder.onstop=null;old.recorder.onerror=null;
      try{if(old.recorder.state!=='inactive')old.recorder.stop()}catch(e){}
      old.chunks=[];
    }
    muteMic();
  }

  function updatePanels(){
    $('previewActions').hidden=phase!=='preview';
    $('promptBox').hidden=['preview','sequence'].includes(phase);
    $('promptActions').hidden=phase!=='prompt';
    $('clock').hidden=!['prep','answer'].includes(phase);
    $('answerActions').hidden=phase!=='answer';
    $('review').hidden=phase!=='review';
    $('recordStatus').className='';
    renderWords(phase==='preview'||phase==='review');
  }
  function enterPreview(message=''){
    clearPhaseTimer();cancelSpeech();abandonCapture();discardPlayback();
    phase='preview';interrupted=false;
    question=plan[index].q;
    $('count').textContent=(index+1)+' / '+count;$('progress').value=index;
    $('typeTitle').textContent=TYPES[question.type].title;
    $('retryNote').hidden=!plan[index].repeat;
    $('phaseTitle').textContent='イラストと英単語を見よう';
    $('promptText').textContent=question.prompt;$('speechStatus').textContent='';
    $('modelText').textContent=question.model;
    $('frameCount').hidden=true;
    if(isSequence()){
      drawPictures(question.pictures.slice(0,1));
      $('frameCount').textContent='1 / '+question.pictures.length;$('frameCount').hidden=false;
      $('startPrompt').textContent='イラストを みる';
    }else{
      showAnswerPictures();$('startPrompt').textContent='もんだいを きく';
    }
    updatePanels();updateMicControls();showNotice(message);
  }
  function beginSet(){
    if(!plan.length)return;
    $welcome.hidden=true;$done.hidden=true;$game.hidden=false;
    index=0;rewardGiven=false;enterPreview();
  }
  function startSet(withMic){
    if(phase!=='welcome')return;
    try{plan=buildPlan()}catch(e){$('introCopy').textContent='問題データが不足しています。';return}
    preparation=Number($('prepSeconds').value)===0?0:5;
    rate=Number($('speechRate').value)||0.9;
    micMessage='';rewardGiven=false;
    $done.querySelectorAll('.pokemon-reward,.reward-denied').forEach(e=>e.remove());
    if(withMic)requestMic(true);else{micMessage='録音なしで練習します。';beginSet()}
  }
  function playSequence(){
    cancelSpeech();clearPhaseTimer();phase='sequence';seqIndex=0;
    $('phaseTitle').textContent='イラストを順番に見よう';
    updatePanels();showNotice();
    const ticket=phaseToken;
    function frame(){
      if(ticket!==phaseToken||phase!=='sequence'||document.hidden)return;
      drawPictures([question.pictures[seqIndex]]);
      $('frameCount').textContent=(seqIndex+1)+' / '+question.pictures.length;$('frameCount').hidden=false;
      phaseTimer=setTimeout(()=>{
        if(ticket!==phaseToken||phase!=='sequence')return;
        seqIndex++;if(seqIndex<question.pictures.length)frame();else readQuestion();
      },SEQUENCE_MS);
    }
    frame();
  }
  function readQuestion(){
    if(document.hidden)return;
    clearPhaseTimer();phase='prompt';$('phaseTitle').textContent='英語の問題をきこう';
    showAnswerPictures();updatePanels();$('speechStatus').textContent='読み上げ中…';showNotice();
    speak(question.prompt,ok=>{
      if(phase!=='prompt'||document.hidden)return;
      if(ok)beginPreparation();
      else $('speechStatus').textContent='読み上げを利用できない場合は、問題文を読んで進めます。';
    });
  }
  function runClock(seconds,onFinish){
    clearPhaseTimer();
    const ticket=phaseToken,deadline=performance.now()+seconds*1000;
    $('timerBar').max=seconds||1;
    function tick(){
      if(ticket!==phaseToken||document.hidden)return;
      const left=Math.max(0,deadline-performance.now());
      $('timer').textContent=Math.ceil(left/1000)+'秒';$('timerBar').value=left/1000;
      if(left<=0){phaseTimer=null;onFinish();return}
      phaseTimer=setTimeout(tick,Math.min(100,left));
    }
    tick();
  }
  function beginPreparation(){
    if(phase!=='prompt'||document.hidden)return;
    cancelSpeech();phase='prep';$('phaseTitle').textContent='じゅんびしよう';
    $('speechStatus').textContent='';updatePanels();
    if(preparation===0){beginAnswer();return}
    runClock(preparation,beginAnswer);
  }
  function beginAnswer(){
    if(phase!=='prep'||document.hidden)return;
    cancelSpeech();phase='answer';interrupted=false;
    $('phaseTitle').textContent='英語で話そう！';updatePanels();
    const recording=beginRecording();
    $('recordStatus').textContent=recording?'● 録音中':'録音なしで回答中';
    $('recordStatus').className=recording?'recording':'';
    runClock(TYPES[question.type].seconds,()=>finishAnswer(false));
  }
  function finalizeAnswer(own){
    if(phase!=='finishing'||(own&&capture!==own))return;
    clearFinishingTimer();capture=null;muteMic();
    let recorded=false;
    if(own&&own.chunks.length){
      try{
        const mime=own.recorder.mimeType||own.chunks[0].type||'audio/mp4';
        const blob=new Blob(own.chunks,{type:mime});
        if(blob.size){recordingUrl=URL.createObjectURL(blob);$('playback').src=recordingUrl;$('playback').hidden=false;recorded=true}
      }catch(e){}
    }
    if(own){
      own.chunks=[];own.recorder.ondataavailable=null;own.recorder.onstop=null;own.recorder.onerror=null;
      // A missing stop event must never leave a live recording behind.
      if(own.recorder.state!=='inactive'){try{own.recorder.stop()}catch(e){}releaseMic()}
    }
    phase='review';$('phaseTitle').textContent='じぶんの回答と模範解答を聞こう';
    $('recordInfo').textContent=(interrupted?'中断した回答です。':'')+(recorded?' 録音は何度でも聞けます。':' 録音はありません。模範解答で確認しましょう。');
    $('recordInfo').textContent=$('recordInfo').textContent.trim();
    $('nextQuestion').textContent=index+1===count?'学習をおわる':'つぎのもんだい';
    $('speechStatus').textContent='';updatePanels();$('progress').value=index+1;
  }
  function finishAnswer(wasInterrupted){
    if(phase!=='answer')return;
    interrupted=wasInterrupted;
    clearPhaseTimer();cancelSpeech();phase='finishing';$('phaseTitle').textContent='回答を確認しています…';updatePanels();
    const own=capture;
    if(!own||own.stopped){finalizeAnswer(own);return}
    finishingTimer=setTimeout(()=>finalizeAnswer(own),2500);
    stopCapture();
  }
  function nextQuestion(){
    if(phase!=='review')return;
    cancelSpeech();discardPlayback();clearPhaseTimer();
    if(index+1<count){index++;enterPreview();return}
    phase='done';releaseMic();abandonCapture();
    $game.hidden=true;$done.hidden=false;$('progress').value=count;
    if(!rewardGiven){rewardGiven=true;window.rewardPokemon()}
  }
  function resetWelcome(){
    clearPhaseTimer();cancelSpeech();abandonCapture();releaseMic();discardPlayback();
    phase='welcome';plan=[];question=null;index=0;rewardGiven=false;
    $game.hidden=true;$done.hidden=true;$welcome.hidden=false;
    $('welcomeActions').hidden=false;$('permission').hidden=true;
    $('count').textContent='';$('progress').value=0;
  }
  function suspend(){
    cancelSpeech();pausePlayback();
    if(phase==='answer'){finishAnswer(true);releaseMic();showNotice('バックグラウンドに移動したため、録音を中断しました。');return}
    if(phase==='finishing'){releaseMic();return}
    if(phase==='permission'){releaseMic();micMessage='マイクの確認を中断しました。';beginSet();return}
    if(['sequence','prompt','prep','preview'].includes(phase)){
      releaseMic();micMessage='マイクを解放しました。必要ならもう一度有効にしてください。';
      enterPreview('中断しました。この問題からもう一度練習できます。');return;
    }
    releaseMic();
  }

  $('startMic').onclick=()=>startSet(true);
  $('startNoMic').onclick=()=>startSet(false);
  $('skipPermission').onclick=()=>{if(phase==='permission'){releaseMic();micMessage='録音なしで練習します。';beginSet()}};
  $('enableMic').onclick=()=>{
    if(phase!=='preview')return;
    if(micPending){releaseMic();micMessage='録音なしで練習します。';updateMicControls()}
    else requestMic(false);
  };
  $('startPrompt').onclick=()=>{
    if(phase!=='preview')return;
    if(micPending){releaseMic();micMessage='録音なしで練習します。'}
    if(isSequence())playSequence();else readQuestion();
  };
  $('replayPrompt').onclick=()=>{if(phase==='prompt')readQuestion()};
  $('skipPrompt').onclick=()=>{
    if(phase!=='prompt')return;
    cancelSpeech();clearPhaseTimer();const ticket=phaseToken;
    phaseTimer=setTimeout(()=>{if(ticket===phaseToken&&phase==='prompt')beginPreparation()},250);
  };
  $('endAnswer').onclick=()=>finishAnswer(false);
  $('readModel').onclick=()=>{if(phase==='review')speak(question.model,ok=>{if(!ok)showNotice('読み上げを利用できません。模範解答を読んで確認できます。')})};
  $('playback').addEventListener('play',cancelSpeech);
  $('playback').addEventListener('error',()=>{if(phase==='review'&&recordingUrl)showNotice('この端末では録音を再生できません。模範解答で確認できます。')});
  $('nextQuestion').onclick=nextQuestion;
  $('restart').onclick=resetWelcome;
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
  window.addEventListener('pagehide',()=>{
    clearPhaseTimer();cancelSpeech();abandonCapture();releaseMic();discardPlayback();
    if(phase!=='done')resetWelcome();
  });
})();
