// One original score, with a continuous seam. All movement and rewards are one-shots.
const RATE=16000, TAU=2*Math.PI;
const {sin,exp,min,max,random}=Math;
let state=(Math.random()*0x7fffffff|0)||1;
function noise(){
  state^=state<<13;state^=state>>>17;state^=state<<5;
  return state/2147483648;
}
const randomBetween=(a,b)=>a+(b-a)*random();
function texture(ac,seconds,level,paint){
  const n=Math.ceil(seconds*RATE),buffer=ac.createBuffer(1,n,RATE);
  const data=buffer.getChannelData(0);
  paint(data);
  let peak=0;
  for(let i=0;i<n;i++)peak=max(peak,Math.abs(data[i]));
  const scale=level/(peak||1);
  for(let i=0;i<n;i++)data[i]*=scale;
  return buffer;
}

// A brief, filtered impact with an irregular attack.
function wash(data,at,len,rise,low,high,level,flutter=.1){
  const start=Math.floor(at*RATE),end=min(data.length-start,Math.ceil(len*RATE));
  const a=1-exp(-TAU*low/RATE),b=1-exp(-TAU*high/RATE);
  let h=0,l=0,pressure=0;
  for(let j=0;j<end;j++){
    const t=j/RATE,env=t<rise?t/rise:1-(t-rise)/(len-rise);
    const gain=env*env*(3-2*env);
    pressure+=.003*((noise())-pressure);
    h+=(b*(.46+.54*gain))*((noise())-h);
    l+=a*(h-l);
    data[start+j]+=(h-l)*gain*level*max(.22,1+pressure*flutter*23);
  }
}

// A short damped resonance with a noisy attack. Its pitch changes only
// slightly as the bubble rises and it dissipates after a handful of cycles.
function pulse(data,at,hz,decay,level,drift,grit=.32){
  let x=0,phase=random()*1.7;
  const start=Math.floor(at*RATE),end=min(data.length-start,Math.ceil(decay*5*RATE));
  for(let j=0;j<end;j++){
    const t=j/RATE,u=t/decay,env=min(1,j/(RATE*min(.007,decay*.21)))*exp(-u);
    x+=.24*(noise()-x);
    phase+=(TAU*hz/RATE)*(1+drift*min(1.7,u)+.04*x);
    data[start+j]+=level*env*(sin(phase)+.18*sin(2.37*phase)+grit*x);
  }
}
function bubbles(data,at,time,count,level,base=225){
  for(let j=0;j<count;j++){
    const u=random(),rate=base*exp(random()*1.63);
    pulse(data,at+time*u,rate,randomBetween(2.7,6.1)/rate,
      level*randomBetween(.21,.89)*(1-.69*u),randomBetween(.008,.066),.8);
  }
}
function makeEffects(ac){
  return {
    splash:texture(ac,.49,.156,d=>{
      wash(d,0,.35,.027,72,363,.83,.26);
      wash(d,.006,.183,.043,237,1621,.26,.27);
      bubbles(d,.039,.266,17,.19,173);
    }),
    latch:texture(ac,.114,.072,d=>{
      wash(d,0,.04,.003,289,3300,.57);
      pulse(d,.007,342,.009,.32,-.082,.91);
      wash(d,.038,.068,.006,152,1383,.35);
    }),
    warning:texture(ac,.91,.21,d=>{
      for(const at of [.01,.357]){
        wash(d,at,.089,.006,195,1462,.58);
        pulse(d,at,146,.051,.63,-.058,.48);
        pulse(d,at+.003,412,.037,.23,-.027,.69);
        pulse(d,at+.004,694,.017,.14,-.024,.24);
      }
      wash(d,.402,.446,.09,394,1830,.148,.22);
    }),
    heartbeat:texture(ac,.453,.098,d=>{
      // Two short, differently damped chest sounds, with no sustained tone.
      pulse(d,.001,75,.039,.86,-.184,.21);
      pulse(d,.009,119,.025,.27,-.147,.15);
      wash(d,.002,.122,.021,43,199,.82,.22);
      pulse(d,.182,91,.031,.51,-.14,.18);
      wash(d,.18,.114,.011,51,238,.53,.2);
    })
  };
}

