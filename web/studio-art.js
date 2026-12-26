'use strict';
// Artwork is drawn once, including the legends. The clock and readings are updated on the watch.
(function(K){
  const pictures=new Map(),PI=Math.PI;
  const loadArt=async()=>Promise.all(['crane','wave','eclipse','tiger'].map(async key=>{
    const image=new Image();image.src='illustrations/'+key+'.png';
    await image.decode();pictures.set(key,image);
  }));
  const ellipse=(c,x,y,rx,ry,col,p=1,from=0,to=2*PI)=>{
    c.beginPath();c.ellipse(x,y,rx,ry,0,from,to);c.lineWidth=p;c.strokeStyle=col;c.stroke();
  };
  function scene(c,f,h,r){
    const {rect,grad}=K.tools(c),image=pictures.get(f.panel);
    if(!image)throw Error('插画未加载，请重新启动刻野。');
    const w=image.naturalWidth,ih=image.naturalHeight;
    // Preserve the shape of the illustrated subject even in the narrowest cap.
    // Let the outer background fill the two wings of the round display.
    const zoom=(f.panel==='crane'?1.18:f.panel==='tiger'?1.10:f.panel==='eclipse'?1.04:1.13)*(1+.046*(r()-.5));
    const height=h*zoom;
    const midWidth=height*w/ih*.57;
    const left=300-midWidth/2+(r()-.5)*h*.04;
    const src=[0,w*.215,w*.785,w],dst=[0,left,left+midWidth,600];
    const y=f.panel==='wave'?-h*.018:f.panel==='crane'?-h*.008:0;
    c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
    c.beginPath();c.rect(0,0,600,h+2);c.clip();
    for(let i=0;i<3;i++){
      c.drawImage(image,src[i],0,src[i+1]-src[i],ih,dst[i]-.45,y,dst[i+1]-dst[i]+.9,height);
    }
    const dark=f.ink;
    rect(0,h*.69,600,h*.32,grad([[0,dark+'00'],[.39,dark+'24'],[.77,dark+'ca'],[1,dark]],h*.69,h));
    c.restore();
  }
  function gilded(c,f,h,r){
    const {shape,rect,grad,disc,line}=K.tools(c),a=f.accent,b=f.secondary,t=f.ink;
    const center=h-22,outer=h*.723;
    rect(0,0,600,h,grad([[0,K.mix(t,'#1a6369',.36)],[.88,t],[1,t]],0,h));
    c.save();c.beginPath();c.rect(0,0,600,center+4);c.clip();
    c.translate(300,center);
    const count=25+(r()>.6?4:0);
    for(let i=0;i<count;i++){
      c.save();c.rotate(-PI/2+(i+.5)*PI/count);
      let spread=Math.tan(PI/(count*2)),d=outer*(i%2?.94:1.1);
      shape([[0,0],[-d*spread,-d*.95],[0,-d*1.08],[d*spread,-d*.95]],K.mix(t,a,i%2?.15:.045));
      line([[0,0],[-d*spread,-d*.95],[0,-d*1.08],[d*spread,-d*.95],[0,0]],i%2?a:K.mix(t,b,.67),1.9);
      if(i%2===0){
        line([[0,-d*.6],[0,-d*.97]],a,1.7);disc(0,-d*.99,2.15,b);
      }
      c.restore();
    }
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      for(let j=0;j<5;j++){
        const x=h*(.23+j*.103),y=-h*(.14+j*.089);
        shape([[x,0],[x,y],[x+35,y+15],[x+35,0]],t);
        line([[x,0],[x,y],[x+35,y+15]],a,2.6);
        line([[x+7,0],[x+7,y+10],[x+24,y+18]],b,1.25);
      }
      c.restore();
    }
    for(let i=6;i>0;i--){
      const d=outer*(.245+i*.022);
      disc(0,0,d,i%2===0?t:i===1?b:a);
    }
    disc(0,0,outer*.22,a);
    for(let j=0;j<5;j++)rect(-100,-j*outer*.037,200,outer*.011,t);
    c.restore();
    for(const j of [0,1,2]){
      const y=center+5+j*6;
      line([[44+j*35,y],[556-j*35,y]],j===1?a:K.mix(t,b,.56),j===1?2.6:1.3);
    }
  }
  function geometry(c,f,h,r){
    const {shape,rect,disc,line}=K.tools(c),a=f.accent,t=f.ink,b=f.secondary,k=f.text;
    const sun='#f5b017';
    c.save();c.beginPath();c.rect(0,0,600,h);c.clip();
    const j=Math.floor(9*r());
    rect(0,0,600,h,t);disc(298,h*.57,h*.52,k);
    for(let i=1;i<=7;i++)ellipse(c,298,h*.57,h*(.15+i*.046),h*(.15+i*.046),t,2);
    disc(298,h*.57,h*.126,a);disc(298,h*.57,h*.026,t);
    const ox=300-h*.49;
    rect(ox-h*.32,h*.22,h*.38,h*.65,b);
    shape([[ox-h*.56,h],[ox+h*.21,h*.49],[ox+h*.21,h]],sun);
    disc(300+h*.54,h*.58,h*.245,a);
    rect(300+h*.21,h*.745,280,h*.255,b);
    for(let i=0;i<6;i++)line([[300+h*.21+i*9+j,h*.745],[300+h*.21+i*9+j,h]],t,3.5);
    rect(0,h*.94,290,h*.06,a);rect(290,h*.94,73,h*.06,k);
    c.restore();
  }
  function instrument(c,f,g,r){
    const {rect,line,disc,shape}=K.tools(c),a=f.accent,b=f.secondary,t=f.ink,p=g.kind==='polar';
    const middle=g.y*600/g.w;
    if(p){
      for(let n=0;n<30;n++){
        const yy=n*23-58,pts=[];
        for(let x=0;x<=600;x+=8)pts.push([x,yy+24*Math.sin((x+yy)*.023)+13*Math.sin(x*.043-yy*.013)+6*Math.sin(x*.11+yy*.031)]);
        line(pts,K.mix(t,a,.069),1.4);
      }
      for(const DIR of [-1,1]){
        c.save();c.translate(300,middle);c.scale(DIR,1);
        const col=K.mix(t,a,.19);
        for(const x of [200,208,216,224,232])line([[x,-37],[x+10,0],[x,37]],col,2);
        shape([[256,-13],[239,0],[256,13]],b);
        c.restore();
      }
    }else{
      c.save();
      if(g.groups===3){c.translate(0,middle);c.scale(1,.805);c.translate(0,-middle);}
      for(let n=0;n<90;n++)line([[n*11,0],[n*11-385,600]],K.mix(t,a,.052),3.4);
      shape([[26,middle-38],[76,middle-77],[554,middle-77],[574,middle+38],[524,middle+77],[46,middle+77]],K.mix(t,'#000000',.58));
      for(const dir of [-1,1]){
        c.save();c.translate(300,middle);c.scale(dir,dir);
        line([[-56,-73],[204,-73],[232,-41]],K.mix(t,a,.63),3);
        for(let i=0;i<5;i++){const x=-180+i*23;shape([[x,-80],[x+14,-80],[x+5,-65],[x-9,-65]],i===0?a:K.mix(t,a,.28+i*.095));}
        c.restore();
      }
      c.restore();
    }
    for(let i=0;i<120;i++){
      c.save();c.translate(300,300);c.rotate(Math.PI*i/60);
      rect(-1.2,-299,i%10===0?4:2.4,i%10?6:10,i%10?K.mix(t,a,.42):a);
      if(i%30===0)shape([[-7,-295],[7,-295],[0,-284]],b);
      c.restore();
    }
    if(!f.label)for(let j=-3;j<=3;j++)disc(300+j*15,550,j===0?4:2.1,j===0?b:a);
    if(g.slots.length===0)ellipse(c,300,300,221,221,K.mix(a,t,.64),3);
  }
  function customBackplates(c,f,g){
    const {rect}=K.tools(c),s=600/g.w;
    for(const m of g.slots){
      if(!f.place?.[m.i]||g.blocked)continue;
      const x=m.x*s,y=(m.y+m.ly)*s/2,b=g.compact?94:108;
      c.fillStyle=f.ink;c.beginPath();c.roundRect(x-b/2,y-32,b,66,19);c.fill();
      rect(x-9,y+31,18,1.8,K.mix(f.ink,f.accent,.64));
    }
  }
  function medallionArt(c,f,g,ref,r){
    const {rect,line,shape,disc,grad}=K.tools(c),s=600/g.w,ink=f.ink,a=f.accent,b=f.secondary;
    const orbit=g.form==='orbit',sweep=g.form==='sweep',stars=g.form==='stars',bow=g.form==='bow';
    const cx=g.cx*s,cy=g.y*s,n=g.slots.length;
    const faint=K.mix(ink,a,.19),soft=K.mix(ink,b,.48);
    const xAt=(angle,rad)=>[300+Math.cos(angle)*rad,300+Math.sin(angle)*rad];
    rect(0,0,600,600,ink);
    if(orbit||sweep||stars){
      for(let j=0;j<170;j++)disc(600*r(),600*r(),r()*1.7+.25,K.mix(ink,j%2?a:b,.07+r()*.24));
    }
    function header(x,y,width,height){
      c.save();c.translate(x-width/2,y);c.scale(width/600,width/600);
      const h=height*600/width;
      c.beginPath();c.rect(0,0,600,h+1);c.clip();
      if(f.photo&&ref){
        K.drawArt(c,f,ref);
        rect(0,0,600,h,grad([[0,ink+'10'],[.65,ink+'33'],[1,ink]],0,h));
      }else if(f.panel==='deco')gilded(c,f,h,r);
      else if(f.panel==='bau')geometry(c,f,h,r);
      else if(f.panel==='polar'){
        rect(0,0,600,h,grad([[0,K.mix(ink,a,.37)],[1,ink]],0,h));
        disc(343,h*.49,h*.27,b);
        for(let j=0;j<3;j++){
          const height=h*(.29+.2*j),pts=[];
          for(let x=0;x<=600;x+=4)pts.push([x,height+h*(.10*Math.cos(.026*x+5*j)+.098*Math.sin(.066*x+j)+.065*r())]);
          shape([...pts,[600,h],[0,h]],K.mix(ink,a,.34-.148*j));line(pts,j===1?a:soft,2);
        }
      }else if(f.panel==='track'){
        for(let i=0;i<27;i++){
          const x=300+(i-13)*19,y=h*.83,z=10+(h*.66)*(1-Math.abs(i-13)/15);
          shape([[x,y],[x+12,y],[x+12+z*.52,y-z],[x+z*.52,y-z]],Math.abs(i-13)<3?b:K.mix(a,ink,.24+Math.abs(i-13)*.038));
        }
        line([[0,h-6],[600,h-6]],faint,4);
      }else scene(c,f,h,r);
      c.restore();
    }
    if(orbit||sweep){
      const radius=orbit?174:163,centerY=orbit?300:221;
      const round=(radius,color,w=2)=>ellipse(c,cx,centerY,radius,radius,color,w);
      disc(cx,centerY,radius,ink);
      c.save();c.beginPath();c.arc(cx,centerY,radius,0,2*PI);c.clip();
      header(cx,centerY-radius,radius*2,Math.max(42,(g.digit[0][1]-2)*s-centerY+radius));
      c.restore();
      round(radius,faint,3);round(radius+4,soft,1.8);
      if(sweep){
        c.save();
        if(g.reflected){c.translate(2*cx,0);c.scale(-1,1);}
        for(const dist of (n>8?[230]:[209,216,249,253]))ellipse(c,cx,centerY,dist,dist,dist===216?soft:faint,1.8,PI*.09,PI*.78);
        for(let i=0;i<60;i++){
          const angle=PI*(.09+i*.0113);
          const xy=d=>[cx+Math.cos(angle)*d,centerY+Math.sin(angle)*d];
          line([xy(203),xy(i%5===0?194:199)],soft,i%5===0?2.5:1.5);
        }
        c.restore();
      }
      if(orbit&&!g.manual){
        const {step,max,ccw}=K.orbitState(f),dir=ccw?-1:1,unit=PI/180;
        const gap=360-(n-1)*step,partial=step<max&&!!f.orbit;
        for(const [i,p] of g.points.entries()){
          const interval=i===n-1?gap:step,angle=p.angle+dir*interval*unit/2;
          if(n>=4&&interval>=36&&(!partial||i<n-1))line([xAt(angle,188),xAt(angle,257)],faint,1.75);
          disc(...xAt(p.angle,181),2.7,i%3?soft:b);
        }
        if(partial&&gap>=57){
          // A short arc leaves room for an engraved index opposite the readings.
          const mid=g.points[0].angle-dir*gap*unit/2,span=(gap/2-20)*unit;
          ellipse(c,300,300,224,224,soft,1.85,mid-span,mid+span);
          ellipse(c,300,300,220,220,faint,2.6,mid-span*.87,mid+span*.87);
          for(const sign of [-1,1])disc(...xAt(mid+sign*span,224),3,b);
          for(let i=1;i<Math.floor(span*31);i++)for(const sign of [-1,1]){
            const at=mid+sign*i/31;
            line([xAt(at,231),xAt(at,i%5===0?244:235)],i%5===0?soft:faint,1.9);
          }
          c.save();c.translate(...xAt(mid,224));c.rotate(mid);
          disc(0,0,17,ink);shape([[-20,0],[-5,-4],[0,-14],[5,-4],[20,0],[5,4],[0,14],[-5,4]],b);
          disc(0,0,3.5,a);c.restore();
        }
      }
    }else{
      const cap=Math.min(g.hero*600,g.digit[0][1]*s-(f.panel==='bau'||f.panel==='deco'?9:1));
      header(300,0,600,cap);
      if(bow){
        const baseline=n>7?.472:.464;
        for(const rad of n>7?[.303,.308,.45]:[.303,.314,.456]){
          const color=rad===.314?soft:faint;
          ellipse(c,300,baseline*600,600*rad,600*rad,color,rad===.314?2.2:1.8,.09*PI,.91*PI);
        }
        const y=g.dy*s+33;
        if(n<=7)for(let j=-2;j<=2;j++)disc(300+j*16,y,j===0?3.8:2,j===0?a:b);
        if(!g.manual&&n<8)for(const q of g.points){
          const sign=q.path===1?-1:1;
          disc(300+Math.cos(q.angle)*(182+sign*6),600*baseline+Math.sin(q.angle)*(182+sign*6),3,a);
        }
      }
    }
    if(!f.rings)for(let i=0;i<120;i++){
      const angle=i*PI/60;
      if((sweep||orbit)&&i%5===0)line([xAt(angle,281),xAt(angle,293)],soft,2.7);
      else if(!stars&&(orbit||sweep||Math.sin(angle)>.18))line([xAt(angle,287),xAt(angle,293)],faint,1.9);
    }
    if(stars||sweep){
      if(stars&&n>1&&!g.manual){
        const xy=p=>[p.x*600,p.y*600];
        for(const [i,p] of g.points.entries()){
          const nearest=g.points.filter(q=>p!==q).map(q=>[Math.hypot(p.x-q.x,p.y-q.y),q]).sort((x,y)=>x[0]-y[0]);
          for(const [dist,q] of nearest.slice(0,2))if(dist<.36)line([xy(p),xy(q)],faint,2.1);
        }
      }
      for(const [i,m] of g.slots.entries()){
        const x=m.x*s,y=(m.ly+m.y)*.5*s,accent=i%3?b:a;
        let radius=(g.points[i]?.r||.079)*600;
        const near=Math.min(...g.slots.filter(q=>q!==m).map(q=>Math.hypot(m.x-q.x,(m.ly+m.y-q.ly-q.y)*.5)*s));
        radius=Math.min(radius,near*.47,(f.rings?273:290)-Math.hypot(x-300,y-300));
        if(radius<37)radius=37;
        disc(x,y,radius,K.mix(ink,accent,stars?.074:.043));
        ellipse(c,x,y,radius,radius,K.mix(ink,accent,stars?.45:.26),stars?2.5:1.85);
        const start=PI*((i*.63)%2);
        ellipse(c,x,y,radius,radius,accent,3.1,start,start+PI*(stars?.40:.21));
        if(stars)disc(x+radius*Math.cos(start),y+radius*Math.sin(start),3.5,accent);
      }
    }
    if(f.date&&(orbit||bow)){
      const y=g.dy*s;
      for(const k of [-1,1]){
        const x=cx+100*k;
        if(orbit||n<8)line([[x,y],[x+14*k,y]],a,2.25);
      }
    }
    if(g.manual)customBackplates(c,f,g);
  }
  function body(c,f,g,ref){
    const {rect,shape,line,disc,grad}=K.tools(c),a=f.accent,b=f.secondary,t=f.ink;
    const kind=f.panel,r=K.rng(f.seed),clock=g.y*600/g.w;
    if(g.form){medallionArt(c,f,g,ref,r);return;}
    const floor=g.digit[0][1]*600/g.w;
    const h=Math.min(g.hero*600,floor-(['bau','deco'].includes(kind)?11:-3));
    rect(0,0,600,600,t);
    if(f.photo&&ref){
      K.drawArt(c,f,ref);
      rect(0,0,600,600,grad([[0,t+'00'],[g.hero*.78,t+'11'],[g.hero,t+'c9'],[1,t+'f2']]));
    }else if(g.classic)instrument(c,f,g,r);
    else if(kind==='deco')gilded(c,f,h,r);
    else if(kind==='bau')geometry(c,f,h,r);
    else scene(c,f,h,r);
    if(!g.classic){
      const right=g.time.w*600/g.w*2+g.gap*300/g.w+24;
      const side=kind==='tiger'?b:a;
      for(const dx of [-1,1]){
        c.save();c.translate(300,clock);c.scale(dx,1);
        if(kind==='crane'){
          line([[right,0],[250,0]],K.mix(t,b,.64),2);
          shape([[right-4,0],[right+2,-6],[right+8,0],[right+2,6]],b);
          disc(250,0,4,a);
        }else if(kind==='wave'){
          for(let n=0;n<3;n++){
            const pts=[];for(let x=right;x<268;x+=2)pts.push([x,Math.sin((x-right)*.085)*4+10*(n-1)]);
            line(pts,n===1?b:a,2.6);
          }
        }else if(kind==='eclipse'){
          for(let i=0;i<22;i++){
            const x=right+r()*(270-right),y=(r()-.5)*110;
            disc(x,y,.7+1.3*r(),r()>.5?a:b);
          }
          const x=(right+257)*.5;
          shape([[x-13,0],[x-2,-3],[x,-22],[x+2,-3],[x+13,0],[x+2,3],[x,22],[x-2,3]],b);
        }else if(kind==='bau'){
          for(let i=0;i<3;i++)disc(right+i*17,0,6.1,[a,b,'#e9990b'][i]);
        }else{
          for(let n=0;n<3;n++)line([[right+4*n,-19-9*n],[right+17+4*n,0],[right+4*n,19+9*n]],n===0?side:K.mix(t,side,.62),2.7);
        }
        c.restore();
      }
      if(kind==='tiger'||kind==='deco')for(const d of [284,291])ellipse(c,300,300,d,d,d===284?a:K.mix(t,b,.50),d===284?2.25:1.4,PI*.028,PI*.972);
      if(kind==='wave'){
        for(let k=0;k<6;k++){
          let a1=[];for(let x=10;x<=590;x+=3)a1.push([x,540+k*12+Math.sin(x*.04+k*.42)*11]);
          line(a1,K.mix(t,a,.13),2.4);
        }
      }
      if(kind==='eclipse')for(let j=0;j<180;j++)disc(40+r()*520,h+r()*(600-h),.65+r()*.8,K.mix(t,b,.19+r()*.32));
      if(kind==='bau')for(let j=0;j<3;j++)rect(239+j*43,565,35,7,[a,b,'#e9990b'][j]);
    }
    if(g.manual)customBackplates(c,f,g);
    for(const row of g.sets){
      const {y,points}=row;
      for(let i=1;i<points.length;i++){
        const x=(points[i]+points[i-1])*300;
        line([[x,y*600-31],[x,y*600+11]],K.mix(t,f.text,kind==='bau'?.52:.22),kind==='bau'?2.6:1.8);
      }
    }
    if(f.date){
      for(const sign of [-1,1]){
        c.save();c.translate(300,g.dy*600/g.w);c.scale(sign,1);
        const color=kind==='bau'?b:K.mix(t,a,.86),l=g.classic?127:142;
        line([[110,0],[l,0]],color,2.7);
        if(kind==='tiger'||kind==='deco')shape([[l,0],[l+5,-5],[l+10,0],[l+5,5]],color);
        c.restore();
      }
    }
  }
  function studioBase(c,f,g,ref,display,symbol,text,arcPath){
    const {w,px,cx,slots}=g;
    c.save();c.scale(w/600,w/600);body(c,f,g,ref);c.restore();
    if(display==='MIP'&&(f.photo||pictures.has(f.panel)))K.quantize(c,display,true);
    const a=f.accent,b=f.secondary;
    for(const q of g.arcs)arcPath(c,q.x,q.y,q.r,q.from,q.span,K.mix(f.ink,q.col,.27),q.pen);
    for(const m of slots){
      const info=K.readouts[m.id],label=K.caption(f,m.id);
      let color=['battery','body','days','solar'].includes(m.id)?b:a;
      if(m.id==='hr')color=K.luma(f.ink)>.5?'#b51f24':'#ff6561';
      if(Math.abs(K.luma(color)-K.luma(f.ink))<.225)color=f.text;
      const room=px(g.compact?.147:.173),gap=px(.008),size=px(g.compact?.033:.039);
      const font=px((g.compact?.0365:.039)*(f.cn?1:1.18)),span=Math.min(room-size-gap,Math.round(label.length*font*(f.cn?1:.49)));
      const x=m.x-(span+size+gap)/2;
      symbol(c,info[1],x+size/2,m.ly,size,color);
      text(c,label,x+size+gap+span/2,m.ly,font,color,span,!f.cn);
    }
    if(f.label)text(c,f.label,cx,g.barY,px(.031),a,px(.314));
    const {disc,rect}=K.tools(c),sep=px(.031*f.size/100),radius=Math.max(1,px(.010*f.size/100));
    for(const sign of [-1,1]){
      const y=g.y+sep*sign;
      if(g.kind==='track'||g.kind==='bau')rect(cx-radius,y-radius,2*radius,2*radius,a);
      else if(g.kind==='deco'){c.save();c.translate(cx,y);c.rotate(PI/4);rect(-radius,-radius,2*radius,2*radius,a);c.restore();}
      else disc(cx,y,radius,a);
    }
  }
  Object.assign(K,{studioBase,loadArt,artLoaded:()=>pictures.size===4});
})(window.K);
