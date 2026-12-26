const W = 1120, H = 630;
const cuesText = ['The horn sounds','Blocked','Shield open','','Heavy cut','Parry • Counter now',
  'Counter','Hit taken','','Matchlock aiming','Shot withheld','','Arrows inbound','','Patta storm',
  'Standard down • Column breaks','Captain changes stance','Runner through','The pass is held','Regroup and strike again'];
const cueSounds = ['Horn','Guard','Guard','Steel','Steel','Ring','Ring','Breath','Cloth',null,null,
  'Shot','Cloth','Volley','Breath','Retreat','Horn',null,'Birds'];
const intents = ['Watch','Search','Close','Flank','Screen','Aim','Relocate','Escape','Recoil','Recover','Yield'];
const senses = ['—','Sight','Sound','Call'];
const roles = ['Infantry','Shield','Matchlock','Standard','Captain','Scout','Runner'];
const TAU = 2*Math.PI, scale = 39, sx = 367, sy = 339;
const cover = [[41,2,1.5],[80,4,1.4],[82,3,1.1],[121,-3,2.1]];
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const fract=x=>x-Math.floor(x);
const hash=i=>fract(Math.sin(i*19.733+71.11)*43758.5453);
const position = (s,x,y)=>[sx+(x-s[4])*scale,sy+(y-s[5])*scale];
const getState=engine=> {
  // Read after the step, before the next Wasm call modifies these buffers.
  const address=engine._state()/8, count=engine.HEAPF64[address+25];
  return engine.HEAPF64.slice(address,address+32+count*16);
};
const getCues=engine=>{
  const address=engine._feed()/8, events=[];
  for(let i=address;i<address+48&&engine.HEAPF64[i]>=0;i+=4)events.push(Array.from(engine.HEAPF64.slice(i,i+4)));
  return events;
};

function ellipse(g,x,y,rx,ry,color){
  g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fill();
}
function line(g,x,y,u,v,color,width=1) {
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
}
function text(g,label,x,y,font,color='#f1e6ca',align='left') {
  g.fillStyle=color;g.font=font;g.textAlign=align;g.fillText(label,x,y);g.textAlign='left';
}
function rock(g,x,y,r,i){
  let grad=g.createLinearGradient(x-r,y-r,x+r,y+r);
  grad.addColorStop(0,'#8a8270');grad.addColorStop(.47,'#493f3a');grad.addColorStop(1,'#252824');
  ellipse(g,x+6,y+9,r*1.12,r*.81,'#1a211ad2');
  g.fillStyle=grad;g.beginPath();
  for(let k=0;k<9;k++){
    const a=k*TAU/9,R=r*(.83+hash(i+k)*.25);
    const p=[x+Math.cos(a)*R,y+Math.sin(a)*R*.8];
    k?g.lineTo(...p):g.moveTo(...p);
  }
  g.closePath();g.fill();
  line(g,x-r*.55,y-r*.11,x+r*.27,y-r*.47,'#b7ac7b55',2);
  line(g,x-r*.41,y+r*.28,x+r*.52,y+r*.1,'#221e1b90',2);
}

