/* Replays the same C++ build and Canvas renderer packaged in FirstLight.html. */
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { spawn } = require('node:child_process');
const { createCanvas } = require(require.resolve('@napi-rs/canvas', {paths: [path.resolve('output')]}));
const { render, getState, getCues, cueSounds, W, H } = require('./render.cjs');
const open = require('../../output/engine.cjs');

async function capture(){
  const dir=path.resolve('output'), tag=process.argv[2]||'drill';
  const mode={drill:0,campaign:1,score:2}[tag];
  if(mode===undefined)throw Error('Choose drill, campaign, or score');
  const engine=await open(), canvas=createCanvas(W,H), g=canvas.getContext('2d');
  engine._start(mode,1);
  const opts={events:[],debug:false,best:0,paused:false,reason:i=>engine.UTF8ToString(engine._intent_reason(i))};
  const args=['-y','-hide_banner','-loglevel','error','-f','rawvideo','-pixel_format','rgba','-video_size',W+'x'+H,
    '-framerate','30','-i','pipe:0','-c:v','libx264','-crf','19','-preset','fast','-pix_fmt','yuv420p',
    path.join(dir,tag+'-silent.mp4')];
  const ff=spawn('ffmpeg',args,{stdio:['pipe','ignore','inherit']});
  const exited=once(ff,'exit');
  let s=getState(engine), frames=0, audio=[];
  const anchors=new Set([1,2,5,6,10,15]);
  const start=performance.now();
  let showEnd=0, footstep=0;
  while(frames<8500){
    if(s[1]<4){
      for(let i=0;i<2;i++){
        const prev=s;
        engine._demo();s=getState(engine);
        for(const [cue,x,y,id] of getCues(engine)){
          opts.events.push({cue,x,y,until:s[2]+75});
          if(cueSounds[cue])audio.push([frames/30,cueSounds[cue],x-s[4],y-s[5],.38]);
          if(anchors.delete(cue)){
            console.log(`first cue ${cue} at outer tick ${s[2]}, clock ${s[30]}`);
            render(g,s,opts);fs.writeFileSync(path.join(dir,`${tag}-cue-${cue}.png`),canvas.toBuffer('image/png'));
          }
        }
        footstep+=Math.hypot(prev[4]-s[4],prev[5]-s[5]);
        if(footstep>.98){
          audio.push([frames/30,Math.abs(s[4]-44)<3?'Water':'Step',0,0,.15]);footstep=0;
        }
      }
      opts.events=opts.events.filter(e=>e.until>=s[2]);
    }else if(++showEnd>84)break;
    render(g,s,opts);
    if(!ff.stdin.write(Buffer.from(g.getImageData(0,0,W,H).data)))await once(ff.stdin,'drain');
    frames++;
  }
  ff.stdin.end();
  if((await exited)[0])throw Error('ffmpeg capture failed');
  if(s[1]!==4||mode===0&&anchors.size)throw Error('Replay failed to reach expected outcome');
  fs.writeFileSync(path.join(dir,tag+'-audio.json'),JSON.stringify({audio,frames}));
  console.log(`${frames} video frames, ${s[2]} input ticks, score ${s[16]}, ${(performance.now()-start).toFixed(0)} ms export time`);
}
capture().catch(e=>{console.error(e);process.exitCode=1;});
