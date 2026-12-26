'use strict';
(function(K){
  const rad=Math.PI/180;
  const arcPath=(c,x,y,r,start,span,color,size)=>{
    c.save();c.lineWidth=size;c.lineCap='butt';c.strokeStyle=color;
    c.beginPath();c.arc(x,y,r,start*rad,(start+span)*rad,span<0);c.stroke();c.restore();
  };
  const marks={
    fall:'M2 5 9 12 13 9 22 19M15 19H22V12',
    oxygen:'M12 2Q4 11 4 14A8 8 0 0 0 20 14Q20 10 12 2Z M7 14H10L12 11L14 17L16 14H18',
    cloud:'M6 18a4 4 0 1 1 0-8 6 6 0 0 1 11-1 4.6 4.6 0 0 1 0 9Z',
    eye:'M2 12Q12 -3 22 12Q12 27 2 12Z M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12Z',
    compass:'M20 4 15 15 4 20 9 9Z M9 9L15 15',
    sunup:'M2 20H22M5 17A7 7 0 0 1 19 17M12 2V8M9 5L12 2L15 5M6 8L4 6M18 8L20 6',
    sundown:'M2 20H22M5 17A7 7 0 0 1 19 17M12 2V8M9 5L12 8L15 5M6 8L4 6M18 8L20 6',
    globe:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M2 12H22M12 2Q3 12 12 22Q21 12 12 2',
    mountain:'M1 19 9 4 14 12 17 8 23 19ZM6 10 9 12 11 9',rise:'M2 19 9 12 13 15 22 5M15 5H22V12',
    thermo:'M10 14V5a3 3 0 116 0v9a5 5 0 11-6 0Z M13 9V18M13 18h.2',
    gauge:'M3 18a10 10 0 1118 0ZM12 15l5-6M7 9l1 1M12 6v1',
    water:'M12 2Q5 10 5 14a7 7 0 1014 0Q19 10 12 2ZM9 15q0 2 3 3',
    wind:'M2 8h10a3 3 0 10-3-3M4 12h15a3 3 0 10-3-3M2 16h11a3 3 0 11-3 3',
    rain:'M6 14a4 4 0 010-8 6 6 0 0111 0 4 4 0 010 8ZM7 17 5 20M13 17 11 21M19 17 17 20',
    sun:'M17 12a5 5 0 11-10 0 5 5 0 0110 0ZM12 1v2M12 21v2M1 12h2M21 12h2M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2',
    bolt:'M14 1 4 14H11L10 23 20 10H13Z',waves:'M2 6q3-4 10 0t10 0M2 12q3-4 10 0t10 0M2 18q3-4 10 0t10 0',
    lungs:'M12 2v8L6 16m6-6 6 6M9 8C5 8 2 17 2 20q7 2 7-2ZM15 8C19 8 22 17 22 20q-7 2-7-2Z',
    restore:'M4 5v6H10M4 10a9 9 0 111 7M12 8v5l3 2',
    chat:'M3 4h18v13h-9l-6 4v-4H3ZM7 9h10M7 12h7',
    alarm:'M20 13a8 8 0 11-16 0 8 8 0 0116 0ZM12 8v5l3 2M2 6l4-4M18 2l4 4M7 20l-2 2M17 20l2 2'
  };
  function symbol(c,id,x,y,size,color){
    if(!marks[id])return K.drawSymbol(c,id,x,y,size,color);
    c.save();c.translate(x-size/2,y-size/2);c.scale(size/24,size/24);c.strokeStyle=c.fillStyle=color;
    c.lineJoin=c.lineCap='round';c.lineWidth=2.15;const p=new Path2D(marks[id]);
    if(id==='bolt')c.fill(p);else c.stroke(p);c.restore();
  }
  function text(c,s,x,y,px,color,max,en=false){
    c.save();c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;
    c.font=(en?'700 ':'bold ')+px+'px '+(en?'Barlow, ':'')+'"Microsoft YaHei UI","Microsoft YaHei",sans-serif';
    c.fillText(s,x,y,max);c.restore();
  }
  function ticks(c,x,y,r,n,major,long,short,color,minor,width=1.5){
    c.save();c.translate(x,y);
    const {line}=K.tools(c);
    for(let i=0;i<n;i++){
      const big=i%major===0;
      line([[0,-r],[0,-r+(big?long:short)]],big?color:minor,big?width*1.4:width);c.rotate(Math.PI*2/n);
    }
    c.restore();
  }
  function illustration(c,f,g,ref){
    const {rect,shape,disc,line,grad}=K.tools(c),a=f.accent,b=f.secondary,t=f.ink;
    const random=K.rng(f.seed),k=g.kind;
    const steel=K.mix(t,'#d5e1e8',.34);
    rect(0,0,600,600,t);
    if(f.photo&&ref){
      K.drawArt(c,f,ref);rect(0,0,600,600,'#00000050');
      rect(0,0,600,600,grad([[0,'#040b1503'],[.45,'#0000003d'],[1,'#0000006b']]));
    }else if(k==='expedition'){
      c.save();c.scale(1,.628);K.drawArt(c,f,ref);c.restore();
      rect(0,110,600,111,grad([[0,t+'00'],[.34,t+'ed'],[1,t]],110,221));
      rect(0,219,600,381,grad([[0,t],[1,K.mix(t,'#000000',.6)]],219,600));
      for(const x of [83,517])shape([[x,244],[x+(x<300?-14:14),257],[x+(x<300?-14:14),321],[x,334]],K.mix(t,a,.4));
    }else if(k==='weather'){
      K.drawArt(c,f,ref);
      const glow=c.createRadialGradient(300,148,24,300,148,168);
      glow.addColorStop(0,'#080d1500');glow.addColorStop(1,'#0a1427bd');
      rect(0,0,600,370,glow);
      rect(0,180,600,420,grad([[0,t+'00'],[.34,t+'95'],[1,t]],180,600));
    }else if(k==='pulse'){
      const offset=random()*36;
      for(let x=-600;x<1100;x+=12)line([[x+offset,0],[x-312+offset,600]],K.mix(t,a,.046),3);
      const border=K.mix(t,a,.44);
      shape([[48,186],[85,174],[515,174],[552,186],[552,285],[520,296],[80,296],[48,285]],K.mix(t,'#000000',.5));
      line([[84,204],[84,180],[169,180]],border,3);line([[431,294],[516,294],[516,270]],border,3);
      for(let i=0;i<5;i++){
        const x=260+i*18;
        shape([[x,174],[x+8,174],[x+13,181],[x+5,181]],i===2?a:K.mix(t,a,.58));
      }
    }else if(k==='trek'){
      const phase=random()*6.28;
      const mountain=(x,y,sx,sy,col)=>{
        for(let h=0;h<31;h++){
          let pts=[];for(let i=0;i<=118;i++){
            const r=i/118*2*Math.PI,scale=(h+1)*8.5*(1+.115*Math.cos(r*4+h*.08+phase)+.082*Math.sin(3*r+.11*h)+.036*Math.cos(8*r+.09*h));
            pts.push([x+Math.cos(r)*scale*sx,y+Math.sin(r)*scale*sy]);
          }
          line(pts,col,h%5===0?2:1);
        }
      };
      mountain(18,116,.96,1.26,K.mix(t,a,.24));mountain(558,501,1.25,1.08,K.mix(t,b,.15));
      rect(0,0,600,600,grad([[0,t+'15'],[.27,t+'b8'],[.61,t+'9f'],[1,t+'2b']]));
      for(const x of [92,508]){
        line([[x-10,252],[x+10,252]],a,2);line([[x,242],[x,262]],a,2);
      }
    }else if(k==='chrono'){
      const metal=c.createLinearGradient(0,0,470,600);
      for(const [p,n] of [[0,.06],[.21,.26],[.53,.035],[.7,.14],[1,.01]])metal.addColorStop(p,K.mix(t,'#e5edea',n));
      disc(300,300,300,g.w<=280?'#555555':metal);disc(300,300,276,t);
      const v=2+random()*2;
      for(let i=0;i<80;i++)line([[100,106+i*v],[500,106+i*v]],K.mix(t,'#c6ddde',.06),1);
      for(const x of [169.2,430.8]){
        disc(x,181.2,68,steel);disc(x,181.2,65,K.mix(t,'#000000',.7));
        ticks(c,x,181.2,56,30,5,6,2,K.mix(steel,'#fffdf0',.5),steel,1.35);
      }
      disc(300,153.6,55,steel);disc(300,153.6,52,K.mix(t,'#000000',.8));
      ticks(c,300,153.6,48,60,5,11,3,'#f3ecdc',steel,1.18);
    }else if(k==='flight'){
      for(let x=64;x<562;x+=14)for(let y=58;y<550;y+=14)disc(x,y,random()*.66+.62,K.mix(t,b,.29));
      rect(75,177,450,128,K.mix(t,'#000000',.48));
      const lineColor=K.mix(t,b,.41);
      for(const y of [178,301,389])line([[105,y],[495,y]],lineColor,2.2);
      for(const x of [78,522]){
        const sign=x===78?1:-1;
        shape([[x,222],[x+14*sign,241],[x,260]],a);
        for(let j=-3;j<=3;j++)if(j)rect(x-6,238+j*16,12,2.7,steel);
      }
      if(!f.label)shape([[258,527],[299,516],[342,527],[302,526],[299,539],[296,526]],a);
    }
    if(!f.photo&&k!=='expedition'&&k!=='weather'){
      arcPath(c,300,300,298,0,360,K.mix(t,steel,.62),3);
    }
    if(k!=='weather'&&k!=='expedition'){
      ticks(c,300,300,295,k==='flight'?100:120,5,k==='chrono'?14:10,4,k==='chrono'?'#d9d5c4':K.mix(a,'#d5e5e5',.4),steel,k==='chrono'?2.25:1.55);
    }else{
      for(const start of [27,114])for(let i=0;i<19;i++){
        const angle=(start+i*2.08)*rad;
        const mark=i%3===0;
        line([[Math.cos(angle)*289+300,Math.sin(angle)*289+300],[Math.cos(angle)*(mark?280:285)+300,Math.sin(angle)*(mark?280:285)+300]],mark?K.mix(t,'#ffffff',.7):steel,2);
      }
    }
    // The rails and separators are part of the static bitmap, values and active arcs are not.
    const sections={expedition:[[.589,.202,.798],[.711,.30,.70]],pulse:[[.686,.198,.802]],trek:[[.552,.203,.797],[.69,.277,.723]],weather:[[.53,.214,.786],[.681,.265,.735]],chrono:[[.59,.189,.811],[.731,.31,.69]],flight:[[.683,.22,.78]]};
    for(const [y,x1,x2] of sections[k]){
      const s=y*600;
      line([[600*x1,s],[287,s]],steel,1.65);line([[313,s],[600*x2,s]],steel,1.65);
      if(k==='trek')shape([[293,s+1],[300,s-6],[307,s+1]],a);else rect(293,s-1,14,2.7,a);
    }
    const rows={};
    for(const point of g.raw)(rows[point.y]||=[]).push(point.x);
    for(const [v,xs] of Object.entries(rows)){
      if(k==='weather'&&xs.length===2)continue;
      for(let j=0;j<xs.length-1;j++){
        const x=(xs[j]+xs[j+1])*300,y=Number(v)*600;
        line([[x,y-32],[x,y+12]],K.mix(t,'#c3d3d7',.28),1.65);
      }
    }
  }
  function panelBase(c,f,g,ref,display){
    if(g.t.flex)return K.studioBase(c,f,g,ref,display,symbol,text,arcPath);
    const {w,px,cx,slots,arcs,zone,chart}=g,{line,disc,rect}=K.tools(c);
    const a=f.accent,b=f.secondary,ink=f.ink,steel=K.mix(ink,'#b4c4cd',.33);
    c.save();c.scale(w/600,w/600);illustration(c,f,g,ref);c.restore();
    if(display==='MIP'&&(f.photo||['expedition','weather'].includes(g.kind)))K.quantize(c,display,true);
    if(chart){
      const {x,y,right,bottom}=chart,thin=Math.max(1,px(.002));
      for(let j=0;j<4;j++){
        const yy=y+(bottom-y)*j/3;
        line([[x,yy],[right,yy]],K.mix(ink,steel,.67),thin);
      }
      for(let j=0;j<7;j++){
        const xx=x+(right-x)*j/6;
        line([[xx,y],[xx,bottom]],K.mix(ink,steel,.56),thin);
      }
      line([[right+px(.024),y],[right+px(.024),bottom]],steel,thin);
    }
    if(zone){
      const left=px(.205),top=px(.537),width=px(.279),height=px(.075);
      c.save();c.fillStyle=b;c.beginPath();c.roundRect(left,top,width,height,px(.01));c.fill();c.restore();
      text(c,zone.name,left+width/2,top+height/2,px(.052),'#091526',width-px(.025),true);
    }
    for(const q of arcs){
      const rail=K.mix(ink,q.col,.28);
      arcPath(c,q.x,q.y,q.r,q.from,q.span,rail,q.pen);
      if(q.r>px(.3)){
        for(let j=0;j<=10;j++){
          const an=(q.from+q.span*j/10)*rad;
          const marker=p=>[q.x+p*Math.cos(an),q.y+p*Math.sin(an)];
          line([marker(q.r-q.pen*.5-px(.009)),marker(q.r-q.pen*.5-px(j%5?.017:.031))],j%5?steel:q.col,Math.max(1,px(.0037)));
        }
      }
    }
    if(f.rings&&g.kind!=='chrono'){
      const col=g.kind==='expedition'&&!f.photo?'#24201c':null;
      symbol(c,'foot',px(.294),px(.132),px(.036),col||a);
      symbol(c,'battery',px(.706),px(.132),px(.04),col||b);
    }
    for(const e of slots){
      const info=K.readouts[e.id],txt=K.caption(f,e.id),id=info[1];
      let color=e.id==='hr'?'#ff6963':e.id==='battery'||e.id==='body'?b:a;
      if(e.chart)color=e.id==='hr'?b:a;
      if(e.gauge){
        symbol(c,id,e.x,e.ly,px(.047),color);continue;
      }
      const cn=f.cn,labelSize=px(cn?.039:.046);
      const gap=px(.009),s=px(.038),size=cn?labelSize*txt.length:Math.min(px(.105),txt.length*labelSize*.49);
      const length=s+gap+size;
      const left=e.x-length/2;
      symbol(c,id,left+s/2,e.ly,s,color);
      text(c,txt,left+s+gap+size/2,e.ly+(cn?0:px(.001)),labelSize,color,size,!cn);
    }
    if(f.label)text(c,f.label,cx,g.barY,px(.035),a,px(.351));
    else if(g.kind!=='flight'){
      for(let n=-2;n<=2;n++){
        const height=px(.009)+px(.003)*(2-Math.abs(n)),wide=px(.019);
        rect(cx+px(n*.025)-wide/2,g.barY-height/2,wide,height,n===0?a:K.mix(a,ink,.58));
      }
    }
    const r=Math.max(1,px(.0105*f.size/100)),sep=px(.0315*f.size/100);
    disc(cx,g.y-sep,r,a);disc(cx,g.y+sep,r,a);
  }
  const sampleBpm=[68,65,68,77,81,73,70,68,71,69,74,84,94,88,76,73,75,69,62,67,71,79,74,72];
  const sampleAlt=[2275,2290,2286,2305,2312,2294,2271,2280,2310,2321,2326,2341,2332,2358,2340,2363,2355,2378,2392,2367,2379,2382,2394,2386];
  function panelLive(c,f,g,clock,centered){
    const {px,chart,hands,arcs,zone}=g,{line,disc}=K.tools(c);
    for(const s of g.slots){
      const value=s.id==='utc'?K.tzClock({zone:0},clock):K.readouts[s.id][2];
      centered(c,g.data,value,s.x,s.y,f.text);
    }
    for(const q of arcs){
      const percent=q.id==='battery'?84:65;
      arcPath(c,q.x,q.y,q.r,q.from,Math.sign(q.span)*Math.floor(Math.abs(q.span)*percent/100),q.col,q.pen);
    }
    if(chart){
      const {id,x,y,right,bottom}=chart,seq=id==='hr'?sampleBpm:sampleAlt;
      const lo=Math.min(...seq),hi=Math.max(...seq),col=id==='hr'?f.secondary:f.accent;
      const pts=seq.map((v,i)=>[x+Math.round((right-x)*i/(seq.length-1)),bottom-Math.round((bottom-y)*(v-lo)/(hi-lo))]);
      c.save();c.lineJoin='round';line(pts,col,Math.max(1,px(.006)));disc(...pts.at(-1),px(.009),col);c.restore();
    }
    if(hands){
      const {x,y,r}=hands,hand=(turn,len,col,pen)=>line([[x,y],[x+Math.sin(turn*2*Math.PI)*r*len,y-Math.cos(turn*2*Math.PI)*r*len]],col,pen);
      hand(((clock.h%12)+clock.m/60)/12,.55,f.text,Math.max(2,px(.011)));
      hand(clock.m/60,.78,f.accent,Math.max(2,px(.008)));
      disc(x,y,px(.011),f.accent);
    }
    if(zone)centered(c,g.data,K.tzClock(f,clock),zone.x,zone.y,f.secondary);
  }
  function panelHit(g,x,y){
    if(g.zone&&Math.abs(y-g.zone.y)<g.px(.053))return true;
    if(g.chart&&y>g.chart.y&&y<g.chart.bottom||g.slots.some(e=>Math.abs(x-e.x)<g.px(.1)&&y>e.ly-g.px(.027)&&y<e.y+g.px(.033)))return true;
    return false;
  }
  Object.assign(K,{panelBase,panelLive,panelHit});
})(window.K);
