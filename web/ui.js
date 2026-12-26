'use strict';
(function(K) {
  const paths={
    albums:'M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM6 3h12M2 17l6-5 5 4 4-3 5 4M16 10h.1',
    motion:'M2 12a10 10 0 1 0 10-10M5 5l.1-.1M2 9v.1M8 3h.1M10 8l6 4-6 4z',
    star:'M12 2l3 6.5 7 .9-5.2 5 .9 7.1-5.7-3.4-6 3.4 1.2-7.1-5.2-5 7-.9z',
    edit:'M4 16 16 4a2.82 2.82 0 0 1 4 4L8 20l-5 1zM14 6l4 4',
    down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',left:'m15 6-6 6 6 6',
    undo:'M9 5 3 11l6 6M4 11h10c4 0 7 3 7 7v1',redo:'m15 5 6 6-6 6m5-6H10c-4 0-7 3-7 7v1',
    folder:'M3 8V5a2 2 0 0 1 2-2h5l3 3h6q2 0 2 2v2M4 20h14q1.5 0 2-2l2-8H6L3 19V8',
    download:'M12 3v12m-5-5 5 5 5-5M4 14v5q0 2 2 2h12q2 0 2-2v-5',
    watch:'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM8 6l1-5h6l1 5M8 18l1 5h6l1-5M12 9v3l2 1',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 0 1 6 0c0 2-3 2-3 5M12 17h.01',
    compare:'M12 2v20M8 5H4a1 1 0 0 0-1 1v12q0 1 1 1h4m8 0h4q1 0 1-1V6q0-1-1-1h-4',
    clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2',
    moon:'M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10Z',
    zoom:'M3 9V4q0-1 1-1h5M15 3h5q1 0 1 1v5M3 15v5q0 1 1 1h5m6 0h5q1 0 1-1v-5',
    shuffle:'M3 6h2c6 0 8 12 14 12h2M17 14l4 4-4 4M3 18h2c2 0 3-1 5-3m4-6c1-2 3-3 5-3h2M17 2l4 4-4 4',
    palette:'M12 3a9 9 0 1 0 0 18c2 0 2.4-1.3 1.6-2.9s-.1-3 1.4-3h2q4.5 0 4.5-4C21.5 6.4 17 3 12 3ZM6.8 12h.2m1.3-3.4h.2M12 7h.2m3.7 1.6h.2',
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    type:'M4 8V4h16v4M12 4v16M8 20h8',
    spark:'M9.5 4Q11 12 18 13.5 11 15 9.5 22 8 15 1 13.5 8 12 9.5 4ZM19 2v6m-3-3h6M19 17v4m-2-2h4',
    settings:'M3 6h5m4 0h9M3 17h9m4 0h5M12 6a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Zm5 11a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Z',
    image:'M3 5q0-2 2-2h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2ZM3 17l5-5 3 3 5-6 5 6M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0Z',
    battery:'M3 6h15q1 0 1 1v10q0 1-1 1H3q-1 0-1-1V7q0-1 1-1ZM22 10v4M6 10v4m4-4v4m4-4v4',
    wand:'m3 18 12-12 3 3L6 21zm9-9 3 3M5 3v5M2.5 5.5h5M19 14v5m-2.5-2.5h5M20 2v3m-1.5-1.5h3',
    refresh:'M20 11a8 8 0 0 0-14-5L3 9m0-6v6h6M4 13a8 8 0 0 0 14 5l3-3m0 6v-6h-6',
    check:'M4 12l5 5L20 6',plus:'M12 4v16M4 12h16',close:'M5 5l14 14M5 19 19 5',
    done:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM7 12l3 3 7-7',
    warn:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM12 7v6m0 4h.01',
    save:'M4 3h13l4 4v13q0 1-1 1H4q-1 0-1-1V4q0-1 1-1ZM7 21v-8h10v8M8 3v5h7V3',
    activity:'M2 12h5l3-8 4 16 3-8h5',box:'m3 7 9-5 9 5v10l-9 5-9-5zm0 0 9 5 9-5M12 12v10',
    upload:'M12 15V3M6 9l6-6 6 6M4 15v4q0 2 2 2h12q2 0 2-2v-4',
    pc:'M4 4h16q2 0 2 2v10H2V6q0-2 2-2ZM8 21h8m-4-5v5',
    external:'M14 3h7v7m0-7-10 10M9 5H5q-2 0-2 2v12q0 2 2 2h12q2 0 2-2v-4'
  };
  const $=id=>document.getElementById(id);
  const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const icon=n=>'<svg aria-hidden="true" class="ic '+(['down','right','left'].includes(n)?'smallIcon':'')+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="'+(paths[n]||paths.plus)+'"/></svg>';
  document.querySelectorAll('i[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i));
  const btn=(a,t,cls='outline',v='',props='')=>'<button type="button" data-a="'+a+'" data-v="'+esc(v)+'" class="'+cls+'" '+props+'>'+t+'</button>';
  const list=(a,t,s,i,v='')=>btn(a,icon(i)+'<span><b>'+esc(t)+'</b><small>'+esc(s)+'</small></span><div class="spacer"></div>'+icon('right'),'listItem',v);
  const flag='<i class="checkFlag">'+icon('check')+'</i>';
  const section=(title,content,right='')=>'<section><div class="heading"><h3>'+title+'</h3>'+right+'</div>'+content+'</section>';
  const choices=(arr,sel,action,extra='')=>'<div class="pickGrid '+extra+'">'+arr.map(([id,label])=>btn(action,esc(label),'pick'+(String(sel)===String(id)?' on':''),id)).join('')+'</div>';
  const toggle=(key,label,val)=>'<div class="row"><span>'+label+'</span><label class="toggle"><input aria-label="'+label+'" type="checkbox" data-field="'+key+'" '+(val?'checked':'')+'><i></i></label></div>';
  const slider=(key,label,val,min,max,suffix)=>'<label class="field"><div class="row"><span>'+label+'</span><output id="num-'+key+'">'+val+suffix+'</output></div><input data-range="'+key+'" data-unit="'+suffix+'" type="range" min="'+min+'" max="'+max+'" value="'+val+'"></label>';
  const select=(id,label,arr,val)=>'<div class="row"><label for="'+id+'">'+esc(label)+'</label><select id="'+id+'" data-field="'+id+'">'+arr.map(([key,name])=>'<option value="'+esc(key)+'" '+(val===key?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select></div>';
  const colorField=(key,label,col)=>'<label class="row"><span>'+label+'</span><div class="hrow"><small class="quiet" id="hex-'+key+'">'+col.toUpperCase()+'</small><input type="color" value="'+col+'" data-range="'+key+'" aria-label="'+label+'"></div></label>';
  const parts=()=>btn('partial',icon('wand')+'<span><b>局部重做</b><small>选中不满意的部分，保留其余设计</small></span><div class="spacer"></div>'+icon('right'),'partial');
  const manualButton=f=>btn('arrange',K.miniature(f.arrange)+'<span><b>数据排布</b><small>'+K.arrangeTitle(f.arrange)+(f.place?.some(Boolean)?' · 已微调':f.arrange==='orbit'?' · 转动外圈':' · 直接拖动')+'</small></span>','planButton moveButton');
  const plannerButton=f=>K.flexible(f)&&f.fields.length?'<div class="dualPlan">'+btn('planner',icon('grid')+'<span><b>按数量设计</b><small>'+f.fields.length+' 项 · 可选 0–12</small></span>','planButton')+manualButton(f)+'</div>':btn('planner',icon('grid')+'<span><b>按数量设计</b><small>选 0–12 项数据，再搭配两款风格</small></span><div class="spacer"></div>'+icon('right'),'planButton');
  function gallery(category){
    return category==='art'?K.arts:category==='pro'?[...K.panels,...K.studios.filter(t=>!t.art)]:K.themes;
  }
  function stylePanel(f,category) {
    const pro=category!=='classic';
    const themes=gallery(category).map(t=>{
      const on=pro?t.id===f.panel:!f.panel&&t.id===f.theme&&!f.photo;
      return btn(pro?'instrument':'theme','<canvas id="t-'+t.id+'"></canvas>'+esc(t.name)+(on?flag:''),'theme'+(on?' on':''),t.id,'aria-pressed="'+on+'"');
    }).join('');
    const switcher='<div class="switcher galleryPick">'+btn('category','简约',pro?'':'on','classic')+btn('category','多数据',category==='pro'?'on':'','pro')+btn('category','艺术',category==='art'?'on':'','art')+'</div>';
    let html=section(switcher,'<div class="themeGrid">'+themes+'</div>',f.photo?btn('reference',icon('image')+'更换图片','subtle'):btn('remix',icon('refresh')+(f.panel?'换套配色':'同款换景'),'subtle'));
    html+=section('强调色','<div class="swatches">'+K.palettes.map(h=>btn('swatch','','swatch'+(f.accent===h?' on':''),h,'aria-label="选择 '+h+'" title="'+h+'" style="background:'+h+'"')).join('')+
      '<label class="customSwatch" title="自定义强调色"><input type="color" aria-label="自定义强调色" data-range="accent" value="'+f.accent+'"></label></div>',
      '<small id="hex-accent">'+f.accent.toUpperCase()+'</small>');
    if(f.photo)html=section('照片背景','<div class="stack">'+slider('zoom','缩放',f.zoom,100,250,'%')+
      slider('photoX','横向取景',f.photoX,0,100,'%')+slider('photoY','纵向取景',f.photoY,0,100,'%')+
      slider('shade','照片暗化',f.shade,0,90,'%')+'<p class="hint">拖动表盘上的照片来取景。某个方向无法移动时，可先放大。</p></div>',
      btn('photoReset',icon('refresh')+'重置取景','subtle')+btn('stopPhoto','移除背景','subtle'))+html;
    return plannerButton(f)+html+parts();
  }
  function instrumentData(f){
    const g=K.panelGeometry(f,600),info=K.panel(f);
    const opts=Object.entries(K.readouts).map(([k,o])=>[k,o[0]+(o[3]?' · '+o[3]:'')]);
    let html=plannerButton(f)+section((info.flex?'自选数据 · ':'仪表数据 · ')+info.name,'<p class="hint">'+esc(info.note)+'</p>',btn('resetFields',icon('refresh')+'恢复默认','subtle'));
    html+=section('显示项目'+(info.flex?' · '+f.fields.length+' 项':''),g.raw.map((pos,i)=>select('slot'+i,pos.name,opts,f.fields[i])).join('')+
      '<p class="hint" style="margin-top:10px">'+(info.flex?'选「不显示」会移除该项并自动排版。点「按数量设计」可增加。':'')+'左环显示步数达标率，右环显示手表电量。手表不支持或暂无数据时显示 --。</p>');
    if(g.zone){
      const offsets=Array.from({length:105},(_,i)=>(i-48)*15);
      const examples={0:'世界时',480:'北京',540:'东京',330:'新德里',60:'中欧标准时','-300':'美东标准时','-480':'美西标准时'};
      html+=section('第二时区',select('zone','固定时差',offsets.map(t=>[t,K.zoneName(t)+(examples[t]?' · '+examples[t]:'')]),f.zone));
    }
    html+=section('仪表样式',(info.flex&&!f.fields.length?'':toggle('rings','显示外侧进度环',f.rings))+toggle('cn','中文指标名称',f.cn)+
      toggle('date','显示日期',f.date)+(f.date?select('dateStyle','日期样式',[['en','THU 12.24'],['zh','周四 12.24'],['md','12.24  月.日'],['dm','24.12  日.月']],f.dateStyle):'')+
      '<div style="margin-top:10px">'+slider('dataSize','数据字号',f.dataSize,90,110,'%')+'</div>');
    html+=section('底部署名','<input id="signature" class="full" maxlength="10" value="'+esc(f.label)+'" placeholder="例如「向山而行」" aria-label="底部署名">');
    html+='<p class="hint">天气取自手表缓存。海拔、身体电量和血氧需要传感器历史权限。日出和日落需要天气站位置权限，不启动 GPS。恢复按小时显示。不同机型支持的项目会有区别。</p>';
    return html+parts();
  }
  function dataPanel(f) {
    if(K.panel(f))return instrumentData(f);
    const cur=K.sets.findIndex(s=>s[1].join()===f.data.join());
    const positions=f.layout==='split'?['上方','中间','下方']:['左侧','中间','右侧'];
    let html=plannerButton(f)+section('数据组合',choices(K.sets.map((s,i)=>[i,s[0]]),cur,'set','four'),'<small>可单独调整</small>');
    const opts=Object.entries(K.metrics).map(([key,v])=>[key,v[0]+(v[3]?'  ·  '+v[3]:'')]);
    html+=section('显示项目',f.data.map((k,i)=>select('data'+i,positions[i],opts,k)).join('')+
      '<div style="margin-top:13px">'+slider('dataSize','数据字号',f.dataSize,90,125,'%')+'</div>'+
      '<p class="hint" style="margin-top:7px">显示示例数据。有效项目会自动居中，实表无记录时显示 --。</p>');
    html+='<section>'+toggle('date','显示日期',f.date)+(f.date?select('dateStyle','日期样式',[['en','THU 12.24'],['zh','周四 12.24'],['md','12.24  月.日'],['dm','24.12  日.月']],f.dateStyle):'')+select('bar','底部进度',[['steps','步数目标'],['battery','剩余电量'],['none','不显示']],f.bar)+'</section>';
    html+=section('个性签名','<input id="signature" class="full" maxlength="10" value="'+esc(f.label)+'" placeholder="例如「向山而行」" aria-label="个性签名"><p class="hint" style="margin-top:6px">最多 10 个字符。有签名时会替代底部进度条。</p>');
    return html+parts();
  }
  function typePanel(f) {
    const items=K.fonts.map(font=>btn('font','<span style="font:'+K.fontCss(font[0],22)+'">10:08</span><small>'+font[2]+'</small>','fontChoice'+(f.font===font[0]?' on':''),font[0])).join('');
    return (K.flexible(f)&&f.fields.length?section('数据排布',K.strips(f),btn('arrange','手动排布 '+icon('right'),'subtle')):'')+section('时间字体','<div class="fontGrid">'+items+'</div>','<small>实时预览</small>')+
      (K.flexible(f)?'':f.panel?'<p class="hint">时间按仪表分区排版。可微调位置或在外观中换另一款布局。</p>':section('时间布局',choices(K.layouts,f.layout,'layout')))+
      '<section class="stack">'+slider('size','数字大小',f.size,75,f.panel?110:112,'%')+slider('shift','上下移动',f.shift,f.panel?-2:-6,f.panel?2:6,f.panel?' 格':'%')+
      colorField('text','文字颜色',f.text)+colorField('ink','背景底色',f.ink)+(f.panel?colorField('secondary','仪表辅助色',f.secondary):'')+toggle('dual','分钟使用强调色',f.dual)+toggle('hour12','12 小时制',f.hour12)+'</section>'+parts();
  }
  function card(f,i,d,active,m) {
    const p=K.power(f,d);
    return '<div role="button" tabindex="0" aria-pressed="'+(active===i)+'" class="tile '+(active===i?'on':'')+'" data-a="choose" data-v="'+i+'"><canvas id="card'+i+'"></canvas><div class="cardInfo"><b><em>'+('AB'[i])+'</em>'+K.faceName(f)+(K.flexible(f)&&f.fields.length?'<span class="tileLayout"> · '+K.arrangeTitle(f.arrange)+'</span>':'')+'</b>'+
      btn('power',icon('battery')+(m?'整表 '+K.dailyUse(m)+'% / 天':'预计耗电'+p.level),'power l'+(p.score<=33?1:p.score<=49?2:3),i,'title="对比耗电估算或填写实测记录"')+'</div>'+(active===i?flag:'')+'</div>';
  }
  function modal(title,html,footer='',width=490) {
    $('popover').hidden=true;
    $('dialog').style.width=width+'px';
    $('modal').innerHTML='<div class="modalHead"><h2 id="modalTitle">'+esc(title)+'</h2>'+btn('close',icon('close'),'plain square','','aria-label="关闭"')+'</div><div class="modalContent">'+html+'</div>'+(footer?'<div class="actionRow">'+footer+'</div>':'');
    if(!$('dialog').open)$('dialog').showModal();
  }
  function close(){if($('dialog').open)$('dialog').close();$('modal').textContent='';$('popover').hidden=true;}
  let to;
  function toast(msg,span=3100) {
    clearTimeout(to);
    if($('dialog').open){
      $('toast').hidden=true;
      let box=$('notice');
      if(!box){box=document.createElement('div');box.id='notice';box.className='notice warn';document.querySelector('.modalContent').appendChild(box);}
      box.textContent=msg;box.scrollIntoView({block:'nearest'});return;
    }
    $('toast').textContent=msg;$('toast').hidden=false;to=setTimeout(()=>$('toast').hidden=true,span);
  }
  Object.assign(K,{gallery,$,icon,esc,btn,list,flag,section,choices,toggle,slider,select,card,modal,close,toast,stylePanel,dataPanel,typePanel});
})(window.K);
