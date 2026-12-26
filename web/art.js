'use strict';
// Deterministic landscapes. The same seed drives previews, the exported bitmap, and thumbnails.
(function (K) {
  const PI=Math.PI, TAU=2*PI;
  const rgb=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
  const asHex=v=>'#'+v.map(x=>Math.round(Math.max(0,Math.min(x,255))).toString(16).padStart(2,'0')).join('');
  function mix(a,b,t){let x=rgb(a),y=rgb(b);return asHex(x.map((c,i)=>c*(1-t)+y[i]*t));}
  function luma(col){const v=rgb(col);return (v[0]*.213+v[1]*.715+v[2]*.072)/255;}
  function surface(w,h=w){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  function tools(c) {
    const shape=(pts,col)=>{c.fillStyle=col;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();};
    const line=(pts,col,w=1)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();};
    const disc=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();};
    const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
    const grad=(stops,y0=0,y1=600)=>{let g=c.createLinearGradient(0,y0,0,y1);stops.forEach(([t,col])=>g.addColorStop(t,col));return g;};
    return {shape,line,disc,rect,grad};
  }
  function pine(c,x,y,h,color,r) {
    const {shape}=tools(c),w=h*(.13+r()*.13);
    shape([[x,y-h],[x+w*.07,y],[x-w*.07,y]],color);
    for(let i=1;i<=6;i++) {
      const b=i/7,a=(i-1)/9,X=w*(.16+b*.81);
      shape([[x,y-h*(1-a)],[x+X*(.64+.4*r()),y-h*(1-b)],[x,y-h*(1-b+.04)],[x-X*(.6+.5*r()),y-h*(1-b)]],color);
    }
  }
  function ridge(points,r,amp=8,step=3) {
    const out=[];
    function part(x,y,X,Y,m) {
      if(X-x<step){out.push([x,y]);return;}
      const t=.38+.24*r(),a=x+(X-x)*t,b=y+(Y-y)*t+(r()-.5)*m*2;
      part(x,y,a,b,m*.64); part(a,b,X,Y,m*.64);
    }
    for(let i=1;i<points.length;i++)part(...points[i-1],...points[i],amp);
    return out.concat([points.at(-1)]);
  }
  function forestLine(c,pts,col,r,h=22) {
    const {shape}=tools(c);let list=ridge(pts,r,6,3.5);
    shape([...list,[650,620],[-50,620]],col);
    for(const [x,y] of list)pine(c,x,y+4,h*(.24+r()),col,r);
  }
  function birds(c,x,y,col,s=1) {
    c.save();c.translate(x,y);c.scale(s,s);c.fillStyle=col;
    for(const [a,b,k] of [[0,5,1],[29,-8,.78],[54,-3,.57]]){
      c.beginPath();c.moveTo(a-11*k,b-5*k);c.quadraticCurveTo(a-3*k,b-4*k,a,b);
      c.quadraticCurveTo(a+5*k,b-6*k,a+11*k,b-5*k);c.quadraticCurveTo(a+4*k,b-3*k,a,b+3*k);
      c.quadraticCurveTo(a-6*k,b-3*k,a-11*k,b-5*k);c.fill();
    }c.restore();
  }
  function alpine(c,r,f) {
    const {shape,line,disc,rect,grad}=tools(c),a=mix(f.accent,'#ff7134',.22),base=f.ink;
    const xSun=372+r()*49,ySun=148+r()*12;
    rect(0,0,600,600,grad([[0,mix(a,'#94221a',.28)],[.22,mix(a,'#ffb766',.55)],[.38,'#ffe1a4'],[.65,base]]));
    disc(xSun,ySun,54,mix('#fffad9',a,.055));
    for(let i=0;i<25;i++){
      const x=r()*760-100,y=67+r()*137,w=r()*115+18,h=1+r()*3;
      if(x<355&&x+w>230&&y<90)continue;
      c.globalAlpha=r()*.45+.25;
      shape([[x,y],[x+w*.24,y-h*.65],[x+w*.54,y-h],[x+w*.68,y-h*.3],[x+w,y],[x+w*.61,y+.7],[x,y+.6]],i%3?'#ffe1a4':a);
    }
    c.globalAlpha=1;
    const back=pts=>[...ridge(pts,r,9,3),[630,610],[-10,610]];
    shape(back([[-10,195],[70,157],[95,180],[138,146],[176,176],[235,159],[265,195],[353,199],[440,152],[480,180],[570,147],[625,198]]),mix(a,'#fddeab',.27));
    shape(back([[-5,205],[96,195],[170,164],[233,202],[259,207],[362,200],[436,176],[465,192],[495,170],[630,207]]),mix(a,'#8f3540',.25));
    function peak(x,y,w,h,shade,light,snow) {
      let contour=ridge([[x-w*.64,y+h],[x-w*.31,y+h*.48],[x-w*.22,y+h*.47],[x-w*.1,y+h*.15],[x-w*.068,y+h*.15],[x,y],[x+w*.09,y+h*.22],[x+w*.14,y+h*.21],[x+w*.27,y+h*.58],[x+w*.34,y+h*.56],[x+w*.60,y+h]],r,h*.055,1.8);
      let poly=[...contour,[x+w*.6,500],[x-w*.64,500]];
      shape(poly,shade);
      c.save();c.clip();
      const slope=ridge([[x-w*.11,y+h],[x-w*.07,y+h*.74],[x-w*.015,y+h*.44],[x-w*.025,y+h*.24],[x,y]],r,h*.062,1.8);
      shape([...slope,[x+w,y-10],[x+w,y+h],[x,y+h]],light);
      for(let i=0;i<128;i++){
        const t=r(),q=r(),side=q<.50?1:-1;
        const xx=x+side*t*w*.46,yy=y+t*h*(1.00+r()*.52)+r()*h*.42;
        const d=.05+r()*.24;
        const far=xx+(side*.48-.15)*w*d, bot=yy+h*d;
        const mid=xx+side*w*d*(.055+r()*.32);
        const col=side>0?(i%4?mix(light,snow,.15+r()*.67):mix(shade,light,.4)):mix(shade,light,r()*.48);
        shape([[xx,yy],[mid,yy+h*d*.27],[far,bot],[xx+w*d*(side*.12-.2),yy+h*d*.49]],col);
      }
      shape([[x,y],[x+w*.085,y+h*.19],[x+w*.12,y+h*.23],[x+w*.25,y+h*.59],[x+w*.105,y+h*.29],[x+w*.112,y+h*.38],[x+.035*w,y+h*.2],[x+w*.047,y+h*.343],[x-w*.01,y+h*.193]],snow);
      shape([[x,y],[x-w*.13,y+h*.314],[x-w*.08,y+h*.217],[x-w*.147,y+h*.46],[x-.024*w,y+h*.21]],mix(shade,snow,.54));
      c.restore();
    }
    peak(152,156+r()*20,324,121,mix('#382c3d',a,.32),mix('#e28b5f',a,.42),'#ffdb9e');
    peak(475,177+r()*16,257,102,mix('#382333',a,.25),mix('#ff9659',a,.35),'#ffd5a2');
    const peakX=239+r()*55;
    peak(peakX,105+r()*17,350,168,mix(base,'#833829',.6),mix(a,'#ffb371',.55),'#fff3c8');
    const shade=mix(base,'#933326',.43);
    shape(back([[-4,230],[75,191],[168,225],[247,253],[330,250],[450,225],[562,186],[628,171]]),shade);
    forestLine(c,[[-7,205],[127,245],[196,261],[293,275],[386,256],[488,228],[618,216]],mix(base,'#7b3730',.28),r,18);
    forestLine(c,[[-10,234],[71,236],[137,262],[238,273],[341,290],[493,260],[610,225]],base,r,30);
    for(let i=0;i<15;i++){let x=i<8?56+r()*92:475+r()*91;pine(c,x,282,24+r()*65,base,r);}
    birds(c,159+r()*18,115+r()*15,mix(base,'#703524',.34),.78);
    rect(0,263,600,340,grad([[0,base+'00'],[.26,base],[1,mix(base,'#000000',.66)]],263,600));
  }
  function ocean(c,r,f) {
    const {shape,disc,line,rect,grad}=tools(c),a=f.accent,ink=f.ink;
    rect(0,0,600,600,grad([[0,ink],[.26,mix(a,ink,.50)],[.36,mix(a,'#ffffff',.33)],[.37,mix(ink,a,.54)],[.64,ink]]));
    for(let n=0;n<110;n++){const x=r()*600,y=r()*165;if(Math.abs(x-300)>78||y>91)disc(x,y,.33+r()*1.2,'#dbeeffbd');}
    const x=248+r()*147;
    disc(x,153,42,mix(a,'#ffffff',.83));
    for(let i=0;i<3;i++){
      const list=ridge([[0,180+i*19],[64,139+i*23],[87,138+i*20],[161,182+i*13],[205,186+i*15],[290,220+i*8],[338,191+i*20],[425,178+i*17],[500,142+i*26],[620,131+i*17]],r,9,2);
      shape([...list,[620,219],[-2,219]],mix(ink,a,.42-i*.16));
    }
    for(let i=0;i<180;i++){
      const y=221+r()*102,w=r()*47+2,x1=r()*620-20;
      rect(x1,y,w,.4+r()*1.3,mix(ink,a,r()*.38+.16));
      if(i%3===0)rect(x+(r()-.5)*(y-181)*1.29-w*.33,y,w*.6,r()*2+.7,mix(a,'#fffbea',r()*.84));
    }
    const wave=(offset,ampl,col)=>{
      let pts=[];for(let x=-10;x<=615;x+=2)pts.push([x,offset+ampl*(Math.sin(x/66)+.39*Math.sin(x/24)+.1*Math.sin(x/4))+r()*3]);
      line(pts,mix(a,'#ffffef',.26),3.6);shape([...pts,[615,604],[-10,604]],col);
    };
    wave(273,14,mix(ink,a,.33));wave(292,23,mix(ink,a,.14));wave(310,20,ink);
    rect(0,218,600,383,grad([[0,ink+'00'],[.29,ink+'ef'],[.72,ink],[1,'#01060b']],218,600));
    birds(c,150,154,ink,.72);
  }
  function forest(c,r,f) {
    const {disc,rect,grad,shape}=tools(c),a=f.accent,ink=f.ink;
    rect(0,0,600,600,grad([[0,mix(a,'#557e7a',.34)],[.32,mix(a,'#ffffdf',.77)],[.60,ink]]));
    disc(245+r()*110,159,45,'#fff4cb');
    for(let i=0;i<3;i++){
      let points=[];for(let x=-10;x<650;x+=20)points.push([x,165+26*i+25*Math.sin(x/66+i*2.45)+r()*6]);
      shape([...points,[640,500],[-10,500]],mix(a,ink,.21+i*.17));
      rect(0,171+i*26,600,66,grad([[0,'#ebf9e200'],[.78,'#e3ffec80'],[1,'#e3ffec00']],171+i*26,237+i*26));
    }
    forestLine(c,[[-10,198],[150,226],[275,263],[386,251],[533,202],[610,179]],mix(a,ink,.72),r,36);
    forestLine(c,[[-10,215],[155,246],[304,284],[404,274],[515,240],[620,215]],ink,r,51);
    for(let i=0;i<28;i++){const x=r()*125;pine(c,i%2?x+15:584-x,304,70+r()*(167-x*.45),ink,r);}
    rect(0,260,600,340,grad([[0,ink+'00'],[.21,ink],[1,mix(ink,'#000000',.62)]],260,600));
    birds(c,337,109,ink,.87);
  }
  function space(c,r,f) {
    const {disc,line,rect,grad}=tools(c),a=f.accent,ink=f.ink;
    rect(0,0,600,600,grad([[0,ink],[.3,mix(a,ink,.69)],[.61,ink]]));
    for(let n=0;n<420;n++){
      const x=r()*620,y=r()*320; if(x>206&&x<399&&y<86)continue;
      const z=r();disc(x,y,.28+z*z*1.58,mix(a,'#ffffff',r()));
      if(z>.958){line([[x-4,y],[x+4,y]],'#fff9f6',.7);line([[x,y-5],[x,y+5]],'#fff9f6',.7);}
    }
    const x=248+r()*82,y=184;
    c.save();c.translate(x,y);c.rotate(-.33);
    const ring=(start,end,alpha)=>{for(let i=0;i<12;i++){
      c.beginPath();c.ellipse(0,0,134+i*6,18+i*2.5,0,start,end);
      c.strokeStyle=mix(a,'#fff8e4',r()*.82);c.globalAlpha=alpha*(.4+r()*.6);c.lineWidth=i===7?6:1.8;c.stroke();
    }c.globalAlpha=1;};
    ring(PI,TAU,.69);
    const g=c.createRadialGradient(-53,-51,4,-11,-24,98);
    g.addColorStop(0,'#ffebd9');g.addColorStop(.38,a);g.addColorStop(.77,mix(a,ink,.43));g.addColorStop(.98,ink);g.addColorStop(1,mix(a,'#fff2ef',.17));
    disc(0,0,76,g);ring(0,PI,.95);c.restore();
    disc(445,106,8,mix(a,'#ffffff',.5));disc(130,176,14,mix(a,ink,.34));
    rect(0,230,600,370,grad([[0,ink+'00'],[.3,ink],[1,mix(ink,'#000000',.55)]],230,600));
  }
  function instrument(c,r,f,plain) {
    const {line,rect,disc}=tools(c),a=f.accent,ink=f.ink;
    rect(0,0,600,600,ink);c.save();c.translate(300,300);
    if(!plain) {
      const angle=-.25+r()*.48;
      c.save();c.rotate(angle);
      for(let i=-24;i<25;i++)line([[-400,i*15],[400,i*15-244]],mix(ink,a,.05),2);
      c.restore();
    }
    let limit=12+Math.floor(r()*18);
    // Keep the original preset, vary tick density and dial marks for each remix.
    const mark=f.seed===128?0:f.seed%3+1;
    for(let i=0;i<120;i++){
      let z=i%5===0;
      if(!plain||i%2===0){
        let col=plain?(z?a:mix(ink,a,.31)):(i>3&&i<limit?a:mix(ink,a,z?.52:.27));
        if(!plain||z||mark!==1&&i%(mark===2?2:4)===0)
          line([[0,-287],[0,-(z?(mark===3?259:267):279)]],col,z?(mark===2?3:4):2);
      }c.rotate(PI/60);
    }c.restore();
    if(!plain) {
      c.beginPath();c.arc(300,300,255,-PI*.4,-PI*.4+.6+r()*.58);c.lineWidth=7;c.strokeStyle=a;c.stroke();
      c.beginPath();c.arc(300,300,255,PI*.54,PI*.99);c.lineWidth=3;c.strokeStyle=mix(a,ink,.29);c.stroke();
    } else {
      if(mark===1)line([[273,128],[327,128]],a,4);
      else if(mark===2){disc(300,128,12,a);disc(300,128,7,ink);}
      else if(mark===3)for(let i=-2;i<=2;i++)rect(298+i*12,128-(3-Math.abs(i))*3,4,(3-Math.abs(i))*6,a);
      else for(let i=0;i<3;i++)disc(284+i*16,128,i===1?4:2,a);
    }
  }
  function drawArt(c,f,bitmap) {
    const r=K.rng(f.seed);
    c.save();
    if(f.photo&&bitmap){
      const scale=600/Math.min(bitmap.width,bitmap.height)*(f.zoom/100),w=bitmap.width*scale,h=bitmap.height*scale;
      c.drawImage(bitmap,(600-w)*(f.photoX/100),(600-h)*(f.photoY/100),w,h);
      const {rect,grad}=tools(c),q=f.shade*.01;
      c.fillStyle='rgba(0,0,0,'+q+')';c.fillRect(0,0,600,600);
      rect(0,0,600,600,grad([[0,'#00000088'],[.29,'#00000000'],[.86,'#00000097'],[1,'#000000cb']]));
    } else {
      [alpine,ocean,forest,space,(c,r,f)=>instrument(c,r,f,false),(c,r,f)=>instrument(c,r,f,true)][K.theme(f.theme).art](c,r,f);
    }
    if(f.layout!=='ridge'&&!f.photo&&K.theme(f.theme).art<4){
      const {rect,grad}=tools(c);
      rect(0,0,600,600,grad([[0,'#0000004d'],[.36,'#00000093'],[.68,'#0000003a'],[1,'#00000000']]));
    }
    c.restore();
  }
  // Ordered dithering preserves narrow ridgelines on Garmin's 4×4×4 MIP palette.
  function quantize(c,display,dither=true) {
    const data=c.getImageData(0,0,c.canvas.width,c.canvas.height),v=data.data,w=data.width;
    const matrix=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
    for(let j=0;j<v.length;j+=4) {
      if(!v[j+3]) continue;
      const p=j>>2,lum=Math.max(v[j],v[j+1],v[j+2]);
      if(display==='MIP'&&lum<33){v[j]=v[j+1]=v[j+2]=0;continue;}
      const offset=dither?(matrix[(p%w&3)+((p/w|0)&3)*4]-7.5)/20:0;
      for(let k=0;k<3;k++){
        const n=display==='MIP'?3:k===1?63:31;
        v[j+k]=Math.round(Math.max(0,Math.min(n,Math.round(v[j+k]*n/255+offset)))*255/n);
      }
    }
    c.putImageData(data,0,0);
  }
  function extractPalette(image) {
    const s=surface(48),c=s.getContext('2d');c.drawImage(image,0,0,48,48);
    const v=c.getImageData(0,0,48,48).data,bins=new Map();
    for(let i=0;i<v.length;i+=4) {
      const col=[v[i],v[i+1],v[i+2]],key=col.map(x=>x>>5).join('-');
      const box=bins.get(key)||{n:0,acc:[0,0,0]};
      box.n++;box.acc=col.map((x,j)=>box.acc[j]+x);bins.set(key,box);
    }
    const candidates=[...bins.values()].map(o=>{
      const a=o.acc.map(x=>x/o.n),h=asHex(a);
      return {h,b:luma(h),weight:Math.sqrt(o.n)*(1+Math.max(...a)-Math.min(...a))};
    }).sort((a,b)=>b.weight-a.weight);
    const bright=candidates.find(o=>o.b>.38&&o.b<.92)?.h||mix(candidates[0].h,'#ffffff',.56);
    const dark=candidates.find(o=>o.b<.3)?.h||candidates[0].h;
    return [bright,mix(dark,'#000000',.62),...candidates.filter(v=>v.h!==bright&&v.h!==dark).slice(0,3).map(v=>v.h)];
  }
  Object.assign(K,{rgb,asHex,mix,luma,tools,surface,drawArt,quantize,extractPalette});
})(window.K);
