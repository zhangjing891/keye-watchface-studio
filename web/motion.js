'use strict';
(function(K){
  // The watch and the preview use the same minute angle, radii and theme colours.
  const modes=[
    ['off','静态表圈','保留原始画面，没有额外绘制。'],
    ['comet','流星分针','一颗流星沿表缘走过 60 个分钟位置，整点归零。'],
    ['solar','昼夜双星','太阳正午到达顶部，月亮在对侧。按本地 24 小时运行。'],
    ['tide','潮汐光带','三组明暗浪花沿表缘移动，每小时循环。'],
    ['duet','步数与电量','从顶部向右点亮步数目标，向左显示剩余电量。每格 5%。']
  ];
  const motionName=f=>(modes.find(row=>row[0]===f.motion)||modes[0])[1];
  function motionFor(prompt,base='off'){
    if(/静态表圈|关闭动态|不要动态/.test(prompt))return 'off';
    if(/昼夜双星|日月轮转|动态昼夜/.test(prompt))return 'solar';
    if(/潮汐光带|动态波浪/.test(prompt))return 'tide';
    if(/步数与电量表圈|双进度表圈/.test(prompt))return 'duet';
    if(/流星分针|流星表圈|动态表盘/.test(prompt))return 'comet';
    return base||'off';
  }
  function spec(f,g){
    const size=x=>Math.max(1,g.px(x));
    return {r:g.px(.478),cx:g.px(.5),a:size(.005),b:size(.009),big:size(.015),
      head:f.text,lit:f.accent,dim:K.mix(f.ink,f.accent,.5),second:f.secondary||'#60cfff',dull:K.mix(f.ink,f.text,.32)};
  }
  function drawMotion(c,f,g,clock){
    const {r,cx,a,b,big,head,lit,dim,second,dull}=spec(f,g),disc=K.tools(c).disc;
    const point=(minutes,radius,color,offset=0)=>{
      const angle=minutes*Math.PI/30;
      disc(Math.round(cx+Math.sin(angle)*r)+offset,Math.round(cx-Math.cos(angle)*r),radius,color);
    };
    if(f.motion==='comet'){
      for(let i=7;i>0;i--)point(clock.m-i,i>3?a:b,i>3?dim:lit);
      point(clock.m,big,head);point(clock.m,b,lit);
    }else if(f.motion==='solar'){
      const sun=(clock.h*60+clock.m)/24+30;
      for(let i=0;i<24;i++)point(2.5*i,a,i<=5||i>=19?'#ffb64f':'#88bbee');
      point(sun,big,'#ffb64f');point(sun,a,'#fff4d2');
      point(sun+30,big,'#cbe6ff');point(sun+30,b,f.ink,a);
    }else if(f.motion==='tide'){
      for(let i=0;i<60;i++){
        const phase=(i+60-clock.m)%20;
        point(i,phase<3?big:phase<8?b:a,phase<3?head:phase<8?lit:dim);
      }
    }else if(f.motion==='duet'){
      const step=clock.stepPct??64,battery=clock.battery??84;
      for(let i=1;i<=20;i++){
        point(i*1.43,b,i*5<=step?lit:dull);point(-i*1.43,b,i*5<=battery?second:dull);
      }
    }
  }
  function motionCode(f,g,col){
    const {r,cx,a,b,big,head,lit,dim,second,dull}=spec(f,g);
    const methods=['','    private function rimDot(dc, minute, radius, tint, shift) {',
      '        var theta = minute * 0.104719755;',
      '        var rx = '+cx+' + Math.round(Math.sin(theta) * '+r+').toNumber();',
      '        var ry = '+cx+' - Math.round(Math.cos(theta) * '+r+').toNumber();',
      '        dc.setColor(tint, Graphics.COLOR_TRANSPARENT);',
      '        dc.fillCircle(rx + shift, ry, radius);','    }'];
    const paint=[],add=(...lines)=>paint.push(...lines.map(s=>'        '+s));
    const dot=(at,size,color,x=0)=>'rimDot(dc, '+[at,size,color,x].join(', ')+');';
    if(f.motion==='comet'){
      add('for (var tail = 7; tail > 0; tail -= 1) {',
        '    '+dot('now.min - tail','tail > 3 ? '+a+' : '+b,'tail > 3 ? '+col(dim)+' : '+col(lit)),'}',
        dot('now.min',big,col(head)),dot('now.min',b,col(lit)));
    }else if(f.motion==='solar'){
      add('var noon = (now.hour * 60 + now.min) / 24.0 + 30;',
        'for (var tick = 0; tick < 24; tick += 1) {',
        '    '+dot('2.5 * tick',a,'(tick <= 5 || tick >= 19) ? '+col('#ffb64f')+' : '+col('#88bbee')),'}',
        dot('noon',big,col('#ffb64f')),dot('noon',a,col('#fff4d2')),
        dot('noon + 30',big,col('#cbe6ff')),dot('noon + 30',b,col(f.ink),a));
    }else if(f.motion==='tide'){
      add('for (var tide = 0; tide < 60; tide += 1) {','    var wave = (tide + 60 - now.min) % 20;',
        '    '+dot('tide','wave < 3 ? '+big+' : (wave < 8 ? '+b+' : '+a+')',
          'wave < 3 ? '+col(head)+' : (wave < 8 ? '+col(lit)+' : '+col(dim)+')'),'}');
    }else if(f.motion==='duet'){
      add('for (var bead = 1; bead <= 20; bead += 1) {',
        '    '+dot('bead * 1.43',b,'(progress != null && bead * 5 <= progress) ? '+col(lit)+' : '+col(dull)),
        '    '+dot('bead * -1.43',b,'bead * 5 <= battery ? '+col(second)+' : '+col(dull)),'}');
    }
    return {methods,paint};
  }
  function motionEditor(face,ref,device,which,apply){
    const {$,btn:B,modal,close,esc:E}=K;
    const f=K.copy(face);
    let t=10*60+8,playing=false,timer;
    modal('动态表盘 · 方案 '+which,
      '<div class="motionGrid"><div class="motionPreview"><canvas id="motionDial"></canvas><b id="motionTime"></b>'+
      '<input id="motionScrub" aria-label="预览时间" type="range" min="0" max="1439" value="'+t+'">'+
      '<button class="outline" id="playMotion"></button></div><div id="effects">'+modes.map(([id,name,desc])=>
        '<button data-mode="'+id+'"><b>'+name+'</b><small>'+E(desc)+'</small></button>').join('')+'</div></div>'+
      '<p class="mini">快进仅用于演示。手表按系统分钟刷新，不启用秒级动画。'+(device.type==='AMOLED'?'息屏时关闭动态效果。':'')+'PNG 保存当前画面，.keye 和手表工程会保留动态设置。</p>',
      B('close','取消')+'<button class="primary" id="useMotion">应用到方案 '+which+'</button>',760);
    const canvas=$('motionDial'),play=$('playMotion'),scrub=$('motionScrub');
    function draw(){
      const h=Math.floor(t/60),m=t%60,stepPct=Math.floor(100*t/1439),battery=100-Math.floor(65*t/1439);
      const sample=f.motion==='duet';
      K.paint(canvas,f,{d:device,w:540,ref,clock:{...K.demo,h,m,...(sample?{stepPct,battery}:{})}});
      $('motionTime').textContent=sample?'表圈演示 · 步数 '+stepPct+'% · 电量 '+battery+'%':[h,m].map(n=>String(n).padStart(2,'0')).join(':')+'  ·  '+motionName(f);
      scrub.value=t;
    }
    function setPlay(on){
      playing=on;clearInterval(timer);
      play.textContent=on?'暂停快进':'快进预览';
      if(on)timer=setInterval(()=>{
        if(!canvas.isConnected||!$('dialog').open){clearInterval(timer);return;}
        if(document.hidden)return;
        t=(t+(['solar','duet'].includes(f.motion)?24:1))%1440;draw();
      },165);
    }
    function select(id){
      f.motion=id;
      for(const btn of $('effects').children)btn.setAttribute('aria-pressed',btn.dataset.mode===id);
      play.disabled=id==='off';setPlay(id!=='off'&&!matchMedia('(prefers-reduced-motion: reduce)').matches);draw();
    }
    $('effects').onclick=e=>{const btn=e.target.closest('[data-mode]');if(btn)select(btn.dataset.mode);};
    play.onclick=()=>setPlay(!playing);
    scrub.oninput=()=>{setPlay(false);t=Number(scrub.value);draw();};
    $('useMotion').onclick=()=>{setPlay(false);close();apply(f.motion);};
    select(f.motion||'off');
  }
  Object.assign(K,{motionEditor,motionFor,motionCode,drawMotion,motionName});
})(window.K);
