'use strict';
// All user edits and AI suggestions go through the same bounded, serializable model.
(function (K) {
  const themes = [
    { id:'summit', name:'日照金山', short:'山岳', desc:'层峦 · 落日', ink:'#100f12', accent:'#ff7c36', font:'anton', art:0, layout:'ridge' },
    { id:'ocean', name:'月下潮汐', short:'海浪', desc:'月升 · 海面', ink:'#03101f', accent:'#65cfff', font:'barlow', art:1, layout:'ridge' },
    { id:'forest', name:'林间晨雾', short:'森林', desc:'杉林 · 薄雾', ink:'#041d1a', accent:'#8cdeaf', font:'bebas', art:2, layout:'ridge' },
    { id:'orbit', name:'星际漫游', short:'星轨', desc:'行星 · 星尘', ink:'#100e20', accent:'#c0a2ff', font:'orbit', art:3, layout:'ridge' },
    { id:'pace', name:'竞速仪表', short:'运动', desc:'刻度 · 速度', ink:'#0c100c', accent:'#d6f442', font:'raj', art:4, layout:'split' },
    { id:'pure', name:'极简刻度', short:'极简', desc:'留白 · 几何', ink:'#101112', accent:'#e6dfc6', font:'grotesk', art:5, layout:'plain' }
  ];
  const fonts = [
    ['anton','Anton','力量黑体',400],['barlow','Barlow','紧凑粗体',700],
    ['bebas','Bebas','窄体数字',400],['orbit','Orbitron','未来科技',800],
    ['raj','Rajdhani','方角黑体',700],['grotesk','Space','几何圆体',650],['mono','DMMono','等宽数字',500]
  ];
  const palettes = ['#ff7936','#ffca4c','#d3f54a','#6ed7a9','#5bc9ff','#b99af6','#ff808f','#f1f0e9'];
  const metrics = {
    steps:['步数','foot','6482','步'], hr:['心率','heart','72','次/分'], battery:['电量','battery','84%','%'],
    kcal:['热量','fire','1560','千卡'], km:['距离','route','4.76','千米'], floors:['楼层','stairs','12','层'],
    active:['活动时间','activity','38','强度分钟'], goal:['步数进度','target','65%','%'], none:['不显示','minus','','']
  };
  const sets = [
    ['日常',['steps','hr','battery']],['运动',['km','hr','kcal']],['徒步',['steps','floors','km']],['清爽',['none','battery','none']]
  ];
  const layouts = [['ridge','横排'],['split','上下'],['plain','居中']];
  const parts = [['art','背景','image'],['color','配色','palette'],['type','时间','type'],['data','数据','activity']];
  const devices = window.KeyeDevices;
  const copy = obj => JSON.parse(JSON.stringify(obj));
  const oneOf = (v,opts,fallback)=>opts.includes(v)?v:fallback;
  const finite = (n,min,max,d)=> Number.isFinite(n)? Math.max(min,Math.min(max,Math.round(n))) : d;
  const hex = (s,d)=>typeof s==='string' && /^#[0-9a-f]{6}$/i.test(s)?s.toLowerCase():d;
  const theme = id=>themes.find(t=>t.id===id)||themes[0];
  const device = id=>devices.find(d=>d.id===id)||devices[0];
  const uuid = ()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  function rng(seed) {
    let n=seed|0;
    return function(){
      n=n+0x6D2B79F5|0;
      let t=Math.imul(n^n>>>15,1|n);
      t=t+Math.imul(t^t>>>7,61|t)^t;
      return((t^t>>>14)>>>0)/4294967296;
    };
  }
  function face(id,seed) {
    const t=theme(id);
    return {theme:t.id,seed,accent:t.accent,ink:t.ink,text:'#fffaf1',font:t.font,size:100,layout:t.layout,
      data:['steps','hr','battery'],date:true,bar:'steps',hour12:false,dual:false,shift:0,
      photo:false,photoX:50,photoY:50,zoom:100,shade:35,label:'',dateStyle:'en',dataSize:100,motion:'off'};
  }
  function project() {
    return {version:1,id:uuid(),title:'我的表盘',device:devices[0].id,active:0,ref:'',photos:['',''],measurements:[null,null],faces:[face('summit',720),face('ocean',128)]};
  }
  function normalizeFace(v) {
    if(!v||typeof v!=='object'||Array.isArray(v)) throw Error('表盘参数不完整');
    const def=face(v.theme,720);
    const f={...def};
    f.seed=finite(v.seed,0,2147483647,720);
    for(const prop of ['accent','ink','text']) f[prop]=hex(v[prop],def[prop]);
    f.font=oneOf(v.font,fonts.map(t=>t[0]),def.font);
    f.layout=oneOf(v.layout,layouts.map(t=>t[0]),def.layout);
    f.size=finite(v.size,75,112,100);f.shift=finite(v.shift,-6,6,0);
    f.dateStyle=oneOf(v.dateStyle,['en','zh','md','dm'],'en');
    f.dataSize=finite(v.dataSize,90,125,100);
    f.photoX=finite(v.photoX,0,100,50);f.zoom=finite(v.zoom,100,250,100);
    f.photoY=finite(v.photoY,0,100,50);f.shade=finite(v.shade,0,90,35);
    f.bar=oneOf(v.bar,['steps','battery','none'],def.bar);
    f.motion=oneOf(v.motion,['off','comet','solar','tide','duet'],'off');
    for(const prop of ['date','hour12','dual','photo']) f[prop]=typeof v[prop]==='boolean'?v[prop]:def[prop];
    if(Array.isArray(v.data)) f.data=def.data.map((a,i)=>oneOf(v.data[i],Object.keys(metrics),a));
    if(typeof v.label==='string') f.label=Array.from(v.label.trim().replace(/[\x00-\x1f]/g,'')).slice(0,10).join('');
    return K.normalizePanel?K.normalizePanel(f,v):f;
  }
  function jpeg(s){
    return typeof s==='string'&&s.length<=2400000&&/^data:image\/jpeg;base64,[0-9A-Za-z+/=]+$/.test(s)?s:'';
  }
  function photoFor(p,i=p.active) { return p.faces[i].photo?(p.photos?.[i]||p.ref):''; }
  function measurement(m) {
    if(!m||![m.start,m.end,m.hours].every(Number.isFinite)||m.start>100||m.end<0||m.start<m.end||m.hours<1||m.hours>720)return null;
    if(!Number.isInteger(m.start)||!Number.isInteger(m.end))return null;
    return {start:m.start,end:m.end,hours:Math.round(m.hours*10)/10};
  }
  function dailyUse(m) {return (24*(m.start-m.end)/m.hours).toFixed(1);}
  function fromFile(v) {
    if(!v||v.version!==1||!Array.isArray(v.faces)||v.faces.length!==2) throw Error('请打开由刻野保存的 .keye 设计文件');
    if(device(v.device).id!==v.device) throw Error('这份设计使用了当前版本未支持的机型');
    const out=project();
    out.active=v.active===1?1:0; out.faces=v.faces.map(normalizeFace);
    out.device=v.device;
    out.title=typeof v.title==='string'&&v.title.trim()?v.title.trim().slice(0,32):'我的表盘';
    if(typeof v.id==='string'&&/^[0-9a-f]{32}$/.test(v.id))out.id=v.id;
    out.ref=jpeg(v.ref);
    for(let i=0;i<2;i++){
      out.photos[i]=out.faces[i].photo?jpeg(v.photos?.[i]):'';
      if(out.photos[i]===out.ref)out.photos[i]='';
      if(!photoFor(out,i))out.faces[i].photo=false;
      out.measurements[i]=measurement(v.measurements?.[i]);
    }
    return out;
  }
  function applyTheme(current,id,seed) {
    const nu=face(id,seed);
    for(const key of ['date','dateStyle','hour12','data','dataSize','bar','label'])nu[key]=copy(current[key]);
    nu.motion=current.motion||'off';
    return nu;
  }
  function subset(old,nu,selected) {
    const out=copy(old);
    const keys={art:['theme','seed','photo','photoX','photoY','zoom','shade'],color:['accent','ink','text','dual'],
      type:['font','size','layout','shift','hour12'],data:['data','date','dateStyle','dataSize','bar','label']};
    for(const key of selected)for(const field of (keys[key]||[]))out[field]=copy(nu[field]);
    if(K.panel?.(old)){
      if(selected.includes('data')&&K.flexible(old)&&K.flexible(nu)){
        out.arrange=nu.arrange;K.setOrbit(out,nu.orbit);
        if(nu.flipX)out.flipX=true;else delete out.flipX;
        if(nu.place)out.place=copy(nu.place);else delete out.place;
      }
      if(selected.includes('art')&&K.flexible(old)&&K.flexible(nu))out.panel=nu.panel;
      for(const [part,list] of Object.entries({data:['fields','zone','rings','cn'],color:['secondary']})){
        if(selected.includes(part))for(const k of list)if(nu[k]!==undefined)out[k]=copy(nu[k]);
      }
    }
    return normalizeFace(out);
  }
  function parsePrompt(prompt) {
    const p=prompt.toLowerCase();
    const lookup=items=>items.find(([regex])=>regex.test(p))?.[1];
    const id=lookup([[/林|杉|树|雾|forest/,'forest'],[/海|浪|潮|月下|ocean/,'ocean'],[/山|日落|雪峰|日出|夕阳|sun|mountain/,'summit'],
      [/星|行星|太空|宇宙|银河|space/,'orbit'],[/竞|运动|仪表|速度|赛车|跑步|sport/,'pace'],[/黑白|简|极净|minimal/,'pure']]);
    const accent=p.match(/#[a-f0-9]{6}\b/i)?.[0]||lookup([[/橙|橘|orange/,'#ff7936'],[/黄|金/,'#ffcc43'],[/荧光|青柠/,'#d3f54a'],[/绿|翡翠/,'#62e4a8'],[/蓝|冰/,'#60caff'],[/紫/,'#b79bff'],[/红/,'#ff5650'],[/粉/,'#ff94b1'],[/白/,'#f5f5ee']]);
    const font=fonts.find(t=>p.includes(t[1].toLowerCase()))?.[0]||lookup([[/科技|科幻/,'orbit'],[/窄|瘦/,'bebas'],[/等宽/,'mono'],[/方角|方形|方体/,'raj'],[/圆/,'grotesk'],[/粗|力量/,'anton']]);
    const layout=lookup([[/上下|竖排|叠/,'split'],[/居中/,'plain'],[/横/,'ridge']]);
    const terms={goal:'步数进度|步数目标|达标率',steps:'步数(?!目标|进度)|步伐|steps',hr:'心率|脉搏|heart rate',battery:'电量|电池|battery',kcal:'热量|卡路里|大卡|千卡',km:'距离|公里|里程',floors:'楼层|爬楼',active:'活动时间|活动分钟|强度分钟'};
    const data=[],hide=[];
    for(const [id,term] of Object.entries(terms)){
      const m=new RegExp(term,'i').exec(p);
      if(m){
        const left=p.substring(0,m.index).replace(/(?:心率|脉搏|步数|电量|电池|距离|公里|楼层|爬楼|热量|卡路里|活动时间|强度分钟|步数进度)(?:和|与|、|以及|及|跟|还有|或)\s*$/,'');
        if(/(?:不要|不显示|去掉|移除|关闭|隐藏|不想要|不看|无|不需要)(?:显示|的)?\s*$/.test(left))hide.push(id);
        else if(!((id==='goal'||id==='battery')&&p.slice(m.index+m[0].length).startsWith('进度条')))data.push([id,m.index]);
      }
    }
    const only=/只显示|只要|仅显示|只留|只看|仅保留|只保留/.test(p);
    const timeOnly=only&&!data.length&&/时间|时钟|时分|数字/.test(p);
    const noMetrics=timeOnly||only&&!data.length&&/日期/.test(p)||/不要数据|隐藏数据|去掉数据|不显示数据/.test(p);
    let date=/隐藏日期|不显示日期|不要日期|去掉日期|隐藏星期和日期/.test(p)?false:(/日期|星期|周几/.test(p)?true:undefined);
    if(noMetrics&&only&&date===undefined)date=false;
    return {id,accent,font,layout,hide,noMetrics,timeOnly,only,date,data:data.sort((a,b)=>a[1]-b[1]).map(a=>a[0]),
      size:/大字|放大|加大|大号|超大/.test(p)?112:/小字|缩小|小号/.test(p)?84:null};
  }
  function generate(old,prompt,opts={}) {
    const {seed=crypto.getRandomValues(new Uint32Array(1))[0]>>>1,exclude='',forceTheme='',palette=[],parts:chosen}=opts;
    const r=rng(seed), pick=a=>a[Math.floor(a.length*r())], p=parsePrompt(prompt);
    const advanced=K.panel?.(old);
    if(K.wantsStudio?.(old,prompt,opts))return K.studioGenerate(old,prompt,{...opts,seed});
    if(K.panelGenerate&&((chosen&&advanced)||(!chosen&&!p.timeOnly&&(K.findPanel(prompt)||opts.advanced||advanced&&!p.id&&!opts.classic)))){
      return K.panelGenerate(old,prompt,{...opts,seed});
    }
    const id=p.id||forceTheme||pick(themes.filter(t=>t.id!==exclude&&t.id!==old.theme)).id;
    const f=applyTheme(old,id,seed);
    if(chosen&&chosen.includes('art')&&!p.id) {
      f.theme=old.theme;f.photo=old.photo;f.photoX=Math.floor(r()*100);f.photoY=Math.floor(r()*100);
      f.shade=old.shade;f.zoom=old.photo?110+Math.floor(r()*60):old.zoom;
    }
    f.accent=p.accent||palette[0]||(chosen?pick(palettes.filter(t=>t!==old.accent)):f.accent);
    f.ink=palette[1]||f.ink;
    if(chosen&&!chosen.includes('art')&&!p.id){
      f.layout=old.layout;f.ink=old.ink;f.text=old.text;f.size=old.size;f.shift=old.shift;f.dual=old.dual;
    }
    if(chosen||forceTheme||p.id){
      f.font=pick(fonts.filter(t=>t[0]!==old.font))[0];
      f.size=88+Math.floor(r()*21);
      f.dual=r()>.5;
    }
    if(p.accent&&/(?:色|橘|金|绿|蓝|紫|红|粉|白)(?:的)?(?:大字|文字|字体|数字|时间)|(?:时间|文字|数字)(?:改成|用|换成|要|变成|为)(?:橘|橙|金|绿|蓝|紫|红|粉|白)/.test(prompt)){f.text=p.accent;f.dual=false;}
    // A precise request to change one property should keep adjacent controls intact.
    if(chosen?.includes('type')&&(p.font||p.size||p.layout||/(?:12|24)\s*小时/.test(prompt))){
      for(const k of ['font','size','layout','shift','hour12'])f[k]=old[k];
    }
    if(p.font)f.font=p.font;
    if(p.layout)f.layout=p.layout;
    if(p.size)f.size=p.size;
    if(chosen?.includes('data')&&!p.data.length&&!p.hide.length&&p.date===undefined&&!/进度|数据|分钟|时间|星期/.test(prompt)) f.data=copy(pick(sets.filter(t=>t[1].join()!==old.data.join()))[1]);
    if(p.data.length) f.data=(p.only?p.data.concat(['none','none','none']):[...new Set(p.data.concat(f.data))].concat(['none','none'])).slice(0,3);
    if(p.noMetrics){f.data=['none','none','none'];f.bar='none';}
    if(p.timeOnly||/不要签名|移除签名|隐藏签名|去掉签名/.test(prompt))f.label='';
    if(p.timeOnly&&!p.layout&&!p.id&&!chosen){f.theme='pure';f.layout='plain';f.ink='#101112';}
    if(p.hide.length)f.data=f.data.map(x=>p.hide.includes(x)?'none':x);
    if(p.hide.includes(f.bar))f.bar='none';
    if(p.date!==undefined)f.date=p.date;
    if(/中文|汉字|星期[一二三四五六日天]|周几/.test(prompt))f.dateStyle='zh';
    else if(/英文/.test(prompt))f.dateStyle='en';
    if(/电量进度|电池进度/.test(prompt)){f.bar='battery';f.label='';}
    if(/步数进度条|步数目标条/.test(prompt)){f.bar='steps';f.label='';}
    if(/数据放大|大号数据|大数据字体/.test(prompt))f.dataSize=125;
    if(/12\s*小时/.test(prompt))f.hour12=true;
    if(/24\s*小时/.test(prompt))f.hour12=false;
    if(/双色/.test(prompt))f.dual=true;
    if(/(?:关闭|隐藏|不要|去掉|不显示|移除)(?:底部|电量|电池|步数)?进度/.test(prompt))f.bar='none';
    if(/省电/.test(prompt)){f.data=f.data.map(x=>x==='hr'?'none':x);f.bar='none';}
    return chosen?subset(old,f,chosen):normalizeFace(f);
  }
  function power(f,d) {
    const inst=K.panel?.(f);
    const a=new Set(inst?K.panelMetrics(f):f.data),isAmoled=d.type==='AMOLED';
    const lit=f.photo?27:inst?.flex?(K.luma(f.ink)>.55?33:inst.art?19:12):[25,19,21,18,14,8][theme(f.theme).art];
    const delta=[
      ['每分钟更新时间',10],['屏幕与背景',isAmoled?lit:(f.theme==='pure'&&!f.photo&&!inst?2:4)],
      ['活动数据与进度',Math.max(0,a.size-(a.has('none')?1:0)-(a.has('hr')?1:0))*3+(f.bar==='none'||f.label?0:2)],
      ['读取最近心率',a.has('hr')?9:0]
    ];
    if(inst){
      if(f.rings||f.panel==='chrono')delta.push(['更新仪表和进度环',3]);
      if(f.panel==='trek'||f.panel==='pulse')delta.push(['最近 24 个历史样本及曲线',6]);
      if(K.historyIds.some(k=>a.has(k)))delta.push(['传感器历史',4]);
      if(K.positionIds.some(k=>a.has(k)))delta.push(['日出日落计算',2]);
      if(K.weatherIds.some(k=>a.has(k)))delta.push(['读取天气缓存',2]);
    }
    if(f.motion&&f.motion!=='off')delta.push(['动态表圈 · 分钟刷新',f.motion==='duet'||f.motion==='tide'?4:2]);
    const score=delta.reduce((n,t)=>n+t[1],0);
    return {score,level:score<=33?'较低':score<=49?'适中':'较高',delta};
  }
  function clock(now=new Date()) {
    return {offset:-now.getTimezoneOffset(),h:now.getHours(),m:now.getMinutes(),week:['SUN','MON','TUE','WED','THU','FRI','SAT'][now.getDay()],month:now.getMonth()+1,day:now.getDate()};
  }
  const demo={offset:480,h:10,m:8,week:'THU',month:12,day:24};
  Object.assign(K,{themes,fonts,palettes,metrics,sets,layouts,parts,devices,device,theme,copy,face,project,fromFile,normalizeFace,applyTheme,subset,generate,promptOptions:parsePrompt,power,clock,demo,rng,hex,uuid,photoFor,measurement,dailyUse});
})(window.K=window.K||{});