function drawGround(g,s){
  g.fillStyle='#263326';g.fillRect(0,0,W,H);
  const [x,y]=position(s,-7,-6.7);
  let grad=g.createLinearGradient(0,y,0,y+13.4*scale);
  grad.addColorStop(0,'#273126');grad.addColorStop(.25,'#5b5238');grad.addColorStop(.58,'#827056');
  grad.addColorStop(.79,'#6f6044');grad.addColorStop(1,'#2b392a');
  g.fillStyle=grad;g.fillRect(0,y,W,13.4*scale);
  const [water]=position(s,41,0);
  if(water>-260&&water<W){
    g.fillStyle='#6b9b927d';g.fillRect(water,y,6*scale,13.4*scale);
    for(let i=0;i<130;i++){
      const px=water+hash(i+30)*6*scale,py=y+hash(i)*13.4*scale;
      line(g,px,py,px+3+hash(i+10)*30,py+3,'#c1dbbf38',1);
    }
  }
  const start=Math.floor(s[4]-12);
  for(let tile=start;tile<start+34;tile++){
    const [a,b]=position(s,tile,-9);
    for(let j=0;j<60;j++){
      const i=tile*80+j,px=a+hash(i)*scale,py=b+hash(i+600)*18*scale;
      if(py<0||py>H)continue;
      const edge=Math.abs((py-b)/scale-9)>5.7;
      if(edge&&j%4===0){
        const count=5;
        for(let k=0;k<count;k++)line(g,px,py,px+(k-2)*3,py-4-hash(i+k+15)*14,
                                     k%2?'#88915f95':'#4c644b',1.4);
      }else ellipse(g,px,py,1+hash(i+111)*3,1+hash(i+95),edge?'#14261f90':'#32291a32');
    }
    if(tile%2===0)for(let side of [-1,1]){
      const [tx,ty]=position(s,tile,side*(7.8+hash(tile)*.8));
      ellipse(g,tx+18,ty+14,51,23,'#14261c70');
      ellipse(g,tx,ty,30+hash(tile)*12,22,'#243b2d');
      for(let j=0;j<6;j++)ellipse(g,tx+(hash(tile+j+11)-.5)*54,ty+(hash(tile+j)-.5)*26,
                                 15,11,j%2?'#365140a0':'#59664a60');
    }
  }
  for(let i=0;i<cover.length;i++){
    const [x,y,r]=cover[i], [u,v]=position(s,x,y);
    if(u>-200&&u<W+200)rock(g,u,v,r*scale,i);
  }
  const [left]=position(s,-4,0);g.setLineDash([3,9]);
  line(g,left,132,left,H-105,'#ffe3a979');g.setLineDash([]);
  if(left>0&&left<W)text(g,'WESTERN EXIT',left+5,145,'11px sans-serif','#ffe3a9');
  let rim=g.createRadialGradient(570,290,260,560,320,650);
  rim.addColorStop(0,'#00000000');rim.addColorStop(1,'#0b1515d0');
  g.fillStyle=rim;g.fillRect(0,0,W,H);
}

function mark(g,u,s,hero=false){
  const [x,y,yaw,hp,role,intent,sense,wind,duration,broken,stun,morale,down,escaped,lockX,lockY]=u;
  const [a,b]=position(s,x,y);
  if(escaped||a< -65||a>W+65||b< -65||b>H+65||(hp<=0&&down>85&&role!==3&&role!==4))return;
  const action=hero?s[8]:0, guard=hero?s[11]:role===1&&!broken;
  const t=hero&&s[10]?s[9]/s[10]:0;
  if(wind){
    const [p,q]=position(s,lockX,lockY);
    if(role===2){
      g.setLineDash([5,7]);line(g,a,b,p,q,'#ffb783c0',2);g.setLineDash([]);
    }else{
      g.fillStyle='#ffb07352';g.beginPath();g.moveTo(a,b);
      g.arc(a,b,2.05*scale,yaw-.88,yaw+.88);g.closePath();g.fill();
    }
  }
  if(hero&&action>0&&action<=3){
    const r=[0,2.2,4,2.8][action]*scale;
    const angles=[0,.87,.59,Math.PI];
    g.fillStyle=t<.4?'#fff1c51e':'#ffdca748';
    g.beginPath();g.moveTo(a,b);g.arc(a,b,r,yaw-angles[action],yaw+angles[action]);g.closePath();g.fill();
  }
  ellipse(g,a+5,b+8,22,12,'#1f1b12a2');
  g.save();g.translate(a,b);g.rotate(yaw);
  const muted=hp<=0;
  const jacket=hero?'#d8c399':muted?'#586b58':role===3||role===4?'#7c4d41':role===5?'#708573':'#5c7381';
  ellipse(g,-5,0,muted?12:18,hero?14:12,jacket);
  ellipse(g,1,0,13,11,hero?'#a98753':'#364846');
  ellipse(g,9,0,8,7,hero?'#df8238':role===2?'#9c7752':'#6f827e');
  line(g,11,-4,14,2,hero?'#fff2c5':'#a29878',1);
  if(hero)line(g,-17,-5,5,-5,'#a84028',3);
  if(role===2&&!hero)line(g,2,-8,wind?43:24,-8,'#2d2821',5);
  else {
    const blade=hero? (action===1||action===3 ? yaw+(t-.35)*3 : yaw+.55):yaw+(wind?.4:-.5);
    const f=blade-yaw;
    line(g,5,11,15+24*Math.cos(f),11+24*Math.sin(f),'#e1d8bc',2.7);
  }
  if(guard||hero){
    ellipse(g,guard?18:-13,guard?-7:3,guard?6:8,guard?14:13,'#bc945c');
    ellipse(g,guard?18:-13,guard?-7:3,guard?4:6,guard?11:10,'#343937');
    ellipse(g,guard?18:-13,guard?-7:3,2.8,3,'#d6b478');
  }
  g.restore();
  if(role===3&&!hero){
    if(hp>0){line(g,a,b-8,a,b-64,'#f2c68d',2);g.fillStyle='#a43f30';g.fillRect(a,b-64,28,14);}
    else {line(g,a,b-8,a+47,b-4,'#d5aa75',2);g.fillStyle='#7c3e34';g.fillRect(a+20,b-5,29,10);}
  }
  if(hp>0&&(wind||hero||role===4)){
    const ratio=clamp(hp/(hero?100:role===4?500:role===3?160:role===1?45:role===2?20:30),0,1);
    g.fillStyle='#211e17';g.fillRect(a-20,b+24,40,3);
    g.fillStyle=hero?'#edb35c':wind?'#f79365':'#d1a980';g.fillRect(a-20,b+24,40*ratio,3);
  }
  if(wind)text(g,role===2?'AIM':'!',a,b-26-(role===3?44:0),'bold 12px sans-serif','#ffd191','center');
  if(stun&&hp>0)text(g,'✦',a,b-24,'16px sans-serif','#fff3bf','center');
}

