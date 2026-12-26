'use strict';
(function(K){
  const {$,icon:I,btn:B,esc:E,modal}=K;
  const sample={steps:'99999',hr:'188',battery:'100%',kcal:'9999',km:'99.99',floors:'999',active:'999',goal:'150%',
    alt:'-1234',climb:'9999',temp:'-30',pressure:'1050',humidity:'100%',wind:'35.5',rain:'100%',high:'-12',low:'-20',
    target:'99999',remain:'99999',week:'1000',weekPct:'180%',oxygen:'100%',solar:'100%',clouds:'100%',visibility:'100.0'};
  const functions={alt:'getElevationHistory',hr:'getHeartRateHistory',body:'getBodyBatteryHistory',oxygen:'getOxygenSaturationHistory',
    sunrise:'getSunrise',sunset:'getSunset',days:'batteryInDays',solar:'solarIntensity',stress:'stressScore',resp:'respirationRate',
    recovery:'timeToRecovery',climb:'metersClimbed',descent:'metersDescended',floors:'floorsClimbed',floorGoal:'floorsClimbedGoal',
    downFloors:'floorsDescended',active:'activeMinutesDay',week:'activeMinutesWeek',weekGoal:'activeMinutesWeekGoal',
    weekPct:'activeMinutesWeekGoal',moderate:'activeMinutesDay',vigorous:'activeMinutesDay',notices:'notificationCount',alarm:'alarmCount',
    uv:'uvIndex',visibility:'visibility',clouds:'cloudCover',bearing:'windBearing',dew:'dewPoint'};
  const luminance=rgb=>rgb.reduce((l,c,i)=>{
    c/=255;return l+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4));
  },0);
  function screenColor(hex,d){
    return K.rgb(hex).map((v,i)=>{const n=d.type==='MIP'?3:i===1?63:31;return Math.round(v*n/255)*255/n;});
  }
  function designReport(f,d,ref){
    const w=d.size,g=K.geom(f,w),boxes=[],bad=new Set(),rows=[];
    const line=(level,name,text,fix='')=>rows.push({level,name,text,fix});
    function add(name,x,y,width,height,color,check=true){
      boxes.push({name,x:x-width/2,y:y-height/2,w:width,h:height,color,check});
    }
    g.digit.forEach(([x,y],i)=>add(i?'分钟':'小时',x+g.time.w,y+g.time.h/2,2*g.time.w,g.time.h,i&&f.dual?f.accent:f.text));
    if(f.date)add('日期',g.cx,g.dy,K.dateText(f,K.demo).length*g.date.w,g.date.h,g.dateColor);
    if(g.zone)add('第二时区',g.zone.x,g.zone.y,g.data.w*5,g.data.h,f.secondary);
    for(const slot of g.slots){
      const r=K.readouts[slot.id],n=(sample[slot.id]||r?.[2]||'--').length;
      add(r?.[0]||'读数',slot.x,slot.y,n*g.data.w,g.data.h,f.text);
      if(!slot.fixed){
        const y=slot.ly??(slot.y-g.px(.068)),width=g.kind?g.px(g.compact?.103:.125):g.iconH;
        add((r?.[0]||'读数')+'标签',slot.x,y,width,g.kind?g.px(.034):g.iconH,null,false);
      }
    }
    for(const [i,b] of boxes.entries()){
      const dx=Math.max(Math.abs(b.x-w/2),Math.abs(b.x+b.w-w/2));
      const dy=Math.max(Math.abs(b.y-w/2),Math.abs(b.y+b.h-w/2));
      if(Math.hypot(dx,dy)>w*(f.motion==='off'?.5:.466))bad.add(b.name+'靠近表缘');
      for(const a of boxes.slice(0,i)){
        if(Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>1&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>1)
          bad.add(a.name+'与'+b.name+'可能重叠');
      }
    }
    if(g.blocked)bad.add('第 '+(g.blockedIndex+1)+' 项'+g.reason);
    const canAdjust=f.size>85||f.dataSize>90||f.shift!==0;
    line(bad.size?'warn':'ok','边界与间距',bad.size?[...bad].slice(0,4).join('、')+'。用长读数估算，请核对排布。':'已按目标尺寸检查时间、日期和读数，含 99999 步、100% 等长值。',bad.size&&canAdjust?'space':'');
    const c=K.surface(w).getContext('2d',{willReadFrequently:true});
    K.drawBase(c,f,g,ref,d.type);K.quantize(c,d.type,!g.kind&&d.type==='MIP');
    const pixels=c.getImageData(0,0,w,w).data,low=[],ratios=[];
    for(const box of boxes.filter(b=>b.check)){
      const ink=luminance(screenColor(box.color,d)),values=[];
      for(let i=1;i<=7;i++)for(let j=1;j<=5;j++){
        const x=Math.floor(box.x+box.w*i/8),y=Math.floor(box.y+box.h*j/6);
        if(x<0||y<0||x>=w||y>=w)continue;
        const k=4*(y*w+x),paper=luminance([pixels[k],pixels[k+1],pixels[k+2]]);
        values.push((Math.max(ink,paper)+.05)/(Math.min(ink,paper)+.05));
      }
      if(!values.length)continue;
      const ratio=values.sort((a,b)=>a-b)[Math.floor(values.length*.25)];
      ratios.push(ratio);
      if(ratio<3)low.push(box.name);
    }
    const min=Math.min(...ratios);
    line(low.length?'warn':'ok','文字对比度',(low.length?'建议提高'+[...new Set(low)].slice(0,4).join('、')+'的反差。':'')+
      '按 '+d.type+' 量化底图采样，较弱区域约 '+min.toFixed(1)+'∶1，建议至少 3∶1。',low.length?'contrast':'');
    const power=K.power(f,d);
    line(power.level==='较高'?'warn':'info','耗电估算 · '+power.level,K.motionName(f)+'。'+(power.level==='较高'?'可减少传感器项目或改用静态表圈。':'')+
      (d.type==='AMOLED'?'息屏自动切换为防烧屏小字时钟。':'表盘跟随系统分钟刷新。')+'耗电以整表实测为准。',power.level==='较高'&&f.motion!=='off'?'static':'');
    return {rows,boxes,bad:bad.size,low:low.length,min};
  }
  function improve(f,d,ref,what){
    const n=K.copy(f);
    if(what==='static')n.motion='off';
    if(what==='space'){
      // Prefer smaller changes and never discard the user's custom positions to silence a warning.
      let best=n,score=designReport(n,d,ref).bad;
      for(const [size,data,shift] of [[100,100,f.shift],[95,95,f.shift],[90,90,f.shift],[90,90,0],[85,90,0]]){
        const next={...n,size:Math.min(f.size,size),dataSize:Math.min(f.dataSize,data),shift};
        if(next.place&&K.placementConflict(next))continue;
        const bad=designReport(next,d,ref).bad;
        if(bad<score){best=next;score=bad;}
        if(!score)break;
      }
      return best;
    }
    if(what==='contrast'){
      const candidates=[n,{...n,text:'#ffffff',dual:false},{...n,text:'#000000',dual:false}];
      if(n.photo)candidates.push({...n,text:'#ffffff',dual:false,shade:Math.max(n.shade,65)});
      const ranked=candidates.map(face=>({face,r:designReport(face,d,ref)})).sort((a,b)=>a.r.low-b.r.low||b.r.min-a.r.min);
      return ranked[0].face;
    }
    return n;
  }
  function compatibility(f,d,status){
    const c=status?.compat,ids=K.panelMetrics(f),rows=[];
    const line=(level,name,text)=>rows.push({level,name,text});
    if(!status||!c?.known)line('wait','机型包待核对',status?.badProfile?'检测到不匹配或不完整的机型包，请重新选择或下载。':'准备 '+d.id+' 机型包后可检查 API 级别和表盘内存上限。');
    else{
      const api=c.min?(c.min===c.max?c.min:c.min+' – '+c.max):'未知';
      const screen=c.screen&&c.screen.toLowerCase()!==d.type.toLowerCase();
      line(c.incompatible?'error':c.mixed||screen?'warn':!c.min||c.partial?'wait':'ok','机型包 · '+d.id,'Connect IQ '+api+' · '+c.width+' × '+c.width+
        (c.memory?' · 表盘内存上限 '+(c.memory/1024).toFixed(0)+' KB':'')+'。'+(c.incompatible?'低于工程要求的 3.1.0。':c.mixed?'部分硬件版本低于 3.1.0。':'')+
        (!c.min||c.partial?'版本资料不完整，请试编译。':'')+(screen?'资料标注的屏幕类型为 '+c.screen+'，请核对。':'')+(status.reference?'当前为参考资料。':''));
    }
    const weather=ids.some(id=>K.weatherIds.includes(id)),history=ids.some(id=>K.historyIds.includes(id)),position=ids.some(id=>K.positionIds.includes(id));
    const optional=ids.filter(id=>functions[id]||K.weatherIds.includes(id));
    if(optional.length){
      const missing=c?.apiKnown?optional.filter(id=>(K.weatherIds.includes(id)&&!c.symbols.includes('getCurrentConditions'))||(functions[id]&&!c.symbols.includes(functions[id]))):[];
      line(missing.length?'warn':c?.apiKnown?'ok':'wait','数据接口',missing.length?'机型资料未列出 '+missing.map(id=>K.readouts[id][0]).join('、')+' 对应接口，建议更换指标。':
        c?.apiKnown?'已核对 '+optional.length+' 项读数使用的可选接口。传感器、地区与固件仍可能影响结果。':'缺少完整 API 资料，暂不能核对全部可选读数。请在手表上确认。');
    }
    if(history||position||weather||ids.includes('solar')){
      line('info','权限与数据来源',[
        history?'传感器历史需 SensorHistory 权限。':'',
        position?'日出日落需 Positioning 权限，使用缓存的天气站位置。':'',
        weather?'请先同步 Garmin Connect 天气。':'',
        ids.includes('solar')?'太阳能强度需要对应硬件。':'',
        '无可用数据时显示 --。'
      ].join(''));
    }
    if(status){
      const want=[!status.java?'Java 17 x64':'',!status.sdk?'Connect IQ SDK':'',!status.profile?'机型包':''].filter(Boolean);
      const low=status.free>=0&&status.auto&&status.free<status.auto.space;
      line(low?'error':want.length?'wait':'ok','编译环境',low?'工具目录空间不足，请更换磁盘。':want.length?'还需准备 '+want.join('、')+'。':'Java '+status.javaVersion+' · SDK '+(status.version||'已就绪')+'。'+(c?.incompatible?'请先更新机型资料。':'可试编译验证工程。'));
      if(status.simulation==='conflict')line('warn','模拟器机型包','Garmin 默认目录中的资料与当前选择不一致或不完整。请先在 SDK Manager 更新，原目录不会被覆盖。');
      if(status.simulation==='copy')line('info','模拟器机型包','启动模拟器时，确认后可将资料复制到 Garmin 默认位置。仅试编译无需复制。');
      const mismatch=status.suggested&&status.suggested!==d.id;
      line(status.usb?'ok':mismatch?'error':'wait','USB 手表',status.usb?'已匹配 '+(status.target||d.name):mismatch?'检测到 '+K.device(status.suggested).name+'，请核对型号，暂不能传输。':
        (status.msg||'未检测到匹配手表。')+' 可离线试编译。');
    }
    return rows;
  }
  const row=({level,name,text,fix})=>'<div class="reportRow '+level+'">'+I(level==='ok'?'done':level==='wait'?'clock':level==='info'?'help':'warn')+
    '<div><b>'+E(name)+'</b><p>'+E(text)+'</p></div>'+(fix?B('inspectFix',({contrast:'优化反差',space:'调小字号',static:'关闭动态'})[fix],'outline',fix):'')+'</div>';
  function inspector({native,current,image,change,compile}){
    let generation=0;
    async function show(message=''){
      const key=++generation,p=current(),f=p.faces[p.active],d=K.device(p.device),report=designReport(f,d,image());
      modal('一键体检 · 方案 '+'AB'[p.active],
        '<div class="reportTop"><canvas id="reportPreview"></canvas><div><b>'+E(d.name)+' · '+E(K.faceName(f))+'</b>'+
        '<p>'+d.size+' × '+d.size+' · '+d.type+' · '+K.fieldIds(f).filter(x=>x!=='none').length+' 项自选数据</p>'+
        '<p id="reportSummary" role="status">正在检查机型和连接…</p></div>'+B('inspect',I('refresh')+'重新体检','subtle')+'</div>'+
        (message?'<div class="notice">'+E(message)+'</div>':'')+
        '<div class="reportList">'+report.rows.map(row).join('')+'<div id="compatReport"></div></div>'+
        '<div id="trialResult" hidden role="status"></div><p class="mini">试编译会使用本机签名和 SDK，在临时目录生成并清理 PRG。文件大小与运行内存不同。最终显示和传感器读数以实表为准。</p>',
        B('network',I('activity')+'网络诊断','plain')+'<span class="spacer"></span>'+B('inspectTrial','仅试编译','outline','','disabled')+B('watch','安装到手表','primary'),685);
      K.paint($('reportPreview'),f,{d,ref:image(),real:true});
      const box=$('compatReport');
      let status,err;
      try{status=await native('status',{deviceId:d.id});}catch(e){err=e.message;}
      if(key!==generation||box!==$('compatReport')||!$('dialog').open)return;
      const rows=compatibility(f,d,status);
      if(err)rows.push({level:'wait',name:'环境检测未完成',text:err});
      box.innerHTML=rows.map(row).join('');
      const all=[...report.rows,...rows],count=keys=>all.filter(r=>keys.includes(r.level)).length;
      $('reportSummary').textContent=count(['ok'])+' 项通过 · '+count(['warn','error'])+' 项提醒 · '+count(['wait'])+' 项待确认';
      const trial=document.querySelector('[data-a=inspectTrial]');
      trial.disabled=!status?.java||!status.sdk||!status.profile||!!status.compat?.incompatible;
      trial.title=trial.disabled?'请在安装窗口准备兼容的工具和机型包':'只在电脑上验证当前工程';
    }
    async function action(a,v){
      if(a==='inspect')return show();
      if(a==='inspectTrial'){
        const info=$('trialResult');
        info.hidden=false;info.className='notice';info.textContent='正在编译当前方案…';info.scrollIntoView({block:'nearest'});
        try{const msg=await compile();if(!msg)throw Error('请等待当前操作完成');info.textContent=msg;info.className='notice good';}
        catch(e){info.textContent=e.message;info.className='notice warn buildIssue';}
        info.scrollIntoView({block:'nearest'});
      }
      if(a==='inspectFix'){
        const p=current(),f=p.faces[p.active],d=K.device(p.device);
        const n=improve(f,d,image(),v);
        if(JSON.stringify(n)===JSON.stringify(f)){K.toast(v==='space'?'调小字号后仍有冲突，已保留原稿。请移动读数或减少项目。':'没有找到更清晰的自动配色，请调整底图或文字颜色。');return;}
        change(n);
        await show((v==='space'?'已调整字号或时间位置，保留手动排布。':'已调整当前方案。')+'关闭体检后按 Ctrl+Z 可撤销。');
      }
    }
    return {action};
  }
  Object.assign(K,{inspector,designReport,compatibility});
})(window.K);
