'use strict';
(function(K){
  const {$,btn:B,esc:E,icon:I,modal,close,toast}=K;
  function releaseText(notes){
    const lines=(notes||'').split(/\r?\n/),features=[];
    for(const line of lines){
      const cells=line.split('|').map(s=>s.trim()).filter(Boolean);
      if(line.startsWith('|')&&cells.length===2&&cells[0]!=='功能'&&!/^:?-+:?$/.test(cells[0]))
        features.push('• '+cells.join('　'));
    }
    return (features.length?features.join('\n'):(notes||'').trim())||'请在 GitHub 发布页查阅详细改动。';
  }
  function updatePanel(native,save){
    let current='1.6.0',result=null,error='',checking=null,busy=false;
    function get(key){try{return localStorage.getItem('keye.update.'+key);}catch{return null;}}
    function set(key,val){try{localStorage.setItem('keye.update.'+key,String(val));}catch{}}
    const enabled=()=>get('auto')!=='no';
    const notify=()=>{
      const show=!!result?.newer&&get('skip')!==result.version;
      $('updateBell').classList.toggle('available',show);
      $('updateBell').title=show?'可升级到 '+result.version:'软件更新';
    };
    async function check(silent=false){
      if(busy||checking)return checking;
      error='';
      const previous=result;
      checking=native('updateCheck').then(r=>{
        result=r;current=r.current;set('last',Date.now());notify();
        if(silent&&r.newer&&get('skip')!==r.version&&!$('dialog').open)toast('刻野 '+r.version+' 已发布，点右上角更新图标查看。',6500);
      }).catch(e=>{error=e.message;result=previous;}).finally(()=>{
        checking=null;if($('updateScreen')&&$('dialog').open)show();
      });
      if(!silent)show();
      return checking;
    }
    function show(){
      const last=Number(get('last')),skipped=result?.newer&&get('skip')===result.version;
      const latest=result?.newer&&!checking&&!error;
      const state=checking?'正在检查 GitHub 正式版…':error||(!result?'检查是否有新版本':result.newer?'可升级到 '+result.version+(skipped?' · 已跳过提醒':''):'当前已是最新正式版');
      modal('软件更新','<div id="updateScreen"><div class="reportTop">'+I('refresh')+'<div><b>刻野 · 表盘工坊 '+E(current)+'</b><p id="updateStatus" role="status">'+E(state)+'</p></div></div>'+
        (latest?'<div class="updateOffer"><b>Windows x64 · KeyeStudio.exe · '+(result.size/1048576).toFixed(1)+' MB</b>'+
          '<p class="releaseSummary">'+E(releaseText(result.notes))+'</p><details><summary>核对 SHA-256</summary><code>'+E(result.hash)+'</code></details>'+
          '<p>确认后会保存当前草稿，下载并校验新版，备份原程序，再重启。只替换当前 EXE，不改作品库、编译工具或手表。建议先关闭其他刻野窗口。</p></div>':'')+
        '<label class="autoUpdate"><input id="autoUpdate" type="checkbox" '+(enabled()?'checked':'')+'>启动后自动检查更新</label>'+
        '<p class="mini">开启后每 24 小时最多自动检查一次。只访问本项目的 GitHub 发行信息，下载和安装前需你确认。'+
        (last?'上次成功检查于 '+E(new Date(last).toLocaleString('zh-CN'))+'。':'')+'</p></div>',
        B('updateLink','发布页 '+I('external'),'subtle')+(error?B('network','网络诊断','subtle'):'')+'<span class="spacer"></span>'+
        (latest&&!skipped?B('updateSkip','跳过此版','plain'):'')+
        B('updateCheck',checking?'检查中…':'检查更新',latest?'outline':'primary','',checking?'disabled':'')+
        (latest?B('updateInstall','确认更新并重启','orange'):''),620);
      $('autoUpdate').onchange=e=>{set('auto',e.target.checked?'yes':'no');};
    }
    async function start(){
      try{
        const boot=await native('clientReady');
        current=boot.version;
        if(!boot.automatic)return;
        function schedule(){
          if(!enabled()||busy||checking)return;
          const now=Date.now(),last=Number(get('attempt'))||0;
          if(now>=last&&now-last<86400000)return;
          set('attempt',now);check(true);
        }
        setTimeout(schedule,3200);setInterval(schedule,3600000);
      }catch{}
    }
    async function install(){
      if(busy||checking||!result?.newer||error)return;
      busy=true;
      const dialog=$('dialog'),guard=e=>e.preventDefault();
      try{
        modal('正在更新到 '+result.version,
          '<div class="toolMeter"><b id="updateProgress">正在保存本机草稿…</b><progress aria-label="更新进度" id="updateBar"></progress><p id="updateBytes"></p></div>'+
          '<p>校验通过后自动重启。原程序会以 .bak 文件保存在同一目录。</p>',B('updateCancel','取消下载','outline'),520);
        dialog.dataset.lock='1';dialog.addEventListener('cancel',guard);
        document.querySelector('#modal [data-a=close]').disabled=true;
        if(!await save())throw Error('无法保存本机草稿，请先另存 .keye 文件后重试。');
        const resultOk=await native('updateInstall',{version:result.version,hash:result.hash,confirmed:true},p=>{
          if(!$('updateProgress'))return;
          $('updateProgress').textContent=p.title;
          if(p.total){$('updateBar').max=p.total;$('updateBar').value=p.done;$('updateBytes').textContent=(p.done/1048576).toFixed(1)+' / '+(p.total/1048576).toFixed(1)+' MB';}
          else{$('updateBar').removeAttribute('value');$('updateBytes').textContent='';}
        });
        if(resultOk){$('updateProgress').textContent='正在重启刻野…';return;}
        throw Error('未能完成更新，原版本仍可使用。');
      }catch(e){
        busy=false;delete dialog.dataset.lock;dialog.removeEventListener('cancel',guard);
        show();toast(e.message,5500);
      }
    }
    async function action(a,v,el){
      if(a==='updateCancel'){
        el.disabled=true;el.textContent='正在取消…';await native('cancelSetup');return;
      }
      if(busy)return;
      if(a==='updates')show();
      if(a==='updateCheck')await check();
      if(a==='updateSkip'&&result?.newer){set('skip',result.version);notify();close();toast('已跳过本次更新提醒，仍可手动升级。');}
      if(a==='updateLink')await native(a);
      if(a==='updateInstall')await install();
    }
    return {start,action};
  }
  K.updatePanel=updatePanel;
})(window.K);
