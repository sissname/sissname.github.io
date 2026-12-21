/* Reusable washi stock. All geometry including the bend is in paper units. */
(function () {
  'use strict';
  var names = ['蓝莓方格','黄油笑脸','薄荷海浪','番茄雏菊','葡萄星屑','橘子汽水',
    '草莓鲜奶','晚安星球','晴空朵朵','樱桃甜心','猫爪印章','桃桃爱心'];
  var base = ['#3163e9','#ffd02f','#00a77d','#ff5944','#9665de','#ff902d',
    '#ffb5cd','#233e94','#50bbef','#fff1bb','#20b8ae','#ed487b'];
  var pi=Math.PI, tau=2*pi, white='#fffbec', ink='#322525';
  var pieces = new WeakMap(), samples = Object.create(null);
  function clip(v,a,b){return Math.min(b,Math.max(a,v));}
  function blend(a,b,t){return a+t*(b-a);}
  function grad(c,x,y,X,Y,stops){
    var g=c.createLinearGradient(x,y,X,Y);
    for(var i=0;i<stops.length;i+=2)g.addColorStop(stops[i],stops[i+1]);
    return g;
  }
  function circle(c,x,y,r,col){
    c.beginPath(); c.arc(x,y,r,0,tau); c.fillStyle=col; c.fill();
  }
  function oval(c,x,y,a,b,r,col){
    c.beginPath(); c.ellipse(x,y,a,b,r,0,tau); c.fillStyle=col; c.fill();
  }
  function poly(c,pts,col){
    c.beginPath(); c.moveTo(pts[0],pts[1]);
    for(var i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    c.closePath(); c.fillStyle=col; c.fill();
  }
  function shine(c,x,y,r,col){
    c.fillStyle=col;c.beginPath(); c.moveTo(x,y-r);
    c.quadraticCurveTo(x+r*.13,y-r*.1,x+r*.79,y);
    c.quadraticCurveTo(x+r*.13,y+r*.1,x,y+r);
    c.quadraticCurveTo(x-r*.13,y+r*.1,x-r*.79,y);
    c.quadraticCurveTo(x-r*.13,y-r*.1,x,y-r);c.fill();
  }
  function mark(c,x,y,dx,dy,col,w){
    c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x+dx,y+dy);c.stroke();
  }
  function stamp(c,x,y,theta,f){
    c.save();c.translate(x,y);c.rotate(theta);f();c.restore();
  }
  function motifs(c,t,l){
    var x,y,i,k; c.lineCap='round'; c.lineJoin='round';
    if(t===0){
      c.fillStyle='#c4e1ff';
      for(x=0;x<l;x+=20)for(y=0;y<80;y+=20)if(!((x+y)%40))c.fillRect(x,y,20.13,20.13);
    }else if(t===1){
      for(x=45,i=0;x<l+28;x+=83,i++){
        stamp(c,x,40,i%2?0.16:-0.18,function(){
          c.strokeStyle=ink;c.lineWidth=3.7;
          c.beginPath();c.arc(0,0,25,0,tau);c.stroke();
          oval(c,-7,-6,2.6,4.9,0,ink);oval(c,7,-6,2.6,4.9,0,ink);
          oval(c,-16,3,4.9,3.3,-.15,'#ff8751');oval(c,16,3,4.9,3.3,.15,'#ff8751');
          c.beginPath();c.arc(0,0,14,.29,pi-.29);c.stroke();
        });
        shine(c,x+41,41,8.8,white);
      }
    }else if(t===2){
      c.lineWidth=6.4;c.strokeStyle='#d1ffac';
      for(y=-10;y<98;y+=25){
        c.beginPath();
        for(x=-8;x<=l+3;x+=2)c.lineTo(x,y+6.9*Math.sin(x*.103));
        c.stroke();
      }
    }else if(t===3){
      for(x=44,i=0;x<l+30;x+=81,i++){
        stamp(c,x,40,.46*i,function(){
          for(k=0;k<7;k++){c.rotate(tau/7);oval(c,0,17.5,8.7,12.8,0,white);}
          circle(c,0,0,11,'#ffc526');oval(c,-3,-4,4,2,-.42,'#ffe56b');
        });
        circle(c,x+41,15,3.9,'#ffc6a7');circle(c,x+41,65,3.9,'#ffc6a7');
      }
    }else if(t===4){
      for(x=0,i=0;x<l+66;x+=88,i++){
        shine(c,x+26,29,21,'#f6e9ff');shine(c,x+66,53,19,'#ffeb96');
        circle(c,x+65,14,4,'#e4c5ff');circle(c,x+22,66,4,'#e4c5ff');
        shine(c,x-6,32,7,white);shine(c,x+48,61,5,white);
      }
    }else if(t===5){
      c.save();c.transform(1,0,-.78,1,0,0);
      for(x=0;x<l+70;x+=50){
        c.fillStyle='#fff09d';c.fillRect(x,0,19,80);
        c.fillStyle='#fff8db';c.fillRect(x+25,0,5,80);
      }
      c.restore();
    }else if(t===6){
      for(x=38,i=0;x<l+32;x+=83,i++){
        stamp(c,x,40,i%2 ? .42:-.4,function(){
          c.beginPath();c.moveTo(0,-18);c.bezierCurveTo(-37,-24,-19,24,0,27);
          c.bezierCurveTo(16,27,36,-25,0,-18);c.fillStyle='#e63554';c.fill();
          poly(c,[-3,-17,-17,-24,-11,-13,-21,-8,-6,-9,0,-2,6,-10,20,-10,11,-17,15,-24,3,-18,-2,-29],'#087e4c');
          for(k=0;k<5;k++)oval(c,[-11,10,-6,5,0][k],[-1,-1,9,10,19][k],1.8,2.4,.25,white);
        });
        circle(c,x+41,21,5.2,white);circle(c,x+39,59,5.2,white);
      }
    }else if(t===7){
      for(x=48,i=0;x<l+38;x+=120,i++){
        stamp(c,x,40,i%2 ? .31:-.4,function(){
          var col=i%2?'#ffa77b':'#bda4ff';
          circle(c,0,0,20,col);oval(c,1,-11,10.5,3.9,0,'rgba(255,242,217,0.478)');
          c.beginPath();c.ellipse(0,0,34,7.8,0,-1,pi+1);c.strokeStyle='#fff095';c.lineWidth=4;c.stroke();
          circle(c,7,13,2,'rgba(255,255,255,0.690)');
        });
        shine(c,x+60,26,12,'#ffe27c');circle(c,x+51,56,4,'#97ecff');circle(c,x+73,61,2.5,white);
        circle(c,x-31,12,2.5,white);circle(c,x+28,69,2.3,white);
      }
    }else if(t===8){
      for(x=42,i=0;x<l+34;x+=98,i++){
        y=i%2?30:50;
        circle(c,x-15,y,12,white);circle(c,x+15,y,12,white);circle(c,x,y-6,17.5,white);
        c.fillStyle=white;c.fillRect(x-15,y-2,30,14);
        y=i%2?54:24;
        for(k=0;k<8;k++)mark(c,x+49+15*Math.cos(k*pi/4),y+15*Math.sin(k*pi/4),4*Math.cos(k*pi/4),4*Math.sin(k*pi/4),'#fff4aa',3.3);
        circle(c,x+49,y,10,'#ffdc3c');
      }
    }else if(t===9){
      for(x=40,i=0;x<l+40;x+=85,i++){
        stamp(c,x,40,i%2 ? .25:-.35,function(){
          c.lineWidth=3.3; c.strokeStyle='#297b50'; c.beginPath();
          c.moveTo(-13,11);c.quadraticCurveTo(0,2,5,-22);c.quadraticCurveTo(9,-5,16,8);c.stroke();
          oval(c,-6,-18,13,5.8,-.37,'#28a765');
          circle(c,-13,14,12,'#ef3444');circle(c,15,9,12,'#ce2646');
          circle(c,-17,9,3.65,'#ffdcd1');circle(c,11,4,3.65,'#ffdcd1');
        });
        shine(c,x+43,38,8,'#fca01c');
      }
    }else if(t===10){
      for(x=34,i=0;x<l+42;x+=108,i++){
        stamp(c,x,40,Math.sin(i)*.25,function(){
          poly(c,[-21,-2,-19,-25,-6,-15,9,-14,21,-25,22,-1],white);
          oval(c,0,4,24,19,0,white);circle(c,-10,3,2.4,ink);circle(c,10,3,2.4,ink);
          poly(c,[-3,6,3,6,0,9],ink);oval(c,-16,8,4.3,2.7,0,'#ffb196');oval(c,16,8,4.3,2.7,0,'#ffb196');
        });
        stamp(c,x+54,i%2?31:49,i%2?-.46:.46,function(){
          oval(c,0,5,10,7.5,0,'#faffbd');circle(c,-10,-5,4.2,'#faffbd');circle(c,10,-5,4.2,'#faffbd');circle(c,0,-10,4.2,'#faffbd');
        });
      }
    }else {
      for(x=39,i=0;x<l+28;x+=76,i++){
        stamp(c,x,41,i%2 ? .25:-.23,function(){
          c.fillStyle=i%2?'#ffc5d2':white;c.beginPath();c.moveTo(0,-13);
          c.bezierCurveTo(-13,-36,-49,-11,0,22);c.bezierCurveTo(49,-11,13,-36,0,-13);c.fill();
        });
        shine(c,x+38,20,7.8,'#ffe090');circle(c,x+38,60,3.6,white);
      }
    }
  }
  function mk(w,h){
    var el=document.createElement('canvas');
    el.width=Math.ceil(w);el.height=Math.ceil(h);return el;
  }
  function makeStock(l,w,t){
    var art=mk(l*2.35,w*2.35), c=art.getContext('2d'), seed=(241+t*1024+Math.round(l*10))|0;
    function random(){seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;}
    c.scale(art.width/l,art.height/w);
    c.save();c.beginPath(); var i,x,y;
    c.moveTo(1,.3);
    for(y=0;y<=w;y+=1.1)c.lineTo(.12+random()*2.2,y);
    for(x=2;x<l-1;x+=2)c.lineTo(x,w-random()*.47);
    for(y=w;y>=0;y-=1.1)c.lineTo(l-.12-random()*2.2,y);
    for(x=l-2;x>1;x-=2)c.lineTo(x,random()*.47);
    c.closePath(); c.clip();c.fillStyle=base[t];c.fillRect(0,0,l,w);
    c.save();c.scale(w/80,w/80);motifs(c,t,l*80/w);c.restore();
    c.fillStyle=grad(c,0,0,0,w,[0,'rgba(255,255,255,0.678)',.04,'rgba(255,255,255,0.078)',.25,'rgba(255,255,255,0.051)',.64,'rgba(255,246,223,0.016)',.97,'rgba(81,36,19,0.063)',1,'rgba(65,20,8,0.282)']);c.fillRect(0,0,l,w);
    for(i=0;i<l*3;i++){
      c.fillStyle=i%4?'rgba(255,249,213,0.110)':'rgba(58,21,16,0.082)';c.fillRect(l*random(),w*random(),random()*1.5+.25,random()*.64+.22);
    }
    for(i=0;i<l*.075;i++)mark(c,l*random(),w*random(),random()*16-8,random()*1.5-.75,'rgba(255,245,230,0.122)',.54);
    for(i=0;i<2;i++){
      c.save();if(i){c.translate(l,w);c.rotate(pi);}
      c.fillStyle=grad(c,0,0,14,0,[0,'rgba(255,253,233,0.824)',.23,'rgba(255,253,233,0.380)',.47,'rgba(255,253,233,0.129)',.77,'rgba(85,36,5,0.161)',1,'rgba(68,33,8,0.000)']);
      c.fillRect(0,0,14,w);
      mark(c,5,w*.24,0,w*.52,'rgba(255,251,230,0.812)',1.25);mark(c,7.5,w*.24,0,w*.52,'rgba(255,251,230,0.812)',1.25);
      c.restore();
    }
    c.restore();
    var stock=mk(art.width+40,art.height+40),k=stock.getContext('2d');
    // Bake contact shadows once. A filled rectangle is consistent on WebViews
    // which ignore shadows applied directly to a canvas source.
    k.save();k.shadowColor='rgba(56,22,10,0.384)';k.shadowOffsetY=3.4;k.shadowBlur=7;
    k.fillStyle='#653b25';k.fillRect(25,21,art.width-10,art.height-2);
    k.restore();k.drawImage(art,20,20);
    return {front:art,strip:stock,w:w,l:l,type:t,padx:20*l/art.width,pady:20*w/art.height};
  }
  function swatch(c,type,x,y,w,h){
    c.save();
    if(!(w>0&&h>0)){c.restore();return;}
    var key=type+'_'+Math.round(w*4/h),stock=samples[key];
    if(!stock){
      if(Object.keys(samples).length>=36)samples=Object.create(null);
      stock=makeStock(w/h*40,40,type);samples[key]=stock;
    }
    c.drawImage(stock.front,x,y,w,h);c.restore();
  }
  function drawRest(c,s,rev,p){
    var w=s.w,l=s.l;
    c.save();
    if(rev){c.translate(l,0);c.rotate(pi);}
    if(p>0){
      c.beginPath();c.rect(rev?-s.padx:p,-w/2-s.pady,l-p+s.padx,w+2*s.pady);c.clip();
    }
    c.drawImage(s.strip,-s.padx,-w/2-s.pady,l+2*s.padx,w+2*s.pady);
    c.restore();
  }
  // Project a rolled strip of radius R followed by a free span. Coordinates
  // are measured from the point still touching the paper back to the free end.
  function curl(c,s,p,rev,bend,lift,angle){
    var w=s.w,h=w/2,l=s.l,r=Math.min(w*(.082+.094*lift),p*.29);
    var phi=2.72-.50*lift,arc=r*phi,first=r*pi*.5,tail=p-arc;
    var xs=p-r,plane=p-r*Math.sin(phi),stretch=-Math.cos(phi);
    var span=tail*stretch,delta=clip(bend,-24,24)*Math.min(1,p/60);
    var rise=Math.min(26,p*.33)*(lift+.1),side=delta-Math.cos(angle)*rise*.42;
    var rows=[],i,q,a,b,j;
    for(i=0;i<=6;i++){
      q=i/6;a=blend(pi*.5,phi,q);
      rows.push({x:p-r*Math.sin(a),y:side*.04*q*q,z:r*a});
    }
    var n=Math.min(15,Math.max(3,Math.floor(tail/12)));
    for(i=1;i<=n;i++){
      q=i/n;
      rows.push({x:plane+span*q,y:side*(.04+.96*q*q)-Math.cos(angle)*rise*.25*Math.sin(q*pi),z:arc+tail*q});
    }
    var last=rows[rows.length-1].x;
    // Contact shadow and the underside. Shadows are confined to the raised area.
    c.save();
    c.fillStyle=grad(c,xs-6,0,p+1,0,[0,'rgba(67,32,12,0.000)',.98,'rgba(67,31,17,0.314)',1,'rgba(69,32,17,0.184)']);
    c.fillRect(xs-6,-h,p+1-xs+6,w);
    c.beginPath();c.moveTo(xs,-h);
    for(j=1;j<rows.length;j++)c.lineTo(rows[j].x,rows[j].y-h);
    for(j=rows.length-1;j>=0;j--)c.lineTo(rows[j].x,rows[j].y+h);
    c.closePath();
    c.save();c.shadowColor='rgba(53,23,13,0.451)';
    c.shadowOffsetX=rise*.19;c.shadowOffsetY=rise*.69;
    c.shadowBlur=3+rise*.91;c.fillStyle='#fff6e3';c.fill();
    c.restore();
    c.clip();
    // Align the printed fibres to their original position, including a reverse peel.
    var im=s.front,scale=im.width/l;
    for(i=1;i<rows.length;i++){
      a=rows[i-1];b=rows[i];
      var dx=b.x-a.x,dz=b.z-a.z;
      if(dx<.005)continue;
      c.save();c.translate(a.x,a.y);
      c.transform(1,(b.y-a.y)/dx,0,1,0,0);
      if(rev){
        c.scale(1,-1);
        c.drawImage(im,(l-p+a.z)*scale,0,dz*scale,im.height,0,-h,dx+.46,w);
      }else{
        c.translate(dx,0);c.scale(-1,1);
        c.drawImage(im,Math.max(0,(p-b.z)*scale),0,dz*scale,im.height,-.46,-h,dx+.46,w);
      }
      c.restore();
    }
    var high=clip((plane-xs+r*.54)/Math.max(.001,last-xs),.035,.62);
    c.fillStyle=grad(c,xs,0,last,0,[0,'rgba(81,39,17,0.545)',high*.46,'rgba(255,250,226,0.667)',high,'rgba(255,250,240,0.831)',high+(1-high)*.12,'rgba(255,250,239,0.580)',
      high+(1-high)*.58,'rgba(255,248,222,0.388)',.94,'rgba(255,248,219,0.486)',1,'rgba(255,250,230,0.722)']);
    c.fillRect(xs-1,-w-70,last-xs+2,w*2+140);
    mark(c,xs,-h,0,w,'rgba(255,254,241,0.780)',1.8);
    c.restore();
  }
  function paint(c,t,p,rev,bend,lift){
    var dx=t.x2-t.x1,dy=t.y2-t.y1,l=Math.hypot(dx,dy),w=t.w;
    if(!l||!w)return;
    var s=pieces.get(t),angle=Math.atan2(dy,dx)+(rev?pi:0);
    if(!s||s.l!==l||s.w!==w||s.type!==t.type){s=makeStock(l,w,t.type);pieces.set(t,s);}
    lift=clip(lift||0,0,1);bend=bend||0;
    p=clip(Math.max(p||0,w*.44*lift),0,l);
    c.save();
    c.translate(rev?t.x2:t.x1,rev?t.y2:t.y1);c.rotate(angle);
    drawRest(c,s,rev,p);
    if(p>=.8)curl(c,s,p,rev,bend,lift,angle);
    c.restore();
  }
  window.Washi={paint:paint,swatch:swatch,names:names};
}());