function drawHud(g,s,opts){
  const [mode,stage,frame,elapsed,x,y,yaw,hp,action,age,duration,guard,resolve,charges,flags,escapes,
    score,chain,longest,parries,hits,allies,phase,melee,guns,n,focus,volley,vx,vy,clock] = s;
  const time=mode===0?Math.max(0,30-Math.floor(elapsed/60)):mode===2?90-Math.floor(elapsed/60):60-Math.floor(elapsed/60);
  g.fillStyle='#101913dc';g.fillRect(0,0,W,83);g.fillRect(0,H-66,W,66);
  text(g,mode===0?'FIRST LIGHT':mode===1?'UMBERKHIND':'HOLD THE PASS',30,30,'bold 12px sans-serif','#d8b26f');
  let goal = stage===0?'At first light':stage===2?'Break the three standards':stage===3?'Face the captain':
    mode===0?'Break the standard':mode===1?'Defend the western cairn':'Hold until the horn';
  if(stage===4)goal=mode===1?'The column yields':'Pass held';
  if(stage===5)goal='Regroup and strike again';
  text(g,goal,30,60,'24px Georgia');
  let status='';
  if(stage===1){
    status=`${time}s`;
    if(mode===1)status+=`   /   ${escapes} of 25 escaped`;
    else if(mode===2)status+=`   /   Best ${opts.best}`;
    else if(flags)status+='   /   Routed';
    else if(elapsed<300 && n && s[36]===1 && s[35]>0 && !s[41])status+='   /   Q   Shove shield';
  }else if(stage===2)status=`${flags} of 3 fallen`;
  else if(stage===3)status=`Phase ${phase}`;
  text(g,status,W-27,57,'18px Georgia','#d8b26f','right');
  g.fillStyle='#4e382b';g.fillRect(30,H-33,144,5);
  g.fillStyle='#edbb75';g.fillRect(30,H-33,144*hp/100,5);
  text(g,`HEALTH  ${hp}`,30,H-41,'11px sans-serif','#fadca3');
  text(g,`RESOLVE  ${resolve}   /   VOLLEY  ${charges}`,200,H-32,'12px sans-serif','#faf1d9');
  const multiplier=Math.min(6,1+Math.floor(chain/5));
  text(g,`${score.toLocaleString('en-US')}   ×${multiplier}`,W-28,H-31,'22px Georgia','#ffe2a2','right');
  const notice=opts.events.slice().reverse().find(e=>cuesText[e.cue]&&e.until>frame);
  if(notice&&stage===1){
    g.fillStyle='#131a15d9';g.fillRect(30,96,280,29);text(g,cuesText[notice.cue],42,116,'14px Georgia','#ffe2a2');
  }
  if(opts.debug){
    text(g,`Tick ${clock}    Melee ${melee}/4    Guns ${guns}/1`,W-28,H-83,'13px monospace','#fff9da','right');
    for(let i=0;i<n;i++){
      const u=s.subarray(32+i*16,48+i*16), [x,y]=position(s,u[0],u[1]);
      if(u[3]>0&&x>0&&x<W-10&&y>116&&y<H-120){
        const reason=opts.reason(i);
        text(g,`${roles[u[4]]} · ${intents[u[5]]} · ${senses[u[6]]} · ${u[11]}`,x,y-46,'11px monospace','#fff7dc','center');
        text(g,reason,x,y-60,'11px monospace','#ffedb6','center');
      }
    }
  }
  if(stage===0||stage>=4||opts.paused){
    g.fillStyle='#101914df';g.fillRect(0,83,W,H-149);
    const title=opts.paused?'Paused':stage===0?'The pass at first light':goal;
    text(g,title,W/2,302,'43px Georgia','#f9e7ba','center');
    const sub=opts.paused?'P or Escape to resume':stage===0?'Inspired by the Battle of Umberkhind, 1661. Some events are dramatised.':
       `${Math.floor(clock/60)}s  ·  Chain ${longest}  ·  Parries ${parries}  ·  Hits taken ${hits}  ·  Allies ${allies}`;
    text(g,sub,W/2,343,'17px Georgia','#e7dac3','center');
    if(!opts.paused)text(g,stage===0?'Enter to skip':stage===5&&mode===1?'Enter to retry the checkpoint':'Enter to replay',
                          W/2,384,'13px sans-serif','#e7bf7a','center');
  }
}

