'use strict';
// Slot positions are centers of a two-line, upright reading. Our static artwork,
// native rendering and hit tests all consume the same pixel geometry.
(function(K){
  const layouts=[
    ['grid','方阵','按行对齐，图案留在上方。',/方阵|矩阵排布|整齐排|整齐排列|网格|行列/],
    ['orbit','环绕','调整起点、方向和间距，文字保持正向。',/环绕|环形|圆环|围成一圈|表圈|绕一圈|环排/],
    ['bow','月弧','顺着下半圈排成弧线，八项起分成两层。',/月弧|弧形|弧线|弯月|半圆|扇形|新月/],
    ['sweep','偏心','时间和读数分置两侧，可以左右对调。',/偏心|非对称|不对称|[左右]弧|沿[左右]侧|[左右][边侧]?时间|时间(?:放在|放|在|靠|偏|居)?[左右]/],
    ['stars','星簇','把读数错开放进大小不同的圆点里。',/星簇|错落|星座|星点|气泡|散点|星罗|蜂窝|不规则/]
  ];
  const validLayout=k=>layouts.some(l=>l[0]===k);
  // Angles are clock bearings from twelve. Only the centers move, never the glyphs.
  // An absent option preserves the original 1/2/3-reading crescent and full rings.
  function orbitOptions(o){
    const out={};
    if(Number.isFinite(o?.start))out.start=(Math.round(o.start)%360+360)%360;
    if(typeof o?.ccw==='boolean')out.ccw=o.ccw;
    if(o?.step===0)out.step=0; // explicitly distribute across a full turn
    else if(Number.isFinite(o?.step)&&o.step>0)out.step=Math.max(30,Math.min(180,Math.round(o.step)));
    return out;
  }
  function orbitState(f,n=f.fields.length){
    const o=orbitOptions(f.orbit),max=n>1?360/n:0,min=n>1?(n<=5?31:30):0;
    const start=o.start??([0,180,238,259][n]??0),ccw=o.ccw??(n===2||n===3);
    const desired=o.step===0?max:o.step??(n===2?116:n===3?79:max);
    return {start,ccw,step:Math.min(max,Math.max(min,desired)),min,max};
  }
  function setOrbit(f,options){
    const o=orbitOptions(options);
    if(Object.keys(o).length)f.orbit=o;else delete f.orbit;
    return f;
  }
  function withOrbit(f,patch){
    const out=setOrbit(K.copy(f),patch===null?null:{...f.orbit,...patch});
    const a=orbitState(f),b=orbitState(out);
    if(patch===null||a.start!==b.start||a.ccw!==b.ccw||a.step!==b.step)delete out.place;
    return out;
  }
  function orbitPrompt(s){
    const t=s.normalize('NFKC'),o={};
    const h=t.match(/(?:从|起点(?:设在|放在|设为|在|为)?|首项(?:放在|在)?|第一项(?:放在|在)?)?\s*(1[012]|[1-9]|十一|十二|[一二三四五六七八九十两])\s*点(?:钟)?(?:半)?\s*(?:方向|开始|起|为起点|出发)/)||
      t.match(/(?:从|起点(?:设在|放在|设为|在|为)?|首项(?:放在|在)?|第一项(?:放在|在)?)\s*(1[012]|[1-9]|十一|十二|[一二三四五六七八九十两])\s*点(?:钟)?(?:半)?/);
    const deg=t.match(/(?:起点|首项|第一项|起始角度?|起始位置)(?:设在|设为|放在|在|为|[=:])?\s*(-?\d{1,4})\s*(?:度|°)/);
    if(h){
      const hour=Number(h[1])||['','一','二','三','四','五','六','七','八','九','十','十一','十二'].indexOf(h[1].replace('两','二'));
      o.start=(hour*30+(/半/.test(h[0])?15:0))%360;
    }
    if(deg)o.start=Number(deg[1]);
    if(/逆时针|逆向环绕|反向环绕/.test(t))o.ccw=true;else if(/顺时针|正向环绕/.test(t))o.ccw=false;
    const gap=t.match(/(?:间隔|间距|每隔|每项相隔|每项隔)(?:设为|为|[=:])?\s*(\d{1,3})\s*(?:度|°)/);
    if(gap)o.step=Number(gap[1]);
    else if(/均分|均匀一圈|均匀环绕|铺满一圈|平均分布/.test(t))o.step=0;
    else if(/紧凑短弧|紧凑环绕|最小间距/.test(t))o.step=30;
    return orbitOptions(o);
  }
  function layoutFor(s){
    const named=layouts.find(l=>l[3].test(s))?.[0];
    if(named)return named;
    const o=orbitPrompt(s);
    if(o.start!==undefined||o.ccw!==undefined||o.step>0)return 'orbit';
  }
  // Reflect positions only. Digits and the artwork stay upright. Screen-space pins
  // require an explicit reflection once whenever the user changes handedness.
  function mirrored(f,value){
    const next=K.copy(f);
    if(!!f.flipX!==!!value&&f.place&&f.arrange!=='orbit'){
      next.place=f.place.map(p=>p?[Math.round((1-p[0])*10000)/10000,p[1]]:null);
    }
    if(value)next.flipX=true;else delete next.flipX;
    return next;
  }
  function facing(s){
    if(/时间(?:放在|放|在|靠|偏|居)?右|右(?:侧|边)?(?:显示)?时间|数据(?:放在|放|在|靠|偏)?左(?:边|侧)|左弧|右偏心|从右往左|左右翻转|左右镜像/.test(s))return true;
    if(/时间(?:放在|放|在|靠|偏|居)?左|左(?:侧|边)?(?:显示)?时间|数据(?:放在|放|在|靠|偏)?右(?:边|侧)|右弧|左偏心|从左往右|取消镜像/.test(s))return false;
  }
  function flipGeometry(g){
    const cx=g.w-g.cx,delta=cx-g.cx;
    const points=g.points?.map(p=>({...p,x:1-p.x,...(Number.isFinite(p.angle)?{angle:Math.PI-p.angle}:{})}));
    const slots=g.slots.map((m,i)=>({...m,x:g.w-m.x,...(points?{center:points[i]}:{})}));
    const raw=g.raw.map((q,i)=>({...q,x:slots[i].x/g.w}));
    return {...g,cx,slots,raw,points,reflected:true,digit:g.digit.map(([x,y])=>[x+delta,y])};
  }
  function normalizeComposition(f,v){
    f.arrange=validLayout(v.arrange)?v.arrange:'grid';
    setOrbit(f,v.orbit);
    if(v.flipX===true)f.flipX=true;
    if(Array.isArray(v.place)&&v.place.length===f.fields.length){
      const items=v.place.map(a=>Array.isArray(a)&&a.length===2&&a.every(x=>Number.isFinite(x)&&x>0&&x<1)?a.map(x=>Math.round(x*10000)/10000):null);
      if(items.some(Boolean))f.place=items;
    }
  }
  function ordered(f,key){
    const face=K.copy(f);delete face.place;
    face.arrange=validLayout(key)?key:'grid';
    return face;
  }
  function pointsFor(kind,n,f={}){
    const points=[];
    const pt=(x,y,r=0)=>points.push({x,y,r});
    function chain(count,x,y,r,from,to,path=0){
      for(let i=0;i<count;i++){
        const angle=(count===1?(from+to)/2:from+(to-from)*i/(count-1))*Math.PI/180;
        points.push({x:x+r*Math.cos(angle),y:y+r*Math.sin(angle),angle,path,r:0});
      }
    }
    if(kind==='orbit'){
      const radius=n<=5?.363:.372;
      const {start,ccw,step}=orbitState(f,n),from=start-90;
      chain(n,.5,.5,radius,from,from+step*(n-1)*(ccw?-1:1));
      return {points,cx:.5,cy:.50,dy:.631,bar:.69,width:.098,height:.139,hero:.418};
    }
    if(kind==='bow'){
      const two=n>7,outer=two?Math.min(7,Math.ceil(n/2)+1):n,baseline=two?.472:.464;
      if(two)chain(n-outer,.5,baseline,.218,180,0,1);
      const inset=outer<2?0:outer===2?49:outer===3?27:outer<6?13:1;
      chain(outer,.5,baseline,.381,180-inset,inset,2);
      return {points,cx:.5,cy:two?.319:.427,dy:two?.545:.619,bar:.936,width:two?.108:.12,height:two?.145:.17,hero:two?.264:.352};
    }
    if(kind==='sweep'){
      const rim=[[.604,.144],[.764,.242],[.862,.399],[.861,.573],[.766,.733],[.608,.852],[.403,.864],[.216,.747]],
        inner=[[.691,.448],[.645,.593],[.479,.716],[.603,.273]];
      const used=[[],[3],[2,4],[1,3,5],[1,2,4,5],[1,2,3,4,5],[1,2,3,4,5,7],[0,1,2,3,4,5,7],[0,1,2,3,4,5,6,7]][Math.min(n,8)];
      used.forEach(i=>pt(...rim[i]));
      inner.slice(0,Math.max(0,n-8)).forEach(p=>pt(...p));
      return {points,cx:.347,cy:.439,dy:.572,bar:.634,width:.098,height:.142,hero:.358};
    }
    if(kind==='stars'){
      const options=[
        [],
        [[.5,.707,.121]],
        [[.351,.65,.125],[.638,.727,.113]],
        [[.245,.637,.112],[.5,.729,.126],[.755,.637,.112]],
        [[.196,.602,.099],[.405,.701,.113],[.627,.61,.109],[.763,.772,.088]],
        [[.184,.593,.099],[.382,.724,.112],[.527,.545,.097],[.658,.743,.108],[.827,.571,.092]],
        [[.17,.539,.092],[.304,.713,.101],[.43,.547,.094],[.52,.762,.105],[.656,.572,.101],[.797,.711,.088]],
        [[.154,.541,.091],[.266,.715,.093],[.373,.529,.088],[.473,.704,.098],[.581,.513,.09],[.681,.737,.092],[.817,.563,.094]]
      ];
      const dense=[
        [.149,.437],[.310,.530],[.472,.438],[.637,.510],[.830,.452],
        [.166,.629],[.321,.733],[.489,.633],[.680,.745],[.833,.634],
        [.198,.279],[.802,.279]
      ];
      if(n<=7)options[n].forEach(a=>pt(...a));
      else{
        const order=[0,1,2,3,4,6,7,8,5,9,10,11].slice(0,n);
        order.sort((a,b)=>a-b).forEach(i=>pt(...dense[i],.08));
      }
      const high=n>=8;
      return {points,cx:.5,cy:high?.28:n>=5?.332:n>=3?.384:.431,dy:.888,bar:.938,
        width:high?.089:n>=5?.107:.12,height:high?.119:n>=5?.142:.169,hero:high?.234:n>=5?.265:n>=3?.304:.35};
    }
    return null;
  }
  function arrange(f,g){
    const n=f.fields.length,t=pointsFor(f.arrange,n,f);
    if(!t||!n)return g;
    const {px,w}=g,scale=f.size/100,ds=f.dataSize/100,compact=true;
    const cx=px(t.cx),y=px(t.cy+f.shift*.005),gap=px(.033*scale);
    const time={...g.time,w:px(t.width*scale),h:px(t.height*scale)};
    const data={...g.data,w:px((n<5&&f.arrange==='stars'?.028:.0245)*ds),h:px((n<=5?.052:.048)*ds)};
    const digit=[[cx-Math.round(gap*.5)-2*time.w,y-Math.floor(time.h/2)],[cx+Math.round(gap*.5),y-Math.floor(time.h/2)]];
    const date={...g.date,w:px(f.dateStyle==='zh'?.037:.031),h:px(.043)};
    const sep=px(n<=5?.055:.052);
    const slots=t.points.map((q,i)=>({id:f.fields[i],i,x:px(q.x),y:px(q.y)+Math.floor(sep/2),ly:px(q.y)-Math.ceil(sep/2),name:'第 '+(i+1)+' 项',row:i,col:0,center:q}));
    const raw=slots.map(m=>({x:m.x/w,y:m.y/w,name:m.name,row:m.row,col:m.col}));
    return {...g,cx,time,y,dy:px(t.dy),barY:px(t.bar),data,gap,date,digit,raw,slots,sets:[],groups:0,hero:t.hero,compact,form:f.arrange,points:t.points};
  }
  function centerOf(m,w){return [m.x/w,(m.y+m.ly)/(2*w)];}
  function projectAt(m,a,w){
    const distance=m.y-m.ly,mid=Math.round(w*a[1]);
    return {...m,x:Math.round(w*a[0]),ly:mid-Math.ceil(distance/2),y:mid+Math.floor(distance/2)};
  }
  function guard(f,g,m){
    const {w,px}=g;
    const b=Math.max(2.5*g.data.w,px(g.compact?.147:.173)/2);
    const left=m.x-b,right=m.x+b,top=m.ly-px(g.compact?.021:.023),bottom=m.y+g.data.h/2;
    const rim=w*(f.motion&&f.motion!=='off'?(f.rings?.444:.46):f.rings?.464:.486);
    if(Math.hypot(Math.max(Math.abs(left-w/2),Math.abs(right-w/2)),Math.max(Math.abs(top-w/2),Math.abs(bottom-w/2)))>rim)return '碰到表盘边缘';
    const collides=(x,y,hw,hh)=>right+px(.009)>x-hw&&left-px(.009)<x+hw&&bottom+px(.009)>y-hh&&top-px(.009)<y+hh;
    if(collides(g.cx,g.y,2*g.time.w+g.gap/2,g.time.h/2))return '和时间重叠';
    if(f.date&&collides(g.cx,g.dy,g.date.w*(f.dateStyle==='zh'?4:4.5),g.date.h/2))return '和日期重叠';
    if(f.label&&collides(g.cx,g.barY,w*.157,w*.016))return '和署名重叠';
    for(const q of g.slots){
      if(q.i===m.i)continue;
      if(collides(q.x,(q.y+q.ly)/2,b,(q.y-q.ly+g.data.h)/2))return '和第 '+(q.i+1)+' 项重叠';
    }
    return '';
  }
  const checkedWidths=[...new Set([600,840,920,1200,620,626,640,...K.devices.map(d=>d.size)])];
  function placementConflict(f){
    if(f.place?.some(Boolean))for(const w of checkedWidths){
      const g=K.studioGeometry(f,w);
      if(g.blocked)return {index:g.blockedIndex,reason:g.reason};
    }
    return null;
  }
  // Changing fonts, the date or the progress arcs can invalidate a pinned reading.
  // Release only the conflicting positions, on every device, to keep all previews and export in sync.
  function reflowManual(f){
    if(!f.place)return 0;
    if(f.place.length!==f.fields.length){delete f.place;return 1;}
    let count=0,bad;
    while((bad=placementConflict(f))&&count<f.fields.length){
      f.place[bad.index]=null;count++;
    }
    if(!f.place.some(Boolean))delete f.place;
    return count;
  }
  function positionError(f,index,point){
    if(index<0||index>=f.fields.length)return '先选择一项数据';
    if(point.some(a=>!Number.isFinite(a)||a<=0||a>=1))return '碰到表盘边缘';
    const placed={...f,place:f.place?.slice()||Array(f.fields.length).fill(null)};
    placed.place[index]=point;
    return placementConflict(placed)?.reason||'';
  }
  function resolve(f,g){
    if(!f.fields.length)return g;
    if(f.arrange&&f.arrange!=='grid'&&validLayout(f.arrange))g=arrange(f,g);
    if(f.flipX&&f.arrange!=='orbit')g=flipGeometry(g);
    if(f.place?.length===g.slots.length&&f.place.some(Boolean)){
      const slots=g.slots.map((m,i)=>f.place[i]?projectAt(m,f.place[i],g.w):m);
      const adjusted={...g,slots,manual:true,sets:[]};
      const bad=slots.find((m,i)=>f.place[i]&&guard(f,adjusted,m));
      if(bad)return {...g,blocked:true,blockedIndex:bad.i,reason:guard(f,adjusted,bad)};
      adjusted.raw=g.raw.map((q,i)=>({...q,x:slots[i].x/g.w,y:slots[i].y/g.w}));
      return adjusted;
    }
    return g;
  }
  function dropReading(f,idx,point,swap=true){
    if(swap){
      const g=K.geom(f,840);
      const near=nearestReading(g,...point);
      if(near&&near.index!==idx&&near.dist<.048){
        const next=K.copy(f),j=near.index;
        [next.fields[idx],next.fields[j]]=[next.fields[j],next.fields[idx]];
        return {next,selected:j,swap:true};
      }
    }
    const proposed=point.map(n=>Math.round(n*10000)/10000);
    const reason=positionError(f,idx,proposed);
    if(reason)return {reason};
    const next=K.copy(f);
    if(!next.place)next.place=Array(next.fields.length).fill(null);
    next.place[idx]=proposed;
    return {next,selected:idx};
  }
  function nearestReading(g,x,y){
    return g.slots.map(m=>{const a=centerOf(m,g.w);return {index:m.i,point:a,dist:Math.hypot((a[0]-x)*.82,a[1]-y)};}).sort((a,b)=>a.dist-b.dist)[0];
  }
  Object.assign(K,{mirrored,facing,orbitState,orbitPrompt,setOrbit,withOrbit,dropReading,nearestReading,placementConflict,reflowManual,arrangements:layouts,validLayout,layoutFor,normalizeComposition,ordered,pointsFor,centerOf,positionError,resolveComposition:resolve});
})(window.K);
