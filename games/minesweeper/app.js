'use strict';
const $=id=>document.getElementById(id),board=$('board'),g=board.getContext('2d'),shell=$('unit');
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),now=()=>performance.now();
function pref(k,v){
 const key='duotap1.'+k;
 if(v===undefined)return window.Bridge.read(key);
 window.Bridge.write(key,String(v))
}
function getData(k,d){try{const str=pref(k);if(str)return JSON.parse(str)}catch(e){}return d}
let sound=true,questions=false,audio=null;
function audioStart(){if(!sound)return;try{if(!audio)audio=new(window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{})}catch(err){}}
function tone(f,g,d=.064,delay=0,v=.042){
 if(!sound||!audio)return;
 try{let o=audio.createOscillator(),a=audio.createGain(),t=audio.currentTime+delay;o.type='triangle';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(g,t+d);a.gain.setValueAtTime(v,t);a.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(a);a.connect(audio.destination);o.start(t);o.stop(t+d+.01)}catch(err){}
}
function buzz(d=7){if(sound)try{window.Bridge.vibrate(d)}catch(err){}}
let pixelRatio=1;
function icon(kind,c,x,y,s){
 c.save();c.translate(x,y);c.scale(s/20*(c===g?pixelRatio:1),s/20);
 function r(a,b,w,h,v='#151617'){c.fillStyle=v;c.fillRect(a,b,w,h)}
 if(kind==='flag'){
  r(10,3,2,12);r(6,14,9,2);r(3,16,14,2);
  for(let i=0;i<5;i++)r(10-i*1.85,2+i,2+1.85*i,9-i*2,'#da1815');r(10,3,1,4,'#ff6553')
 }else{
  r(9,1,2,18);r(1,9,18,2);r(7,4,6,12);r(5,6,10,8);r(4,7,12,6);
  for(let a of [3,15])for(let b of [3,15])r(a,b,2,2);
  r(7,6.5,2.6,2.6,'#fff');
 }
 c.restore()
}
icon('mine',$('logo').getContext('2d'),0,0,26);
const seg=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
function lcd(id,value){
 let el=$(id),s=value<0?'-'+String(-value).padStart(2,'0'):String(value).padStart(3,'0');
 if(el.dataset.val===s)return;el.dataset.val=s;el.setAttribute('aria-label',(id==='mines'?'剩余地雷 ':'用时 ')+value);
 const parts=['3,0 17,0 19,2 16,5 4,5 1,2','18,3 20,5 20,15 18,17 15,14 15,6','18,19 20,21 20,31 18,33 15,30 15,22','1,34 4,31 16,31 19,34 17,36 3,36','2,19 5,22 5,30 2,33 0,31 0,21','2,3 5,6 5,14 2,17 0,15 0,5','2,18 5,15.6 15,15.6 18,18 15,20.4 5,20.4'];
 el.innerHTML='<svg viewBox="0 0 '+(24*s.length-4)+' 36">'+[...s].map((z,k)=>'<g transform="translate('+k*24+' 0)">'+parts.map((p,i)=>'<polygon points="'+p+'" fill="'+((z==='-'?'g':seg[+z]).includes('abcdefg'[i])?'#ff342b':'#451215')+'"/>').join('')+'</g>').join('')+'</svg>'
}
let faceWas='';
function face(m){
 if(faceWas===m)return;faceWas=m;let c=$('face').getContext('2d');c.clearRect(0,0,32,32);
 c.fillStyle='#ffe134';c.lineWidth=2;c.strokeStyle='#202124';c.beginPath();c.arc(16,16,14,0,Math.PI*2);c.fill();c.stroke();c.fillStyle='#202124';
 c.lineCap='round';function line(x,y,u,v){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
 if(m==='win'){c.fillRect(6,10,9,6);c.fillRect(17,10,9,6);line(7,11,26,11);c.strokeStyle='white';line(9,13,10,12);line(20,13,21,12);c.strokeStyle='#202124'}
 else for(let x of [11,21])if(m==='lost'){line(x-2,10,x+2,14);line(x+2,10,x-2,14)}else{c.fillRect(x-1.5,10,3,5)}
 c.beginPath();if(m==='lost'){c.moveTo(10,24);c.quadraticCurveTo(16,16,22,24)}
 else if(m==='o')c.arc(16,21.5,3.5,0,Math.PI*2);
 else{c.moveTo(9,19);c.quadraticCurveTo(16,28,23,19)}
 c.stroke()
}
const digits=['','040c140404041f','0e11010204081f','1e01010e01011e','02060a121f0202','1f10101e01011e','0e10101e11110e','1f010204080808','0e11110e11110e','0e110102040004'];
function digit(k,x,y,s,ctx=g){
 let m=digits[k],v=s/9;
 const stride=v*(ctx===g?Math.max(.6,pixelRatio):1);x+=(v-stride)*4.5;ctx.fillStyle=['','#0629bd','#08732b','#d41413','#1f2276','#841617','#006a69','#16171a','#666','#34363a'][k];
 for(let row=0;row<7;row++){
  const bits=parseInt(m.substring(2*row,2*row+2),16);
  for(let j=0;j<5;j++)if(bits&(16>>j)){let a=Math.round(x+(j+2)*stride),b=Math.round(y+(row+1)*v);
   ctx.fillRect(a,b,Math.max(1,Math.round(x+(j+3.32)*stride)-a),Math.max(1,Math.round(y+(row+2.08)*v)-b))}
 }
}
let W,H,N,A,near,O,F,Q,M,C,mode=0,state='ready',blast=-1,start=0,sec=0,focus=0,step=0;
const levels=[[9,9,10,'初级'],[16,16,40,'中级'],[16,30,99,'高级']];
let padOpen=false,nav=null,hold=260,speed=1,swapped=false,booted=false;
let daily='',practice=false,eligible=true,finished=null,time=0,sheet=0,stats;
const pad=$('track');
const storageReady=()=>!window.Bridge.storageReady||window.Bridge.storageReady();
const dayBJ=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
icon('flag',$('flagIcon').getContext('2d'),0,0,25);
let press=null,trackFrame=0,flashID,rot=false,cols=9,rows=9,keyboard=false,modal='',pausedAt=0,proposed=null;

function viewX(i){return rot?Math.floor(i/W):i%W}
function viewY(i){return rot?W-1-i%W:Math.floor(i/W)}
function indexXY(x,y){return rot?x*W+W-1-y:y*W+x}
const horizontal=()=>matchMedia('(orientation:landscape) and (max-height:540px)').matches;
let introFromSettings=false,expertTimer=0,introPainted=false;
function introTiles(){
 if(introPainted)return;
 introPainted=true;
 // 复用棋盘的数字和旗子。示例的尺寸、格子和颜色完全独立于实际对局。
 function tile(c,x,y,v,mark){
  const s=54;
  function block(a,b,w,h,color){c.fillStyle=color;c.fillRect(x+a,y+b,w,h)}
  if(v==='?'||v==='F'||v==='X'){
   block(0,0,s,s,'#767b80');
   c.fillStyle='#fff';c.beginPath();c.moveTo(x,y);c.lineTo(x+s,y);c.lineTo(x,y+s);c.closePath();c.fill();
   block(6,6,42,42,mark?'#fff0ae':'#c9cbce');
   if(v!=='?')icon('flag',c,x+5,y+4,44);
   if(v==='X'){
    for(let j=0;j<7;j++){
     for(const dx of [j,6-j]){
      block(24+dx*3,25+j*3,7,7,'#fff');
     }
    }
    for(let j=0;j<7;j++)for(const dx of [j,6-j])block(25+dx*3,26+j*3,5,5,'#222');
   }
  }else{
   block(0,0,s,s,'#81868a');block(2,2,52,52,mark?'#ffeca4':'#c6c9cc');
   if(v===1)digit(1,x,y,s,c)
  }
  if(mark==='focus'){
   block(0,0,54,3,'#975c00');block(0,51,54,3,'#975c00');block(0,0,3,54,'#975c00');block(51,0,3,54,'#975c00')
  }
 }
 for(const pair of [['howOpen','?'],['howFlag','F'],['howRemove','X'],['howChord',1]])tile($(pair[0]).getContext('2d'),0,0,pair[1],false);
 function draw(id,cells,focus){
  const c=$(id).getContext('2d');
  cells.forEach((v,i)=>tile(c,(i%3)*54,Math.floor(i/3)*54,v,focus===i?'focus':focus===9&&i!==4))
 }
 const start=['?','?','?','?',1,'?','?','?','?'];
 const clue=[1,'?','?',1,1,'?','?','?','?'];
 const flagged=[1,'F','?',1,1,'?','?','?','?'];
 const cleared=[1,'F',1,1,1,1,0,0,0];
 draw('demo1',start,9);draw('step1',start,4);
 draw('demo2',flagged,0);draw('step2',clue,1);
 draw('demo3',cleared,4);draw('step3',flagged,4)
}
function hideTip(){
 clearTimeout(expertTimer);expertTimer=0;
 $('expertTip').hidden=true;$('msg').classList.remove('telling')
}
function offerTip(){
 if(!booted||modal||document.hidden||mode!==2||hasProgress()||over()||pref('expertTip')==='1')return;
 $('tipText').textContent=padOpen?(horizontal()?'滑动定位，可收起按键':'滑动定位，按键翻开或插旗 · 可收起'):'点「按键」调出触控板和插旗键';
 $('expertTip').hidden=false;$('msg').classList.add('telling');
 pref('expertTip',1);expertTimer=setTimeout(hideTip,6500)
}
$('tipClose').addEventListener('click',hideTip);
$('learn').addEventListener('click',()=>{if(modal==='welcome')show('guide')});
$('helpBtn').addEventListener('click',()=>{
 if(modal!=='settings')return;
 introFromSettings=true;show('welcome')
});
function leaveIntro(){
 if(introFromSettings){introFromSettings=false;show('settings');return}
 pref('welcomeSeen',1);dismiss();brief();paint();offerTip()
}
function padUI(){
 hideTip();
 $('controls').hidden=!padOpen;
 $('togglePad').setAttribute('aria-expanded',String(padOpen));
 $('togglePad').classList.toggle('held',padOpen);
 $('padName').textContent=padOpen?'收起':'按键';
 $('controls').classList.toggle('swap',swapped)
}
$('togglePad').addEventListener('click',()=>{
 if(!booted||modal)return;
 drop();keyboard=false;padOpen=!padOpen;pref('pad'+mode,+padOpen);padUI();resize();brief();
});
function resize(){
 const isWide=horizontal(),cs=getComputedStyle(shell),body=getComputedStyle(document.body);
 const compact=mode===2&&innerHeight>=innerWidth&&(innerHeight-parseFloat(body.paddingTop)-parseFloat(body.paddingBottom)<Math.min(790,innerWidth*1.91+14));
 shell.classList.toggle('compact',compact);
 const h=window.innerHeight-parseFloat(body.paddingTop)-parseFloat(body.paddingBottom)-parseFloat(cs.paddingTop)*2;
 shell.classList.toggle('narrow',innerWidth-parseFloat(body.paddingLeft)-parseFloat(body.paddingRight)<297);
 shell.classList.toggle('short',isWide&&h<315);
 rot=H>W&&window.innerWidth>window.innerHeight;
 cols=rot?H:W;rows=rot?W:H;
 const gap=parseFloat(cs.gap)||5;
 const parts=[document.querySelector('header'),document.querySelector('section'),$('msg'),document.querySelector('footer')];
 if(padOpen)parts.push($('controls'));
 const space=h-6-(isWide?0:parts.reduce((v,e)=>v+e.offsetHeight,parts.length*gap));
 const usable=Math.max(145,space-2);
 const extra=parseFloat(cs.paddingLeft)*2+6+(isWide?214+gap:0);
 // 棋盘两侧贴合边框。竖屏高级仅在高度不足时适当压缩格高。
 const ratio=mode===2&&!rot?(innerWidth<=540 ? .61:.74):.89;
 const wanted=usable*cols/rows/ratio;
 const limit=isWide?944:rot?868:mode===2?512:478;
 const cap=Math.min(limit,Math.max(isWide?478:310,wanted+extra));
 shell.style.maxWidth=Math.floor(cap)+'px';
 const width=Math.max(90,$('frame').clientWidth-6);
 const height=Math.floor(Math.min(usable,width*rows/cols));
 pixelRatio=clamp(height/rows/(width/cols),.45,1);
 board.style.width=width+'px';board.style.height=height+'px';
 step=Math.max(12,Math.round(width/cols*Math.min(devicePixelRatio||1,3)));
 board.width=cols*step;board.height=rows*step;paint()
}
function fresh(l=mode,day='',restoring=false){
 drop();dismiss();mode=l;$('level').value=l;[W,H,N]=levels[l];keyboard=false;
 daily=day;time=0;finished=null;practice=false;eligible=true;
 shell.classList.toggle('expert',mode===2);
 clearTimeout(pendingSave);pref('mode3',l);if(!restoring)pref('game3','');
 padOpen=pref('pad'+l)===null?l===2:pref('pad'+l)==='1';padUI();
 $('dailyBtn').classList.toggle('held',!!daily);
 $('level').setAttribute('aria-label',daily?'每日挑战 · 切换难度':'难度');
 A=Array.from({length:W*H},(_,i)=>i);
 near=A.map(i=>{
  let n=[],x=i%W,y=Math.floor(i/W);
  for(let b=Math.max(0,y-1);b<=Math.min(H-1,y+1);b++)
   for(let a=Math.max(0,x-1);a<=Math.min(W-1,x+1);a++)if(a!==x||b!==y)n.push(b*W+a);
  return n
 });
 O=new Set();F=new Set();M=new Set();Q=new Set();C=[];blast=-1;state='ready';start=sec=0;
 focus=Math.floor((H-1)/2)*W+Math.floor((W-1)/2);lcd('timer',0);brief();resize();
 if(daily){
  const field=window.dailyField(daily);practice=stats.attempt===daily;eligible=!practice&&storageReady();
  if(!practice){stats.firstDaily=null;stats.practiceBest=0;stats.dailyBest=0;stats.today=daily}
  stats.attempt=daily;saveStats();M=new Set(field.mines);focus=field.first;
  C=A.map(j=>M.has(j)?-1:near[j].filter(k=>M.has(k)).length);
  state='playing';start=now();act(field.first,'open');save();
 }else offerTip();
}
function plant(i){
 let deck=A.filter(j=>j!==i&&!near[i].includes(j));
 for(let q=0;q<N;q++){
  let k=q+Math.floor(Math.random()*(deck.length-q));
  [deck[k],deck[q]]=[deck[q],deck[k]];M.add(deck[q])
 }
 C=A.map(j=>M.has(j)?-1:near[j].filter(k=>M.has(k)).length);
 state='playing';start=now()
}
let timerFrozen=false,returnDialog='',previewDay='',renderedDay='';
function tick(){if(state==='playing'&&!timerFrozen){time=Math.max(0,now()-start);sec=Math.floor(time/1000);lcd('timer',sec)}}
setInterval(tick,175);
setInterval(()=>{
 if(!booted||modal!=='records'||renderedDay===dayBJ())return;
 renderedDay=dayBJ();
 if($('publicPanel').hidden)records(sheet);
 else window.rankView(+$('rankType').value,$('period').value)
},1000);
const over=()=>state==='lost'||state==='win';
function brief(note='',ms=0){
 clearTimeout(flashID);flashID=0;let el=$('msg');el.className=over()?'final '+state:'';
 $('pause').disabled=over();$('pause').hidden=over();$('cardBtn').hidden=!over();$('newtext').textContent=over()?(daily?'再练一次':'再来一局'):'新一局';
 $('newgame').classList.toggle('again',over());
 const result=finished?(finished.won?'排雷成功！':'踩雷了 · ')+finished.time+' 秒'+(finished.practice?(finished.record?' · 练习最佳':' · 练习局'):finished.record?' · 新纪录':''):'';
 const hint=daily?(practice?'今日练习':'每日挑战')+' · '+daily.slice(5).replace('-',' 月 ')+' 日 · 40 雷':
  padOpen?'触控板定位 · 也可直接点格子':'轻点翻开 · 长按插旗 · 长按数字清周围';
 $('readout').textContent=over()?result:note||hint;
 if(ms)flashID=setTimeout(()=>brief(),ms)
}
function act(i,kind){
 if(modal||over()||i<0||i>=A.length)return;
 if(expertTimer)hideTip();
 if(kind==='flag'){
  if(O.has(i))return;
  if(F.delete(i)){if(questions)Q.add(i);tone(400,218)}
  else if(Q.delete(i))tone(390,260);
  else{F.add(i);tone(300,690,.056)}
  buzz();brief();paint();queueSave();return
 }
 if(F.has(i))return;
 let todo=[i];
 if(O.has(i)){
  if(!C[i])return;
  let n=near[i].filter(k=>F.has(k)).length;
  if(n!==C[i]){brief('周围已插 '+n+' 面旗，数字是 '+C[i],950);return}
  todo=near[i].slice()
 }else if(kind==='chord')return;
 if(state==='ready')plant(i);
 let orig=O.size;
 while(todo.length){
  let j=todo.pop();if(F.has(j)||O.has(j))continue;
  Q.delete(j);
  if(M.has(j)){tick();state='lost';blast=j;break}
  O.add(j);
  if(!C[j])todo.push(...near[j])
 }
 if(state!=='lost'&&O.size===A.length-N){tick();state='win';F=new Set(M);Q.clear()}
 if(state==='lost'){tone(161,40,.32,0,.14);buzz([25,30,30])}
 else if(state==='win'){[440,550,660,880].forEach((n,i)=>tone(n,n,.2,i*.085,.08));buzz([10,17,10])}
 else if(O.size>orig){tone(430,219,.045);buzz()}
 if(over())finishRound();
 brief();paint();queueSave()
}
function paint(){
 if(!step)return;
 const s=step,edge=Math.max(2,Math.round(s*.115)),line=Math.max(1,Math.round(s*.03));
 const held=press&&press.inside?press:null,aim=held?held.at:focus;
 const p=new Set();
 if(held&&held.kind!=='flag'&&!over()){
  if(O.has(aim)&&C[aim])for(let j of near[aim])p.add(j);
  else if(held.kind==='open')p.add(aim);
 }
 face(over()?state:held?'o':'smile');lcd('mines',N-F.size);
 for(let i of A){
  let x=viewX(i)*s,y=viewY(i)*s;
  const exploded=state==='lost'&&M.has(i)&&!F.has(i),wrong=state==='lost'&&F.has(i)&&!M.has(i);
  const flat=O.has(i)||exploded||wrong||p.has(i)&&!F.has(i);
  if(flat){
   g.fillStyle='#86888a';g.fillRect(x,y,s,s);g.fillStyle=i===blast?'#f04433':'#c5c7c9';g.fillRect(x+line,y+line,s-line,s-line);
   if(O.has(i)&&C[i]>0)digit(C[i],x,y,s)
  }else{
   g.fillStyle='#7d8083';g.fillRect(x,y,s,s);g.fillStyle='#fafbfc';g.beginPath();g.moveTo(x,y);g.lineTo(x+s,y);g.lineTo(x,y+s);g.closePath();g.fill();
   g.fillStyle='#c9cbce';g.fillRect(x+edge,y+edge,s-2*edge,s-2*edge)
  }
  const iw=s*pixelRatio,ix=x+(s-iw)/2;
  if(wrong||exploded){
   icon('mine',g,ix+.02*iw,y+.02*s,s*.96);
   if(wrong){g.lineWidth=s*.11;g.strokeStyle='#ef211a';g.beginPath();g.moveTo(x+.14*s,y+.14*s);g.lineTo(x+.86*s,y+.86*s);g.moveTo(x+.14*s,y+.86*s);g.lineTo(x+.86*s,y+.14*s);g.stroke()}
  }else if(held&&held.at===i&&held.kind==='flag'&&!O.has(i)){
   if(!F.has(i)&&!Q.has(i))icon('flag',g,ix+.04*iw,y+.04*s,.92*s);
   else if(F.has(i)&&questions)digit(9,x,y,s)
  }else if(F.has(i))icon('flag',g,ix+.04*iw,y+.04*s,.92*s);
  else if(Q.has(i))digit(9,x,y,s)
 }
 if(!over()&&(held||keyboard||padOpen)){
  const x=viewX(aim)*s,y=viewY(aim)*s,d=s*.077;
  g.save();g.lineJoin='miter';g.lineCap='butt';
  for(let [width,col] of [[.145,'#182535'],[.069,'#ffdf32']]){
   g.strokeStyle=col;g.lineWidth=Math.max(1,s*width);g.beginPath();
   for(let u of [1,-1])for(let v of [1,-1]){
    let a=x+(u===1?d:s-d),b=y+(v===1?d:s-d);
    g.moveTo(a+u*s*.24,b);g.lineTo(a,b);g.lineTo(a,b+v*s*.24)
   }
   g.stroke()
  }
  g.restore()
 }
}
function drawSoon(){if(trackFrame)return;trackFrame=requestAnimationFrame(()=>{trackFrame=0;paint()})}
function target(i){
 if(over()||i<0||focus===i)return;
 focus=i;if(flashID)brief();drawSoon()
}
function at(e){
 let r=board.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)*cols/r.width),y=Math.floor((e.clientY-r.top)*rows/r.height);
 return x>=0&&x<cols&&y>=0&&y<rows?indexXY(x,y):-1
}
function heldAction(p){
 if(press!==p||!p.inside||p.done||modal||over())return;
 p.done=true;p.inside=false;focus=p.at;
 if(O.has(p.at))act(p.at,'chord');
 else act(p.at,'flag');
 paint()
}
function startTouch(e){
 if(!booted||press||nav||over()||modal||e.button!==0&&e.button!==2||e.isPrimary===false)return;
 const i=at(e);if(i<0)return;
 e.preventDefault();audioStart();board.setPointerCapture(e.pointerId);
 keyboard=false;
 const mobile=e.pointerType!=='mouse';
 const p=press={id:e.pointerId,at:i,x:e.clientX,y:e.clientY,mobile,kind:e.button===2||mobile&&F.has(i)?'flag':'open',inside:true,stamp:now(),eventStamp:e.timeStamp};
 if(mobile)p.timer=setTimeout(()=>heldAction(p),hold);
 if(flashID)brief();paint()
}
function gesture(e){
 const p=press;if(!p||p.id!==e.pointerId||p.done)return;
 const was=p.inside;
 if(!p.mobile)p.inside=at(e)===p.at;
 else{
  const dist=Math.hypot(e.clientX-p.x,e.clientY-p.y),cell=at(e);
  // 跨格时只容忍细微的指尖抖动。取消后滑回起点也不再触发。
  if(cell<0||dist>10||(cell!==p.at&&dist>3)){
   clearTimeout(p.timer);p.inside=false
  }
 }
 if(was!==p.inside)paint()
}
function release(e){
 const p=press;if(!p||p.id!==e.pointerId)return;
 e.preventDefault();gesture(e);clearTimeout(p.timer);
 const delta=e.timeStamp-p.eventStamp;
 if(p.mobile&&(Number.isFinite(delta)&&delta>=0?delta:now()-p.stamp)>=hold)heldAction(p);
 press=null;
 if(!p.done&&p.inside){
  focus=p.at;
  if(p.mobile&&O.has(p.at)){
   if(C[p.at])brief('长按数字 '+C[p.at]+'，旗数相符即可清周围',1100)
  }else act(p.at,p.kind);
 }
 paint()
}
function cancel(e){if(press&&e.pointerId===press.id)drop()}
board.addEventListener('pointerdown',startTouch);board.addEventListener('pointermove',gesture);board.addEventListener('pointerup',release);
board.addEventListener('pointercancel',cancel);board.addEventListener('lostpointercapture',cancel);
function inside(b,e){let r=b.getBoundingClientRect();return e.clientX>=r.left-4&&e.clientX<=r.right+4&&e.clientY>=r.top-4&&e.clientY<=r.bottom+4}
function drop(){
 if(press)clearTimeout(press.timer);nav=null;press=null;pad.classList.remove('touched');$('paddot').hidden=true;
 for(let b of [$('open'),$('flag')])b.classList.remove('held');
 if(A)drawSoon()
}
function keyDown(el,id,kind){
 if(!padOpen||over()||modal||(press&&!press.ids))return;
 audioStart();
 if(!press){press={at:focus,kind,inside:true,ids:new Map(),used:false,invalid:false}}
 else if(press.kind!==kind&&!press.used)press.kind='chord';
 press.ids.set(id,{el,inside:true});if(el)el.classList.add('held');paint()
}
function keyMove(id,value){
 if(!press||!press.ids||!press.ids.has(id))return;
 let k=press.ids.get(id);if(k.inside===value)return;k.inside=value;
 if(k.el)k.el.classList.toggle('held',value);
 press.inside=[...press.ids.values()].every(a=>a.inside)&&!press.used&&!press.invalid;paint()
}
function keyUp(id,cancel=false){
 let p=press;if(!p||!p.ids||!p.ids.has(id))return;
 let info=p.ids.get(id);if(info.el)info.el.classList.remove('held');
 if(cancel)p.invalid=true;
 let doIt=!p.invalid&&p.inside&&!p.used;
 p.ids.delete(id);p.inside=false;p.used=true;
 if(!p.ids.size)press=null;
 if(doIt)act(p.at,p.kind);
 paint()
}
for(let kind of ['open','flag']){
 const el=$(kind);
 el.addEventListener('pointerdown',e=>{
  if(e.button!==0||over())return;e.preventDefault();el.setPointerCapture(e.pointerId);keyDown(el,e.pointerId,kind)
 });
 el.addEventListener('pointermove',e=>keyMove(e.pointerId,inside(el,e)));
 el.addEventListener('pointerup',e=>{keyMove(e.pointerId,inside(el,e));keyUp(e.pointerId)});
 el.addEventListener('lostpointercapture',e=>keyUp(e.pointerId,true));el.addEventListener('pointercancel',e=>keyUp(e.pointerId,true));
 el.addEventListener('click',e=>{if(padOpen&&e.detail===0&&!press&&e.pointerType!=='touch'){audioStart();act(focus,kind)}})
}
function paintDot(e){
 let r=pad.getBoundingClientRect(),a=$('paddot');a.hidden=false;a.style.left=(e.clientX-r.left)+'px';a.style.top=(e.clientY-r.top)+'px';
}
pad.addEventListener('pointerdown',e=>{
 if(!padOpen||modal||over()||nav||e.button!==0||(press&&!press.ids))return;e.preventDefault();hideTip();audioStart();pad.setPointerCapture(e.pointerId);
 nav={source:'pad',id:e.pointerId,lastX:e.clientX,lastY:e.clientY,stamp:e.timeStamp,x:0,y:0};pad.classList.add('touched');paintDot(e)
});
function glide(e){
 if(!nav||nav.source!=='pad'||nav.id!==e.pointerId)return;
 const dx=e.clientX-nav.lastX,dy=e.clientY-nav.lastY,ms=Math.max(7,e.timeStamp-nav.stamp);
 if(!dx&&!dy)return;
 const v=Math.hypot(dx,dy)/ms,mag=1+clamp((v-.28)*.7,0,1.1);
 const factor=mag*[.71,1,1.42][speed]/[22,16.5,14][mode];
 nav.lastX=e.clientX;nav.lastY=e.clientY;nav.stamp=e.timeStamp;
 nav.x+=dx*factor;nav.y+=dy*factor;
 let a=viewX(focus),b=viewY(focus);
 function inc(f){return Math.abs(f)<.62?0:Math.sign(f)*Math.floor(Math.abs(f)+.38)}
 const u=inc(nav.x),w=inc(nav.y);
 a=clamp(a+u,0,cols-1);b=clamp(b+w,0,rows-1);nav.x-=u;nav.y-=w;
 if((a===0&&nav.x<0)||(a===cols-1&&nav.x>0))nav.x=0;
 if((b===0&&nav.y<0)||(b===rows-1&&nav.y>0))nav.y=0;
 target(indexXY(a,b));paintDot(e)
}
pad.addEventListener('pointermove',glide);
function navEnd(e){if(nav&&nav.id===e.pointerId){nav=null;pad.classList.remove('touched');$('paddot').hidden=true}}
pad.addEventListener('pointerup',e=>{glide(e);navEnd(e)});
pad.addEventListener('lostpointercapture',navEnd);pad.addEventListener('pointercancel',navEnd);
shell.addEventListener('contextmenu',e=>e.preventDefault());
shell.addEventListener('dragstart',e=>e.preventDefault());
function selectOptions(){
 $('ques').checked=questions;
 $('holdDelay').value=String(hold);$('swap').checked=swapped;$('speed').value=String(speed);
 $('soundName').textContent=sound?'音效开':'音效关';
 $('sound').querySelector('use').setAttribute('href',sound?'#volume':'#mute');$('sound').setAttribute('aria-pressed',sound)
}
function hasProgress(){return state==='playing'||state==='ready'&&(F.size||Q.size)}
let pendingSave;
function save(){
 clearTimeout(pendingSave);
 if(!hasProgress()){pref('game3','');return}
 pref('game3',JSON.stringify({mode,daily,practice,focus,o:[...O],m:[...M],f:[...F],q:[...Q],elapsed:state==='playing'?(timerFrozen?pausedAt:now())-start:0}))
}
function queueSave(){clearTimeout(pendingSave);if(over())save();else pendingSave=setTimeout(save,160)}
function restore(a){
 if(!a||a.mode!==mode||!Number.isFinite(a.elapsed)||a.elapsed<0)return;
 const bags=[a.o,a.f,a.q,a.m];
 if(bags.some(v=>!Array.isArray(v)||v.length>A.length||v.length!==new Set(v).size||
  v.some(i=>!Number.isInteger(i)||i<0||i>=A.length)))return;
 const occupied=new Set([...a.o,...a.f,...a.q]);
 if(occupied.size!==a.o.length+a.f.length+a.q.length||a.o.length>=A.length-N)return;
 const mines=new Set(a.m);
 if((mines.size!==0&&mines.size!==N)||!!a.o.length!==!!mines.size||a.o.some(i=>mines.has(i)))return;
 if(a.daily){
  if(!isDay(a.daily)||mode!==1||!a.o.length)return;
  const field=window.dailyField(a.daily);
  if(field.mines.some(i=>!mines.has(i))||!a.o.includes(field.first))return;
 }
 M=mines;O=new Set(a.o);F=new Set(a.f);Q=new Set(questions?a.q:[]);
 daily=a.daily||'';practice=!!(daily&&a.practice);
 if(Number.isInteger(a.focus)&&a.focus>=0&&a.focus<A.length)focus=a.focus;
 $('dailyBtn').classList.toggle('held',!!daily);
 $('level').setAttribute('aria-label',daily?'每日挑战 · 切换难度':'难度');
 if(M.size){
  eligible=false;
  C=A.map(j=>M.has(j)?-1:near[j].filter(k=>M.has(k)).length);state='playing';start=now()-a.elapsed
 }
 if(hasProgress()){paint();show('resume')}
}
function isDay(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)}
function blankStats(){
 return {attempt:'',today:'',dailyBest:0,chain:0,peak:0,
  tiers:[0,1,2,3].map(()=>({wins:0,played:0,best:0,streak:0,peak:0,history:[]}))}
}
function cleanStats(source){
 const out=blankStats(),count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
 const timeValue=n=>Number.isFinite(n)&&n>0?n:0;
 if(!source||!Array.isArray(source.tiers))return out;
 for(const key of ['attempt','today'])if(isDay(source[key]))out[key]=source[key];
 for(const key of ['dailyBest','practiceBest'])out[key]=timeValue(source[key]);
 out.chain=count(source.chain);out.peak=Math.max(out.chain,count(source.peak));
 function valid(r,i){
  return !!r&&r.index===i&&isDay(r.date)&&typeof r.time==='string'&&/^\d+\.\d{2}$/.test(r.time)&&
   timeValue(+r.time)>0&&typeof r.won==='boolean'&&r.daily===(i===3)
 }
 for(let i=0;i<4;i++){
  const old=source.tiers[i],t=out.tiers[i];if(!old)continue;
  t.played=count(old.played);t.wins=Math.min(t.played,count(old.wins));t.best=timeValue(old.best);
  t.streak=Math.min(t.wins,count(old.streak));t.peak=Math.min(t.wins,Math.max(t.streak,count(old.peak)));
  if(Array.isArray(old.history))t.history=old.history.filter(r=>valid(r,i)).slice(0,5)
 }
 const first=source.firstDaily;
 if(valid(first,3)&&!first.practice&&first.date===out.attempt){
  out.firstDaily=first;
  if(first.status==='正在提交…')first.status='提交结果待确认，请查看排行榜。'
 }else{
  // 旧版没有独立的提交回执，保留成绩，但不重新提交可能已经上传的首局。
  const old=out.tiers[3].history.find(r=>!r.practice&&r.date===out.attempt);
  if(old)out.firstDaily=Object.assign({},old,{eligible:false})
 }
 return out
}
function dailyResults(day){
 const r=stats.firstDaily;
 const official=r&&r.date===day?'首局'+(r.won?'通关 '+r.time+' 秒。':'触雷。'):
  daily===day&&state==='playing'&&!practice?'首局进行中。':'今天已挑战过。';
 return official+(stats.today===day&&stats.practiceBest?'练习最快 '+stats.practiceBest.toFixed(2)+' 秒。':'')
}
function saveStats(){pref('scores3',JSON.stringify(stats))}
function seconds(ms){return Math.max(.01,Math.round(ms/10)/100).toFixed(2)}
function disqualify(){
 if(state!=='playing')return;
 eligible=false;
 if(!daily&&stats.chain){stats.chain=0;saveStats()}
}
function abandon(){
 if(state!=='playing')return;
 disqualify();
 const t=stats.tiers[daily?3:mode];
 if(!practice){t.streak=0;t.played++;saveStats()}
}
function finishRound(){
 const won=state==='win',day=dayBJ(),index=daily?3:mode,t=stats.tiers[index];
 const elapsed=seconds(time);
 const counting=!practice;
 if(daily&&stats.today!==daily){stats.today=daily;stats.dailyBest=0;stats.practiceBest=0}
 const previous=practice?stats.practiceBest:t.best;
 const record=won&&(!previous||+elapsed<previous);
 if(won&&daily&&(!stats.dailyBest||+elapsed<stats.dailyBest))stats.dailyBest=+elapsed;
 if(practice&&record)stats.practiceBest=+elapsed;
 if(counting){
  t.played++;
  if(won){
   t.wins++;t.streak++;t.peak=Math.max(t.peak,t.streak);
   if(!t.best||+elapsed<t.best)t.best=+elapsed
  }else t.streak=0;
 }
 if(!daily){
  stats.chain=eligible&&won&&storageReady()?stats.chain+1:0;
  stats.peak=Math.max(stats.peak,stats.chain)
 }
 const personal=practice?stats.practiceBest:t.best;
 finished={
  won,time:elapsed,level:practice?'中级练习':levels[mode][3],daily:!!daily,date:daily||day,
  streak:t.streak,best:personal?personal.toFixed(2):'—',cols:W,rows:H,mines:N,cleared:O.size,rank:'',
  index,record,practice,chain:stats.chain,eligible:won&&eligible&&(!daily||daily===day)&&+elapsed<=1000000
 };
 if(daily&&!practice)stats.firstDaily=finished;
 t.history.unshift(finished);t.history.length=Math.min(5,t.history.length);
 saveStats()
}
function updateWarning(){
 if(booted&&state==='playing'&&daily&&!storageReady())eligible=false;
 const w=window.Bridge.storageWarning();$('warning').hidden=!w;$('warning').textContent=w
}
function canRank(){return window.Bridge.canRank()}
function candidate(){
 if(sheet===3&&stats.firstDaily&&stats.firstDaily.date===dayBJ())return stats.firstDaily;
 return finished&&finished.index===sheet?finished:null
}
function showSubmission(){
 const r=candidate(),button=$('submitScore'),hint=$('submitHint');
 hint.hidden=!(canRank()&&r&&r.won);button.hidden=true;
 if(hint.hidden)return;
 const expired=r.daily&&r.date!==dayBJ();
 const allowed=r.eligible&&!expired&&!r.practice;
 const which=r.daily?'首局 '+r.time+' 秒':'本局 '+r.time+' 秒';
 button.textContent=r.daily?'提交今日首局成绩':r.onlyChain?'重新提交连胜':'提交本局成绩';
 hint.textContent=expired?'本期挑战已结束，不能再提交。':r.status||(allowed?
  (which+(r.daily?'。':'，连胜 '+r.chain+' 局。')+'公开榜会显示小红书昵称。'):
  (r.practice?'练习局只计个人成绩。':'本局只保留个人成绩。'));
 button.hidden=!allowed||!!r.status&&!r.retry
}
async function sendScore(){
 const r=candidate();
 if(!r||!r.eligible||r.practice||r.status&&!r.retry||!canRank()||r.daily&&r.date!==dayBJ()){
  showSubmission();return
 }
 r.retry=false;r.status='正在提交…';showSubmission();
 if(r.daily)saveStats();
 try{
  if((r.daily||r.chain>0)&&window.Bridge.confirmStorage&&!await window.Bridge.confirmStorage()){
   r.status='存档还没保存成功，请稍后重试。';r.retry=true;return
  }
  if(r.daily&&r.date!==dayBJ()){r.status='当日挑战已结束。';return}
  if(!r.onlyChain)await window.Bridge.submit(r.index+1,-Number(r.time));
  if(!r.daily&&r.chain>0&&canRank()){
   r.onlyChain=true;
   await window.Bridge.submit(5,r.chain);
   r.status='用时和连胜已提交。';r.onlyChain=false
  }else r.status=r.daily?'今日首局已提交。':'用时已提交。'
 }catch(err){
  const code=err&&err.errCode;
  r.retry=code===2009||code===2008;
  r.status=(r.onlyChain?'用时已提交。连胜':'')+(r.retry?'暂时无法提交，请稍后重试。':'提交结果待确认，请查看排行榜。')
 }finally{
  saveStats();
  if(modal==='records')showSubmission()
 }
}
$('submitScore').addEventListener('click',sendScore);
function records(index){
 sheet=index;renderedDay=dayBJ();
 if(!canRank()&&window.Bridge.retryRank)window.Bridge.retryRank();
 $('sections').hidden=!canRank();$('personalPanel').hidden=false;$('publicPanel').hidden=true;
 $('public').classList.remove('held');$('personal').classList.add('held');
 for(let i=0;i<4;i++)$('tier'+i).classList.toggle('held',i===index);
 const t=stats.tiers[index],dailyMode=index===3;
 const data=[[dailyMode?'首局最快通关':'最快通关',t.best?t.best.toFixed(2)+' 秒':'—'],['通关率',t.played?Math.round(t.wins/t.played*100)+'%':'—'],['通关 / 开局',t.wins+' / '+t.played],['最高连胜',t.peak+' 局']];
 $('metrics').textContent='';
 for(const [label,value] of data){
  const item=document.createElement('div');item.textContent=label;
  const val=document.createElement('strong');val.textContent=value;item.appendChild(val);$('metrics').appendChild(item);
 }
 const history=$('history');history.textContent=t.history.length?'最近战绩':'完成第一局，成绩会记在这里。';
 for(const r of t.history){
  const line=document.createElement('div');line.className='row';
  for(const value of [r.date.slice(5),r.practice?'练习'+(r.won?'通关':'触雷'):r.won?'通关':'触雷',r.time+' 秒']){
   const col=document.createElement('span');col.textContent=value;if(r.won)col.className='success';line.appendChild(col)
  }
  history.appendChild(line)
 }
 $('localNote').textContent=dailyMode?(stats.attempt===dayBJ()?dailyResults(dayBJ()):'')+'只统计首局。练习不影响连胜。':'本档战绩保存在当前设备。开局后重开计为未通关。';
 if(!dailyMode&&canRank())$('localNote').textContent+=' 经典连胜合并三档计算，暂停、重开或触雷时中断。';
 $('lastCard').hidden=!t.history.length;showSubmission()
}
$('personal').addEventListener('click',()=>records(sheet));
$('public').addEventListener('click',()=>{
 if(!canRank())return;
 $('personalPanel').hidden=true;$('personal').classList.remove('held');$('public').classList.add('held');
 window.rankView(sheet+1,sheet===3?'day':'all')
});
window.addEventListener('bridge-rank',()=>{
 if(modal==='records'){
  $('sections').hidden=!canRank();if(!canRank())records(sheet);else showSubmission()
 }
});
window.addEventListener('bridge-storage',updateWarning);
for(let i=0;i<4;i++)$('tier'+i).addEventListener('click',()=>records(i));
let backToRecords=false,png='';
function showCard(result){
 if(!result)return;
 backToRecords=modal==='records';
 show('card');$('cardImage').hidden=true;
 try{
  png=window.makeCard(result);$('cardImage').src=png;$('cardImage').hidden=false;
  $('saveImage').hidden=!window.Bridge.canSave();$('shareImage').hidden=!window.Bridge.canShare();
  $('scoreHint').textContent=$('saveImage').hidden&&$('shareImage').hidden?'可截图保留这局战绩。':'';
 }catch(err){$('scoreHint').textContent='图片暂时无法生成，可在战绩中查看本局用时。';$('saveImage').hidden=$('shareImage').hidden=true}
}
async function sendCard(share){
 const method=share?'share':'save';
 $('shareImage').disabled=$('saveImage').disabled=true;
 try{
  await window.Bridge[method](png);
  $('scoreHint').textContent=share?'':'已请求保存，请在相册或下载列表中查看。'
 }catch(e){
  const code=e&&e.errCode;
  $('scoreHint').textContent=e&&e.name==='AbortError'?'':share&&code===15502?'无法打开分享面板，请在全屏模式重试或保存图片。':
   share&&code===15503?'分享次数受限，请稍后再试或保存图片。':'操作未完成，可以截图保存。'
 }
 finally{$('shareImage').disabled=$('saveImage').disabled=false}
}
$('saveImage').addEventListener('click',()=>sendCard(false));$('shareImage').addEventListener('click',()=>sendCard(true));
$('cardBtn').addEventListener('click',()=>showCard(finished));$('lastCard').addEventListener('click',()=>showCard(stats.tiers[sheet].history[0]));
function dismiss(){
 if(modal&&state==='playing'&&timerFrozen)start+=now()-pausedAt;
 timerFrozen=false;returnDialog='';
 modal='';proposed=null;$('shade').hidden=true;
 shell.classList.remove('masked');shell.inert=false;
 png=''
}
function resume(){
 if(modal==='guide'){show('welcome');return}
 if(modal==='welcome'){leaveIntro();return}
 if(modal==='ask'&&returnDialog){const original=returnDialog;returnDialog='';show(original);return}
 if(modal==='card'&&backToRecords){show('records',sheet);return}
 dismiss();brief();paint();tick()
}
function show(type,next=mode){
 drop();hideTip();
 tick();
 returnDialog=type==='ask'&&(modal==='pause'||modal==='resume')?modal:'';
 if(type==='pause'||type==='resume'){freeze();save()}
 modal=type;proposed=next;
 const change=next!==mode||!!daily,asks=type==='ask',settings=type==='settings',rec=type==='records',card=type==='card',challenge=type==='daily';
 const name=daily?(practice?'今日练习':'每日挑战'):levels[mode][3];
 const detail=name+' · '+cols+' × '+rows+' · '+N+' 颗雷';
 const welcome=type==='welcome',guide=type==='guide',intro=welcome||guide;
 $('shade').hidden=false;shell.inert=true;shell.classList.toggle('masked',!over()&&(!intro||hasProgress()));
 $('box').classList.toggle('intro',intro);$('box').classList.toggle('welcome',welcome);$('box').classList.toggle('guide',guide);
 $('introFace').hidden=!intro;$('welcome').hidden=!welcome;$('guide').hidden=!guide;
 if(intro)introTiles();
 $('settings').hidden=!settings;$('recordsView').hidden=!rec;$('cardView').hidden=!card;
 $('rule').hidden=!canRank();$('size').textContent=detail;
 let title='已暂停',text='',back='继续游戏',ok='新一局';
 if(welcome){
  title=introFromSettings?'玩法说明':'欢迎来到扫雷';ok='';
  back=introFromSettings?'返回设置':'我知道了，开始游戏';
  $('removeText').textContent=questions?'换成问号标记':'拔掉旗子'
 }else if(guide){
  title='三步学会扫雷';back='返回说明';ok=introFromSettings?'返回设置':'开始游戏'
 }else if(settings||rec||card){
  title=settings?'操作设置':rec?'战绩':'战绩卡';
  back=card&&backToRecords?'返回战绩':state==='playing'?'继续游戏':'关闭';ok='';
  if(rec)records(next);
  if(card&&finished&&finished.eligible&&canRank()&&!backToRecords)ok='查看战绩';
 }else if(challenge){
  const today=dayBJ(),again=stats.attempt===today;
  previewDay=today;title='每日挑战 · '+today.slice(5).replace('-',' 月 ')+' 日';
  text='<p>中级 · 16 × 16 格 · 40 颗雷</p><p>今天大家玩同一张棋盘，自动翻开同一起点。开始后立即计时，北京时间零点换新。</p>';
  if(again)text+='<p>'+dailyResults(today)+'可以再练习，练习局不影响首局成绩。</p>';
  else text+='<p>只统计第一次挑战。'+(canRank()?'中途暂停或退出将失去上榜资格。':'')+'</p>';
  if(hasProgress())text+='<p><b>开始后会结束当前这局。</b></p>';
  ok=again?'开始练习':'开始挑战';back='取消'
 }else if(asks){
  title=change?'切换到'+levels[next][3]+'？':'重新开一局？';
  text='<p>本局进度将丢失。'+(change?'新棋盘为 '+levels[next][0]+' × '+levels[next][1]+' 格，共 '+levels[next][2]+' 颗雷。':'')+'</p>';
  back='取消';ok=change?'确认切换':'确认重开'
 }else{
  if(type==='resume')title='要继续上一局吗？';
  text='<p>'+detail+'</p><p>已用 '+sec+' 秒，已翻开 '+O.size+' 格。</p>';
  if(canRank()&&state==='playing')text+='<p class="small">本局继续记录个人战绩，暂停或续玩后无法提交公开榜。</p>'
 }
 $('titleText').textContent=title;$('message').innerHTML=text;
 $('continue').textContent=back;$('accept').hidden=!ok;$('accept').textContent=ok;
 $('accept').classList.toggle('danger',asks);updateWarning();
 $('continue').focus({preventScroll:true});$('box').scrollTop=0
}
function requestRound(n){
 if(hasProgress())show('ask',n);
 else fresh(n)
}
$('continue').addEventListener('click',resume);
$('accept').addEventListener('click',()=>{
 if(modal==='guide'){leaveIntro();return}
 if(modal==='ask'){abandon();fresh(proposed)}
 else if(modal==='daily'){
  const today=dayBJ();
  if(previewDay!==today){show('daily');$('titleText').textContent='已换新题，请重新确认';return}
  abandon();fresh(1,today)
 }
 else if(modal==='card')show('records',finished.index);
 else requestRound(mode)
});
$('pause').addEventListener('click',()=>show('pause'));
$('reset').addEventListener('click',()=>requestRound(mode));
$('newgame').addEventListener('click',()=>{
 if(over()&&daily){if(daily===dayBJ())fresh(1,daily);else show('daily')}
 else requestRound(mode)
});
$('dailyBtn').addEventListener('click',()=>show('daily'));
$('records').addEventListener('click',()=>show('records',daily?3:mode));
$('level').addEventListener('change',e=>{let n=+e.target.value;e.target.value=mode;e.target.blur();if(n!==mode||daily)requestRound(n)});
$('ques').addEventListener('change',e=>{questions=e.target.checked;pref('q',+questions);if(!questions)Q.clear();paint();save()});
$('holdDelay').addEventListener('change',e=>{hold=+e.target.value;pref('hold',hold)});
$('swap').addEventListener('change',e=>{swapped=e.target.checked;pref('swap',+swapped);padUI()});
$('speed').addEventListener('change',e=>{speed=+e.target.value;pref('speed',speed)});
$('settingsBtn').addEventListener('click',()=>show('settings'));
$('sound').addEventListener('click',()=>{sound=!sound;pref('sound',+sound);selectOptions();audioStart();tone(530,740);$('sound').blur()});
window.addEventListener('keydown',e=>{
 if(!booted||e.altKey||e.ctrlKey||e.metaKey||e.target&&e.target.tagName==='SELECT')return;
 if(modal){
  if(e.code==='Escape'||e.code==='KeyP'&&!e.repeat){e.preventDefault();resume()}
  return
 }
 if(e.code==='Escape'){drop();return}
 if(e.code==='KeyP'&&!e.repeat&&!over()){e.preventDefault();show('pause');return}
 if(e.code==='KeyR'&&!e.repeat){requestRound(mode);return}
 const directions={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
 if(directions[e.code]){
  keyboard=true;e.preventDefault();let [x,y]=directions[e.code];
  target(indexXY(clamp(viewX(focus)+x,0,cols-1),clamp(viewY(focus)+y,0,rows-1)));drawSoon()
 }
 if(e.code==='Space'||e.code==='KeyF'){
  if(e.code==='Space'&&e.target&&e.target.tagName==='BUTTON')return;
  e.preventDefault();if(!e.repeat){keyboard=true;audioStart();act(focus,e.code==='Space'?'open':'flag');drawSoon()}
 }
});
function freeze(){
 if(!timerFrozen){tick();pausedAt=now();timerFrozen=true}disqualify()
}
function autoPause(){drop();if(booted&&hasProgress()){if(!modal)show('pause');else{freeze();save()}}}
window.addEventListener('blur',drop);
document.addEventListener('visibilitychange',()=>{if(document.hidden)autoPause();else offerTip()});
window.addEventListener('pagehide',autoPause);
window.addEventListener('resize',()=>{if(booted){drop();resize()}});
if(window.visualViewport)window.visualViewport.addEventListener('resize',()=>{if(booted){drop();resize()}});
if(window.MutationObserver)new MutationObserver(()=>{if(booted){drop();resize()}}).observe(document.documentElement,{attributes:true,attributeFilter:['style']});
function initGame(){
 sound=pref('sound')!=='0';questions=pref('q')==='1';
 swapped=pref('swap')==='1';
 speed=['0','1','2'].includes(pref('speed'))?+pref('speed'):1;
 hold=[180,260,400].includes(+pref('hold'))?+pref('hold'):260;
 stats=cleanStats(getData('scores3',null));
 let cached=getData('game3',null),last=pref('mode3');
 if(last===null){
  const old=getData('game2',null),map={0:0,3:1,4:2};
  last=map[pref('mode2')];
  if(old&&map[old.mode]!==undefined){old.mode=map[old.mode];last=old.mode;cached=old}
 }
 selectOptions();fresh(levels[+last]?+last:0,'',!!cached);
 if(cached)restore(cached);
 booted=true;shell.classList.remove('loading');
 if(hasProgress()){
  if(pref('welcomeSeen')!=='1')pref('welcomeSeen',1);
  if(document.hidden)autoPause()
 }else if(pref('welcomeSeen')!=='1')show('welcome');
 else offerTip()
}
const loading=window.Bridge.init();
if(loading&&typeof loading.then==='function')loading.then(initGame,initGame);
else initGame();
