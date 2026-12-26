'use strict';
(function(K){
  const {$,esc:E,icon:I,btn:B,modal,close}=K;
  const title=k=>K.arrangements.find(v=>v[0]===k)?.[1]||'方阵';
  function arrangeLabel(f){
    if(f.place?.some(Boolean))return title(f.arrange)+' · 手动';
    if(f.arrange==='sweep')return f.flipX?'偏心 · 时间靠右':'偏心 · 时间靠左';
    if(f.arrange==='orbit'&&f.orbit){
      const {start,ccw,step,max}=K.orbitState(f),name=step<max?'弧排':'环绕';
      const bearing=start%30?start+'°':((start/30)||12)+' 点';
      return name+' · '+bearing+(f.fields.length<2?'':ccw?'逆排':'顺排');
    }
    return title(f.arrange)+(f.flipX&&f.arrange!=='orbit'?' · 左右对调':'');
  }
  function miniature(k){
    const pts=k==='grid'?[[7,9],[15,9],[23,9],[7,19],[15,19],[23,19]]:
      k==='sweep'?[[16,4],[22,8],[24,14],[21,21],[14,24],[7,20]]:
      k==='bow'?[[3,11],[7,17],[12,21],[18,21],[23,17],[27,11]]:
      k==='stars'?[[5,11],[9,20],[13,6],[17,15],[23,21],[25,8]]:
      Array.from({length:8},(_,i)=>[15+10.4*Math.sin(i*Math.PI/4),14+10.4*Math.cos(i*Math.PI/4)]);
    return '<svg class="composeIcon" viewBox="0 0 30 28" aria-hidden="true">'+pts.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="'+(k==='stars'&&i%2?3.3:2.1)+'" fill="currentColor"/>').join('')+'</svg>';
  }
  function strips(f){
    return '<div class="quickPlace">'+K.arrangements.map(([id,name,desc])=>B('form',miniature(id)+'<span>'+name+'</span>','',id,'title="'+desc+'" aria-pressed="'+(id===f.arrange)+'"')).join('')+'</div>';
  }
  const flipBox='<div id="flipBox" hidden><b>左右排布</b><div class="flipChoices">'+[0,1].map(i=>'<button type="button" data-flip="'+i+'"><canvas id="flipThumb'+i+'"></canvas><span id="flipLabel'+i+'"></span></button>').join('')+
    '</div><p id="flipNote"></p></div>';
  const orbitBox='<div id="orbitBox" hidden>'+
    '<div class="row orbHeading"><label for="orbitStart">第一项起点</label><output id="orbitBearing" for="orbitStart"></output>'+
    '<div class="orbDir" id="orbitDirection" role="group" aria-label="排列方向">'+
    '<button type="button" id="orbitCW">顺时针</button><button type="button" id="orbitCCW">逆时针</button></div></div>'+
    '<div class="orbScale"><input id="orbitStart" type="range" min="0" max="359" step="1">'+
    '<div class="orbHours">'+[12,3,6,9].map((h,i)=>'<button type="button" data-bearing="'+(i*90)+'" title="从 '+h+' 点方向开始">'+h+' 点</button>').join('')+'</div></div>'+
    '<div class="orbPitch" id="orbitPitch"><label for="orbitStep">间距</label><input id="orbitStep" type="range" min="30" max="60" step="1">'+
    '<output id="orbitGap" for="orbitStep"></output><button type="button" id="orbitEven">均分整圈</button></div>'+
    '<div id="orbitNote"></div></div>';
  function readouts(p,img,apply){
    const d=K.device(p.device),initial=p.faces[p.active];
    let f=K.copy(initial),real=false,active=0,drag=null,cursor=null;
    const history=[],cache=new Map();
    const top=K.faceName(f)+' · '+f.fields.length+' 项';
    const iconButton=(name,id,icon)=>'<button type="button" class="subtle" id="'+id+'">'+I(icon)+name+'</button>';
    modal('数据排布 · 方案 '+('AB'[p.active]),
      '<div id="placement"><div class="moveStage"><div class="row"><b>'+E(top)+'</b>'+iconButton('屏幕模拟','moveScreen','watch')+'</div>'+
      '<div id="placeArea" tabindex="0" aria-label="选择并拖动数据，也可以用方向键移动"><canvas id="moveFace"></canvas><span id="orbitHandle" title="按住拖动，转动整组数据" aria-hidden="true" hidden></span><span id="pickRing" hidden></span><span id="moveGhost" hidden></span></div>'+
      '<div id="moveStatus" aria-live="polite"></div></div>'+
      '<div class="moveTools"><div class="row"><b>选一种排布</b>'+iconButton('还原位置','moveReset','refresh')+'</div>'+
      '<div class="moveList">'+K.arrangements.map(([k,n,t],i)=>'<button type="button" data-form="'+k+'"><canvas id="moveMini'+i+'"></canvas><span><b>'+n+'</b><small>'+t+'</small></span>'+I('check')+'</button>').join('')+'</div>'+
      '<p id="moveCaption"></p>'+orbitBox+flipBox+
      '<div class="row"><label for="moveWhich">微调位置</label><select id="moveWhich" aria-label="要移动的数据项"></select>'+iconButton('撤回','moveBack','undo')+'</div>'+
      '<div class="moveOrder" role="group" aria-label="调整数据顺序"><button type="button" id="movePrev">'+I('left')+'前移一位</button><button type="button" id="moveNext">后移一位'+I('right')+'</button><button type="button" id="moveReverse">'+I('refresh')+'全部倒序</button></div>'+
      '<p class="apiNote">按住读数拖动定位，拖到另一项中心可互换。选中读数后可用方向键微调，按住 Shift 可加大步长。</p></div></div>',
      '<small class="plInfo">可在本机预览，不会传到手表</small><div class="spacer"></div>'+B('close','取消')+
      '<button type="button" id="moveUse" class="orange">'+I('check')+'应用排布</button>',890);
    const area=$('placeArea'),cv=$('moveFace'),status=$('moveStatus'),ring=$('pickRing'),ghost=$('moveGhost'),items=$('moveWhich');
    const startSlider=$('orbitStart'),stepSlider=$('orbitStep'),knob=$('orbitHandle'),box=$('orbitBox');
    const activeOrbit=face=>face.arrange==='orbit'&&face.fields.length>0;
    function orbitView(face,changing=null){
      const enabled=activeOrbit(face);
      box.hidden=knob.hidden=!enabled;area.classList.toggle('withOrbit',enabled);
      if(!enabled)return;
      const {start,ccw,step,max,min}=K.orbitState(face),n=face.fields.length;
      const pins=face.place?.some(Boolean);
      const rad=start*Math.PI/180;
      knob.style.left=(50+50.5*Math.sin(rad))+'%';knob.style.top=(50-50.5*Math.cos(rad))+'%';
      knob.style.setProperty('--bearing',start+'deg');
      knob.classList.toggle('ccw',ccw);
      const hour=start%30===0?((start/30)||12)+' 点':start%30===15?((Math.floor(start/30))||12)+' 点半':'';
      const bearing=start+'°'+(hour?' · '+hour:'');
      $('orbitBearing').textContent=bearing;startSlider.setAttribute('aria-valuetext',bearing);
      if(changing!==startSlider)startSlider.value=String(start);
      $('orbitDirection').hidden=n<2;
      $('orbitCW').setAttribute('aria-pressed',String(!ccw));
      $('orbitCCW').setAttribute('aria-pressed',String(ccw));
      box.querySelectorAll('[data-bearing]').forEach(b=>b.setAttribute('aria-pressed',String(start===+b.dataset.bearing)));
      $('orbitPitch').hidden=n<=1||min===max;
      if(n>1&&min<max){
        if(changing!==stepSlider){
          stepSlider.min=String(min);stepSlider.max=String(Math.ceil(max));stepSlider.value=String(Math.ceil(step));
        }
        $('orbitGap').textContent=Number(step.toFixed(1))+'°';
        stepSlider.setAttribute('aria-valuetext','间隔 '+$('orbitGap').textContent);
        $('orbitEven').setAttribute('aria-pressed',String(step===max));
      }
      $('orbitNote').classList.toggle('warning',!!pins);
      $('orbitNote').textContent=pins?'更改环绕设置会还原手动位置，可撤回。':
        n===12?'12 项间距固定为 30°。拖动外圈可转动整组数据。':
        n===1?'拖动橙色圆点可转动读数。':'拖动外圈可转动整组数据，按住 Shift 每次转 30°。';
    }
    function facingView(){
      const row=$('flipBox'),kind=f.arrange;
      row.hidden=activeOrbit(f)||!f.fields.length;
      if(row.hidden)return;
      const names=kind==='sweep'?['时间靠左','时间靠右']:kind==='stars'?['原始位置','左右对调']:['从左往右','从右往左'];
      row.querySelectorAll('[data-flip]').forEach((b,i)=>{
        b.setAttribute('aria-pressed',String(!!f.flipX===!!i));
        $('flipLabel'+i).textContent=names[i];
        const thumb=$('flipThumb'+i),q=K.mirrored(f,!!i),key=JSON.stringify(q);
        if(thumb.dataset.ready!==key){K.paint(thumb,q,{d,w:186,ref:img});thumb.dataset.ready=key;}
      });
      $('flipNote').textContent=f.place?.some(Boolean)?'手动位置也会对调，文字保持正向。':'只对调位置，图片和文字保持正向。';
    }
    $('flipBox').onclick=e=>{
      const b=e.target.closest('[data-flip]');if(!b)return;
      const value=!!Number(b.dataset.flip);
      if(!!f.flipX!==value)commit(K.mirrored(f,value));
    };
    function turn(patch){
      if(!activeOrbit(f))return;
      const before=f.place?.some(Boolean),next=K.withOrbit(f,patch);
      if(before&&patch!==null&&next.place){draw();return;}
      active=0;commit(next);
      if(before&&!next.place)note('已还原手动位置，点「撤回」可恢复');
    }
    function trial(patch,source=null){
      const next=K.withOrbit(f,patch);
      show(next,0);orbitView(next,source);
      note('第一项 · '+K.readouts[f.fields[0]][0]+'　'+$('orbitBearing').textContent+'　'+(f.fields.length<2?'':K.orbitState(next).ccw?'逆时针':'顺时针'),'ok');
    }
    function inputPatch(el){
      return el===startSlider?{start:+el.value}:{step:+el.value===+el.max?0:+el.value};
    }
    for(const el of [startSlider,stepSlider]){
      el.oninput=()=>trial(inputPatch(el),el);
      el.onchange=()=>turn(inputPatch(el));
      el.onpointercancel=()=>draw();
    }
    box.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.bearing!==undefined)turn({start:+b.dataset.bearing});
      else if(b.id==='orbitEven')turn({step:0});
      else if(b.id==='orbitCW'||b.id==='orbitCCW')turn({ccw:b.id==='orbitCCW'});
    });
    function geometry(face){return K.geom(face,840);}
    function note(text,mode=''){
      status.textContent=text;status.className=mode;
    }
    function message(){
      const m=f.fields[active];
      if(!m)return note('当前没有数据。点「按数量设计」可添加。');
      note('第 '+(active+1)+' 项 · '+K.readouts[m][0]+'　'+(f.place?.[active]?'已手动定位':'拖动图中高亮位置可微调'));
    }
    function marker(el,point,g){
      el.hidden=false;el.style.left=point[0]*100+'%';el.style.top=point[1]*100+'%';
      el.style.width=(g.compact?16.7:19.7)+'%';el.style.height=(g.compact?12.5:14.1)+'%';
    }
    function show(face=f,shifted=active){
      const g=geometry(face),m=g.slots[shifted];
      K.paint(cv,face,{d,ref:img,w:840,real});
      if(m)marker(ring,K.centerOf(m,g.w),g);else ring.hidden=true;
    }
    function choiceLabels(){
      items.innerHTML=f.fields.map((id,i)=>'<option value="'+i+'">'+(i+1)+' · '+E(K.readouts[id][0])+'</option>').join('');
      items.disabled=!f.fields.length;items.value=String(active);
    }
    function draw(){
      ghost.hidden=true;ring.classList.remove('warn');show();choiceLabels();message();
      $('moveScreen').setAttribute('aria-pressed',String(real));
      $('moveBack').disabled=!history.length;
      $('moveReset').disabled=!f.place?.some(Boolean)&&!(activeOrbit(f)?f.orbit:f.flipX);
      $('movePrev').disabled=$('moveNext').disabled=$('moveReverse').disabled=f.fields.length<2;
      $('moveCaption').textContent=K.arrangements.find(q=>q[0]===f.arrange)?.[2]||'';
      orbitView(f);facingView();
      document.querySelectorAll('#placement [data-form]').forEach((el,i)=>{
        const kind=el.dataset.form;
        el.setAttribute('aria-pressed',String(kind===f.arrange));
        const mini=$('moveMini'+i),key=kind+f.fields.join()+(kind==='orbit'?JSON.stringify(f.orbit):String(!!f.flipX));
        if(mini.dataset.preview!==key){K.paint(mini,K.ordered(f,kind),{d,w:148,ref:img});mini.dataset.preview=key;}
      });
    }
    function commit(next){
      if(JSON.stringify(next)!==JSON.stringify(f)){
        history.push({face:K.copy(f),id:next.fields[active]});if(history.length>50)history.shift();
        f=K.normalizeFace(next);
      }
      draw();
    }
    const angleOf=xy=>Math.atan2(xy[0]-.5,.5-xy[1])*180/Math.PI;
    function center(e){
      const rect=area.getBoundingClientRect();
      return [(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height];
    }
    function pointer(e){
      if(!drag||e.pointerId!==drag.id)return;
      const xy=center(e),g=geometry(f);
      if(drag.turn){
        if(Math.hypot(xy[0]-.5,xy[1]-.5)<.16)return;
        const delta=(angleOf(xy)-drag.angle+540)%360-180;
        if(!drag.moved&&Math.abs(delta)<.6)return;
        drag.moved=true;
        const angle=drag.bearing+delta;
        const start=Math.round(e.shiftKey?Math.round(angle/30)*30:angle);
        if(start!==cursor?.start){cursor={start};trial(cursor);}
        return;
      }
      const at=xy.map((v,i)=>v+drag.offset[i]);
      ghost.hidden=true;cursor=null;
      if(Math.hypot(xy[0]-drag.start[0],xy[1]-drag.start[1])<.007){show();message();return;}
      const result=K.dropReading(f,active,at);
      if(result.swap){
        cursor=result;show(result.next,result.selected);
        note('松开后与第 '+(result.selected+1)+' 项「'+K.readouts[f.fields[result.selected]][0]+'」互换','ok');return;
      }
      if(result.reason){
        show();marker(ghost,at,g);
        note(result.reason+'，松开会回到原位','warn');return;
      }
      cursor={next:result.next,selected:active};show(result.next);note('松开即可放下「'+K.readouts[f.fields[active]][0]+'」','ok');
    }
    area.addEventListener('pointerdown',e=>{
      if(e.button!==0||drag||!f.fields.length)return;
      const xy=center(e),g=geometry(f),near=K.nearestReading(g,...xy);
      const radius=Math.hypot(xy[0]-.5,xy[1]-.5);
      if(activeOrbit(f)&&(e.target===knob||radius>=.458&&radius<=.54)){
        cursor=null;drag={turn:true,id:e.pointerId,angle:angleOf(xy),bearing:K.orbitState(f).start};
        if(e.isTrusted)area.setPointerCapture(e.pointerId);
        area.classList.add('dragging');area.focus({preventScroll:true});e.preventDefault();return;
      }
      if(!near||near.dist>.085){note('从要移动的数字或名称上按下，再拖到空白处。');return;}
      active=near.index;cursor=null;
      drag={id:e.pointerId,start:xy,offset:xy.map((v,i)=>near.point[i]-v)};
      if(area.hasPointerCapture&&!area.hasPointerCapture(e.pointerId)&&e.isTrusted)area.setPointerCapture(e.pointerId);
      area.classList.add('dragging');area.focus({preventScroll:true});draw();e.preventDefault();
    });
    area.addEventListener('pointermove',pointer);
    function end(e){
      if(!drag||e.pointerId!==drag.id)return;
      if(e.type==='pointerup')pointer(e);
      const chosen=e.type==='pointerup'?cursor:null,warning=status.classList.contains('warn')?status.textContent.split('，')[0]:'';
      const wasTurn=drag.turn;
      area.classList.remove('dragging');drag=null;cursor=null;
      if(wasTurn){
        if(chosen&&(chosen.start+720)%360!==K.orbitState(f).start)turn(chosen);else draw();
        return;
      }
      if(chosen){active=chosen.selected;commit(chosen.next);}
      else{draw();if(warning)note(warning+'，已保留原位','warn');}
    }
    for(const k of ['pointerup','pointercancel','lostpointercapture'])area.addEventListener(k,end);
    area.addEventListener('keydown',e=>{
      const offset={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowRight:[1,0],ArrowLeft:[-1,0]}[e.key];
      if(!offset||drag||!f.fields.length)return;
      e.preventDefault();
      const g=geometry(f),original=f.place?.[active]||K.centerOf(g.slots[active],g.w);
      const result=K.dropReading(f,active,original.map((n,i)=>n+offset[i]*(e.shiftKey?5:1)/d.size),false);
      if(result.reason)note(result.reason+'，请换个方向','warn');else commit(result.next);
    });
    $('moveWhich').onchange=()=>{active=+items.value;area.focus({preventScroll:true});draw();};
    $('moveBack').onclick=()=>{if(history.length){const old=history.pop();f=old.face;active=Math.max(0,f.fields.indexOf(old.id));draw();}};
    $('moveReset').onclick=()=>activeOrbit(f)?turn(null):commit(K.mirrored(K.ordered(f,f.arrange),false));
    function reorder(by){
      const next=K.copy(f),n=next.fields.length,at=by?(active+by+n)%n:n-1-active;
      if(by)[next.fields[active],next.fields[at]]=[next.fields[at],next.fields[active]];
      else next.fields.reverse();
      active=at;commit(next);
    }
    $('movePrev').onclick=()=>reorder(-1);
    $('moveNext').onclick=()=>reorder(1);
    $('moveReverse').onclick=()=>reorder(0);
    $('moveScreen').onclick=()=>{real=!real;draw();};
    $('moveUse').onclick=()=>{close();apply(f);};
    $('placement').querySelector('.moveList').onclick=e=>{
      const btn=e.target.closest('button[data-form]');
      if(!btn||btn.dataset.form===f.arrange)return;
      const cacheKey=q=>q.arrange==='orbit'?q.arrange+JSON.stringify(q.orbit):q.arrange+String(!!q.flipX);
      cache.set(cacheKey(f),f.place?.slice()||null);
      const next=K.ordered(f,btn.dataset.form),stored=cache.get(cacheKey(next));
      if(stored)next.place=stored;
      commit(next);
    };
    draw();
  }
  Object.assign(K,{arrangeTitle:title,arrangeLabel,miniature,strips,readoutsEditor:readouts});
})(window.K);
