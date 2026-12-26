(async function play(){
  const engine=await FirstLight(), canvas=document.querySelector('canvas'), g=canvas.getContext('2d');
  const keys=new Set(), mouse={x:750,y:339,left:false,right:false};
  const by=id=>document.getElementById(id);
  const buttons=Array.from(document.querySelectorAll('button[data-mode]'));
  const read=()=>{try{return Number(localStorage.getItem('sahyadri-score'))||0;}catch{return 0;}};
  const options={events:[],debug:false,paused:false,best:read(),reason:i=>engine.UTF8ToString(engine._intent_reason(i))};
  let sound=false,ac,samples={},auto=false,started=false,mode=0,queued=0,focus=0,skip=0;
  let current,last=0,lag=0,footstep=0;
  async function audio(){
    sound=!sound;by('audio').setAttribute('aria-pressed',sound);
    if(!sound)return;
    ac ||= new AudioContext();
    await ac.resume();
    if(Object.keys(samples).length)return;
    await Promise.all(Object.entries(audioSources).map(async ([label,b64])=>{
      samples[label]=await ac.decodeAudioData(Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer);
    }));
  }
  function playCue(label,x,y,volume=.38){
    if(!sound||!samples[label])return;
    const source=ac.createBufferSource(), gain=ac.createGain(), pan=ac.createStereoPanner();
    source.buffer=samples[label];
    gain.gain.value=volume/(1+.12*Math.hypot(x-current[4],y-current[5]));
    pan.pan.value=clamp((y-current[5])/8,-.9,.9);
    source.connect(gain).connect(pan).connect(ac.destination);
    source.start();
  }
  function reset(next,retry=false){
    mode=next;
    if(retry)engine._retry();else engine._start(mode,1);
    current=getState(engine);
    options.events=[];options.paused=false;
    by('pause').textContent='Pause';
    buttons.forEach(button=>button.setAttribute('aria-pressed',Number(button.dataset.mode)===mode));
    keys.clear();queued=focus=skip=lag=0;mouse.left=mouse.right=false;
    canvas.focus();
  }
  function resume(){
    started=true;options.paused=!options.paused;keys.clear();
    mouse.left=mouse.right=false;queued=focus=skip=lag=0;
    by('pause').textContent=options.paused?'Resume':'Pause';
  }
  function retry(){
    auto=false;started=true;
    reset(mode,current[1]===5&&mode===1);
  }
  buttons.forEach(button=>button.onclick=()=>{auto=false;started=true;reset(Number(button.dataset.mode));});
  by('demo').onclick=()=>{auto=true;started=true;reset(0);};
  by('retry').onclick=retry;by('pause').onclick=resume;by('audio').onclick=audio;
  window.addEventListener('keydown',e=>{
    if(e.target.tagName==='BUTTON'&&e.code==='Space')return;
    if(e.code==='Tab')return;
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape','F3'].includes(e.code))e.preventDefault();
    if(!e.repeat){
      if(e.code==='Escape'||e.code==='KeyP'){resume();return;}
      if(e.code==='F3'){options.debug=!options.debug;return;}
      if(/^Digit[123]$/.test(e.code)){auto=false;started=true;reset(Number(e.code.slice(-1))-1);return;}
      if(e.code==='Enter'&&e.target.tagName!=='BUTTON'){
        e.preventDefault();if(current[1]===0)skip=1;else retry();
        return;
      }
      const actions={KeyQ:2,KeyF:3,Space:4,KeyE:5,KeyR:6};
      queued=actions[e.code]||queued;
      if(e.code==='KeyT')focus=1;
    }
    if(/^Key[WASDJKQFER]$|^Space$/.test(e.code))started=true;
    keys.add(e.code);
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>{keys.clear();queued=focus=skip=0;mouse.left=mouse.right=false;});
  canvas.addEventListener('pointermove',e=>{
    const r=canvas.getBoundingClientRect();mouse.x=(e.clientX-r.left)*W/r.width;mouse.y=(e.clientY-r.top)*H/r.height;
  });
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointerdown',e=>{
    e.preventDefault();canvas.focus();started=true;
    if(e.button===1)focus=1;
    if(e.button===0)mouse.left=true;
    if(e.button===2)mouse.right=true;
  });
  window.addEventListener('pointerup',e=>{if(e.button===0)mouse.left=false;if(e.button===2)mouse.right=false;});
  const step=()=>{
    const [x,y]=position(current,current[4],current[5]), a=Math.atan2(mouse.y-y,mouse.x-x);
    const oldX=current[4], oldY=current[5];
    if(auto)engine._demo();
    else engine._tick(+keys.has('KeyW')-+keys.has('KeyS'),+keys.has('KeyD')-+keys.has('KeyA'),a,
                queued||(mouse.left||keys.has('KeyJ')?1:0),+Boolean(mouse.right||keys.has('KeyK'))+2*focus+4*skip);
    queued=focus=skip=0;current=getState(engine);
    for(const [cue,x,y] of getCues(engine)){
      options.events.push({cue,x,y,until:current[2]+75});
      playCue(cueSounds[cue],x,y);
    }
    options.events=options.events.filter(e=>e.until>=current[2]);
    footstep+=Math.hypot(current[4]-oldX,current[5]-oldY);
    if(footstep>.98){footstep=0;playCue(Math.abs(current[4]-44)<3?'Water':'Step',current[4],current[5],.15);}
    if(mode===2&&current[1]>=4&&current[16]>options.best){
      options.best=current[16];try{localStorage.setItem('sahyadri-score',options.best);}catch{}
    }
  };
  reset(0);
  by('state').textContent='Choose a mode to begin';
  requestAnimationFrame(function frame(now){
    if(last&&started&&!options.paused&&current[1]<4){
      lag+=Math.min(.15,(now-last)/1000);
      while(lag>=1/60&&current[1]<4){step();lag-=1/60;}
    }
    last=now;
    const label=options.paused?'Paused':auto?'Recorded controller':started?'Player control':'Choose a mode to begin';
    if(by('state').textContent!==label)by('state').textContent=label;
    render(g,current,options);
    requestAnimationFrame(frame);
  });
})();
