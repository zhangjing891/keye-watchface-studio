'use strict';
// This demo shares the desktop model and rasterizer. No storage or network access.
(async function(K){
  const $=key=>document.getElementById('try'+key),pad=$('Pad'),root=$('It'),form=$('Forms'),counts=$('Counts');
  const initial=$('Message').textContent,history=[];
  const option=(id,name)=>new Option(name,String(id));
  const on=(el,active)=>el.setAttribute('aria-pressed',String(!!active));
  // Each preset replaces A and B together while leaving the selected watch intact.
  function pair(id){
    if(id==='eclipse'){
      const f=K.fitted('eclipse',K.fill([],8));
      const twin=K.ordered(f,'orbit');
      twin.place=[[.283,.2],[.16,.39],[.143,.58],[.295,.8],[.717,.2],[.84,.39],[.857,.58],[.705,.8]];
      return [twin,K.ordered(f,'stars')];
    }
    if(id==='deco'){
      const f=K.ordered(K.panelFace('deco'),'sweep');
      return [f,K.mirrored(f,true)];
    }
    const base=K.ordered(K.panelFace('wave'),'orbit');
    return [K.withOrbit(base,{start:90,step:34,ccw:true}),K.withOrbit(base,{start:0,step:0,ccw:false})];
  }
  let p=K.project(),real=false,pos=0,selected=false,drag=null,rangeBase=null,live=false;
  p.title='浮世逐浪 · 试排';p.faces=pair('wave');
  const face=()=>p.faces[p.active];
  const saved=()=>p.faces.map(f=>f.fields.slice());
  let stash=saved(),decks=[-1,-1];
  const snapshot=()=>K.copy({p,pos,stash,decks,selected});
  function finish(s,msg){
    let released=false;
    p.faces.forEach((f,i)=>{
      K.reflowManual(f);
      if((f.place?.filter(Boolean).length||0)<(s.p.faces[i].place?.filter(Boolean).length||0))released=true;
    });
    if(JSON.stringify(s.p)!==JSON.stringify(p)){
      history.push(s);if(history.length>50)history.shift();
      $('Undo').disabled=false;
    }
    draw(msg||(released?'已重新排列部分或全部手动位置。点「撤回」可以找回。':initial));
  }
  function use(fn,msg){
    if(!live||drag||rangeBase)return;
    const before=snapshot();fn(face());finish(before,msg);
  }
  function markCustom(){
    decks[p.active]=-1;stash[p.active]=K.uniqueFields([...face().fields,...stash[p.active]]);
  }
  function changeOrbit(obj){p.faces[p.active]=K.withOrbit(face(),obj);}
  function choose(side){if(drag||rangeBase||!live)return;p.active=side;pos=0;selected=false;draw();}
  $('Examples').onclick=e=>{
    const b=e.target.closest('[data-pair]');if(!b)return;
    use(()=>{
      p.faces=pair(b.dataset.pair);p.active=0;stash=saved();decks=[-1,-1];pos=0;selected=false;
    },'已套用两款案例，保留所选机型。点击 A、B 看区别，点「撤回」回到之前的设计。');
  };
  const buttons=(values,k)=>values.map(([v,text])=>'<button type="button" data-'+k+'="'+v+'">'+text+'</button>').join('');
  for(const d of K.devices)$('Device').add(option(d.id,d.name));
  for(const t of K.studios)$('Art').add(option(t.id,t.name));
  for(const motion of ['off','comet','solar','tide','duet'])$('Motion').add(option(motion,K.motionName({motion})));
  $('Deck').add(option(-1,'自选'));
  K.decks.forEach(([name],i)=>$('Deck').add(option(i,name)));
  for(const [group,list] of K.groups){
    const g=document.createElement('optgroup');g.label=group;
    for(const id of list)g.appendChild(option(id,K.readouts[id][0]));
    $('Read').appendChild(g);
  }
  counts.innerHTML=buttons(Array.from({length:13},(_,i)=>[i,i]),'count');
  form.innerHTML=buttons(K.arrangements,'form');
  const currentSide=()=>p.active?'B':'A';
  function arrangement(f){
    if(!f.fields.length)return f.date?'时间和日期':'仅时间';
    if(f.place?.some(Boolean)){
      const twin=f.place.length===8&&f.place.every((at,i)=>at&&(i<4?at[0]<.45:at[0]>.55));
      return twin?'手动双弧':'手动排布';
    }
    if(f.arrange==='sweep')return f.flipX?'时间靠右':'时间靠左';
    if(f.arrange==='orbit'){
      const o=K.orbitState(f);
      if(f.fields.length===1)return '环绕';
      return o.step<o.max?'斜弧':'整圈';
    }
    return K.arrangements.find(q=>q[0]===f.arrange)[1]+(f.flipX?' · 对调':'');
  }
  let timer=null;
  function pause(){
    clearInterval(timer);timer=null;
    $('Play').textContent='快进预览';on($('Play'),false);
  }
  function preview(f){
    const t=+$('Minute').value,h=Math.floor(t/60),m=t%60;
    const stepPct=Math.floor(t*100/1439),battery=100-Math.floor(t*65/1439);
    const still=!f.motion||f.motion==='off',progress=f.motion==='duet';
    const clock=still?K.demo:{...K.demo,h,m,...(progress?{stepPct,battery}:{})};
    K.paint($('Dial'),f,{d:K.device(p.device),w:720,real,clock});
    const label=[h,m].map(v=>String(v).padStart(2,'0')).join(':');
    $('Time').textContent=progress?'步数 '+stepPct+'% · 电量 '+battery+'%':label;
    $('Minute').setAttribute('aria-valuetext',label);
  }
  $('Motion').onchange=e=>use(f=>f.motion=e.target.value);
  $('Minute').oninput=()=>{pause();preview(face());};
  $('Play').onclick=()=>{
    if(timer){pause();return;}
    if(!live||drag||rangeBase)return;
    on($('Play'),true);$('Play').textContent='暂停快进';
    timer=setInterval(()=>{
      const area=pad.getBoundingClientRect();
      if(document.hidden||drag||rangeBase||area.bottom<0||area.top>innerHeight){pause();return;}
      const step=['solar','duet'].includes(face().motion)?24:1;
      $('Minute').value=(+$('Minute').value+step)%1440;preview(face());
    },180);
  };
  window.addEventListener('pagehide',pause);
  const pitch=(x,y)=>Math.atan2(x-.5,.5-y)*180/Math.PI;
  function show(f=face(),index=pos){
    const d=K.device(p.device),o=K.orbitState(f),n=f.fields.length;
    const orbit=n&&f.arrange==='orbit';
    preview(f);
    const at=o.start*Math.PI/180;
    $('Grip').hidden=!orbit;
    $('Grip').style.left=(50+50*Math.sin(at))+'%';$('Grip').style.top=(50-50*Math.cos(at))+'%';
    pad.classList.toggle('turning',!!orbit);
    $('Dial').style.imageRendering=real&&d.type==='MIP'?'pixelated':'auto';
    $('Bearing').textContent=o.start+'°';
    $('Gap').textContent=Number(o.step.toFixed(1))+'°';
    $('Start').value=o.start;
    $('Start').setAttribute('aria-valuetext',o.start+' 度');
    if(n>=2&&n<12){
      $('Step').min=o.min;$('Step').max=Math.ceil(o.max);$('Step').value=Math.ceil(o.step);
      $('Step').setAttribute('aria-valuetext',Number(o.step.toFixed(1))+' 度');
    }
    on($('CW'),!o.ccw);on($('CCW'),o.ccw);on($('Even'),o.step===o.max&&!f.place?.some(Boolean));
    pad.classList.toggle('editable',n>0);
    pad.tabIndex=n?0:-1;
    selectMark(f,index);
    say(currentSide()+'  ·  '+K.faceName(f)+'  ·  '+(n?n+' 项':'仅时间'+(f.date?'和日期':''))+'  ·  '+d.size+' px  '+d.type+(f.place?.some(Boolean)?'  ·  手动':''));
  }
  function draw(msg=initial){
    const f=face(),n=f.fields.length,orbit=f.arrange==='orbit';
    pause();$('Motion').value=f.motion||'off';
    $('Timeline').hidden=$('Play').disabled=$('Motion').value==='off';
    $('Message').textContent=msg;$('Device').value=p.device;$('Art').value=f.panel;
    $('CountText').textContent=n+' 项';$('Date').checked=f.date;on($('Real'),real);
    $('Deck').value=decks[p.active];$('Deck').disabled=!n;
    counts.querySelectorAll('[data-count]').forEach(b=>on(b,+b.dataset.count===n));
    form.querySelectorAll('[data-form]').forEach(b=>on(b,b.dataset.form===f.arrange));
    form.hidden=$('Metric').hidden=$('Arrange').hidden=!n;
    $('Sides').hidden=!n||orbit;$('Orbit').hidden=!n||!orbit;
    $('Spacing').hidden=$('Even').hidden=n<2||n===12;$('Order').hidden=n<2;
    const manual=f.place?.some(Boolean);
    $('Reset').hidden=!manual;
    $('Copy').textContent='同步指标给 '+(p.active?'A':'B');
    const sweep=f.arrange==='sweep';
    $('Left').textContent=sweep?'时间靠左':'常规';$('Right').textContent=sweep?'时间靠右':'左右对调';
    on($('Left'),!f.flipX);on($('Right'),!!f.flipX);
    $('Note').textContent=!n?'只保留时间和可选日期。':orbit?
      (manual?'调整环绕会还原手动位置，可撤回。':(n===12?'十二项按 30° 均分。':'')+'拖动外圈改变起点。')+'拖动单项可定位，拖到另一项中心可互换。':
      '拖动读数到空白处，或拖到另一项中心互换。点读数后可用方向键微调。';
    if(n&&f.fields.some(v=>K.positionIds.includes(v)))$('Note').textContent+='日出日落在手表上需要天气站位置。';
    pos=Math.min(Math.max(0,pos),Math.max(0,n-1));
    $('Pos').replaceChildren(...f.fields.map((id,i)=>option(i,(i+1)+' · '+K.readouts[id][0])));
    if(n){$('Pos').value=String(pos);$('Read').value=f.fields[pos];}
    for(const [i,q] of p.faces.entries()){
      const side=i?'B':'A';on($(side),i===p.active);
      K.paint($('Thumb'+side),q,{w:120});
      const label=$(side).querySelector('span'),line=document.createElement('small');
      line.textContent=arrangement(q)+(q.fields.length?' · '+q.fields.length+' 项':'');
      label.replaceChildren(side+' · '+K.faceName(q),line);
    }
    show();
  }
  $('Device').onchange=e=>use(()=>p.device=e.target.value);
  $('Art').onchange=e=>use(f=>p.faces[p.active]=K.fitted(e.target.value,f.fields,f));
  $('Date').onchange=e=>use(f=>f.date=e.target.checked);
  $('Pos').onchange=e=>{pos=+e.target.value;$('Read').value=face().fields[pos];focusPosition();};
  $('Read').onchange=e=>use(f=>{
    const v=e.target.value,j=f.fields.indexOf(v);
    if(j===pos)return;
    if(j>=0)f.fields[j]=f.fields[pos];
    f.fields[pos]=v;selected=true;markCustom();
  });
  $('Deck').onchange=e=>{
    if(+e.target.value<0){decks[p.active]=-1;return;}
    use(f=>{const i=p.active;decks[i]=+e.target.value;stash[i]=K.fill([],12,decks[i]);f.fields=stash[i].slice(0,f.fields.length);pos=0;});
  };
  counts.onclick=e=>{
    const b=e.target.closest('[data-count]');if(!b)return;
    use(f=>{const i=p.active;stash[i]=K.uniqueFields([...f.fields,...stash[i]]);
      f.fields=K.fill(stash[i],+b.dataset.count,decks[i]);});
  };
  form.onclick=e=>{
    const b=e.target.closest('[data-form]');if(!b)return;
    use(f=>{if(f.arrange!==b.dataset.form){p.faces[p.active]=K.ordered(f,b.dataset.form);selected=false;}});
  };
  $('A').onclick=()=>choose(0);$('B').onclick=()=>choose(1);
  $('Real').onclick=()=>{if(drag||rangeBase||!live)return;real=!real;draw();};
  $('Reset').onclick=()=>use(f=>{delete f.place;selected=false;},'已还原手动位置，保留当前排布和指标。');
  $('Copy').onclick=()=>{
    const other=p.faces[1-p.active],reflow=!!other.place&&other.fields.length!==face().fields.length;
    use(f=>{const j=1-p.active;p.faces[j].fields=f.fields.slice();decks[j]=decks[p.active];stash[j]=stash[p.active].slice();},reflow?'已同步指标。另一款的数量变了，手动位置已重排，可撤回。':'已同步指标，另一款保留原有画风和排布。');
  };
  $('Left').onclick=()=>use(f=>p.faces[p.active]=K.mirrored(f,false));
  $('Right').onclick=()=>use(f=>p.faces[p.active]=K.mirrored(f,true));
  $('Even').onclick=()=>use(()=>{changeOrbit({step:0});delete face().place;});
  $('CW').onclick=()=>use(()=>changeOrbit({ccw:false}));$('CCW').onclick=()=>use(()=>changeOrbit({ccw:true}));
  $('Undo').onclick=()=>{
    if(!history.length||drag||rangeBase)return;
    ({p,pos,stash,decks,selected}=history.pop());
    $('Undo').disabled=!history.length;draw('已撤回上一步。');
  };
  for(const el of [$('Step'),$('Start')]){
    el.oninput=()=>{
      if(!live||drag)return;
      if(!rangeBase)rangeBase=snapshot();
      const patch=el===$('Start')?{start:+el.value}:{step:+el.value===+el.max?0:+el.value};
      p.faces[p.active]=K.withOrbit(rangeBase.p.faces[p.active],patch);show();
    };
    el.onchange=()=>{
      if(!rangeBase)return;
      const before=rangeBase;rangeBase=null;finish(before);
    };
    el.onpointercancel=()=>{if(rangeBase)p=rangeBase.p;rangeBase=null;draw();};
  }
  function point(e){
    const r=pad.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];
  }
  const geometry=f=>K.geom(f,real?K.device(p.device).size:720);
  const marker=($marker,g,point)=>{
    $marker.hidden=!point;
    if(!point)return;
    const clamp=x=>Math.min(1,Math.max(0,x));
    $marker.style.left=clamp(point[0])*100+'%';$marker.style.top=clamp(point[1])*100+'%';
    $marker.style.width=(g.compact?16.5:19.6)+'%';$marker.style.height=(g.compact?12.4:14.1)+'%';
  };
  function selectMark(f,index){
    const g=geometry(f),m=g.slots[index];
    marker($('Pick'),g,selected&&m?K.centerOf(m,g.w):null);
  }
  function say(text,bad=false){
    $('Info').textContent=text;$('Info').toggleAttribute('data-warning',bad);
  }
  function summarize(f,index){
    return '第 '+(index+1)+' 项 · '+K.readouts[f.fields[index]][0];
  }
  function focusPosition(){
    selected=true;
    pad.focus({preventScroll:true});
    selectMark(face(),pos);
    say(summarize(face(),pos)+'　拖动或按方向键微调');
  }
  // While dragging the preview is provisional. Commit only the last valid drop.
  pad.addEventListener('pointerdown',e=>{
    if(!live||drag||rangeBase||e.button!==0||!face().fields.length)return;
    const at=point(e),r=Math.hypot(at[0]-.5,at[1]-.5);
    if(r>.453&&r<.555&&face().arrange==='orbit'){
      drag={turn:true,id:e.pointerId,angle:pitch(...at),before:snapshot(),bearing:K.orbitState(face()).start};
    }else{
      const near=K.nearestReading(geometry(face()),...at);
      if(!near||near.dist>.085){selected=false;draw();return;}
      pos=near.index;selected=true;
      $('Pos').value=String(pos);$('Read').value=face().fields[pos];
      drag={id:e.pointerId,at,before:snapshot(),offset:near.point.map((v,i)=>v-at[i])};
      focusPosition();
    }
    if(e.isTrusted)pad.setPointerCapture(e.pointerId);
    pad.focus({preventScroll:true});pad.classList.add('dragging');e.preventDefault();
  });
  function move(e){
    if(!drag||drag.id!==e.pointerId)return;
    const xy=point(e);
    if(drag.turn){
      if(Math.hypot(xy[0]-.5,xy[1]-.5)<.16)return;
      const shift=(pitch(...xy)-drag.angle+540)%360-180,a=drag.bearing+shift;
      const n=(Math.round(e.shiftKey?Math.round(a/30)*30:a)+360)%360;
      if(!drag.moved&&Math.abs(shift)<.6)return;
      drag.moved=true;
      drag.next=n===drag.bearing?null:K.withOrbit(face(),{start:n});
      show(drag.next||face());return;
    }
    const target=xy.map((v,i)=>v+drag.offset[i]);
    $('Ghost').hidden=true;drag.result=null;
    if(Math.hypot(xy[0]-drag.at[0],xy[1]-drag.at[1])<.009){
      show();say(summarize(face(),pos)+'　拖动或按方向键微调');return;
    }
    const out=K.dropReading(face(),pos,target);drag.result=out;
    if(out.reason){
      show();marker($('Ghost'),geometry(face()),target);say(out.reason+'，松开会回到原位',true);return;
    }
    show(out.next,out.selected);
    say(out.swap?'松开与「'+K.readouts[face().fields[out.selected]][0]+'」交换位置':summarize(face(),pos)+'　松开即可放下');
  }
  pad.addEventListener('pointermove',move);
  function finishDrag(e){
    if(!drag||e.pointerId!==drag.id)return;
    const accept=e.type==='pointerup';
    if(accept)move(e);
    const current=drag;drag=null;pad.classList.remove('dragging');$('Ghost').hidden=true;
    if(!accept){draw();return;}
    if(current.turn){
      if(current.next){p.faces[p.active]=current.next;selected=false;}
      finish(current.before);return;
    }
    const result=current.result;
    if(!result){draw();focusPosition();return;}
    if(result.reason){draw();say(result.reason+'，已保留原位',true);return;}
    p.faces[p.active]=result.next;pos=result.selected;
    if(result.swap)markCustom();
    finish(current.before);say(summarize(face(),pos)+(result.swap?'　已交换位置':'　已手动定位'));
  }
  for(const kind of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(kind,finishDrag);
  pad.addEventListener('keydown',e=>{
    if(drag||rangeBase||!live||!face().fields.length)return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$('Undo').click();return;}
    const offset={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowRight:[1,0],ArrowLeft:[-1,0]}[e.key];
    if(!offset||e.ctrlKey||e.metaKey||e.altKey)return;
    e.preventDefault();selected=true;
    const g=geometry(face()),start=face().place?.[pos]||K.centerOf(g.slots[pos],g.w);
    const out=K.dropReading(face(),pos,start.map((v,i)=>v+offset[i]*(e.shiftKey?5:1)/K.device(p.device).size),false);
    if(out.reason){selectMark(face(),pos);say(out.reason+'，请换个方向',true);return;}
    use(()=>p.faces[p.active]=out.next);say(summarize(face(),pos)+'　已微调位置');
  });
  pad.addEventListener('focus',()=>{if(live&&face().fields.length&&!drag){selected=true;selectMark(face(),pos);}});
  window.addEventListener('blur',()=>{if(drag)finishDrag({pointerId:drag.id,type:'pointercancel'});});
  $('Save').onclick=()=>{
    if(!live||drag||rangeBase)return;
    const prj=K.fromFile(p);
    prj.title=K.faceName(face())+' · '+face().fields.length+' 项试排';
    prj.id=K.uuid();
    const link=document.createElement('a');
    link.download=prj.title+'.keye';
    link.href=URL.createObjectURL(new Blob([JSON.stringify(prj,null,2)],{type:'application/octet-stream'}));
    document.body.appendChild(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    $('Message').textContent='已请求浏览器保存两款设计。下载完成后，在刻野里按 Ctrl+O 打开 .keye 文件。';
  };
  try{
    root.inert=true;await K.ready();
    live=true;draw();root.inert=false;$('Save').disabled=false;root.dataset.ready='true';
  }catch(e){$('Info').textContent='未能载入插画或字体，请用新版 Edge 或 Chrome 打开完整文件。';root.dataset.ready='error';console.error(e);}
})(window.K);
