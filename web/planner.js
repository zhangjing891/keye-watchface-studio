'use strict';
(function(K){
  const {$,icon:I,esc:E,btn:B,modal,close}=K;
  function planner(p,apply,photoImage=()=>null){
    const cur=p.faces[p.active],d=K.device(p.device);
    const old=K.uniqueFields(K.fieldIds(cur)),startCount=Math.min(K.limit,old.length);
    const styles=p.faces.map((face,i)=>K.flexible(face)?face.panel:['crane','wave'][i]);
    if(styles[1]===styles[0]&&!(K.flexible(p.faces[0])&&K.flexible(p.faces[1])))styles[1-p.active]=styles[p.active]==='wave'?'crane':'wave';
    const arrangements=p.faces.map((face,i)=>K.flexible(face)?face.arrange:['bow','orbit'][i]);
    const orbitPlans=p.faces.map(face=>face.orbit),flipPlans=p.faces.map(face=>!!face.flipX);
    const preserveStyle=f=>K.flexible(f)&&f.place?.some(Boolean);
    let count=startCount,items=old.slice(),side=p.active,slot=0,group=0,deck=0,real=false;
    let date=cur.date;
    const button=(a,v,t,cl='',on=null,extra='')=>'<button type="button" data-plan="'+a+'" data-key="'+v+'" class="'+cl+(on?' on':'')+'" '+(on===null?'':'aria-pressed="'+on+'" ')+extra+'>'+t+'</button>';
    modal('按数量设计',
      '<div id="planner"><div class="planArt">'+
        '<div class="row"><b id="plName"></b>'+button('real','',I('watch')+'屏幕模拟','subtle',false,'id="plReal"')+'</div>'+
        '<div class="planStage"><canvas id="plFace" aria-label="当前方案表盘预览"></canvas></div>'+
        '<div id="plPair" class="plPair"></div><div class="plLegend">点 A 或 B，分别选风格和排布</div>'+
        '<div class="plStyles">'+K.studios.map((t,j)=>button('style',t.id,'<canvas id="plArt'+j+'"></canvas>'+t.name,'plStyle',false)).join('')+'</div>'+
      '</div><div class="planWork">'+
        '<div class="plHeading"><h3>显示几项数据</h3><label><input id="plDate" type="checkbox" '+(date?'checked':'')+'> 另显示日期</label></div>'+
        '<div id="plCounts" class="plCounts">'+Array.from({length:K.limit+1},(_,j)=>button('count',j,String(j),'',j===count)).join('')+'</div>'+
        '<div class="plHeading plLayoutHead"><h3 id="plWhich"></h3>'+button('sync','','同步给另一款','subtle')+'</div>'+
        '<div id="plForms" class="quickPlace">'+K.arrangements.map(([k,title,desc])=>button('arrange',k,K.miniature(k)+'<span>'+title+'</span>','',false,'title="'+E(desc)+'"')).join('')+'</div>'+
        '<div class="plHeading"><h3>表盘上的位置 <span id="plN"></span></h3><label>套用组合<select id="plDeck" aria-label="套用数据组合"><option value="-1">自选</option>'+K.decks.map(([title],i)=>'<option value="'+i+'">'+title+'</option>').join('')+'</select></label></div>'+
        '<div id="plSlots" class="plSlots"></div>'+
        '<div id="plEdit"><div class="plHeading plReading"><h3 id="plReplace"></h3><small>选中已有项会互换位置</small></div>'+
        '<div id="plTabs">'+K.groups.map(([name],i)=>button('group',i,name,'',!i)).join('')+'</div>'+
        '<div id="plChoices" class="plChoices"></div></div><div class="plFooter" id="plNote" aria-live="polite"></div></div></div>',
      '<small class="plInfo">本机排版 · 两款使用同一组指标</small><div class="spacer"></div>'+
      button('one','','只改当前方案 '+('AB'[p.active]),'outline')+button('pair','',I('spark')+'生成两款','orange'),916);
    const root=$('planner'),dialog=$('modal');
    const on=(el,v)=>{el.classList.toggle('on',!!v);el.setAttribute('aria-pressed',String(!!v));};
    const faces=()=>styles.map((key,i)=>{
      const base=p.faces[i];
      const chosen=K.fitted(key,items,base.panel===key?base:null);
      chosen.date=date;chosen.motion=base.motion||'off';
      chosen.arrange=arrangements[i];K.setOrbit(chosen,orbitPlans[i]);
      if(flipPlans[i])chosen.flipX=true;else delete chosen.flipX;
      if(preserveStyle(base)&&base.arrange===chosen.arrange&&base.fields.length===count&&(chosen.arrange!=='orbit'||base.orbit===orbitPlans[i]))chosen.place=K.mirrored(base,flipPlans[i]).place;
      else delete chosen.place;
      if(i===p.active||base.panel!==key){chosen.hour12=cur.hour12;chosen.label=cur.label;if(K.flexible(cur)){chosen.cn=cur.cn;chosen.dateStyle=cur.dateStyle;}}
      K.reflowManual(chosen);
      return chosen;
    });
    const paint=(cv,f,w,mip=false,i=side)=>K.paint(cv,f,{d,w,real:mip,ref:f.photo?photoImage(p.faces[i]):null});
    function draw(active){
      const q=faces();
      on($('plReal'),real);
      $('plName').textContent=K.faceName(q[side])+' · '+count+' 项';
      $('plWhich').textContent='AB'[side]+' 的数据排布';
      for(const btn of root.querySelectorAll('[data-plan=arrange]'))on(btn,btn.dataset.key===arrangements[side]);
      $('plForms').hidden=!count;
      root.querySelector('.plLayoutHead').hidden=!count;
      paint($('plFace'),q[side],620,real);
      $('plPair').innerHTML=q.map((f,i)=>button('side',i,'<canvas id="plSide'+i+'"></canvas><b>'+('AB'[i])+'</b>'+K.faceName(f),'plSide',side===i)).join('');
      q.forEach((f,i)=>paint($('plSide'+i),f,118,false,i));
      root.querySelectorAll('.plStyle').forEach((b,j)=>{
        on(b,b.dataset.key===styles[side]);
        const cv=$('plArt'+j),token=JSON.stringify([side,q[side]]);
        if(cv.dataset.ready!==token){
          paint(cv,K.stylePreview(b.dataset.key,q[side]),158);cv.dataset.ready=token;
        }
      });
      root.querySelectorAll('[data-plan=count]').forEach(b=>on(b,+b.dataset.key===count));
      $('plN').textContent=count?' · '+count+' 项':'';
      $('plEdit').hidden=!count;$('plDeck').disabled=!count;
      $('plSlots').innerHTML=count?items.map((id,i)=>button('slot',i,'<small>'+(i+1)+'</small><b>'+E(K.readouts[id][0])+'</b>','',i===slot,'title="'+E(K.readouts[id][0])+'"')).join(''):'<div class="plEmpty">'+I('clock')+'<b>只看时间'+(date?'和日期':'')+'</b><p>选择上方的数字，即可加入想看的指标。</p></div>';
      if(count){
        $('plReplace').textContent='替换第 '+(slot+1)+' 项 · '+K.readouts[items[slot]][0];
        root.querySelectorAll('[data-plan=group]').forEach(b=>on(b,+b.dataset.key===group));
        $('plChoices').innerHTML=K.groups[group][1].map(id=>{
          const info=K.readouts[id],at=items.indexOf(id);
          const extra=at===slot?'当前项目':at!==-1?'与第 '+(at+1)+' 项互换':info[3];
          return button('metric',id,'<b>'+E(info[0])+'</b><small>'+E(extra)+'</small>','pick'+(at>=0?' filled':''),at===slot,'title="'+E(info[0]+' · '+extra)+'"');
        }).join('');
      }
      const tips=[];
      const one=dialog.querySelector('[data-plan=one]');
      one.textContent=side===p.active?'只改当前方案 '+('AB'[p.active]):'用 '+('AB'[side])+' 的效果替换 '+('AB'[p.active]);
      if(preserveStyle(p.faces[side])){
        const original=p.faces[side];
        if(count!==original.fields.length||original.arrange!==arrangements[side]||(arrangements[side]==='orbit'&&original.orbit!==orbitPlans[side]))tips.push('改变数量或排布后会重新安排手动位置。');
        else if(original.place.filter(Boolean).length!==(q[side].place?.filter(Boolean).length||0))tips.push('已将会重叠的读数放回预设位置。');
      }
      if(count>8)tips.push('数据较密，建议用屏幕模拟检查字号。');
      if(items.some(k=>K.positionIds.includes(k)))tips.push('日出日落要读取天气缓存的位置，需要位置权限。');
      const history=items.filter(k=>K.historyIds.includes(k)).map(k=>K.readouts[k][0]);
      if(history.length)tips.push(history.join('、')+'需要传感器历史权限。');
      $('plNote').textContent=tips.join('')||'时间和日期不计入数量。预览为示例值，手表暂无数据时显示 --。';
      if(active){
        const b=root.querySelector('[data-plan="'+active[0]+'"][data-key="'+active[1]+'"]');
        b?.focus({preventScroll:true});
      }
    }
    const locate=()=>{const j=K.groups.findIndex(t=>t[1].includes(items[slot]));if(j>=0)group=j;};
    function click(e){
      const b=e.target.closest('button[data-plan]');
      if(!b||!root.isConnected||b.disabled)return;
      const a=b.dataset.plan,k=b.dataset.key;
      switch(a){
        case 'real':real=!real;break;
        case 'count':{
          // Re-expand an accidentally shortened list without losing any explicit choices.
          const earlier=items.slice();
          if(count>+k)preserved=K.uniqueFields([...earlier,...preserved]);
          count=+k;items=K.fill([...earlier,...preserved],count,deck);slot=Math.max(0,Math.min(slot,count-1));locate();break;
        }
        case 'style':styles[side]=k;break;
        case 'arrange':arrangements[side]=k;break;
        case 'sync':arrangements[1-side]=arrangements[side];if(arrangements[side]==='orbit')orbitPlans[1-side]=orbitPlans[side];else flipPlans[1-side]=flipPlans[side];break;
        case 'side':side=+k;break;
        case 'slot':slot=+k;locate();break;
        case 'group':group=+k;break;
        case 'metric':{
          const at=items.indexOf(k);
          if(at===slot)return;
          if(at!==-1)items[at]=items[slot];
          items[slot]=k;
          $('plDeck').value='-1';
          slot=(slot+1)%count;break;
        }
        case 'one':case 'pair':{
          const arr=faces();
          close();apply(a==='one'?[arr[side]]:arr,side);return;
        }
      }
      draw([a,k]);
    }
    let preserved=[];
    $('plDeck').onchange=e=>{
      if(+e.target.value<0)return;
      deck=+e.target.value;items=K.fill([],count,deck);preserved=[];slot=0;locate();draw();
    };
    $('plDate').onchange=e=>{date=e.target.checked;draw();};
    // Attach only to this dialog's content and footer. Reopening cannot retain old actions.
    root.addEventListener('click',click);dialog.querySelector('.actionRow').addEventListener('click',click);
    locate();draw();
  }
  const fullSet=['steps','km','kcal','hr','body','stress','oxygen','recovery','temp','wind','rain','battery'];
  const examples=[
    ['水墨与版画','crane','wave','丹鹤用四项数据留出画面。海浪把气温、风速和降水概率排在一起。'],
    ['星际与密林','eclipse','tiger','三项日常数据，或八项运动与恢复指标。看看插画和数字怎样分配空间。'],
    ['金线与几何','deco','bau','用深色穹顶放十项，或用浅色唱片放五项。两款都可以换配色。'],
    ['训练与徒步','track','polar','一个看训练负荷相关读数，一个侧重海拔和天气。左环是步数进度，右环是电量。'],
    ['同屏十二项','crane','eclipse','两款都用相同的十二项数据。点「屏幕模拟」看看手表尺寸下的文字。'],
    ['山峰与心率','expedition','pulse','一款在时间上下分组显示，另一款加入心率趋势图。曲线读取最近 24 个样本。'],
    ['山径与气象','trek','weather','看最近的海拔趋势，或查看同步到手表的天气。缺失的读数会显示双横线。'],
    ['机械与双时','chrono','flight','小盘搭配数字时间。第二时区使用固定的 UTC 偏移，可在数据页调整。'],
    ['整圈与斜弧','wave','wave','同样六项数据。A 从十二点顺时针均分，B 从三点逆时针排成一段斜弧。在「数据排布」里拖动外圈可改变起点。'],
    ['左右偏心','deco','deco','十项数据和同一组金线穹顶。A 时间靠左，B 时间靠右。左右对调时，文字、时间和插画保持正向。'],
    ['动态 · 星与潮','eclipse','wave','流星随分钟划过星环，潮汐沿着海浪的外缘流动。套用后点「动态」可以快进预览。'],
    ['动态 · 日与行','crane','polar','丹鹤搭配昼夜双星，冰原表圈从顶部向右显示步数目标进度，向左显示剩余电量。']
  ];
  function samplePair(j){
    const forms=[['bow','sweep'],['orbit','stars'],['sweep','stars'],['bow','orbit'],['orbit','stars']];
    return examples[j].slice(1,3).map((key,i)=>{
      if(j===10||j===11){
        const f=K.ordered(K.panelFace(key),j===10?(i?'sweep':'orbit'):(i?'stars':'bow'));
        f.motion=(j===10?['comet','tide']:['solar','duet'])[i];f.rings=false;
        return f;
      }
      if(j===8)return K.withOrbit(K.ordered(K.panelFace(key),'orbit'),i?{start:90,ccw:true,step:34}:{start:0,ccw:false,step:0});
      if(j===9)return K.mirrored(K.ordered(K.panelFace(key),'sweep'),!!i);
      const f=j===4?K.fitted(key,fullSet):K.panelFace(key);
      return forms[j]?K.ordered(f,forms[j][i]):f;
    });
  }
  function library(p,apply){
    const d=K.device(p.device),thumbs=examples.map((_,j)=>samplePair(j));
    const displayOrder=[8,9,10,11,...examples.slice(0,8).map((_,i)=>i)];
    let index=displayOrder[0],real=false;
    const choice=(k,i)=>{
      const [a,b]=thumbs[i];
      return '<button class="casePick" data-case="'+i+'" aria-pressed="false">'+
        '<canvas id="libA'+i+'"></canvas><canvas id="libB'+i+'"></canvas><span><b>'+k[0]+'</b><small>'+K.countField(a)+' 项 / '+K.countField(b)+' 项</small></span>'+I('right')+'</button>';
    };
    modal('案例库',
      '<div id="caseShelf"><nav>'+displayOrder.map(i=>choice(examples[i],i)).join('')+'</nav>'+
      '<section><div class="row"><small id="libDevice"></small><button class="subtle" id="libScreen" aria-pressed="false">'+I('watch')+'屏幕模拟</button></div>'+
      '<div class="libPair">'+['A','B'].map((k,i)=>'<div><canvas id="libFace'+i+'"></canvas><b id="libName'+i+'"></b><span id="libData'+i+'"></span></div>').join('')+'</div><p id="libHint"></p></section></div>',
      '<small class="plInfo">保留当前机型，套用后可撤销</small><div class="spacer"></div>'+
      [0,1].map(i=>'<button class="outline" data-sample="'+i+'">只用 '+('AB'[i])+'</button>').join('')+
      '<button class="orange" data-sample="both">'+I('compare')+'套用两款</button>',888);
    const shelf=$('caseShelf');
    thumbs.forEach((pair,i)=>pair.forEach((f,j)=>K.paint($('lib'+('AB'[j])+i),f,{w:100,d})));
    function draw(){
      shelf.querySelectorAll('[data-case]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.case===index?'true':'false'));
      $('libScreen').setAttribute('aria-pressed',String(real));
      $('libDevice').textContent=d.name+'  ·  '+d.size+' × '+d.size+'  ·  '+d.type;
      const pair=thumbs[index];
      pair.forEach((f,i)=>{
        K.paint($('libFace'+i),f,{d,w:626,real});
        $('libName'+i).textContent='AB'[i]+'  '+K.faceName(f)+(K.flexible(f)?' · '+K.arrangeLabel(f):'');
        $('libData'+i).textContent=K.fieldIds(f).map(k=>K.readouts[k][0]).join(' · ');
      });
      $('libHint').textContent=examples[index][3];
    }
    shelf.addEventListener('click',e=>{
      const option=e.target.closest('[data-case]');
      if(option)index=+option.dataset.case;
      else if(e.target.closest('#libScreen'))real=!real;
      else return;
      draw();
    });
    $('modal').querySelector('.actionRow').addEventListener('click',e=>{
      const opt=e.target.closest('[data-sample]');
      if(!opt||!shelf.isConnected)return;
      const entry=opt.dataset.sample,pair=thumbs[index];
      close();apply(entry==='both'?pair:[pair[Number(entry)]]);
    });
    draw();
  }
  Object.assign(K,{planner,examples,samplePair,library});
})(window.K);
