'use strict';
(function(K){
  const {$,icon:I,btn:B,esc:E,modal}=K;
  const bytes=n=>n>=1073741824?(n/1073741824).toFixed(1)+' GB':(n/1048576).toFixed(1)+' MB';
  const choice=(key,name)=>B('selectTool',name,'subtle',key);
  const link=(action,name)=>B(action,name+I('external'),'toolLink');
  const row=(key,name,ready,label)=>'<div class="statusLine'+(ready?'':' warn')+'" data-component="'+key+'">'+
    I(ready?'done':'download')+'<b>'+E(name)+'</b><small>'+E(label)+'</small></div>';
  const agree=(id,text,action,caption)=>'<div class="toolAgreement"><label><input id="'+id+'" type="checkbox">'+
    E(text)+'</label>'+link(action,caption)+'</div>';
  function usbGuide(s,dev){
    const guess=K.devices.find(m=>m.id===s.suggested&&m.id!==dev.id);
    if(s.usb)return '<div class="usbLine connected">'+I('watch')+'<b>已连接</b> '+E(s.target||dev.name)+'</div>';
    return '<div class="usbLine">'+I('watch')+'<span>'+E(s.msg||'尚未连接 USB 手表')+'</span>'+
      (guess?B('matchWatch','切换为 '+E(guess.name),'outline',guess.id):'')+'</div>'+
      '<details><summary>如何连接手表？</summary><p>可先在电脑上准备工具、生成 PRG。要直接传输，请用 USB 数据线连接手表，在表上选「文件传输 / MTP」或大容量存储。确认「此电脑」能看到手表和 GARMIN 文件夹，关闭可能占用设备的程序，再点「重新检测」。蓝牙无法传送安装文件。</p></details>';
  }
  function components(s,dev){
    return '<div class="statusBox toolComponents">'+
      row('java','Java',s.java,s.java?s.javaVersion:(s.badJava?'版本过旧或不完整 · ':'')+'Temurin 17 x64 · '+bytes(s.auto.sizes.java))+
      row('sdk','Connect IQ SDK',s.sdk,s.sdk?s.version||'已就绪':(s.badSdk?'不完整 · ':'')+'Garmin 9.3.1 · '+bytes(s.auto.sizes.sdk))+
      row('profile',dev.name+' 机型包',s.profile,s.profile?dev.id:(s.badProfile?'资料不匹配 · ':'')+dev.id+' · 需登录 Garmin')+
      '</div>';
  }
  function options(dev,installed){
    return '<details class="toolManual"><summary>'+(installed?'更换工具位置':'已有工具？手动选择或前往官网下载')+'</summary>'+
      '<p>选择 SDK 根目录或 bin、64 位 Java 17 及以上的 java.exe、含 compiler.json 的 '+E(dev.id)+' 目录。</p>'+
      '<div class="hrow">'+choice('sdk','选择 SDK')+choice('java','选择 Java')+choice('profile','选择机型包')+
      link('sdkLink','佳明官网')+link('javaLink','获取 Java')+'</div></details>'+
      '<details><summary>手表安装和签名说明</summary><p>首次编译会在本机用户目录创建并保护专用签名密钥，切勿分享。确认「新增到手表」后会创建独立副本，已有文件不会被覆盖。也可把生成的 PRG 手动复制到匹配手表的 GARMIN/APPS。传输后还需在表上选用。</p></details>';
  }
  function downloadForm(s){
    return (!s.profile?'<div class="toolMethod"><label for="toolMode">机型包来源</label><select id="toolMode">'+
      '<option value="auto">自动下载 · 使用开源助手</option><option value="official">官方 SDK Manager · 手动选机型</option></select></div>'+
      '<p class="toolNote" id="toolMethodText"></p>':'')+
      '<div class="toolDestination"><div><b id="toolSize"></b><small id="toolPath">'+E(s.root)+'</small></div>'+choice('root','更换目录')+'</div>'+
      '<div class="notice warn" id="toolSpace" role="alert" hidden></div>'+
      '<div class="toolConsents">'+
      (!s.sdk||!s.profile?agree('toolConsent','我已阅读并同意 Garmin 开发者协议','agreementLink','阅读协议'):'')+
      (!s.profile?agree('helperConsent','允许开源助手处理本次登录凭证并下载机型包','helperLink','查看助手'):'')+
      (!s.java?'<div class="toolJre">Java 由 Eclipse Adoptium 提供 '+link('temurinLink','许可说明')+'</div>':'')+'</div>';
  }
  function progressScreen(dev,mode,missing){
    const items=[['J','java','Java 17'],['S','sdk','Connect IQ SDK'],['D','profile',dev.name+' 机型包']].filter(x=>missing.includes(x[0]));
    modal('正在准备编译环境','<div class="statusBox toolSteps">'+items.map(([,key,name])=>row(key,name,false,'等待安装')).join('')+
      '</div><div class="toolMeter"><div><b id="toolHeadline" role="status">准备下载…</b><span id="toolFraction"></span></div>'+
      '<progress id="toolProgress" aria-label="当前步骤进度"></progress></div>'+
      '<p class="toolNote" id="toolTip">下载后会校验安装包。你可以随时取消，已装好的组件会保留。</p>',
      B('cancelSetup','取消准备','outline'),550);
    const dlg=$('dialog');
    dlg.dataset.lock='1';
    dlg.querySelector('[data-a="close"]').disabled=true;
    const guard=e=>e.preventDefault();
    dlg.addEventListener('cancel',guard);
    dlg.querySelector('[data-a="cancelSetup"]').focus();
    return {
      unlock(){delete dlg.dataset.lock;dlg.removeEventListener('cancel',guard);},
      update(p){
        const title=$('toolHeadline');
        if(!title||dlg.querySelector('[data-a="cancelSetup"]')?.disabled)return;
        const bar=$('toolProgress'),fraction=$('toolFraction'),tip=$('toolTip');
        title.textContent=p.title;
        fraction.textContent='';
        if(p.total>0){
          bar.max=p.total;bar.value=p.done;
          if(p.total>1)fraction.textContent=bytes(p.done)+' / '+bytes(p.total);
        }else bar.removeAttribute('value');
        const target=dlg.querySelector('[data-component="'+p.item+'"]');
        if(target){
          target.classList.toggle('warn',p.phase!=='ok');
          target.querySelector('small').textContent=p.phase==='ok'?'已就绪':p.phase==='login'?'等待登录':p.phase==='manager'?'等待下载':'进行中';
          if(p.phase==='ok')target.querySelector('svg').outerHTML=I('done');
        }
        if(p.phase==='login')tip.textContent='请在已打开的浏览器中登录 Garmin。仅在 sso.garmin.com 输入账号信息。登录成功后回到这里，助手会继续下载 '+dev.name+' 机型包。';
        else if(p.phase==='manager')tip.textContent='请在官方 SDK Manager 登录，打开 Devices，选择 '+dev.name+'（'+dev.id+'）下载。完成后这里会自动复检。取消等待不会关闭官方管理器。';
        else if(p.item==='profile'&&mode==='auto')tip.textContent='助手只为当前型号下载机型包，结束后会清理本次临时登录文件。';
        else if(p.item==='verify')tip.textContent='正在确认工具可用。写入手表前会单独征求你的确认。';
      }
    };
  }
  K.watchPanel=function(native,device,variant,desktop){
    let ticket=0,busy=false,plan=null;
    const mode=()=>$('toolMode')?.value||'auto';
    function refreshForm(){
      if(!plan||!$('toolSize'))return;
      const s=plan.state,auto=mode()==='auto',pkg=s[mode()];
      const needHelper=!s.profile&&auto;
      if(!s.profile){
        $('helperConsent').closest('.toolAgreement').hidden=!needHelper;
        if(!needHelper)$('helperConsent').checked=false;
        $('toolMethodText').textContent=(pkg.sizes.profile?bytes(pkg.sizes.profile)+' · ':'')+(auto?
          '请在浏览器登录 Garmin。第三方助手会下载机型包，结束后清理临时登录文件。':
          '请在官方管理器登录，在 Devices 中下载 '+plan.dev.name+'（'+plan.dev.id+'），完成后自动复检。');
      }
      const short=s.free>=0&&s.free<pkg.space;
      $('toolSize').textContent=(pkg.bytes?'下载约 '+bytes(pkg.bytes)+(s.profile?'':'，另加机型包'):'仅下载机型包')+' · 预留 '+Math.ceil(pkg.space/1048576)+' MB';
      $('toolSpace').hidden=!short;
      if(short)$('toolSpace').textContent='可用空间仅剩 '+bytes(s.free)+'，请更换工具目录后再试。';
      const btn=document.querySelector('[data-a="setupStart"]');
      btn.disabled=short||!!($('toolConsent')&&!$('toolConsent').checked)||needHelper&&!$('helperConsent').checked;
      btn.title=short?'请更换工具目录':btn.disabled?'请先阅读并勾选上面的确认项':'只安装缺失的工具';
      const jump=$('toolNext');
      jump.hidden=!btn.disabled;
      jump.textContent=short?'查看空间要求':'查看待确认项';
      jump.onclick=()=>{
        const target=short?document.querySelector('.toolDestination button'):document.querySelector('.toolAgreement:not([hidden]) input:not(:checked)');
        target?.scrollIntoView({block:'center'});target?.focus({preventScroll:true});
      };
      btn.innerHTML=I('download')+(!s.profile&&!auto?'准备并打开管理器':plan.retry?'重试安装':'下载并安装');
    }
    async function show(feedback='',error=false,preferred='auto'){
      if(busy||$('dialog').dataset.lock)return;
      const count=++ticket,dev=device();
      plan=null;
      modal('安装到手表','<div id="scanning" class="notice" role="status">正在检查 USB 连接、Java、SDK 与 '+E(dev.name)+' 机型包…</div>');
      const scan=$('scanning');
      let s;
      try{
        if(!desktop)throw Error('请在 Windows 桌面版中准备工具。');
        s=await native('status',{deviceId:dev.id});
      }catch(e){
        if(count===ticket&&scan===$('scanning')&&$('dialog').open)modal('环境检测未完成','<div class="notice warn">'+E(e.message)+'</div>'+
          options(dev,false),B('bundle','导出工程','plain')+B('refreshWatch','重新检测','primary'));
        return;
      }
      if(count!==ticket||scan!==$('scanning')||!$('dialog').open||device().id!==dev.id)return;
      const ready=s.sdk&&s.profile&&s.java,guess=s.suggested&&s.suggested!==dev.id;
      const heading='<div class="row"><b>'+E(dev.name)+' · 方案 '+variant()+'</b>'+B('refreshWatch',I('refresh')+'重新检测','subtle')+'</div>';
      const note=feedback?'<div id="toolResult" role="status" class="notice '+(error?'warn':'good')+'">'+E(feedback)+'</div>':'';
      const summary=ready?'':'<div class="toolIntro">还需准备 '+s.missing.length+' 项。确认后只安装缺少的组件，不改系统环境变量。</div>';
      const reference=s.reference?'<p class="toolNote">当前是测试机型资料，建议在 SDK Manager 的 Devices 页面更新官方机型包。</p>':'';
      const usb=usbGuide(s,dev);
      const footer=B('bundle','导出工程','plain')+'<div class="spacer"></div>'+(ready?
        B('simulate','启动模拟器','plain','',s.simulator?'':'disabled title="需要完整机型包和模拟器"')+
        B('compile','生成 PRG','outline')+B('install',I('watch')+'新增到手表','orange','',s.usb?'':'disabled title="请连接匹配的 USB 手表并重新检测"'):
        B('setupJump','查看待确认项','subtle','','id="toolNext" hidden')+B('setupStart','下载并安装','orange','','disabled'));
      modal('安装到手表','<div class="toolPanel">'+heading+note+(guess?usb:'')+summary+components(s,dev)+
        (ready?'':downloadForm(s))+reference+(!guess?usb:'')+options(dev,ready)+'</div>',footer,600);
      plan={dev,state:s,retry:error};
      if(!ready){
        if($('toolMode'))$('toolMode').value=preferred;
        document.querySelector('.toolPanel').addEventListener('change',refreshForm);
        refreshForm();
      }
    }
    async function prepare(){
      const btn=document.querySelector('#modal [data-a="setupStart"]');
      if(!plan||busy||!btn||btn.disabled||!$('dialog').open||device().id!==plan.dev.id)return;
      const {state:s,dev}=plan;
      const request={deviceId:dev.id,missing:s.missing,mode:mode(),agreed:!!$('toolConsent')?.checked,allowHelper:!!$('helperConsent')?.checked};
      busy=true;plan=null;
      const screen=progressScreen(dev,request.mode,s.missing);
      let feedback='编译环境已就绪。可以生成 PRG，或连接匹配的手表后新增表盘。',error=false;
      try{await native('setup',request,screen.update);}
      catch(e){
        error=true;
        feedback=e.message||'准备未完成，请检查网络后重试。';
      }finally{busy=false;screen.unlock();}
      if($('dialog').open)await show(feedback,error,request.mode);
    }
    async function cancel(btn){
      if(!busy||btn.disabled)return;
      btn.disabled=true;btn.textContent='正在取消…';
      try{await native('cancelSetup');}
      catch(e){if(btn.isConnected){btn.disabled=false;btn.textContent='取消准备';throw e;}}
    }
    async function select(kind){
      if(busy)return;
      const id=device().id,chosen=mode();
      if(await native('selectTool',{kind,deviceId:id})&&$('dialog').open&&id===device().id)await show('',false,chosen);
    }
    return {show,prepare,cancel,select};
  };
})(window.K);