function render(g,s,opts){
  drawGround(g,s);
  const units=[];
  for(let i=0;i<s[25];i++)units.push(s.subarray(32+i*16,48+i*16));
  const hero=[s[4],s[5],s[6],s[7],-1,0,0,0,0,0,0,100,0,0,0,0];
  units.push(hero);units.sort((a,b)=>a[1]-b[1]);
  if(s[27]){
    const [a,b]=position(s,s[28],s[29]);
    g.beginPath();g.arc(a,b,5*scale,0,TAU);g.strokeStyle='#f6c18b';g.setLineDash([4,9]);g.stroke();g.setLineDash([]);
  }
  for(let u of units)mark(g,u,s,u===hero);
  if(s[26]>=0){
    const u=s.subarray(32+s[26]*16,48+s[26]*16),[a,b]=position(s,u[0],u[1]);
    g.strokeStyle='#ffffdc';g.strokeRect(a-21,b-21,42,42);
  }
  for(let e of opts.events){
    const age = s[2] - (e.until - 75);
    if(age<0||age>=18||![1,2,3,4,5,6,7,11,13,14,15].includes(e.cue))continue;
    const [a,b]=position(s,e.x,e.y),t=age/18, force=e.cue===15?52:26;
    for(let i=0;i<16;i++){
      const a0=hash(i+e.until)*TAU,d=t*force*(.5+hash(i));
      const x=a+Math.cos(a0)*d,y=b+Math.sin(a0)*d;
      ellipse(g,x,y,2*(1-t)+.3,1,(e.cue===7?'#dfac81':'#ffdd92')+Math.floor(220*(1-t)).toString(16).padStart(2,'0'));
    }
  }
  drawHud(g,s,opts);
}
if(typeof module!=='undefined')module.exports={render,getState,getCues,position,cueSounds,W,H};
