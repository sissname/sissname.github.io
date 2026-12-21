(function(){
'use strict';
const $=id=>document.getElementById(id), board=$('play'), ctx=board.getContext('2d'),host=window.PeelHost, audio=window.PeelSound;
const min=Math.min,max=Math.max,cl=(v,a,b)=>min(b,max(a,v)),now=()=>performance.now(),pad=i=>String(i).padStart(2,'0');
const lin=(a,b,u)=>a+(b-a)*u, ease=x=>1-Math.pow(1-cl(x,0,1),3),pi=Math.PI;
const day=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
const serial=d=>Math.floor(Date.parse(d+'T00:00:00Z')/86400000);
const reduced=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches);
const W=360,H=462, ink='#28231d',white='#fffdf3';
let db,game,mode='story',tapes=[],modal='',onClose=null,held=null,hover=null,flash=null,hint=null,fly=[],bits=[],timer=0;
let frameID=0,toastJob,msgJob,scale=2,stamp=null,ready=false,revealAt=0,nextPage=0,introAt=0,cache=null,storageWarn=false;
const num=(x,d=0)=>Number.isFinite(x)&&x>=0?x:d;
const list=(v,n)=>Array.isArray(v)?v.filter((x,i)=>Number.isInteger(x)&&x>=0&&x<n&&v.indexOf(x)===i):[];
function recover(){
 let v={};try{v=JSON.parse(host.read())||{}}catch(e){}
 db={story:v.story||null,daily:v.daily||null,rush:v.rush||null,mode:v.mode,won:list(v.won,30),patterns:list(v.patterns,12),
  muted:!!v.muted,quiet:!!v.quiet,unread:!!v.unread,high:num(v.high),times:Array.isArray(v.times)?v.times.slice(0,30).map(t=>num(t)):[],dailyWon:v.dailyWon||'',dailyBest:num(v.dailyBest)};
}
function save(){if(!ready)return;db[mode]=game;db.mode=mode;host.write(JSON.stringify(db))}
function blink(s,d=1800){clearTimeout(toastJob);$('toast').textContent=s;$('toast').hidden=false;toastJob=setTimeout(()=>{$('toast').hidden=true},d)}
function warn(){if(ready&&!host.persistent()&&!storageWarn){storageWarn=true;blink('暂时无法保存，进度仅本次有效',2800)}}
function vibrate(){if(!db.quiet)host.buzz()}
function btnSound(){audio.wake();audio.click()}
function syncSound(){$('sound').innerHTML=icon(db.muted?'muteI':'loud');$('sound').setAttribute('aria-label',db.muted?'开启音效':'关闭音效');audio.enable(!db.muted)}
function icon(name){return '<svg aria-hidden="true"><use href="#'+name+'"/></svg>'}
function elapsed(){return game.ms+(stamp===null?0:max(0,now()-stamp))}
function freeze(){if(stamp!==null){game.ms=elapsed();stamp=null}}
function runClock(){if(!modal&&!document.hidden&&!game.won&&stamp===null&&(game.started||mode==='rush'))stamp=now()}
function toastLine(s,ms=1550){
 clearTimeout(msgJob);$('msg').textContent=s;$('note').classList.add('warn');msgJob=setTimeout(notice,ms)
}
function notice(){
 clearTimeout(msgJob);$('note').classList.remove('warn');
 $('msg').textContent=game.won?(mode==='rush'?'本机最佳 · '+db.high+' 条':mode==='daily'?'本次每日题最佳 · '+seconds(db.dailyBest):game.id>=30?'随心撕 · 每张换个新排法':'收藏册里可以重看贴纸'):(mode==='rush'?'已撕 '+game.score+' 条 · 60 秒内尽量多撕':mode==='daily'?game.day.replace(/-/g,'.')+' · 每天同一张新题':!game.id&&!game.gone.length?'从最上面那条开始，顺着胶带撕':game.gone.length?'还剩 '+(tapes.length-game.gone.length)+' 条，先撕没被压住的':'按住任意一端，顺着胶带撕')
}
function tick(){
 if(!ready||mode!=='rush'||game.won||modal)return;
 let rem=max(0,60000-elapsed()),txt=Math.ceil(rem/1000)+'s';
 if($('meter').textContent!==txt)$('meter').textContent=txt;
 $('meter').classList.toggle('hurry',rem<10001);
 if(!rem)endRush()
}
function hud(){
 let title=mode==='rush'?'极速挑战':mode==='daily'?'每日一撕':game.id<30?'第 '+pad(game.id+1)+' 关':'随心撕 '+(game.id-29);
 $('lv').textContent=title;$('level').setAttribute('aria-label',title+'，选择关卡');
 $('dots').innerHTML=tapes.map((t,i)=>'<i'+(i<game.gone.length?' class="fill"':'')+'></i>').join('');
 $('meter').textContent=mode==='rush'?max(0,Math.ceil((60000-elapsed())/1000))+'s':game.gone.length+'/'+tapes.length;
 $('meter').classList.remove('hurry');$('hint').disabled=!!game.won||!!nextPage;
 $('new').hidden=!db.unread;$('daily').classList.toggle('now',mode==='daily');$('speed').classList.toggle('now',mode==='rush');
 notice()
}
function layout(){
 let st=$('stage'),css=getComputedStyle(document.body);
 const px=k=>parseFloat(css[k])||0;
 const w=innerWidth-px('paddingLeft')-px('paddingRight'),h=innerHeight-px('paddingTop')-px('paddingBottom');
 const wide=innerWidth>innerHeight&&innerHeight<=560;
 const small=h<732||w<361, tiny=h<621||w<301||wide;
 st.classList.toggle('small',small||tiny);st.classList.toggle('tiny',tiny);
 const budget=tiny?201:small?231:288;
 let width=min(w-(w<370?20:27),548),heightSpace=h-budget;
 if(!wide){width=min(width,max(min(313,width),heightSpace*360/462))}
 else{width=min(w-245,(h-91)*360/462)}
 let wh=max(130,Math.floor(width)),fieldH=wide?min(wh*462/360,h-77):min(wh*462/360,max(184,heightSpace));
 st.style.width=(wide?wh+218:wh)+'px';
 $('field').style.paddingBottom='0px';$('field').style.height=Math.floor(fieldH)+'px';
 let ratio=cl(window.devicePixelRatio||1,1.6,3);scale=cl(Math.max(wh/360,fieldH/462)*ratio,1.5,3.5);
 board.width=Math.round(W*scale);board.height=Math.round(H*scale);
 if(held)cancelHold();draw()
}
function data(m,id){
 let today=day();
 if(m==='daily')id=(serial(today)*7+13)%30;
 return {id:id,day:today,seed:m==='daily'?serial(today)+177:m==='rush'?Math.floor(Math.random()*999999)+1:id>=30?id*157:0,
  ms:0,started:false,gone:[],won:false,score:0,errors:0,hints:0,pages:0}
}
function valid(s,m){
 return s&&Number.isInteger(s.id)&&s.id>=0&&s.id<1000000&&Number.isInteger(s.seed)&&
  Array.isArray(s.gone)&&Number.isFinite(s.ms)&&s.ms>=0&&Number.isFinite(s.score)&&Number.isInteger(s.pages)&&
  typeof s.day==='string'&&(m!=='daily'||s.day===day())
}
function buildStack(){
 const id=mode==='rush'?(game.pages*3+game.seed)%10:game.id%30;
 tapes=Levels.get(id,game.seed+game.pages*37);
 let gone=list(game.gone,tapes.length);game.gone=[];
 tapes.forEach((t,i)=>{let L=Math.hypot(t.x2-t.x1,t.y2-t.y1);Object.assign(t,{i:i,L:L,ux:(t.x2-t.x1)/L,uy:(t.y2-t.y1)/L,off:false})});
 gone.forEach(i=>{if(!stopAt(tapes[i],false).t){tapes[i].off=true;game.gone.push(i)}});
 if(mode!=='rush')game.won=game.gone.length===tapes.length;
 if(mode==='rush'&&!game.won&&game.gone.length===tapes.length){game.pages++;game.gone=[];buildStack();return}
 cache=null
}
function begin(m,id,restore=false){
 freeze();cancelHold();modal='';onClose=null;$('overlay').hidden=true;$('stage').inert=false;
 if(ready&&game)save();
 mode=m;game=restore&&valid(db[m],m)?db[m]:data(m,id);
 db[mode]=game;ready=true;
 hover=flash=hint=null;fly=[];bits=[];nextPage=0;introAt=now();revealAt=0;$('reward').hidden=true;
 buildStack();hud();runClock();if(game.won)displayReward();save();draw();tick()
}
function stopAt(t,rev){
 let dist=t.L,block=null;
 for(let k=t.i+1;k<tapes.length;k++){
  const a=tapes[k];if(a.off)continue;
  const hit=Levels.blocks(t,a);if(!hit)continue;
  let gap=rev?t.L-hit[1]:hit[0];if(gap<dist){dist=gap;block=a}
 }
 return {d:dist,t:block}
}
function topFree(){for(let i=tapes.length-1;i>=0;i--){if(!tapes[i].off&&!stopAt(tapes[i],false).t)return tapes[i]}return null}
function freeAbove(t){
 // Follow the overlaps to a strip the player can actually lift.
 let above=stopAt(t,false).t;
 while(above){t=above;above=stopAt(t,false).t}
 return t
}
function goal(t){return cl(t.L*.37,65,118)}
function point(e){
 const r=board.getBoundingClientRect();return {x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}
}
function find(p){
 let best=null,low=1e6;
 for(let i=tapes.length-1;i>=0;i--){
  const t=tapes[i];if(t.off)continue;
  let u=(p.x-t.x1)*t.ux+(p.y-t.y1)*t.uy;
  let v=Math.abs((p.y-t.y1)*t.ux-(p.x-t.x1)*t.uy),out=max(-u,u-t.L,0);
  let h={t:t,u:u,rev:u>t.L/2};
  if(v<=t.w/2&&out<=0)return h;
  let score=Math.hypot(out,max(0,v-t.w/2));
  if(score<low&&score<=17&&Math.hypot(out,v)<t.w/2+13){low=score;best=h}
 }
 return best
}
function assign(h,rev){h.rev=rev;h.stop=stopAt(h.t,rev)}
function onDown(e){
 if(!ready||modal||held||game.won||nextPage||e.button>0||e.isPrimary===false)return;
 tick();if(game.won)return;
 let p=point(e),k=find(p);if(!k)return;
 e.preventDefault();try{board.setPointerCapture(e.pointerId)}catch(err){}
 audio.wake();audio.touch(k.t.type);
 if(!game.started){game.started=true;runClock()}
 hover=hint=flash=null;notice();k.t.back=null;
 held={t:k.t,u:k.u,x:p.x,y:p.y,id:e.pointerId,started:now(),lastT:now(),dist:0,velocity:0,p:0,bend:0,blocked:false,locked:false};
 assign(held,k.rev);board.style.cursor='grabbing';draw()
}
function onMove(e){
 if(!ready||modal||game.won||nextPage)return;
 if(!held){
  if(e.pointerType!=='mouse')return;
  let hot=find(point(e));board.style.cursor=hot?'grab':'default';hover=hot;draw();return
 }
 const h=held;if(e.pointerId!==h.id)return;
 let t=h.t,pt=point(e),dx=pt.x-h.x,dy=pt.y-h.y,axis=dx*t.ux+dy*t.uy,side=-dx*t.uy+dy*t.ux;
 if(!h.locked&&Math.abs(axis)>5){
  if(h.u>t.L*.16&&h.u<t.L*.84)assign(h,axis<0);
  h.locked=true
 }
 const dist=max(0,axis*(h.rev?-1:1)),d=dist-h.dist,stamp0=now(),dt=cl(stamp0-h.lastT,7,120);
 h.lastT=stamp0;h.dist=dist;h.velocity=(d>0 ? .38*h.velocity+.62*d/dt:0);
 h.bend=cl(side*(h.rev?-1:1)*.38,-24,24);
 const prev=h.p,maxDrag=goal(t);
 h.p=min(h.stop.d,dist/maxDrag*t.L);
 if(h.p>prev+.15)audio.drag(t.type,h.p-prev,h.velocity);
 if(h.stop.t&&h.p>=h.stop.d-.5&&!h.blocked){
  h.blocked=true;game.errors++;flash={t:freeAbove(h.stop.t),until:now()+1350};audio.block();vibrate();toastLine('被压住啦，先撕闪动的那条')
 }
 if(!h.stop.t&&dist>=maxDrag)complete(h);
 draw()
}
function cancelHold(){
 if(!held)return;
 let h=held;held=null;h.t.back={at:now(),p:h.p,b:h.bend,rev:h.rev};
 board.style.cursor='default';hover=null;draw()
}
function onUp(e){
 if(!held||held.id!==e.pointerId)return;
 const dt=now()-held.lastT,v=held.velocity;
 if(e.type==='pointerup')onMove(e);
 if(!held)return;
 let h=held;
 if(e.type==='pointerup'&&!h.stop.t&&h.dist>=(goal(h.t)*.38)&&max(h.velocity,dt<75?v:0)>.52){
  complete(h);return
 }
 if(e.type==='pointerup'&&!h.blocked){
  audio.release();toastLine(h.dist<10?'按住一端，沿胶带方向轻划':'再多撕一点，或者快速一划',1250)
 }
 cancelHold()
}
board.addEventListener('pointerdown',onDown);
board.addEventListener('pointermove',onMove);
['pointerup','pointercancel','lostpointercapture'].forEach(k=>board.addEventListener(k,onUp));
board.addEventListener('pointerleave',()=>{hover=null;draw()});
board.addEventListener('contextmenu',e=>e.preventDefault());
function burst(x,y,n,power=1){
 if(reduced)return;
 let colors=['#449cff','#f86949','#27b89e','#ffbb23','#9c7dfa','#f372ad'];
 for(let i=0;i<n;i++){
  let ang=Math.random()*2*pi,v=(.06+Math.random()*.16)*power;
  bits.push({at:now(),x:x,y:y,vx:v*Math.cos(ang),vy:v*Math.sin(ang)-.05,dur:400+Math.random()*400,color:colors[i%6],spin:Math.random()*6})
 }
}
function getArt(){
 if(mode!=='rush')return game.id%30;
 if(game.won&&Number.isInteger(game.finalArt))return game.finalArt;
 return (game.seed+(game.pages-(nextPage?1:0))*3)%30
}
function addPattern(type){if(db.patterns.indexOf(type)<0){db.patterns.push(type);db.unread=true}}
function complete(h){
 tick();if(game.won||!held)return;
 let t=h.t;held=hover=null;board.style.cursor='default';t.off=true;game.gone.push(t.i);
 flash=hint=null;fly.push({t:t,p:h.p,rev:h.rev,b:h.bend,at:now()});
 burst(h.rev?t.x1:t.x2,h.rev?t.y1:t.y2,10);audio.pop(t.type);vibrate();addPattern(t.type);
 if(mode==='rush')game.score++;
 if(game.gone.length===tapes.length){
  if(mode==='rush'){game.pages++;nextPage=now()+230;burst(180,231,18);game.gone=[]}
  else{
   freeze();game.won=true;game.ms=Math.round(game.ms);revealAt=now();
   if(mode==='story'&&game.id<30){
    if(db.won.indexOf(game.id)<0){db.won.push(game.id);db.unread=true}
    if(!db.times[game.id]||game.ms<db.times[game.id])db.times[game.id]=game.ms
   }
   if(mode==='daily'){
    db.dailyBest=db.dailyWon===game.day&&db.dailyBest?min(db.dailyBest,game.ms):game.ms;db.dailyWon=game.day
   }
   burst(180,203,58,1.4);audio.win()
  }
 }
 hud();freeze();runClock();save();draw()
}
function endRush(){
 if(mode!=='rush'||game.won)return;
 cancelHold();freeze();game.finalArt=getArt();game.won=true;game.ms=60000;db.high=max(db.high,game.score);nextPage=0;
 flash=hint=null;revealAt=now();burst(180,180,48,1.6);audio.win();hud();save();draw()
}
function seconds(ms){return (max(100,ms)/1000).toFixed(1)+' 秒'}
function displayReward(){
 $('rewardTitle').textContent=mode==='rush'?'时间到！':mode==='daily'?'今日完成！':game.id===29?'三册集齐！':'干干净净！';
 $('rewardName').textContent=mode==='rush'?'撕下 '+game.score+' 条胶带':(mode==='story'&&game.id<30?'已收藏 · ':'')+Sticker.names[getArt()];
 $('rewardText').textContent=mode==='rush'?'清空 '+game.pages+' 张 · 最佳 '+db.high+' 条':seconds(game.ms)+' · '+(game.errors?'卡住 '+game.errors+' 次':'一次都没卡住')+(game.hints?' · 提示 '+game.hints+' 次':'');
 $('next').textContent=mode==='rush'?'再来一次':mode==='daily'?'返回闯关':game.id>=29?'继续随心撕':'下一关';
 $('reward').hidden=false
}
function draw(){if(ready&&!frameID)frameID=requestAnimationFrame(frame)}
function cue(t,rev,glow,z){
 const c=ctx;
 c.save();c.translate(rev?t.x2:t.x1,rev?t.y2:t.y1);c.rotate(Math.atan2(t.uy,t.ux)+(rev?pi:0));
 if(glow){c.strokeStyle='#26221f';c.lineWidth=4;c.strokeRect(-2,-t.w/2-2,t.L+4,t.w+4);c.strokeStyle='#fffad9';c.lineWidth=2;c.strokeRect(-2,-t.w/2-2,t.L+4,t.w+4)}
 c.translate(20+z,0);
 c.beginPath();c.arc(0,0,13.4,0,2*pi);c.shadowColor='rgba(40,32,12,.34)';c.shadowBlur=6;c.shadowOffsetY=3;c.fillStyle=white;c.fill();c.shadowColor='transparent';
 c.lineWidth=2.4;c.lineCap='round';c.lineJoin='round';c.strokeStyle=ink;c.beginPath();c.moveTo(-6,0);c.lineTo(6,0);c.lineTo(1,-5);c.moveTo(6,0);c.lineTo(1,5);c.stroke();c.restore()
}
function sticker(c,id,y,size){
 if(!cache||cache.id!==id){
  let cv=document.createElement('canvas');cv.width=cv.height=720;
  let cc=cv.getContext('2d');Sticker.draw(cc,id,360,360,680);
  const image=document.createElement('canvas');image.width=image.height=800;
  const k=image.getContext('2d');k.shadowColor='rgba(72,54,25,.20)';k.shadowOffsetY=9;k.shadowBlur=17;
  k.drawImage(cv,40,40);cache={cv:image,id:id}
 }
 c.save();c.translate(180,y);c.rotate(-.045);
 const d=size*800/720;c.drawImage(cache.cv,-d/2,-d/2,d,d);c.restore()
}
function frame(){
 frameID=0;if(!ready)return;
 const n=now(),c=ctx;
 if(nextPage&&n>=nextPage&&!modal){nextPage=0;buildStack();hud();save()}
 if(hint&&n>=hint.until)hint=null;
 if(flash&&n>=flash.until)flash=null;
 c.setTransform(board.width/W,0,0,board.height/H,0,0);c.clearRect(0,0,W,H);
 let moving=!!(hint||flash||nextPage),victory=game.won;
 if(victory){
  let dt=revealAt?n-revealAt:800,a=reduced?1:ease(dt/430);
  if(dt<600)moving=true;
  sticker(c,getArt(),lin(231,184,a),lin(222,238,a)+(!reduced?Math.sin(a*pi)*34:0));
  if($('reward').hidden&&dt>300)displayReward()
 }else{
  let art=getArt();
  sticker(c,art,231,222);
  let first=mode==='story'&&game.id===0&&!game.gone.length&&!held&&!(flash||hover||hint);
  for(let i=0;i<tapes.length;i++){
   let t=tapes[i];if(t.off)continue;
   let p=0,b=0,lift=0,rev=false;
   let tutorial=first&&i===tapes.length-1,focus=hint&&hint.t===t,mistake=flash&&flash.t===t;
   let highlight=hover&&hover.t===t&&!held;
   let wave=reduced||(tutorial&&n-introAt>=4800)?0:Math.sin((n-introAt)*.006);
   if(held&&held.t===t){p=held.p;b=held.bend;rev=held.rev;lift=1}
   else if(t.back){
    let u=cl((n-t.back.at)/193,0,1);rev=t.back.rev;
    let k=1-ease(u);p=t.back.p*k;b=t.back.b*k;lift=k;
    if(u===1)t.back=null;moving=true
   }else if(tutorial||highlight||focus){
    rev=!!(highlight&&hover.rev);lift=highlight ? .57:.39+.21*wave;
    if(!reduced&&!highlight&&(focus||n-introAt<4800))moving=true
   }
   c.save();
   if(mistake&&!reduced)c.translate(Math.sin(n*.06)*2.6,0);
   Washi.paint(c,t,p,rev,b,lift);
   if((tutorial||highlight||focus||mistake)&&(!held||mistake)&&!t.back)cue(t,rev,focus||mistake,highlight?0:wave*3);
   c.restore()
  }
 }
 fly=fly.filter(f=>!reduced&&n-f.at<248);
 for(let f of fly){
  let u=cl((n-f.at)/248,0,1),a=ease(u),t=f.t,d=f.rev?-1:1;
  c.save();c.globalAlpha=1-u*u;c.translate((t.x1+t.x2)*.5+a*d*t.ux*76,(t.y1+t.y2)*.5+a*(d*t.uy*56-41));
  c.rotate(-.17*a*d);c.scale(1-.4*a,1-.4*a);c.translate(-(t.x1+t.x2)*.5,-(t.y1+t.y2)*.5);
  Washi.paint(c,t,min(t.L-.2,lin(f.p,t.L,a)),f.rev,f.b,1);c.restore();moving=true
 }
 bits=bits.filter(b=>n-b.at<b.dur);
 for(let v of bits){
  const a=n-v.at;c.save();c.globalAlpha=cl((1-a/v.dur)*3,0,1);c.translate(v.x+a*v.vx,v.y+a*v.vy+.00021*a*a);c.rotate(v.spin+a*.012);c.fillStyle=v.color;c.fillRect(-1.8,-3.2,3.6,6.4);c.restore();moving=true
 }
 if(moving&&!modal&&!document.hidden)draw()
}
function open(title,kind,back){
 freeze();cancelHold();hover=hint=flash=null;save();modal=kind;onClose=back||dismiss;
 $('overlay').hidden=false;$('stage').inert=true;$('head').textContent=title;
 const p=$('panel');p.textContent='';p.scrollTop=0;
 $('close').focus();return p
}
function dismiss(){
 modal='';onClose=null;$('overlay').hidden=true;$('stage').inert=false;
 if(!game.won)runClock();introAt=now();tick();draw()
}
function add(parent,tag,label,cls){
 const el=document.createElement(tag);if(label)el.textContent=label;if(cls)el.className=cls;parent.appendChild(el);return el
}
function button(parent,label,fn,cls='full'){
 let b=add(parent,'button',label,cls);b.onclick=()=>{btnSound();fn()};return b
}
function para(p,s,cls){return add(p,'p',s,cls)}
function hasProgress(){return !game.won&&(game.started||game.gone.length>0||mode==='rush')}
function confirmSwap(label,text,fn,back){
 let p=open(label,'ask',back);para(p,text);button(p,'继续原来这一局',back||dismiss,'hot full');button(p,'确定重开',fn)
}
function reset(){
 let m=mode,id=game.id;
 if(hasProgress())confirmSwap('重新开始？','这一局的进度会清空，已收集的胶带和贴纸都会保留。',()=>begin(m,id));
 else begin(m,id)
}
function startDaily(){
 const d=day(),saved=valid(db.daily,'daily'),won=db.dailyWon===d;
 const p=open('每日一撕','daily');
 para(p,d.replace(/-/g,' · '),'score');para(p,'今天大家拿到同一张胶带纸。按北京时间，每天零点换一张。');
 if(won)para(p,'今日最佳用时 '+seconds(db.dailyBest),'sub');
 const pending=saved&&!db.daily.won&&(db.daily.started||db.daily.gone.length);
 button(p,pending?'继续今日挑战':won?'再撕一次':'开始今日挑战',()=>begin('daily',0,!!pending),'full hot');
 if(mode!=='story')button(p,'返回普通关卡',toStory)
}
function toStory(){begin('story',0,true)}
function startRush(){
 let p=open('极速挑战','rush');para(p,'60 秒内，你能撕下几条？','score');para(p,'每撕下一条就得 1 分，清空后自动换纸。撕错了不扣分，计时会继续。');
 if(db.high)para(p,'本机最佳 '+db.high+' 条','sub');
 const pending=valid(db.rush,'rush')&&!db.rush.won;
 button(p,pending?'继续 · 剩余 '+Math.ceil((60000-db.rush.ms)/1000)+' 秒':'开始 60 秒挑战',()=>begin('rush',0,pending),'full hot');
 if(pending)button(p,'重新计时',()=>confirmSwap('重新挑战？','当前这轮的得分将清零。',()=>begin('rush',0),startRush));
 if(mode!=='story')button(p,'返回普通关卡',toStory)
}
function pause(){
 if(!ready||modal)return;let p=open(game.won?'这一页':'已暂停','pause');
 para(p,mode==='rush'?'本轮已撕 '+game.score+' 条 · 剩余 '+Math.ceil((60000-game.ms)/1000)+' 秒':(mode==='story'?$('lv').textContent:'每日一撕')+' · '+seconds(game.ms).replace(/^0\.1 /,game.ms?'0.1 ':'0 '),'score');
 button(p,game.won?'返回结果':'继续游戏',dismiss,'hot full');
 if(mode!=='story')button(p,'返回普通关卡',toStory);
 button(p,mode==='rush'?'重新挑战':'重玩这一关',reset);
 button(p,'选择关卡',levels);
 button(p,'玩法说明',help);
 const b=button(p,'振动反馈 · '+(db.quiet?'关':'开'),()=>{db.quiet=!db.quiet;b.textContent='振动反馈 · '+(db.quiet?'关':'开');vibrate();save()});
 para(p,host.persistent()?'进度已在本机保存，振动效果随设备而异。':'当前环境未能保存进度。','sub')
}
function help(){
 const p=open('怎么撕？','help',()=>{dismiss();pause()});
 para(p,'① 找出完整压在上面的胶带。两端都可以，按住一端，顺着胶带往另一头轻划。');
 para(p,'② 遇到交叉处卡住，松手后先撕正在闪动的那条。手指不用一直拖到底，快速划一下也可以。');
 para(p,'③ 每撕一种新花纹会自动收进收藏册。完成普通关卡就能收下纸上的贴纸，30 关后还能继续随心撕。');
 para(p,'每日一撕和极速挑战可随时切换，普通关卡会保留进度。','sub');button(p,'知道了',dismiss,'full hot')
}
function levels(){
 let p=open('选一张纸','levels');
 if(mode!=='story')button(p,'回到上次普通关卡',toStory,'hot full');
 for(let g=0;g<3;g++){
  let nb=db.won.filter(i=>Math.floor(i/10)===g).length;
  add(p,'h3',Sticker.themes[g]+'　'+nb+'/10');
  let grid=add(p,'div','','grid levels');
  for(let j=0;j<10;j++){
   const id=g*10+j,got=db.won.indexOf(id)>=0,locked=!got&&id>0&&db.won.indexOf(id-1)<0;
   const b=button(grid,pad(id+1),()=>{
    if(mode==='story'&&id===game.id&&!game.won)return dismiss();
    if(db.story&&db.story.id===id&&!db.story.won)return toStory();
    if(db.story&&!db.story.won&&db.story.started)return confirmSwap('换一关？','当前普通关卡需要从头撕，已收藏的贴纸会保留。',()=>begin('story',id),levels);
    begin('story',id)
   },locked?'lock':mode==='story'&&id===game.id?'cur':got?'got':'');
   b.disabled=locked;b.setAttribute('aria-label','第 '+(id+1)+' 关'+(locked?'，未解锁':got?'，已通关':''))
  }
 }
 if(db.won.length===30)button(p,'随心撕 · 换张新纸',()=>begin('story',max(30,(db.story?db.story.id:29)+1)));
 para(p,'完成前一关即可解锁下一关。','sub')
}
function album(showTape=false){
 let p=open('我的收藏册','album');db.unread=false;$('new').hidden=true;save();
 const bar=add(p,'div','','bar');
 button(bar,'贴纸 '+db.won.length+'/30',()=>album(false),showTape?'':'cur');
 button(bar,'胶带 '+db.patterns.length+'/12',()=>album(true),showTape?'cur':'');
 if(showTape){
  add(p,'h3','撕过的花纹');let grid=add(p,'div','','grid tapes');
  for(let i=0;i<12;i++){
   const got=db.patterns.indexOf(i)>=0;
   let tile=button(grid,'',()=>detail(i,true),got?'':'lock');tile.disabled=!got;
   if(got){let c=add(tile,'canvas');c.width=312;c.height=65;Washi.swatch(c.getContext('2d'),i,0,0,312,65)}
   add(tile,'span',got?Washi.names[i]:'未发现')
  }
 }else for(let g=0;g<3;g++){
  add(p,'h3',Sticker.themes[g]);
  const grid=add(p,'div','','grid');
  for(let k=0;k<10;k++){
   const id=10*g+k,got=db.won.indexOf(id)>=0;
   let tile=button(grid,'',()=>detail(id,false),got?'':'lock');tile.disabled=!got;
   if(got){let c=add(tile,'canvas');c.width=c.height=220;Sticker.draw(c.getContext('2d'),id,110,110,216)}
   add(tile,'span',got?Sticker.names[id]:'第 '+pad(id+1)+' 关')
  }
 }
}
function detail(i,tape){
 let p=open(tape?Washi.names[i]:Sticker.names[i],'detail',()=>album(tape));
 let c=add(p,'canvas','','showcase');c.width=620;c.height=tape?212:620;
 if(tape){c.style.width='95%';c.style.maxWidth='100%';Washi.swatch(c.getContext('2d'),i,8,24,604,160);para(p,'已收藏 · '+['和纸','布基','亮膜'][Math.floor(i/4)],'score')}
 else{Sticker.draw(c.getContext('2d'),i,310,310,600);para(p,Sticker.themes[Math.floor(i/10)]+' · 第 '+pad(i+1)+' 关','score');if(db.times[i])para(p,'个人最佳 '+seconds(db.times[i]),'score');
 button(p,'制作纪念卡',()=>card(i,true),'hot full')}
 button(p,'回到收藏册',()=>album(tape))
}
function cardData(id,fromAlbum){
 const cv=document.createElement('canvas');cv.width=1080;cv.height=1440;
 const c=cv.getContext('2d');c.scale(3,3);
 function b(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function label(t,y,size,color=ink){c.textAlign='center';c.fillStyle=color;c.font='900 '+size+'px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';c.fillText(t,180,y,296)}
 const a=Math.floor(id/10),colors=['#ffda45','#ffbdcf','#8ddde4'];
 b(0,0,360,480,colors[a]);
 for(let i=0;i<360;i+=12)for(let j=0;j<480;j+=12)b(i,j,1,1,'rgba(32,29,27,.1)');
 b(21,35,320,422,'rgba(73,44,6,.26)');b(20,29,320,421,'#fff6d1');b(20,25,320,420,'#fffdf4');
 for(let i=1;i<320;i+=15)b(i+20,25,.5,420,'rgba(97,155,158,.16)');
 for(let i=1;i<420;i+=15)b(20,i+25,320,.5,'rgba(97,155,158,.16)');
 c.save();c.translate(178,25);c.rotate(-.065);Washi.swatch(c,[3,6,7][a],-64,-14,128,28);c.restore();
 label('撕个干净！',89,29);
 c.save();c.translate(180,213);c.rotate(-.057);c.shadowColor='rgba(79,52,32,.2)';c.shadowBlur=12;c.shadowOffsetY=7;
 c.drawImage(cardSticker(id),-110,-110,220,220);c.restore();
 const rush=!fromAlbum&&mode==='rush',daily=!fromAlbum&&mode==='daily';
 label(rush?'60 秒撕了 '+game.score+' 条':Sticker.names[id],349,24);
 label(rush?'清空 '+game.pages+' 张纸  ·  个人最佳 '+db.high+' 条':daily?game.day+'  ·  '+seconds(game.ms):fromAlbum?'第 '+pad(id+1)+' 关  ·  最佳 '+seconds(db.times[id]):seconds(game.ms)+'  ·  '+(game.errors?'卡住 '+game.errors+' 次':'一次都没卡住'),378,15);
 let footer=rush?'极速挑战':daily?'每日一撕':Sticker.themes[a]+'   '+pad(id%10+1)+' / 10';
 b(70,394,220,1,ink);label(footer,420,13);
 return cv.toDataURL('image/png')
}
function cardSticker(id){let tmp=document.createElement('canvas');tmp.width=tmp.height=720;Sticker.draw(tmp.getContext('2d'),id,360,360,704);return tmp}
function card(id,fromAlbum=false){
 const back=fromAlbum?()=>detail(id,false):dismiss,p=open('我的纪念卡','card',back);
 const url=cardData(id,fromAlbum),img=add(p,'img','','card');img.alt='撕个干净！纪念卡';img.src=url;
 const bar=add(p,'div','','bar');
 if(host.canSave())button(bar,'保存图片',async()=>{if(!(await host.save(url)))blink('未保存，请检查相册权限或截图留念')},'hot');
 if(host.canShare())button(bar,'分享卡片',async()=>{if(!(await host.share(url)))blink('暂时无法分享，可先保存图片')},'');
 if(!host.canSave()&&!host.canShare())para(p,'当前环境可截图留念。','score');
 button(p,'返回',back)
}
function act(id,fn){$(id).onclick=()=>{if(!ready)return;btnSound();fn()}}
act('sound',()=>{db.muted=!db.muted;syncSound();if(!db.muted)btnSound();save()});
act('pause',pause);act('level',levels);act('album',()=>album());act('daily',startDaily);act('speed',startRush);
act('hint',()=>{
 if(game.won||nextPage||held)return;
 let t=topFree();if(t){game.hints++;hint={t:t,until:now()+2350};flash=null;hover=null;toastLine('先撕这条，两端都可以',1900);draw()}
});
act('close',()=>{if(onClose)onClose()});
act('next',()=>{
 if(!game.won)return;
 if(mode==='story')begin(mode,game.id+1);
 else if(mode==='daily')toStory();
 else begin('rush',0)
});
act('saveCard',()=>card(getArt()));
$('overlay').addEventListener('click',e=>{if(e.target===$('overlay')&&onClose)onClose()});
document.addEventListener('keydown',e=>{
 if(!ready||e.repeat||e.ctrlKey||e.metaKey)return;
 if(e.key==='Escape'){e.preventDefault();if(modal&&onClose)onClose();else pause();return}
 if(modal&&e.key==='Tab'){
  const list=Array.from($('dialog').querySelectorAll('button:not(:disabled)'));
  if(list.length&&((document.activeElement===list[list.length-1]&&!e.shiftKey)||(e.shiftKey&&document.activeElement===list[0]))){e.preventDefault();list[e.shiftKey?list.length-1:0].focus()}
 }
 if(modal)return;
 if(e.key.toLowerCase()==='h')$('hint').click();if(e.key.toLowerCase()==='m')$('sound').click()
});
function away(){
 if(!ready)return;
 freeze();cancelHold();audio.sleep();
 if(hasProgress()&&!modal)pause();else if(game.started||modal||game.won)save()
}
function back(){
 if(!ready)return;layout();
 if(!modal&&hasProgress())pause();
 if(mode==='daily'&&game.day!==day()&&!game.won)blink('新题已更新，这一局仍按原日期完成')
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)away();else back()});
window.addEventListener('pagehide',away);window.addEventListener('pageshow',e=>{if(e.persisted)back()});
window.addEventListener('resize',layout);window.addEventListener('peelinsets',layout);
window.addEventListener('peelstorage',warn);
async function boot(){
 layout();await host.init();recover();syncSound();
 const m=['story','daily','rush'].indexOf(db.mode)>=0&&valid(db[db.mode],db.mode)?db.mode:'story';
 const resuming=valid(db[m],m)&&(db[m].started||m==='rush')&&!db[m].won;
 begin(m,0,true);layout();
 if(resuming)pause();warn();
 timer=setInterval(tick,125)
}
boot()
}());