export function makeAudio(){
  const env=globalThis.window??globalThis;
  let ac,main,fx,deep=false,on=true,asleep=false,requested=false,prime=true,inRescue=false;
  const audible=()=>on&&!asleep&&!env.document?.hidden;

  let score,track,music=true,level=0,scene='home',paused=false;
  let stroke=0,nextStroke=.35,lastFin=0,loadGeneration=0;
  let clips={}
  try{music=env.localStorage?.getItem('backpack-music')!=='0'}catch{}
  function mix(time=.28){
    if(!score||!ac)return
    const target=!music||scene==='home'?0:paused?.094:scene==='rescue'?.145:scene==='swim'?.245:.205
    if(target===level)return
    level=target
    score.gain.cancelScheduledValues(ac.currentTime)
    score.gain.setTargetAtTime(level,ac.currentTime,time)
  }
  async function loadSounds(context){
    const id=++loadGeneration
    const urls={prize:'prize.mp3',fins:'fins.mp3',music:'current.mp3'}
    if(!context.decodeAudioData)return
    await Promise.all(Object.entries(urls).map(async([name,url])=>{
      try{
        let bytes
        if(url.startsWith('data:')){
          const raw=atob(url.slice(url.indexOf(',')+1))
          const u=new Uint8Array(raw.length)
          for(let i=0;i<raw.length;i++)u[i]=raw.charCodeAt(i)
          bytes=u.buffer
        }else{
          const r=await fetch(url)
          if(!r.ok)throw Error('HTTP '+r.status)
          bytes=await r.arrayBuffer()
        }
        const buffer=await new Promise((ok,fail)=>context.decodeAudioData(bytes,ok,fail))
        if(id!==loadGeneration||ac!==context)return
        clips[name]=buffer
        if(name==='music'){
          track=ac.createBufferSource();track.buffer=buffer;track.loop=true
          track.connect(score);track.start()
          mix()
        }
      }catch(err){console.warn('Audio '+name,err)}
    }))
  }
  function motion(dt,speed,afloat){
    if(speed<.15||!audible()||paused||!clips.fins||ac?.state!=='running'){
      stroke=0;nextStroke=.19;return
    }
    stroke+=dt*(.18+.91*speed)
    if(stroke<nextStroke)return
    stroke=0;nextStroke=randomBetween(.67,1.27)
    lastFin=(lastFin+(random()<.5?1:2))%3
    const vol=(.012+.022*speed)*(afloat?1.18:1)*randomBetween(.82,1.08)
    play(clips.fins,randomBetween(.80,1.1),vol,.625*lastFin,.625)
  }
  function play(buffer,rate=1,vol=1,offset=0,duration){
    if(!audible()||!buffer||!ac||ac.state!=='running')return;
    const source=ac.createBufferSource();
    source.buffer=buffer;source.playbackRate.value=rate;
    if(vol===1)source.connect(main)
    else{const bus=ac.createGain();bus.gain.value=vol;bus.connect(main);source.connect(bus)}
    if(duration)source.start(0,offset,duration);else source.start()
  }

  // Mobile browsers may require a fresh gesture even after resume() succeeds.
  // Never create a context simply because the user focused the page.
  function wake(gesture=false){
    if(!requested||!audible())return;
    if(!ac||ac.state==='closed'){
      if(gesture)init();
      return;
    }
    if(ac.state!=='running'){
      prime=true;
      try{ac.resume()?.catch(()=>{})}catch{}
    }
    if(gesture&&prime){
      try{
        const silent=ac.createBufferSource();
        silent.buffer=ac.createBuffer(1,1,ac.sampleRate||44100);
        silent.connect(ac.destination);silent.start();
        prime=false;
      }catch{}
    }
  }
  function init(){
    requested=true;
    if(!audible())return;
    const Context=env.AudioContext||env.webkitAudioContext;
    if(!Context)return;
    if(ac&&ac.state!=='closed'){wake(true);return}
    try{
      ac=new Context();prime=true;
      main=ac.createGain();main.gain.value=.82;main.connect(ac.destination);
      wake(true);
      fx??=makeEffects(ac);
      score=ac.createGain();score.gain.value=0;score.connect(main);
      clips={};level=0;loadSounds(ac);
    }catch{
      ac?.close?.()?.catch(()=>{});ac=main=null;
    }
  }
  function rest(hidden){
    asleep=hidden;
    if(!hidden){wake();return}
    prime=true;
    if(!ac||ac.state==='closed')return;
    try{
      // A quick app switch can finish resuming before suspension has settled.
      const current=ac;
      current.suspend()?.then(()=>{if(current===ac&&!asleep)wake()}).catch(()=>{});
    }catch{}
  }
  const gesture=()=>wake(true);
  for(const name of ['pointerdown','pointerup','touchend','keydown','click']){
    env.addEventListener?.(name,gesture,{capture:true,passive:true});
  }
  env.addEventListener?.('pagehide',()=>rest(true));
  env.addEventListener?.('pageshow',()=>rest(!!env.document?.hidden));
  env.addEventListener?.('focus',()=>wake());
  return {
    init,rest,motion,
    scene(name){scene=name;mix()},
    pause(flag){paused=flag;mix(.15)},
    get music(){return music},
    toggleMusic(){
      music=!music
      try{env.localStorage?.setItem('backpack-music',music?'1':'0')}catch{}
      mix(.16)
    },
    toggle(){
      on=!on;if(on)init();
      if(ac&&ac.state!=='closed')main.gain.setTargetAtTime(on?.82:0,ac.currentTime,.023);
      return on;
    },
    depth(flag){deep=flag;if(!deep)inRescue=false},
    stress(amount){
      if(!deep||amount<=.01){inRescue=false;return}
      if(!inRescue&&amount>.42){inRescue=true;play(fx?.heartbeat)}
    },
    exhale(){},
    splash(){play(fx?.splash,randomBetween(.94,1.08))},
    click(){play(fx?.latch,randomBetween(.94,1.06))},
    get(){
      play(clips.prize,1,.50)
      if(!score||!music||!level)return
      const t=ac.currentTime
      score.gain.cancelScheduledValues(t)
      score.gain.setTargetAtTime(level*.49,t,.033)
      score.gain.setTargetAtTime(level,t+.53,.24)
    },
    warning(){play(fx?.warning)}
  };
}
