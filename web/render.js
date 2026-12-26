'use strict';
(function(K) {
  const pi=Math.PI;
  const cache=new Map(), measures=new Map();
  function fontCss(key,px) {
    const f=K.fonts.find(a=>a[0]===key)||K.fonts[0];
    return f[3]+' '+px+'px '+f[1]+', sans-serif';
  }
  function drawSymbol(c,id,x,y,size,color) {
    const shape={
      foot:'M8 14c-3 0-4-2-4-5s1-6 4-6c2.5 0 3.7 3 3.5 6.5L11 14z M5 17h6v2a3 3 0 0 1-6 0z M15 6c0-2.3 1-4 3-4s3 2 3 5c0 2.5-.8 4.5-3 4.5h-3z M15 14h5v2a2.5 2.5 0 0 1-5 0z',
      heart:'M12 21C10 19 2 14 2 8.5 2 5 4 3 7 3c2.2 0 4 1.4 5 3 1-1.6 2.8-3 5-3 3 0 5 2 5 5.5C22 14 14 19 12 21Z',
      fire:'M13 1c1 6-5 7-4 11 1.5-.4 3-2.3 4-4 5 3 7 6 6 10-1 3-4 5-7 5s-8-2-8-7C4 10 10 8 13 1Z',
      stairs:'M2 20h5v-5h5v-5h5V5h5',route:'M6 6h11a3 3 0 1 1 0 6H7a3 3 0 1 0 0 6h11M5 4a2 2 0 1 1 0 4 2 2 0 1 1 0-4M19 16a2 2 0 1 1 0 4 2 2 0 1 1 0-4',
      activity:'M1 13h5l3-9 5 16 3-10 2 3h4',target:'M12 2a10 10 0 1 0 10 10 M12 7a5 5 0 1 0 5 5 M12 12l8-8M17 4h3v3',
      battery:'M2 7h17v10H2zM22 10v4M6 10v4M9 10v4M12 10v4M15 10v4'
    }[id];
    if(!shape)return;
    c.save();c.translate(x-size/2,y-size/2);c.scale(size/24,size/24);
    c.lineJoin=c.lineCap='round';c.lineWidth=2.25;c.strokeStyle=c.fillStyle=color;
    const path=new Path2D(shape);
    if(['foot','heart','fire'].includes(id))c.fill(path);else c.stroke(path);
    c.restore();
  }
  function dateBox(f,px){
    const zh=f.dateStyle==='zh';
    return {key:'grotesk',w:px(zh?.042:.035),h:px(zh?.05:.046),zh,
      chars:zh?' 0123456789.ZABCDEFG':f.dateStyle==='en'?' 0123456789.MONTUEWDFRISAH':'0123456789.'};
  }
  function geom(f,w) {
    if(K.panel?.(f))return K.panelGeometry(f,w);
    const px=v=>Math.round(v*w), p=f.layout==='plain', s=f.layout==='split';
    const size=f.size*.01;
    const glyph=(k,width,height,chars)=>({key:k,w:px(width),h:px(height),chars});
    const time=glyph(f.font,(s?.173:.149)*size,(s?.222:.227)*size,'0123456789');
    const date=dateBox(f,px);
    const data=glyph('barlow',.032*f.dataSize/100,.053*f.dataSize/100,'0123456789.%-k');
    const tiny=glyph('mono',.031,.042,'0123456789:');
    const hasStats=f.data.some(id=>id!=='none');
    const clockOnly=!hasStats&&!f.date&&!f.label&&f.bar==='none';
    const wanted=px((clockOnly&&f.theme==='pure'?.500:p?.509:.576)+f.shift/100);
    const bottom=px(p?.657:.714)-Math.ceil(time.h/2);
    const y=hasStats?Math.min(wanted,bottom):wanted,gap=px(.044*size),cx=px(.5);
    const splitCenter=px(hasStats?.399:.5);
    const digit=s?
      [[splitCenter-time.w,px(.356+f.shift/150)-Math.floor(time.h/2)],
       [splitCenter-time.w,px(.616+f.shift/150)-Math.floor(time.h/2)]]:
      [[cx-Math.round(gap/2)-time.w*2,y-Math.floor(time.h/2)],
       [cx+Math.round(gap/2),y-Math.floor(time.h/2)]];
    let slots=f.data.map((id,i)=>({id,i})).filter(v=>v.id!=='none');
    slots=slots.map(({id,i},j)=>{
      const h=slots.length,tx=(j-(h-1)/2);
      return {id,i,x:px(s?.72:.5+(h===2?.27:.224)*tx),y:px(s?.53+.177*tx:p?.761:.818)};
    });
    const dy=px(s?.133:p?.281:.126);
    const barY=px(p?.852:.898),seg=Math.max(3,px(.019)),barW=seg*16;
    let dateColor=!f.photo&&f.layout==='ridge'&&['summit','forest'].includes(f.theme)?'#191817':f.text;
    if(f.layout==='plain'&&!f.photo&&f.theme==='pure')dateColor=f.accent;
    return {w,px,time,date,data,tiny,digit,cx,y,gap,slots,dy,dateColor,barY,seg,barW,
      barX:cx-Math.round(barW/2),barH:Math.max(2,px(.010)),barGap:Math.max(1,px(.004)),
      iconH:px(.049),s,p};
  }
  function measure(c,key){
    if(!measures.has(key)){
      c.save();c.font=fontCss(key,200);c.textBaseline='alphabetic';c.textAlign='left';
      const nums=Array.from('023456789').map(t=>c.measureText(t));
      measures.set(key,{w:Math.max(...nums.map(m=>m.actualBoundingBoxLeft+m.actualBoundingBoxRight)),asc:Math.max(...nums.map(m=>m.actualBoundingBoxAscent)),des:Math.max(...nums.map(m=>m.actualBoundingBoxDescent))});
      c.restore();
    }
    return measures.get(key);
  }
  // Seven weekdays and the prefix 周 drawn as simple strokes. ASCII atlas slots keep the
  // result readable regardless of the watch's installed system language or font package.
  const weekStrokes={
    Z:'M1 13L2 11V1H12V13H10 M4 4H10 M7 2V6 M3.5 6H10.5 M5 11V8H9V11Z',
    A:'M3 13V1.5H11V13M3 7H11M3 12H11',
    B:'M1 7H13',C:'M2.3 3H11.7M1 11H13',D:'M2 2H12M3 6.6H11M1 12H13',
    E:'M1 12.5V2H13V12.5M1 12H13M5 2V5Q5 8 2 9M9 2V7.5Q9 9 12.5 8.5',
    F:'M2 2H12M6.5 2L4 12M3 6H10.5L10 12M1 12H13',
    G:'M6 1L8 3M1 5H13M5 7.5L1.5 12.5M9 7.5L12.5 12.5'};
  const weekDays=['SUN','MON','TUE','WED','THU','FRI','SAT'];
  function dateText(f,clock) {
    let date=pad(clock.month)+'.'+pad(clock.day);
    if(f.dateStyle==='dm')return pad(clock.day)+'.'+pad(clock.month);
    if(f.dateStyle==='md')return date;
    return (f.dateStyle==='zh'?'Z'+'ABCDEFG'[Math.max(0,weekDays.indexOf(clock.week))]:clock.week)+' '+date;
  }
  function glyph(c,box,ch,x,y,color) {
    if(ch===' ')return;
    if(box.zh&&weekStrokes[ch]){
      c.save();c.translate(x,y);c.scale(box.w/14,box.h/14);c.strokeStyle=color;
      c.lineCap='butt';c.lineJoin='round';c.lineWidth=1.55;c.stroke(new Path2D(weekStrokes[ch]));c.restore();return;
    }
    const m=measure(c,box.key);
    c.save();c.font=fontCss(box.key,200);c.fillStyle=color;
    c.textAlign='left';c.textBaseline='alphabetic';
    const g=c.measureText(ch),bw=g.actualBoundingBoxLeft+g.actualBoundingBoxRight;
    const small=box.chars.length>10;
    const sx=box.w*(box.zh?.76:small?.88:.90)/Math.max(m.w,bw||1);
    const sy=box.h*(small?.91:.97)/(m.asc+m.des);
    c.translate(x+box.w*.5,y+box.h*.5);c.scale(sx,sy);
    c.fillText(ch,g.actualBoundingBoxLeft-bw/2,(m.asc-m.des)/2);
    c.restore();
  }
  function string(c,box,text,x,y,col) {
    Array.from(text).forEach((ch,i)=>glyph(c,box,ch,x+i*box.w,y,col));
  }
  function centered(c,b,text,x,y,col){
    string(c,b,text,x-Math.floor(b.w*text.length/2),y-Math.floor(b.h/2),col);
  }
  const pad=n=>String(n).padStart(2,'0');
  function base(c,f,g,ref,display) {
    if(g.kind){K.panelBase(c,f,g,ref,display);return;}
    const {w,px,s,cx,y,slots,iconH,barX,barY,barW,seg,barH,barGap}=g;
    c.save();c.scale(w/600,w/600);K.drawArt(c,f,ref);c.restore();
    const {disc,rect}=K.tools(c);
    if(!s){
      const sep=px(.043*f.size/100),radius=px(.012*f.size/100);
      disc(cx,y-sep,radius,f.accent);disc(cx,y+sep,radius,f.accent);
    }
    for(const a of slots)drawSymbol(c,K.metrics[a.id][1],a.x,a.y-px(.068),iconH,f.accent);
    if(f.label){
      c.save();c.font='bold '+px(.039)+'px "Microsoft YaHei UI","Microsoft YaHei",sans-serif';
      c.textBaseline='middle';c.textAlign='center';c.fillStyle=f.accent;c.fillText(f.label,cx,barY,px(.415));c.restore();
    }else if(f.bar!=='none'){
      for(let i=0;i<16;i++)rect(barX+i*seg,barY,seg-barGap,barH,K.mix(f.ink,f.accent,.23));
    }
  }
  function dynamic(c,f,g,clock,ambient=false) {
    const {w,cx,dy,digit,date,dateColor,slots,barX,barY,seg,barH,barGap}=g;
    let hh=pad(f.hour12?(clock.h%12||12):clock.h),mm=pad(clock.m);
    if(ambient){
      c.fillStyle='#000';c.fillRect(0,0,w,w);
      centered(c,g.tiny,hh+':'+mm,g.px(.5)+g.px([-.055,0,.055,0][clock.m%4]),g.px(.5)+g.px([0,-.07,0,.07][clock.m%4]),'#bfbfbf');return;
    }
    if(f.motion&&f.motion!=='off')K.drawMotion(c,f,g,clock);
    string(c,g.time,hh,...digit[0],f.text);
    string(c,g.time,mm,...digit[1],f.dual?f.accent:f.text);
    if(f.date) centered(c,date,dateText(f,clock),cx,dy,dateColor);
    if(g.kind){K.panelLive(c,f,g,clock,centered);return;}
    for(const a of slots)centered(c,g.data,K.metrics[a.id][2],a.x,a.y,f.text);
    if(f.bar!=='none'&&!f.label){
      c.fillStyle=f.accent;
      for(let i=0;i<Math.floor(16*(f.bar==='steps'?.6482:.84));i++)c.fillRect(barX+i*seg,barY,seg-barGap,barH);
    }
  }
  function paint(canvas,f,opts={}) {
    const {d=K.devices[0],real=false,clock=K.demo,ref=null,w=640,circle=true,ambient=false}=opts;
    const size=real?d.size:w;
    const key=JSON.stringify([f,size,real,d.type,f.photo?ref?.src?.slice(-80):'']);
    const g=geom(f,size);
    let bg=cache.get(key);
    if(!bg) {
      bg=K.surface(size); const c=bg.getContext('2d',{willReadFrequently:true});
      base(c,f,g,ref,real?d.type:null);
      if(real)K.quantize(c,d.type,!g.kind&&d.type==='MIP');
      if(cache.size>=16)cache.delete(cache.keys().next().value);
      cache.set(key,bg);
    }
    canvas.width=canvas.height=size;
    const c=canvas.getContext('2d',{willReadFrequently:true});
    c.save();if(circle){c.beginPath();c.arc(size/2,size/2,size/2,0,Math.PI*2);c.clip();}
    c.drawImage(bg,0,0); dynamic(c,f,g,clock,ambient);c.restore();
    if(real)K.quantize(c,d.type,false);
    return canvas;
  }
  function hitPart(f,x,y){
    const g=geom(f,600);x*=600;y*=600;
    if(g.kind&&K.panelHit(g,x,y))return 'data';
    if((f.label||f.bar!=='none')&&Math.abs(y-g.barY)<35&&Math.abs(x-g.cx)<150||f.date&&Math.abs(y-g.dy)<31&&Math.abs(x-g.cx)<130)return 'data';
    if(g.slots.some(a=>Math.abs(a.x-x)<64&&Math.abs(y-(a.y-19))<51))return 'data';
    if(g.digit.some(([a,b])=>x>a-15&&x<a+g.time.w*2+15&&y>b-6&&y<b+g.time.h+6))return 'type';
    return 'art';
  }
  function atlas(name,b,mono) {
    const chars=Array.from(new Set(b.chars)).sort(),cols=Math.min(6,chars.length),rows=Math.ceil(chars.length/cols);
    const sheet=K.surface((b.w+2)*cols,(b.h+2)*rows),c=sheet.getContext('2d',{willReadFrequently:true});
    const lines=['info face="'+name+'" size=-'+b.h+' bold=0 italic=0 charset="" unicode=1 stretchH=100 smooth=1 aa=1 padding=0,0,0,0 spacing=1,1 outline=0',
      'common lineHeight='+b.h+' base='+b.h+' scaleW='+sheet.width+' scaleH='+sheet.height+' pages=1 packed=0 alphaChnl=1 redChnl=0 greenChnl=0 blueChnl=0',
      'page id=0 file="'+name+'.png"','chars count='+chars.length];
    chars.forEach((ch,i)=>{
      const x=(i%cols)*(b.w+2)+1,y=Math.floor(i/cols)*(b.h+2)+1;
      glyph(c,b,ch,x,y,'#ffffff');
      lines.push('char id='+ch.charCodeAt(0)+' x='+x+' y='+y+' width='+b.w+' height='+b.h+' xoffset=0 yoffset=0 xadvance='+b.w+' page=0 chnl=15');
    });
    if(mono){
      const img=c.getImageData(0,0,sheet.width,sheet.height);
      for(let i=3;i<img.data.length;i+=4)img.data[i]=img.data[i]>=110?255:0;
      c.putImageData(img,0,0);
    }
    return {png:sheet.toDataURL('image/png'),fnt:lines.join('\n')+'\n'};
  }
  function launcher(size){
    const c=K.surface(size),x=c.getContext('2d');x.scale(size/48,size/48);
    const {disc,shape}=K.tools(x);
    disc(24,24,23,'#191a19');shape([[6,32],[21,12],[25,19],[15,32]],'#ff7236');
    shape([[18,32],[30,15],[42,32],[34,32],[30,26],[26,32]],'#fff7e6');return c.toDataURL('image/png');
  }
  function exportResources(f,d,ref) {
    const g=geom(f,d.size),bg=K.surface(d.size),c=bg.getContext('2d',{willReadFrequently:true});
    base(c,f,g,ref,d.type);K.quantize(c,d.type,!g.kind&&d.type==='MIP');
    // The screen center is independent of the clock's horizontal offset.
    const radius=d.size/2;
    c.globalCompositeOperation='destination-in';c.beginPath();c.arc(radius,radius,radius+1,0,2*pi);c.fill();
    c.globalCompositeOperation='destination-over';c.fillStyle='#000';c.fillRect(0,0,d.size,d.size);
    const resources={'Dial.png':bg.toDataURL('image/png'),'Launcher.png':launcher(d.icon)};
    for(const [id,key] of [['TimeDigits','time'],['SmallDigits','data'],['DayText','date'],['SleepDigits','tiny']]) {
      if(key==='date'&&!f.date||key==='tiny'&&d.type!=='AMOLED'||key==='data'&&!g.slots.length&&!g.zone)continue;
      const a=atlas(id,g[key],d.type==='MIP');resources[id+'.png']=a.png;resources[id+'.fnt']=a.fnt;
    }
    return resources;
  }
  const ready=()=>Promise.all([...K.fonts.map(f=>document.fonts.load(fontCss(f[0],100),'0123456789')),K.loadArt()]).then(()=>{measures.clear();cache.clear();});
  Object.assign(K,{geom,dateBox,dateText,paint,fontCss,drawSymbol,hitPart,exportResources,ready,launcher,drawBase:base,clearCache:()=>cache.clear()});
})(window.K);
