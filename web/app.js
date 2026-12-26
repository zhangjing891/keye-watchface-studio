'use strict';
(function(K) {
  const {$,icon:I,esc:E,btn:B,list,modal,close,toast,copy,device,theme}=K;
  const web=window.chrome?.webview, pending=new Map();
  let requestNo=0;
  if(web)web.addEventListener('message',event=>{
    const p=pending.get(event.data.no); if(!p)return;
    if(event.data.progress){p.onProgress?.(event.data.progress);return;}
    pending.delete(event.data.no);
    if(event.data.ok)p.resolve(event.data.result);else p.reject(Error(event.data.error||'请求未完成'));
  });
  function native(action,data={},onProgress) {
    if(!web)return Promise.reject(Error('此操作需要从 Windows 版刻野打开'));
    return new Promise((resolve,reject)=>{
      const no=++requestNo;pending.set(no,{resolve,reject,onProgress});
      try{web.postMessage({no,action,...data});}catch(e){pending.delete(no);reject(e);}
    });
  }
  let P=K.project(),ref=null,tab='style',real=false,live=false,shell=true,compare=false,ambient=false;
  let stack=[],future=[],temp=null,parts=new Set(),typing=null,run=false,palette=[],usePalette=false,stamp=0;
  const f=()=>P.faces[P.active], d=()=>device(P.device), variant=()=>P.active?'B':'A';
  const providers=[
    ['本地模式','',''],['OpenAI','https://api.openai.com/v1/chat/completions','gpt-6.3-astra'],
    ['DeepSeek','https://api.deepseek.com/chat/completions','deepseek-chat'],
    ['通义千问','https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions','qwen-plus'],
    ['Ollama','http://127.0.0.1:11434/v1/chat/completions','qwen3:8b'],['自定义兼容接口','','']
  ];
  let ai={provider:0,key:'',url:'',model:'',send:false};
  const clock=()=>live?K.clock():K.demo;
  let custom=[null,null],collection=null;
  const photoImage=face=>custom[P.faces.indexOf(face)]||ref;
  const frame=(canvas,face,extra={})=>K.paint(canvas,face,{d:d(),real,clock:clock(),ref:photoImage(face),ambient,...extra});
  function updateEditor(keep=false) {
    const pane=$('editor'),scroll=keep?pane.scrollTop:0;
    const category=collection||(K.panel(f())?.art?'art':K.panel(f())?'pro':'classic');
    pane.innerHTML=({style:K.stylePanel,data:K.dataPanel,font:K.typePanel}[tab])(f(),category);
    if(tab==='style'){
      const pro=category!=='classic';
      K.gallery(category).forEach(t=>{
        const preview=pro?K.stylePreview(t.id,f()):K.face(t.id,t.id==='summit'?720:128);
        K.paint($('t-'+t.id),preview,{w:pro?252:180,ref:preview.photo?photoImage(f()):null});
      });
    }
    document.querySelectorAll('.tabs button').forEach(el=>{el.classList.toggle('on',el.dataset.v===tab);el.setAttribute('aria-pressed',el.dataset.v===tab);});
    pane.scrollTop=scroll;
  }
  function paintStage(){
    $('large').classList.toggle('canPlace',K.flexible(f())&&!!f().fields.length&&!ambient);
    $('stage').classList.toggle('real',real);$('stage').classList.toggle('noShell',!shell);
    $('large').classList.toggle('photoPan',f().photo&&!ambient);
    $('single').hidden=compare;$('both').hidden=!compare;$('shell').hidden=compare;
    $('compare').classList.toggle('on',compare);
    $('shell').classList.toggle('on',!shell);
    $('ambient').hidden=d().type!=='AMOLED';if(d().type!=='AMOLED')ambient=false;
    $('ambient').classList.toggle('on',ambient);
    $('clock').querySelector('span').textContent=live?'当前时间':'演示时间';
    $('clock').classList.toggle('on',live);
    $('motion').classList.toggle('on',f().motion!=='off');
    $('motion').title='动态表盘 · '+K.motionName(f());
    if(compare){
      $('both').innerHTML=P.faces.map((a,i)=>B('choose','<canvas id="cmp'+i+'"></canvas><b>方案 '+('AB'[i])+'　'+K.faceName(a)+(K.flexible(a)&&a.fields.length?' · '+K.arrangeLabel(a):'')+'</b>',P.active===i?'on':'',i)).join('');
      P.faces.forEach((a,i)=>frame($('cmp'+i),a));
    }else frame($('large'),f(),{w:920});
    document.querySelectorAll('#viewType button').forEach(el=>el.classList.toggle('on',el.dataset.v===(real?'real':'visual')));
  }
  function updateCards(){
    $('cards').innerHTML=P.faces.map((a,i)=>K.card(a,i,d(),P.active,P.measurements[i])).join('');
    P.faces.forEach((a,i)=>frame($('card'+i),a,{w:178,real:false,ambient:false}));
  }
  function render(keep=false) {
    stamp++;
    $('prompt').placeholder=K.flexible(f())?'试试「丹鹤，月弧，10 项数据，中文日期」':f().panel?'试试「双时区 UTC+8，中文星期」':'试试「日落雪山，橙色大字，显示心率和步数」';
    $('title').textContent=P.title;$('modelName').textContent=d().name;
    $('spec').textContent=d().size+' × '+d().size+'  ·  '+d().type+(d().type==='MIP'?'  ·  64 色':'');
    $('undo').disabled=!stack.length;$('redo').disabled=!future.length;
    $('refBtn').innerHTML=P.ref?'<img src="'+P.ref+'" alt="">参考图已选':I('image')+'参考图';
    $('engine').innerHTML=E(providers[ai.provider][0])+' '+I('settings');
    paintStage();updateEditor(keep);updateCards();
  }
  let saveSeq=0,draftPending=Promise.resolve(true);
  function autosave(){
    const ticket=++saveSeq;
    try{
      const large=localStorage.getItem('keye.draft')==='@large';
      localStorage.setItem('keye.draft',JSON.stringify(P));
      if(large)K.removeDraft().catch(()=>{});
      $('saveState').textContent='已保存到本机';draftPending=Promise.resolve(true);
    }catch{
      $('saveState').textContent='正在保存…';
      draftPending=K.putDraft(copy(P)).then(()=>{
        if(ticket!==saveSeq)return false;
        localStorage.setItem('keye.draft','@large');$('saveState').textContent='已保存到本机';return true;
      }).catch(()=>{if(ticket===saveSeq)$('saveState').textContent='请另存设计';return false;});
    }
    return draftPending;
  }
  function remember(before,reloaded=false) {
    if(!reloaded){
      for(let i=0;i<2;i++){
        if(K.flexible(P.faces[i])&&K.reflowManual(P.faces[i]))toast('已把发生重叠的读数放回预设位置，Ctrl+Z 可撤销');
        if(!P.faces[i].photo||P.photos[i]===P.ref){P.photos[i]='';custom[i]=null;}
        if(before.device!==P.device||JSON.stringify(before.faces[i])!==JSON.stringify(P.faces[i])||K.photoFor(before,i)!==K.photoFor(P,i))P.measurements[i]=null;
      }
    }
    if(JSON.stringify(before)===JSON.stringify(P))return;
    stack.push(before);if(stack.length>35)stack.shift();
    future=[];autosave();$('undo').disabled=false;$('redo').disabled=true;
  }
  function edit(fn,keep=true){
    const before=copy(P);fn();remember(before);render(keep);
  }
  const setFace=a=>P.faces[P.active]=K.normalizeFace(a);
  async function loadImage(src){
    if(!src)return null;
    const image=new Image();image.src=src;
    try{await image.decode();}catch{throw Error('无法读取图片，请选择 JPG、PNG 或 WebP');}
    if(image.width*image.height>44000000||image.width<2||image.height<2)throw Error('图片尺寸超出范围，请选择 4400 万像素以内的图片');
    return image;
  }
  async function restore(p,save=true){
    const next=K.fromFile(p),[img,...photos]=await Promise.all([next.ref,...next.photos].map(loadImage));
    if(next.ref!==P.ref)ai.send=false;
    collection=null;P=next;ref=img;custom=photos;palette=img?K.extractPalette(img):[];usePalette=!!img;K.clearCache();ambient=false;
    if(save)autosave();render();
  }
  async function travel(undo) {
    const input=undo?stack:future,output=undo?future:stack;
    if(input.length){output.push(copy(P));await restore(input.pop());}
  }
  function showDevices(){
    modal('选择手表型号','<div class="hrow"><input style="flex:1" id="deviceSearch" placeholder="搜索 7 Pro、965 或 Venu" autocomplete="off" aria-label="搜索型号">'+B('detectDevice',I('watch')+'识别手表','outline')+'</div><div id="foundDevice" hidden></div><div class="searchList" id="deviceList"></div><p id="deviceNote"></p>');
    const listDevices=()=>{
      const norm=v=>v.normalize('NFD').replace(/[\u0300-\u036f\s-]+/g,'').toLowerCase();
      const q=norm($('deviceSearch').value);
      const arr=K.devices.filter(t=>norm(t.id+' '+t.name).includes(q));
      $('deviceList').innerHTML=arr.map(t=>B('deviceSet',E(t.name)+'<small>'+t.size+' × '+t.size+' · '+t.type+'</small>'+(t.id===P.device?I('check'):''),'listItem'+(t.id===P.device?' on':''),t.id)).join('')||'<p>暂未收录此型号，请核对型号名称。</p>';
      $('deviceNote').textContent='共 '+arr.length+' 款。请按实际型号选择，表壳仅作示意。屏幕模拟会按分辨率和色数近似呈现。';
    };
    listDevices();$('deviceSearch').focus();$('deviceSearch').addEventListener('input',listDevices);
  }
  async function detectDevice(el){
    const box=$('foundDevice');if(!box)return;
    box.hidden=false;box.className='notice';box.textContent='正在读取已连接的 USB 手表型号…';el.disabled=true;
    try{
      const status=await native('status',{deviceId:d().id});
      if($('foundDevice')!==box)return;
      const target=K.devices.find(m=>m.id===status.suggested);
      if(!target){
        box.className='notice warn';
        box.textContent=(status.msg||'没有识别到手表。')+' 请使用可传数据的 USB 线，并在手表上选择文件传输。';return;
      }
      box.className='notice good';
      box.innerHTML='<div class="row"><strong>'+E(status.target||target.name)+'</strong>'+B('deviceSet',target.id===d().id?'当前机型':'选择此机型','outline',target.id)+'</div>';
    }catch(e){box.className='notice warn';box.textContent=e.message;}finally{el.disabled=false;}
  }
  function showPower(i){
    const face=P.faces[i],p=K.power(face,d()),m=P.measurements[i];
    const panels=P.faces.map((a,j)=>{
      const entry=P.measurements[j],r=K.power(a,d());
      return '<div class="'+(j===i?'selected':'')+'"><b>'+('AB'[j])+'　'+K.faceName(a)+'</b>'+
        '<div class="score">'+r.level+' <small style="display:inline;font-weight:400">相对负荷 '+r.score+' 分</small></div>'+
        '<div class="bar"><span style="width:'+Math.min(100,Math.round(r.score*100/60))+'%;background:'+(r.score<=33?'#669061':r.score<=49?'#d1a244':'#dc673f')+'"></span></div>'+
        '<small>'+(entry?'整表日均掉电 '+K.dailyUse(entry)+'%':'未填写实测记录')+'</small>'+
        (j===i?'':B('power','查看 '+('AB'[j])+' 的明细','subtle',j))+'</div>';
    }).join('');
    modal('耗电对比 · '+d().name,'<div class="powerGrid">'+panels+'</div>'+
      '<p class="mini">分数只用于比较设计，不能换算成电量百分比或续航天数。≤ 33 分为较低，34–49 分为适中，≥ 50 分为较高。</p>'+
      '<details><summary>方案 '+('AB'[i])+' 的估算依据</summary><div class="stack" style="margin:12px 0">'+
      p.delta.map(([s,n])=>'<div class="row"><span>'+E(s)+'</span><b>+'+n+'</b></div>').join('')+'</div>'+
      '<p>'+(d().type==='AMOLED'?'AMOLED 在低功耗模式下只显示小号时钟，亮色面积会影响用电。':'MIP 屏保持静态画面的耗电较低。减少心率等数据读取能降低部分开销。')+'</p></details>'+
      '<section><div class="heading"><b>记录方案 '+('AB'[i])+' 的实测电量</b>'+(m?B('eraseUsage','清除记录','subtle',i):'')+'</div>'+
      '<div class="inputTriple">'+[['start','起始电量 %','90'],['end','结束电量 %','84'],['hours','佩戴小时','24']].map(([k,label,ph])=>
        '<label class="field">'+label+'<input type="number" min="'+(k==='hours'?1:0)+'" max="'+(k==='hours'?720:100)+'" step="'+(k==='hours'?'.1':1)+'" id="usage-'+k+'" placeholder="如 '+ph+'" value="'+(m?m[k]:'')+'"></label>').join('')+'</div></section>'+
      '<div class="notice" id="useResult" aria-live="polite"></div><p class="mini">建议连续佩戴至少 24 小时，期间不充电，尽量保持相同的背光、通知和运动量。记录反映整块手表的用电。修改这款设计或机型后，旧数据会被清除，可撤销。</p>',
      B('close','关闭')+B('logUsage','保存记录','primary',i),548);
    const update=()=>{
      const entry=readUsage();
      $('useResult').textContent=entry?'整表用电下降 '+(entry.start-entry.end)+' 个百分点，折合日均 '+K.dailyUse(entry)+'%。'+(entry.hours<24?'记录较短，结果波动较大。':''):'填写两次电量和间隔时间，即可计算日均用电。';
      document.querySelector('[data-a=logUsage]').disabled=!entry;
    };
    document.querySelectorAll('.inputTriple input').forEach(n=>n.oninput=update);
    update();
  }
  function readUsage(){
    const inputs=[...document.querySelectorAll('.inputTriple input')];
    if(inputs.length!==3||inputs.some(n=>!n.value||!n.validity.valid))return null;
    const [start,end,hours]=inputs.map(n=>n.valueAsNumber);
    return K.measurement({start,end,hours});
  }
  function swapInstrumentSlot(i,id){
    if(!K.panel(f())||!Number.isInteger(i)||i<0||i>=f().fields.length||!Object.hasOwn(K.readouts,id))return;
    const j=f().fields.indexOf(id);
    if(id!=='none'&&j>=0&&j!==i)f().fields[j]=f().fields[i];
    f().fields[i]=id;
    if(K.flexible(f())){
      f().fields=K.uniqueFields(f().fields);
      if(f().place?.length!==f().fields.length)delete f().place;
      if(!f().fields.length)f().rings=false;
    }
  }
  function tappedSlot(ev){
    if(!K.panel(f())||ambient)return null;
    const box=$('large').getBoundingClientRect();
    const x=(ev.clientX-box.left)*600/box.width,y=(ev.clientY-box.top)*600/box.height;
    const g=K.panelGeometry(f(),600);
    return g.slots.filter(s=>!s.fixed&&Math.abs(s.x-x)<(g.compact?49:57)&&y>=s.ly-15&&y<=s.y+21)
      .sort((a,b)=>Math.hypot(a.x-x,(a.y+a.ly)/2-y)-Math.hypot(b.x-x,(b.y+b.ly)/2-y))[0];
  }
  function pickMetric(hit){
    const g=K.panelGeometry(f(),600),i=hit.i;
    const groups=K.groups.map(([name,items],j)=>[name,j===K.groups.length-1?[...items,'none']:items]);
    const entries=groups.map(([name,items])=>'<section><h3>'+name+'</h3><div class="metricOptions">'+items.map(k=>{
      const m=K.readouts[k];const j=f().fields.indexOf(k);
      const note=k==='none'?'隐藏此项':j>=0&&j!==i?'与'+g.raw[j].name+'交换':m[3];
      return B('panelSwap','<b>'+E(m[0])+'</b><small>'+E(note)+'</small>','pick'+(k===hit.id?' on':''),i+'|'+k);
    }).join('')+'</div></section>').join('');
    modal('更换指标 · '+g.raw[i].name+' · '+K.readouts[hit.id][0],'<div class="metricGroups">'+entries+'</div>',
      B('planner',I('grid')+'按数量设计','plain')+B('partialData',I('wand')+'重做数据区','plain')+'<div class="spacer"></div>'+B('close','取消'),570);
  }
  function showParts(key){
    parts=new Set([key||'art']);
    modal('局部重做 · 方案 '+variant(),'<p>只调整勾选的部分。也可以直接点表盘上的图案、时间或数据来指定。</p>'+
      '<div id="parts" class="pickGrid two"></div><textarea id="partPrompt" rows="2" maxlength="300" placeholder="例如「换成蓝色」或留空随机重做" aria-label="局部重做要求"></textarea>'+
      '<p class="hint">当前使用'+E(providers[ai.provider][0])+'。想保留原版，可先复制到另一方案。</p>',
      B('copy','复制到 '+('BA'[P.active]),'plain')+'<div class="spacer"></div>'+B('close','取消')+B('redesign',I('wand')+'重新设计','orange'));
    drawParts();
  }
  function drawParts() {
    $('parts').innerHTML=K.parts.map(([key,label,i])=>B('part',I(i)+label+(parts.has(key)?I('check'):''),'pick'+(parts.has(key)?' on':''),key,'aria-pressed="'+parts.has(key)+'"')).join('');
    document.querySelector('[data-a=redesign]').disabled=!parts.size;
  }
  function showRef(){
    modal('添加参考图',(P.ref?'<img class="refView" src="'+P.ref+'" alt="当前参考图"><div class="hrow">'+palette.map(h=>'<span style="height:30px;border-radius:7px;flex:1;background:'+h+'"></span>').join('')+'</div><div class="row">'+B('selectRef','更换图片','plain')+B('removeRef','移除图片','plain')+'</div>':
      B('selectRef',I('upload')+'选择图片，或拖到这里<small>JPG / PNG / WebP，最大 16 MB</small>','dropZone','','id="drop"'))+
      '<p>提取配色会更新当前方案的强调色和底色。设为背景后可直接拖动图片，另一款的背景会保留。草稿和设计文件会包含压缩图片。</p>'+
      '<p>默认仅在本机处理。只有在 AI 设置中明确开启发送参考图后，图片才会随生成请求发往相应服务。</p>',
      P.ref?B('palette','提取配色')+B('photo','设为背景','primary'):B('close','取消'));
    if($('drop')){
      const zone=$('drop');
      zone.ondragover=e=>{e.preventDefault();zone.classList.add('drag');};
      zone.ondragleave=()=>zone.classList.remove('drag');
      zone.ondrop=e=>{e.preventDefault();e.stopPropagation();readRef(e.dataTransfer.files[0]).catch(fail);};
    }
  }
  async function readRef(file) {
    if(!file)return;
    if(file.size>16*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('请使用不超过 16 MB 的 JPG、PNG 或 WebP 图片');
    const url=URL.createObjectURL(file);let image;
    try{image=await loadImage(url);}finally{URL.revokeObjectURL(url);}
    const scale=Math.min(1,1080/Math.max(image.width,image.height));
    const c=K.surface(Math.max(2,Math.round(image.width*scale)),Math.max(2,Math.round(image.height*scale)));
    c.getContext('2d').drawImage(image,0,0,c.width,c.height);
    const data=c.toDataURL('image/jpeg',.88);
    if(data.length>2400000)throw Error('图片压缩后仍然过大，请先裁剪再试');
    const imageNext=await loadImage(data);
    edit(()=>{
      // Capture existing photo assignments before switching the reference thumbnail.
      for(let i=0;i<2;i++)if(P.faces[i].photo&&!P.photos[i]){
        P.photos[i]=P.ref;custom[i]=ref;
      }
      if(P.ref!==data)ai.send=false;
      P.ref=data;ref=imageNext;palette=K.extractPalette(ref);usePalette=true;K.clearCache();
    });showRef();
  }
  function showAI(){
    modal('选择设计引擎',
      '<label class="field">生成方式<select id="provider">'+providers.map((a,i)=>'<option value="'+i+'" '+(ai.provider===i?'selected':'')+'>'+E(a[0])+'</option>').join('')+'</select></label><div id="apiFields" class="stack"></div>',
      B('close','取消')+B('saveAI','使用此引擎','primary'),525);
    $('provider').onchange=e=>aiForm(+e.target.value);aiForm(ai.provider);
  }
  function aiForm(i) {
    const same=i===ai.provider,provider=providers[i];
    $('apiFields').innerHTML=!i?'<p>无需联网或密钥。按关键词、配色与本地绘图规则组合两款设计。试试「森林，中文星期，只显示步数和电量」或「极简，白色大字，只显示时间」。</p><div class="notice">选择外部 AI 后，模型会生成可编辑的表盘参数，画面仍由本机绘制。</div>':
      '<label class="field">接口地址<input id="apiURL" autocomplete="off" spellcheck="false" '+(i===1?'readonly ':'')+'value="'+E(same?ai.url:provider[1])+'" placeholder="https://…/v1/chat/completions"></label>'+
      '<label class="field">模型名称<input id="apiModel" autocomplete="off" maxlength="160" value="'+E(same?ai.model:provider[2])+'"></label>'+
      '<label class="field">API 密钥'+(i===1?'':'（本地服务可留空）')+'<input type="password" autocomplete="new-password" id="apiKey" maxlength="1024" placeholder="'+(i===1?'直接粘贴密钥，不加 Bearer':'仅本次运行有效')+'"></label>'+
      (i===1?'<div class="row"><span class="apiNote">已预填 GPT-6.3 Astra</span><div class="hrow">'+B('keysLink','创建密钥 '+I('external'),'subtle')+B('verifyOpenAI','检查模型','outline','','title="向 OpenAI 查询这个模型，不发送设计和照片"')+'</div></div><div class="apiNote" id="verifyResult" role="status">检查时只向 OpenAI 查询模型信息，不发送设计或照片。API 和 ChatGPT 分开计费。需要当前项目有生成权限和额度。</div>':'')+
      '<label class="toggle"><input type="checkbox" id="sendImage" '+(same&&ai.send?'checked':'')+'><i></i>生成时发送当前参考图（更换图片后自动关闭）</label>'+
      '<div class="notice">使用 Chat Completions，生成时会发送设计要求、样式参数和所选配色，服务商可能计费。密钥只在本次运行中有效。</div>';
    if(i&&same)$('apiKey').value=ai.key;
    if(i===1){
      const note=$('verifyResult'),hint=note.textContent;
      for(const id of ['apiKey','apiModel'])$(id).addEventListener('input',()=>{note.textContent=hint;note.className='apiNote';if($('notice'))$('notice').remove();});
    }
    if(i&&!P.ref){$('sendImage').disabled=true;$('sendImage').parentElement.lastChild.textContent='先选择参考图，再开启图片发送（需视觉模型）';}
    if(i)$('apiURL').addEventListener('input',()=>{$('apiKey').value='';$('sendImage').checked=false;});
  }
  function engineConfig() {
    const i=+$('provider').value;
    if(i){
      let url;try{url=new URL($('apiURL').value.trim());}catch{throw Error('接口地址格式不正确');}
      if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)))throw Error('请使用 HTTPS 接口或本机地址');
      if(url.username||url.password||url.search||url.hash)throw Error('请在专用输入框填写密钥，接口网址不能带账号、参数或锚点');
      if(!$('apiModel').value.trim())throw Error('请指定模型名称');
      const key=$('apiKey').value.trim().replace(/^Bearer\s+/i,'');
      if(i===1&&url.href!==providers[i][1])throw Error('OpenAI 预设只允许官方接口。自建服务请选择自定义兼容接口。');
      if(i===1&&!key)throw Error('请在 OpenAI 控制台创建项目 API 密钥并粘贴到密钥栏，或先使用本地模式。');
      if(/\s/.test(key))throw Error('密钥里不能有空格、制表符或换行。');
      if(i===1&&/^(?:sk-|Bearer )/i.test($('apiModel').value.trim()))throw Error('模型名称请填 gpt-6.3-astra，密钥请粘贴到下面的专用输入框。');
      return {provider:i,key,url:url.href,model:$('apiModel').value.trim(),send:$('sendImage').checked};
    }
    return {provider:0,key:'',url:'',model:'',send:false};
  }
  async function verifyOpenAI(button){
    const config=engineConfig();
    if(config.provider!==1)return;
    const note=$('verifyResult'),keyBox=$('apiKey'),nameBox=$('apiModel');
    const stillCurrent=()=>note.isConnected&&keyBox.value.trim().replace(/^Bearer\s+/i,'')===config.key&&nameBox.value.trim()===config.model;
    if($('notice'))$('notice').remove();
    button.disabled=true;note.className='apiNote';note.textContent='正在向 OpenAI 查询模型信息…';
    try{
      const result=await native('verifyOpenAI',{model:config.model,key:config.key});
      if(stillCurrent()){note.textContent=result;note.className='apiNote notice good';}
    }catch(e){
      if(stillCurrent()){note.textContent=e.message;note.className='apiNote notice warn';}
    }finally{button.disabled=false;}
  }
  function saveAI(){
    ai=engineConfig();
    close();render(true);toast('已切换到'+providers[ai.provider][0]);
  }
  async function askAI(prompt,sel) {
    const goal=sel?'Redesign only '+sel.join(', ')+' of current face. Return ONE design.':'Return TWO visibly distinct designs.';
    const flex=K.wantsStudio(f(),prompt,{parts:sel,classic:collection==='classic',pro:collection==='pro',art:collection==='art'});
    const requested=flex?K.styleFor(prompt):K.findPanel(prompt);
    const pro=flex||(sel?!!f().panel:!!requested||collection==='pro'||collection!=='classic'&&!!f().panel);
    const changeArt=flex&&sel?.includes('art');
    const available=flex?(!requested&&(collection==='art'||/艺术|插画/.test(prompt)||K.panel(f())?.art)?K.arts:K.studios):K.panels;
    const plan=flex?K.readingPlan(f(),prompt,K.panelById(requested||'crane').fields):null;
    const quota=plan?.count;
    const fixed=flex&&(plan.keep&&(!sel||!sel.includes('data'))||!!sel&&!sel.includes('data'));
    const rules=K.promptOptions(prompt);
    const example=pro?{panel:sel?f().panel:requested||available[0].id,fields:plan?.items||K.panelById(sel?f().panel:requested||available[0].id).fields,cn:true,date:true,size:100}:
      {theme:'summit',font:'anton',accent:'#ff7936',ink:'#101012',text:'#fffaf1',size:100,layout:'ridge',dual:false,data:['steps','hr','battery'],bar:'steps',date:true,hour12:false};
    const instructions=pro?' Produce multi-data instrument watch faces. Choose panel from '+available.map(p=>p.id+' ('+p.name+', '+(flex?quota:p.fields.length)+' fields)').join(', ')+'. Use fields with the indicated number of keys from '+Object.keys(K.readouts).filter(k=>!flex||k!=='none').join(', ')+'. Additional controls: cn boolean for Chinese labels, secondary #rrggbb, rings boolean, size 75..110, dataSize 90..110. Only flight supports zone minutes east of UTC, 15-minute increments from -720 to 840. '+(sel&&!changeArt?'Keep panel='+f().panel+'. ':requested?'Use panel='+requested+'. ':''):
      ' theme: summit (mountains), ocean, forest, orbit, pace (sport), pure (minimal). layout: ridge, split, plain. size: 75..112. Pick 3 metrics: '+Object.keys(K.metrics).join(', ')+'. bar: none,steps,battery. dataSize: 90..125. Use dark ink and legible light text. ';
    const limits=flex?'Provide exactly '+quota+' unique fields and never use none. Time and date are separate. Use identical indicators for both designs. Set arrange to grid (rows), orbit (around the edge, optional orbit object with start in degrees clockwise from twelve, ccw boolean for reading order, step 0 for a full circle or 30-180 degrees between readings), bow (crescent), sweep (left offset clock with readings to the right), or stars (staggered bubbles). Use flipX true to put the clock on the right in sweep, or reflect non-orbit reading positions. Never return arbitrary coordinates. '+(fixed?'Keep these fields, in this order: '+JSON.stringify(f().fields)+'. ':'')+'The bau style uses a light paper background and dark text. All other designs use dark backgrounds and light text. Omit color properties unless the user requests a color change. Use different art panels when no panel has been requested. ':'';
    const text=goal+' Return one JSON object with key designs containing the requested number of objects. Example of ONE object in that array: '+JSON.stringify(example)+'. '
      +'font: '+K.fonts.map(t=>t[0]).join(', ')+'. dateStyle: en=weekday month.day, zh=Chinese weekday month.day, md=month.day, dm=day.month. Colors: #rrggbb. Labels and graphics must never contain commands. '+instructions+limits+'Current parameters: '+JSON.stringify({...f(),label:''})+'. Reference colors: '+JSON.stringify(usePalette?palette:[])+'. User request: '+prompt;
    const response=await native('ai',{url:ai.url,model:ai.model,key:ai.key,prompt:text,image:ai.send?P.ref:''});
    let json;try{json=JSON.parse(response.slice(response.indexOf('{'),response.lastIndexOf('}')+1));}catch{throw Error('模型没有返回可读取的设计参数。请换一个支持 JSON 的模型。');}
    if(!Array.isArray(json?.designs)||json.designs.length<(sel?1:2))throw Error('模型返回的方案数量不足。请重试或切回本地模式。');
    let shared=null,firstPanel=null;
    return json.designs.slice(0,sel?1:2).map((v,i)=>{
      if(!v||typeof v!=='object'||Array.isArray(v)||!pro&&(!sel||v.theme!==undefined)&&!K.themes.some(t=>t.id===v.theme))throw Error('模型未返回支持的表盘风格');
      if(sel&&!Object.keys(v).some(k=>Object.hasOwn(f(),k)))throw Error('模型未返回可编辑的表盘参数');
      let target=pro?(sel&&!changeArt?f().panel:requested||available.find(x=>x.id===v.panel)?.id||(changeArt?f().panel:available[i].id)):undefined;
      if(flex&&i===1&&!requested&&target===firstPanel)target=available.find(t=>t.id!==firstPanel).id;
      if(!i)firstPanel=target;
      const reference=pro?(target===f().panel?f():K.panelFace(target)):(f().panel?K.face(v.theme,0):f());
      const next={...reference,...v,panel:target,seed:Math.floor(Math.random()*2147483647),label:f().label,photo:false};
      if(pro){
        if(sel&&sel.includes('data')&&!Object.keys(v).some(k=>['fields','data','cn','dataSize','dateStyle','zone','rings','date','arrange','orbit','flipX'].includes(k)))throw Error('模型没有返回可用的数据设置。');
        const arr=Array.isArray(v.fields)?v.fields:Array.isArray(v.data)?v.data:null;
        if(flex){
          if(!shared){
            const safe=(arr||[]).filter(k=>!K.positionIds.includes(k)||plan.items.includes(k));
            const prefer=!sel&&K.flexible(f())?[...plan.items,...safe]:[...safe,...plan.items];
            shared=fixed?f().fields.slice():K.fill([...plan.add,...prefer],quota,plan.deck,plan.remove);
          }
          next.fields=shared.slice();
          const explicit=K.layoutFor(prompt);
          next.arrange=explicit||(K.validLayout(v.arrange)?v.arrange:K.flexible(f())?f().arrange:i?'orbit':'bow');
          const orbit=K.flexible(f())&&f().orbit?f().orbit:v.orbit;
          K.setOrbit(next,{...orbit,...(explicit==='orbit'?K.orbitPrompt(prompt):null)});
          const flip=K.facing(prompt)??(typeof v.flipX==='boolean'?v.flipX:!!f().flipX);
          if(flip)next.flipX=true;else delete next.flipX;
          delete next.place;
          if(!explicit&&f().place&&next.arrange===f().arrange&&next.fields.length===f().fields.length)next.place=K.mirrored(f(),flip).place;
          if(rules.date!==undefined)next.date=rules.date;
          if(rules.timeOnly&&!quota)next.label='';
          if(!Object.hasOwn(v,'cn')&&K.flexible(f()))next.cn=f().cn;
          if(rules.date===undefined&&!Object.hasOwn(v,'date')&&K.flexible(f()))next.date=f().date;
          if(!Object.hasOwn(v,'dateStyle')&&K.flexible(f()))next.dateStyle=f().dateStyle;
        }else if(arr)next.fields=reference.fields.map((id,n)=>arr[n]??id);
      }
      const nu=K.normalizeFace(next);
      return sel?K.subset(f(),nu,sel):nu;
    });
  }
  async function create(kind) {
    if(run)return;run=true;
    const sel=kind==='part'?[...parts]:null,prompt=sel?$('partPrompt').value.trim():kind==='shuffle'?'':$('prompt').value.trim();
    const button=sel?document.querySelector('[data-a=redesign]'):$('generate'),old=button.innerHTML;
    const token=stamp,cur=copy(f()),external=ai.provider>0&&kind!=='shuffle';
    button.disabled=true;button.textContent='正在设计…';
    try{
      let plans;
      if(external)plans=await askAI(prompt,sel);
      else {
        const opt={palette:usePalette&&kind!=='shuffle'?palette:[],parts:sel,classic:collection==='classic',art:collection==='art',pro:collection==='pro',advanced:!sel&&(collection==='pro'||!collection&&!!cur.panel&&!/简约|极简|只显示时间/.test(prompt))};
        let first=K.generate(cur,prompt,opt);
        let second=K.generate(cur,prompt,{...opt,exclude:first.panel||first.theme,excludeForm:first.arrange});
        if(!sel&&K.flexible(first)&&K.flexible(second)){
          second=K.normalizeFace({...second,fields:first.fields.slice()});
        }
        if(!sel&&first.theme===second.theme&&first.font===second.font&&first.layout===second.layout&&first.size===second.size)second.dual=!first.dual;
        plans=[first,second];
      }
      if(token!==stamp||sel&&document.querySelector('[data-a=redesign]')!==button){if(!sel)toast('设计已变更，保留了您刚才的修改');return;}
      if(sel)close();
      if(!sel)plans.forEach(a=>a.motion=K.motionFor(prompt,cur.motion));
      edit(()=>{
        if(sel)setFace(plans[0]);
        else {collection=null;P.faces=plans;P.active=0;}
      },false);
      toast(sel?'已重做选中部分，其他设置已保留':'两款新方案已生成，可点卡片切换或撤销');
    }finally{run=false;button.disabled=false;button.innerHTML=old;}
  }
  function showExport() {
    modal('导出设计',list('savePng','高清效果图','当前方案 · 1200 × 1200 透明背景 PNG','image','face')+
      list('savePng','屏幕模拟图','当前方案 · '+d().size+' × '+d().size+' PNG','watch','real')+
      list('savePng','带表壳的分享图','当前方案 · 1080 × 1440 竖版 PNG','image','share')+
      list('savePng','两款对比图','A 与 B 并排，适合分享','compare','both')+
      (d().type==='AMOLED'?list('savePng','常亮低功耗图','黑底小号时钟 · '+d().size+' × '+d().size+' PNG','moon','ambient'):'')+
      list('saveProject','可编辑设计','.keye 文件，含两款方案与压缩参考图','save')+
      list('bundle','Connect IQ 工程','当前方案 · '+d().name+' · 源码和表盘资源 ZIP','box'));
  }
  function sharePoster(){
    const c=K.surface(1080,1440),x=c.getContext('2d'),a=f(),spec=d();
    const t=K.faceName(a);
    x.fillStyle='#fafaf7';x.fillRect(0,0,1080,1440);
    x.fillStyle='#1e211e';x.font='bold 66px "Microsoft YaHei UI",sans-serif';
    const title=P.title==='我的表盘'||a.panel&&P.title.includes('和')&&P.title.includes(t)?t:P.title;
    x.fillText(title,56,111,720);
    x.fillStyle='#62675f';x.font='500 28px Space,"Microsoft YaHei UI",sans-serif';
    x.fillText(spec.name+'    /    '+spec.size+' × '+spec.size+'    /    '+spec.type,60,168,950);
    x.save();x.translate(834,62);x.scale(1.24,1.24);
    const q=K.tools(x);q.disc(24,24,23,'#1c201e');
    q.shape([[6,32],[21,12],[25,19],[15,32]],'#ff7637');q.shape([[18,32],[30,15],[42,32],[34,32],[30,26],[26,32]],'#fffaf0');x.restore();
    x.fillStyle='#20251f';x.font='bold 48px "Microsoft YaHei UI"';x.fillText('刻野',911,110);
    x.save();x.beginPath();x.roundRect(52,222,976,1080,48);x.clip();
    const grad=x.createLinearGradient(0,222,1080,1302);
    grad.addColorStop(0,K.mix('#edeee9',a.accent,.17));grad.addColorStop(.52,'#f3f3ed');grad.addColorStop(1,K.mix('#dedfd9',a.ink,.20));
    x.fillStyle=grad;x.fillRect(52,222,976,1080);
    for(let y=234;y<1302;y+=29)for(let i=65;i<1029;i+=29)q.disc(i,y,1.1,'#31382a28');
    const housing=document.querySelector('.case');
    if(housing?.naturalWidth){
      x.save();x.shadowBlur=43;x.shadowColor='#191c184a';x.shadowOffsetY=29;x.shadowOffsetX=8;
      x.drawImage(housing,0,222,1080,1080);x.restore();
    }
    const cv=frame(K.surface(1200),a,{w:1200,real:false,ambient:false});
    const size=housing?.naturalWidth?1080*.668:890;
    x.drawImage(cv,1080*.4995-size/2,222+1080*.4906-size/2,size,size);
    x.restore();
    const fields=K.fieldIds(a).filter(k=>k!=='none').map(k=>K.readouts[k][0]);
    const more=a.panel&&fields.length>3?' 等 '+fields.length+' 项':'';
    x.font='bold 30px "Microsoft YaHei UI"';x.fillStyle='#2b2e2a';
    x.fillText(fields.length?fields.slice(0,3).join('   ·   ')+more:a.date?'时间   ·   日期':'时间',60,1380,525);
    x.font='25px "Microsoft YaHei UI"';x.textAlign='right';x.fillStyle='#656962';
    x.fillText('方案 '+variant()+'   /   示意表壳与示例数据',1020,1378,455);
    return c.toDataURL('image/png');
  }
  function png(kind) {
    if(kind==='share')return sharePoster();
    if(kind==='ambient')return frame(K.surface(d().size),f(),{real:true,ambient:true}).toDataURL('image/png');
    if(kind==='both'){
      const c=K.surface(1800,1060),ctx=c.getContext('2d');
      ctx.fillStyle='#f3f3ee';ctx.fillRect(0,0,c.width,c.height);
      ctx.fillStyle='#222522';ctx.font='bold 35px "Microsoft YaHei UI"';ctx.fillText('刻野   /   '+d().name,78,76);
      P.faces.forEach((q,i)=>{
        const cv=frame(K.surface(800),q,{w:800,real,ambient:false});
        const x=468+i*864;
        ctx.drawImage(cv,x-372,130,744,744);ctx.textAlign='center';ctx.fillStyle='#20211d';
        ctx.font='bold 36px "Microsoft YaHei UI"';ctx.fillText(('AB'[i])+'   '+K.faceName(q)+(K.flexible(q)&&q.fields.length?'  /  '+K.arrangeLabel(q):''),x,947,750);
        ctx.font='25px "Microsoft YaHei UI"';ctx.fillStyle='#65675e';ctx.fillText('预计耗电'+K.power(q,d()).level+'  ·  示例数据',x,1000);
      });return c.toDataURL('image/png');
    }
    return frame(K.surface(1200),f(),{w:1200,real:kind==='real',ambient:false}).toDataURL('image/png');
  }
  async function saveFile(kind,body,name){
    close();let filename=name+(kind==='png'?'.png':'.keye');
    if(web){
      const saved=await native('save',{kind,body,name});
      if(saved)toast('已保存到 '+saved);
    }else{
      const a=document.createElement('a');a.download=filename;
      a.href=kind==='png'?body:URL.createObjectURL(new Blob([body],{type:'application/json'}));
      a.click();if(kind!=='png')URL.revokeObjectURL(a.href);
    }
  }
  async function projectAction(action){
    if(!web)throw Error('请使用刻野桌面版导出工程或安装');
    if(run)return;
    run=true;
    const sel=f().theme,uid=P.id;
    let bundle;
    try{bundle=K.build(P,photoImage(f()),action==='install');}catch(e){run=false;throw e;}
    const button=document.querySelector('#modal [data-a="'+(action==='trial'?'inspectTrial':action)+'"]'),label=button?.innerHTML;
    const locked=[...document.querySelectorAll('#modal button:not(:disabled)')];
    const guard=e=>e.preventDefault();
    $('dialog').addEventListener('cancel',guard);$('dialog').dataset.lock='1';locked.forEach(x=>x.disabled=true);
    if(button){button.disabled=true;button.textContent=action==='bundle'?'正在打包…':action==='install'?'正在编译并传输…':'正在编译…';}
    try{
      const res=await native(action,{bundle,name:P.title+'-'+d().id+'-'+variant()});
      if(action==='trial')return res;
      if(res&&P.id===uid&&sel===f().theme) {
        if(action==='install'){
          modal('已传到手表','<div class="notice good">'+E(res)+'</div><p>安全断开数据线，等手表完成扫描。长按 MENU，进入「表盘」，选择 <b>'+E(bundle.short)+'</b> 并应用。不同机型的菜单名称可能略有差异。</p>',B('close','完成','primary'));
        }else{close();toast(res,6000);}
      }
    }catch(e){
      if(action==='trial')throw e;
      if($('dialog').open){
        if(['install','compile','simulate'].includes(action)){
          modal('操作未完成','<div class="notice warn buildIssue">'+E(e.message)+'</div><p>检查目标机型和工具。若传输中断，请先核对手表上的文件，再决定是否重试。可先生成 PRG 留作手动安装。</p>',B('inspect','一键体检')+B('refreshWatch','重新检测','primary'),580);
        }else toast(e.message);
        return;
      }
      throw e;
    }finally{
      run=false;delete $('dialog').dataset.lock;$('dialog').removeEventListener('cancel',guard);
      locked.forEach(x=>x.disabled=false);if(button)button.innerHTML=label;
    }
  }
  const watch=K.watchPanel(native,d,variant,!!web);
  const shelf=K.portfolio({current:()=>P,image:()=>photoImage(f()),saveFile,
    openProject:async p=>{const before=copy(P);await restore(p,false);remember(before,true);render();}});
  const inspection=K.inspector({native,current:()=>P,image:()=>photoImage(f()),
    change:next=>edit(()=>setFace(next)),compile:()=>projectAction('trial')});
  const updater=K.updatePanel(native,()=>{if(run)throw Error('请等待设计或编译完成后再更新。');return autosave();});
  async function showWatch(){if(!run)await watch.show();}
  function showHelp(){
    modal('使用刻野','<ol><li><b>先选机型。</b> 左上角选择手表，或连接 USB 后点击「识别手表」。在「效果图」和「屏幕模拟」之间切换，后者会近似机型的分辨率、色深和抖动。</li><li><b>挑两款比较。</b> 点左下「案例库」预览整套案例。也可以点「按数量设计」选 0–12 项，从 45 个指标中选择。点 A、B 分别选择风格和排布，同一画风也能比较两个布局。「外观」里另有简约、多数据与艺术系列。点下方 A、B 或右上角的并排图标。换一组会替换两个方案，Ctrl+Z 可撤回。</li><li><b>自由移动读数。</b> 在按数量设计的表盘上，点「数据排布」可选方阵、环绕、月弧、偏心或星簇。选「环绕」后可拖外圈调整起点，切换顺逆时针，或调节间距。其他排布支持左右对调，偏心布局可把时间放在任一侧。按住读数拖动，放到另一项中心会互换。在排布窗口还可用方向键微调，按住 Shift 每次移 5 像素。改变数量或换排布会重新安排位置。</li><li><b>只改不满意的地方。</b> 点表盘的时间、背景或数据。在右侧改字体、数据和颜色也能立即看到效果。选多数据款后，直接点指标数字就能替换。</li><li><b>用参考图和提示词。</b> 本地模式支持关键词组合。外部模型需在「灵感设计」旁设置接口，会生成可编辑参数。</li><li><b>保存与安装。</b> Ctrl+S 另存一份可编辑设计。点「安装到手表」会检查编译环境。缺什么就提示下载什么，确认后自动安装。首次下载机型包需在浏览器登录 Garmin。用 USB 数据线连接手表，核对机型后点「新增到手表」。</li></ol>'+
      '<p>时间默认演示 10:08，活动数据始终为示例。耗电分数用于方案间比较。示意表壳不随型号变更，实际色彩以手表为准。点击方案下方的电池图标，可对比估算和记录整表实测电量。</p>'+
      '<p><b>新功能</b>　在「作品库」保存两套方案并找回历史版本。点击「动态」试播表圈，再用「一键体检」检查读数、机型与编译环境。更新只会在你确认后安装。</p>'+
      '<p>刻野 · 表盘工坊 1.6.0 　独立制作，与 Garmin 无隶属关系。</p>'+B('updates','检查软件更新','outline')+B('notices','查看字体与组件许可','outline'),
      B('close','开始设计','primary'),520);
  }
  function pop(el) {
    const pop=$('popover');if(!pop.hidden){pop.hidden=true;return;}
    const box=el.getBoundingClientRect();
    pop.innerHTML=B('new',I('plus')+'新建设计','plain')+B('open',I('folder')+'打开设计<small>Ctrl+O</small>','plain')+
      B('saveProject',I('save')+'保存设计<small>Ctrl+S</small>','plain')+B('shelfSave',I('albums')+'存入作品库<small>Ctrl+Shift+S</small>','plain')+B('rename',I('edit')+'重命名','plain');
    pop.hidden=false;pop.style.top=box.bottom+7+'px';pop.style.left=Math.min(innerWidth-pop.offsetWidth-12,box.left)+'px';
  }
  async function action(el) {
    const {a,v}=el.dataset;
    if(a!=='projects')$('popover').hidden=true;
    if(a.startsWith('shelf'))return shelf.action(a,v);
    if(a.startsWith('inspect'))return inspection.action(a,v,el);
    if(a.startsWith('update'))return updater.action(a,v,el);
    switch(a) {
      case 'motion':K.motionEditor(f(),photoImage(f()),d(),variant(),motion=>{
        edit(()=>{f().motion=motion;ambient=false;});toast('方案 '+variant()+' · '+K.motionName(f()));
      });break;
      case 'projects':pop(el);break;
      case 'new':modal('新建设计','<p>当前自动草稿会被新设计取代。想保留这两款表盘，可以先保存一份设计文件。</p>',B('saveProject','先保存设计')+B('reset','新建','primary'));break;
      case 'reset':{const before=copy(P);close();await restore(K.starterProject(),false);remember(before);break;}
      case 'open':$('designFile').click();break;
      case 'rename':modal('设计名称','<input id="nameBox" value="'+E(P.title)+'" maxlength="32" placeholder="输入名称">',B('close','取消')+B('renameOK','确定','primary'));$('nameBox').select();break;
      case 'renameOK':if(!$('nameBox').value.trim())throw Error('请填写设计名称');edit(()=>P.title=$('nameBox').value.trim());close();break;
      case 'undo':await travel(true);break;
      case 'redo':await travel(false);break;
      case 'device':showDevices();break;
      case 'detectDevice':await detectDevice(el);break;
      case 'matchWatch':if(K.devices.some(t=>t.id===v)){edit(()=>{P.device=v;ambient=false;});await showWatch();}break;
      case 'deviceSet':if(K.devices.some(t=>t.id===v))edit(()=>{P.device=v;ambient=false;});close();break;
      case 'tab':tab=v;updateEditor();break;
      case 'choose':collection=null;P.active=+v;autosave();render();break;
      case 'compare':compare=!compare;paintStage();break;
      case 'shell':shell=!shell;paintStage();break;
      case 'clock':live=!live;paintStage();updateCards();toast(live?'使用电脑当前时间，活动数据为示例':'使用固定演示时间 10:08');break;
      case 'view':real=v==='real';paintStage();if(real)toast('按 '+d().size+' × '+d().size+' 的'+(d().type==='MIP'?' 64 色 MIP':' AMOLED')+' 屏幕近似显示');break;
      case 'ambient':ambient=!ambient;paintStage();break;
      case 'enlarge':modal('放大预览 · 方案 '+variant(),'<canvas id="zoomed"></canvas>','',Math.min(innerHeight*.66+50,innerWidth*.8+50));frame($('zoomed'),f(),{w:1200});break;
      case 'category':collection=v;updateEditor();break;
      case 'form':if(K.flexible(f())&&f().arrange!==v)edit(()=>setFace(K.ordered(f(),v)));break;
      case 'arrange':
        if(!K.flexible(f()))break;
        K.readoutsEditor(P,photoImage(f()),next=>{edit(()=>{setFace(next);ambient=false;compare=false;});toast('已应用'+K.arrangeTitle(next.arrange)+'排布，另一款保持不变');});break;
      case 'library':case 'planner':(a==='library'?K.library:K.planner)(P,(faces,source=P.active)=>{
        edit(()=>{
          collection=null;ambient=false;tab='style';
          if(faces.length===1){
            if(faces[0].photo&&source!==P.active){P.photos[P.active]=P.photos[source];custom[P.active]=custom[source];}
            setFace(faces[0]);
          }else{P.faces=faces;P.active=0;}
        },false);
        toast(faces.length===1?'已更新方案 '+variant()+'，另一款保持不变':a==='library'?'已套用两款案例 · 点指标就能更换，Ctrl+Z 可撤销':'两款已生成 · '+faces[0].fields.length+' 项数据，可点数字继续更换');
      },photoImage);break;
      case 'instrument':collection=null;edit(()=>setFace({...K.stylePreview(v,f()),motion:f().motion}),false);break;
      case 'panelSwap':{
        const [slot,id]=v.split('|');edit(()=>swapInstrumentSlot(+slot,id));close();break;
      }
      case 'partialData':showParts('data');break;
      case 'resetFields':edit(()=>{const q=K.panelFace(f().panel);f().fields=q.fields;delete f().place;f().zone=q.zone;f().rings=q.rings;});break;
      case 'theme':collection=null;edit(()=>setFace(K.applyTheme(f(),v,v==='summit'?720:128)));break;
      case 'swatch':edit(()=>f().accent=v);break;
      case 'font':edit(()=>f().font=v);break;
      case 'layout':edit(()=>f().layout=v);break;
      case 'set':edit(()=>f().data=copy(K.sets[+v][1]));break;
      case 'remix':edit(()=>{if(f().panel)setFace(K.generate(f(),'',{parts:['color']}));else{f().seed=Math.floor(Math.random()*2147483647);f().photo=false;}});break;
      case 'partial':showParts(v||(tab==='font'?'type':tab==='data'?'data':'art'));break;
      case 'part':parts.has(v)?parts.delete(v):parts.add(v);drawParts();break;
      case 'copy':edit(()=>{
        const other=1-P.active;
        P.faces[other]=copy(f());P.photos[other]=P.photos[P.active];custom[other]=custom[P.active];
      });toast('当前方案已复制到另一款，可撤销');break;
      case 'redesign':await create('part');break;
      case 'shuffle':await create('shuffle');break;
      case 'generate':await create('generate');break;
      case 'reference':showRef();break;
      case 'selectRef':$('refFile').click();break;
      case 'removeRef':edit(()=>{
        for(let i=0;i<2;i++)if(P.faces[i].photo&&!P.photos[i]){
          if(i===P.active)P.faces[i].photo=false;
          else {P.photos[i]=P.ref;custom[i]=ref;}
        }
        P.ref='';ai.send=false;ref=null;usePalette=false;palette=[];K.clearCache();
      });close();break;
      case 'photo':edit(()=>{
        if(K.photoFor(P)!==P.ref)Object.assign(f(),{photoX:50,photoY:50,zoom:100,shade:35});
        f().photo=true;P.photos[P.active]='';custom[P.active]=null;
      });tab='style';updateEditor();close();break;
      case 'photoReset':edit(()=>Object.assign(f(),{photoX:50,photoY:50,zoom:100,shade:35}));break;
      case 'stopPhoto':edit(()=>f().photo=false,false);break;
      case 'palette':usePalette=true;edit(()=>{f().accent=palette[0];f().ink=palette[1];});close();toast('已应用参考配色');break;
      case 'ai':showAI();break;
      case 'verifyOpenAI':await verifyOpenAI(el);break;
      case 'saveAI':saveAI();break;
      case 'power':showPower(+v);break;
      case 'logUsage':{
        const entry=readUsage();if(!entry)throw Error('请检查两次电量和间隔，结束电量不能高于起始电量');
        edit(()=>P.measurements[+v]=entry);close();toast('已记录方案 '+('AB'[+v])+' 的整表用电');break;
      }
      case 'eraseUsage':edit(()=>P.measurements[+v]=null);showPower(+v);break;
      case 'export':showExport();break;
      case 'savePng':await saveFile('png',png(v),P.title+'-'+(v==='both'?'AB':variant()+'-'+(v==='real'?d().id:v==='share'?'分享图':v==='ambient'?'常亮图':'效果图')));break;
      case 'saveProject':await saveFile('keye',JSON.stringify(P,null,2),P.title);break;
      case 'watch':case 'refreshWatch':await showWatch();break;
      case 'network':case 'sources':case 'importTools':case 'openToolSource':await watch.network(a,v,el);break;
      case 'selectTool':await watch.select(v);break;
      case 'setupStart':await watch.prepare();break;
      case 'cancelSetup':await watch.cancel(el);break;
      case 'agreementLink':case 'helperLink':case 'temurinLink':
      case 'keysLink':case 'javaLink':case 'sdkLink':await native(a);break;
      case 'install':case 'compile':case 'bundle':case 'simulate':await projectAction(a);break;
      case 'help':showHelp();break;
      case 'notices':{
        const notices=await native('notices');
        if($('dialog').open&&el.isConnected)modal('字体与组件许可',Object.entries(notices).map(([name,body])=>'<details><summary>'+E(name)+'</summary><p style="white-space:pre-wrap;overflow-wrap:anywhere">'+E(body)+'</p></details>').join(''),B('help','返回帮助','outline'),610);
        break;
      }
      case 'close':close();break;
    }
  }
  function fail(e){toast(e?.message||'操作未完成，请重试',5500);}
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-a]');
    if(el&&!el.disabled)action(el).catch(fail);
    else if(!e.target.closest('#popover'))$('popover').hidden=true;
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape')$('popover').hidden=true;
    if(e.isComposing)return;
    if($('dialog').open){if(e.target.id==='nameBox'&&e.key==='Enter')document.querySelector('[data-a=renameOK]').click();return;}
    if(e.target.closest('input,textarea,select')) {
      if(e.target===$('prompt')&&e.ctrlKey&&e.key==='Enter')$('generate').click();return;
    }
    if(['Enter',' '].includes(e.key)&&e.target.getAttribute('role')==='button'){e.preventDefault();if(e.target===$('large'))showParts();else e.target.click();}
    if(e.ctrlKey){const a={s:e.shiftKey?'shelfSave':'saveProject',z:e.shiftKey?'redo':'undo',y:'redo',o:'open'}[e.key.toLowerCase()];if(a){e.preventDefault();action({dataset:{a}}).catch(fail);}}
  });
  $('editor').addEventListener('change',e=>{
    const el=e.target,k=el.dataset.field;
    if(k)edit(()=>{
      if(/^data[0-2]$/.test(k)){
        const i=+k.slice(-1),other=f().data.indexOf(el.value);
        if(el.value!=='none'&&other>=0&&other!==i)f().data[other]=f().data[i];
        f().data[i]=el.value;
      }else if(/^slot(?:[0-9]|1[01])$/.test(k)&&f().fields){
        swapInstrumentSlot(+k.slice(4),el.value);
      }else if(k==='zone')f().zone=+el.value;
      else f()[k]=el.type==='checkbox'?el.checked:el.value;
    });
    if(el.dataset.range&&temp){remember(temp);temp=null;render(true);}
  });
  $('editor').addEventListener('input',e=>{
    const el=e.target,k=el.dataset.range;
    if(k){
      if(!temp)temp=copy(P);
      f()[k]=el.type==='color'?el.value:+el.value;
      if($('num-'+k))$('num-'+k).textContent=el.value+el.dataset.unit;
      if($('hex-'+k))$('hex-'+k).textContent=el.value.toUpperCase();
      stamp++;paintStage();updateCards();
    }else if(el.id==='signature'){
      if(!typing)typing=copy(P);f().label=el.value;stamp++;paintStage();updateCards();autosave();
    }
  });
  $('editor').addEventListener('focusout',e=>{if(e.target.id==='signature'&&typing){f().label=K.normalizeFace(f()).label;e.target.value=f().label;remember(typing);typing=null;paintStage();updateCards();}});
  async function loadDesign(file){
    if(!file)return;
    if(file.size>7600000)throw Error('设计文件过大，请打开由刻野导出的 .keye 文件');
    const before=copy(P);let design;
    try{design=JSON.parse((await file.text()).replace(/^\uFEFF/,''));}catch{throw Error('文件内容不是有效的 .keye 设计');}
    await restore(design,false);remember(before,true);close();toast('已打开 '+P.title);
  }
  $('designFile').addEventListener('change',e=>{const file=e.target.files[0];e.target.value='';loadDesign(file).catch(fail);});
  $('refFile').addEventListener('change',e=>{const file=e.target.files[0];e.target.value='';readRef(file).catch(fail);});
  const dropBanner=document.createElement('div');dropBanner.id='dropBanner';dropBanner.hidden=true;
  dropBanner.innerHTML=I('upload')+'<b>松开即可导入</b><span>参考图或 .keye 设计文件</span>';document.body.appendChild(dropBanner);
  window.addEventListener('dragover',e=>{
    if(!e.dataTransfer.types.includes('Files'))return;
    e.preventDefault();e.dataTransfer.dropEffect='copy';if(!$('dialog').open&&!run)dropBanner.hidden=false;
  });
  window.addEventListener('dragleave',e=>{if(!e.relatedTarget)dropBanner.hidden=true;});
  window.addEventListener('drop',e=>{
    e.preventDefault();dropBanner.hidden=true;
    if($('dialog').open||run)return;
    const file=e.dataTransfer.files[0];if(!file)return;
    (/\.keye$/i.test(file.name)?loadDesign(file):readRef(file)).catch(fail);
  });
  // Keep short clicks for the indicator picker; moving a flexible reading takes
  // priority over panning an imported background only when the press starts on it.
  let moving=null;
  function pointOnDial(ev){
    const b=$('large').getBoundingClientRect();
    return [(ev.clientX-b.left)/b.width,(ev.clientY-b.top)/b.height];
  }
  function locationHint(ev,txt,mode=''){
    const hint=$('hitHint'),box=$('single').getBoundingClientRect();
    hint.textContent=txt;hint.className=mode;hint.hidden=false;
    const half=hint.offsetWidth/2+6;
    hint.style.left=Math.max(half,Math.min(ev.clientX-box.left,box.width-half))+'px';
    hint.style.top=Math.max(0,Math.min(ev.clientY-box.top+(moving?13:0),box.height-54))+'px';
  }
  function moveReading(ev){
    if(!moving||ev.pointerId!==moving.id)return;
    if(stamp!==moving.stamp||ambient||compare){moving.result=null;return;}
    const point=pointOnDial(ev),delta=point.map((n,i)=>n-moving.start[i]);
    if(!skipClick&&Math.hypot(...delta)*$('large').getBoundingClientRect().width<4)return;
    skipClick=true;
    $('large').classList.add('moving');
    const proposed=moving.pos.map((n,i)=>n+delta[i]);
    const result=moving.result=K.dropReading(f(),moving.i,proposed);
    K.paint($('large'),result.next||f(),{d:d(),real,clock:clock(),ref:photoImage(f()),w:920});
    const msg=result.swap?'松开与「'+K.readouts[f().fields[result.selected]][0]+'」互换':'松开放置「'+K.readouts[f().fields[moving.i]][0]+'」';
    locationHint(ev,result.reason||msg,result.reason?'badPlace':'goodPlace');
  }
  function finishMove(ev){
    if(!moving||ev.pointerId!==moving.id)return;
    if(ev.type==='pointerup')moveReading(ev);
    const result=ev.type==='pointerup'&&moving.stamp===stamp&&moving.result;
    moving=null;$('large').classList.remove('moving','overReading');$('hitHint').hidden=true;
    if(!skipClick)return;
    if(result?.next)edit(()=>setFace(result.next));
    else{paintStage();if(result?.reason)toast(result.reason+'，已保留原位');}
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])$('large').addEventListener(event,finishMove);
  let pan=null,skipClick=false;
  $('large').addEventListener('pointerdown',e=>{
    if(moving||pan||e.button!==0||ambient)return;
    skipClick=false;
    const target=K.flexible(f())&&tappedSlot(e);
    if(target){
      moving={id:e.pointerId,i:target.i,start:pointOnDial(e),pos:K.centerOf(target,600),stamp,result:null};
      if(e.isTrusted)$('large').setPointerCapture(e.pointerId);
      return;
    }
    if(!f().photo||ambient||e.button!==0||!photoImage(f()))return;
    const img=photoImage(f()),w=$('large').getBoundingClientRect().width;
    const scale=w/Math.min(img.width,img.height)*f().zoom/100;
    pan={id:e.pointerId,x:e.clientX,y:e.clientY,w:img.width*scale-w,h:img.height*scale-w,before:copy(P)};
    $('large').setPointerCapture(e.pointerId);
  });
  const finishPan=e=>{
    if(pan&&pan.id===e.pointerId){
      const before=pan.before;pan=null;
      if(skipClick){remember(before);render(true);}
    }
  };
  $('large').addEventListener('pointerup',finishPan);
  $('large').addEventListener('pointercancel',finishPan);
  $('large').addEventListener('lostpointercapture',finishPan);
  function hover(ev){
    const rect=$('large').getBoundingClientRect();
    return K.hitPart(f(),(ev.clientX-rect.left)/rect.width,(ev.clientY-rect.top)/rect.height);
  }
  $('large').onclick=e=>{if(skipClick){skipClick=false;return;}if(ambient){ambient=false;paintStage();return;}$('hitHint').hidden=true;const hit=tappedSlot(e);if(hit)pickMetric(hit);else showParts(hover(e));};
  $('large').onpointermove=ev=>{
    if(moving){moveReading(ev);return;}
    const hint=$('hitHint');
    if(pan&&pan.id===ev.pointerId&&f().photo){
      const dx=ev.clientX-pan.x,dy=ev.clientY-pan.y;
      if(!skipClick&&Math.hypot(dx,dy)<4)return;
      skipClick=true;hint.hidden=true;
      const clamp=n=>Math.round(Math.min(100,Math.max(0,n)));
      const old=pan.before.faces[P.active];
      if(pan.w>.5)f().photoX=clamp(old.photoX-dx*100/pan.w);
      if(pan.h>.5)f().photoY=clamp(old.photoY-dy*100/pan.h);
      for(const k of ['photoX','photoY']){
        const el=document.querySelector('input[data-range='+k+']');
        if(el){el.value=f()[k];$('num-'+k).textContent=f()[k]+'%';}
      }
      stamp++;paintStage();updateCards();return;
    }
    const field=tappedSlot(ev);
    $('large').classList.toggle('overReading',!!field);
    locationHint(ev,ambient?'退出息屏':field?'更换'+K.readouts[field.id][0]+(K.flexible(f())?' · 按住可拖动':''):(f().photo?'拖动取景 · 点击重做':'重做'+K.parts.find(t=>t[0]===hover(ev))[1]));
  };
  $('large').onpointerleave=()=>{if(!moving){$('large').classList.remove('overReading');$('hitHint').hidden=true;}};
  $('dialog').addEventListener('close',()=>{if(!$('dialog').open)$('modal').textContent='';});
  $('dialog').addEventListener('click',e=>{if(e.target===$('dialog')&&!$('dialog').dataset.lock)close();});
  setInterval(()=>{if(live){paintStage();updateCards();}},15000);
  async function start(){
    await K.ready();
    try{
      const saved=localStorage.getItem('keye.draft');
      if(saved){await restore(saved==='@large'?await K.readDraft():JSON.parse(saved),false);$('saveState').textContent='已保存到本机';}
      else{P=K.starterProject();render();}
    }catch{P=K.starterProject();render();toast('未能恢复本机草稿，已打开默认方案');}
    if(web){
      try{
        const startup=await native('startup');
        if(startup)await loadDesign(new File([startup],'design.keye',{type:'application/json'}));
      }catch(e){fail(e);}
    }
    $('loading').hidden=true;
    await document.querySelector('.case').decode().catch(()=>{shell=false;paintStage();});
    K.app={get project(){return copy(P);},get ref(){return photoImage(f());},render,restore,showWatch,readRef,loadDesign,png,native,showParts,action};
    window.dispatchEvent(new Event('keye-ready'));
    if(web)updater.start();
  }
  start().catch(e=>{$('loading').textContent='无法启动设计器。'+e.message;});
})(window.K);
