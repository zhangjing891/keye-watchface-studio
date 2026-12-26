'use strict';
// Instrument presets use one geometry for the preview, the exported bitmap and device draw calls.
(function(K){
  const panels=[
    {id:'expedition',name:'雪峰全览',theme:'summit',seed:720,accent:'#ff882e',secondary:'#69e8f6',ink:'#090f14',font:'anton',dual:false,
      fields:['alt','temp','pressure','steps','hr','battery','km','climb'],cn:true,
      note:'八个可换指标，上方看环境，下方看运动。左环是步数完成度，右环是手表电量。'},
    {id:'pulse',name:'心率矩阵',theme:'pace',seed:173,accent:'#cbf950',secondary:'#ff685a',ink:'#080f11',font:'raj',dual:true,
      fields:['steps','kcal','battery','body','stress','recovery'],cn:true,
      note:'中部显示最近 24 个心率样本与最新心率。从左到右由旧到新，采样间隔由手表决定。'},
    {id:'trek',name:'山径海拔',theme:'forest',seed:431,accent:'#55e0c0',secondary:'#ffc15e',ink:'#071b18',font:'barlow',dual:false,
      fields:['km','steps','climb','temp','hr','battery'],cn:true,
      note:'顶部绘制最近 24 个海拔样本，单位为米。爬升是手表按楼层统计的垂直距离。'},
    {id:'weather',name:'深蓝气象',theme:'ocean',seed:128,accent:'#60d0ff',secondary:'#ffbc53',ink:'#061326',font:'grotesk',dual:false,
      fields:['temp','humidity','wind','rain','high','steps','hr','battery'],cn:true,
      note:'月夜是装饰背景，气温、湿度等读取手表的天气缓存。可先用 Garmin Connect 同步。'},
    {id:'chrono',name:'机械三眼',theme:'pure',seed:334,accent:'#ffb55a',secondary:'#95d1e6',ink:'#111618',font:'bebas',dual:false,
      fields:['steps','hr','km','kcal','active'],cn:false,
      note:'左小盘显示步数进度，中间指针显示本地时分，右小盘显示剩余电量。下方五项可更换。'},
    {id:'flight',name:'双时夜航',theme:'orbit',seed:288,accent:'#ff6348',secondary:'#72ccff',ink:'#0c111d',font:'orbit',dual:false,
      fields:['notices','alarm','battery','steps','hr','km'],cn:true,
      note:'大字是手表本地时间。第二时区按 UTC 固定偏移显示 24 小时时间，不自动调整夏令时。'}
  ];
  const tag={
    steps:['步数','STEPS'],hr:['心率','BPM'],battery:['电量','BATT'],kcal:['热量','KCAL'],
    km:['公里','KM'],floors:['楼层','FLOOR'],active:['强度','MIN'],goal:['达标','GOAL']
  };
  // name, pictogram, illustrative value, unit, compact Chinese / English labels
  const readouts={
    ...Object.fromEntries(Object.entries(K.metrics).filter(([k])=>k!=='none').map(([k,v])=>[k,[...v,...tag[k]]])),
    alt:['海拔','mountain','2386','米','海拔','ALT M'],
    climb:['楼层爬升','rise','186','米','爬升','UP M'],
    temp:['气温','thermo','18','°C','气温','°C'],
    pressure:['气压','gauge','805','hPa','气压','HPA'],
    humidity:['湿度','water','63%','%','湿度','HUM'],
    wind:['风速','wind','3.6','米/秒','风速','M/S'],
    rain:['降水概率','rain','20%','%','降水','RAIN'],
    high:['日最高温','sun','23','°C','高温','HI °C'],
    low:['日最低温','thermo','11','°C','低温','LO °C'],
    body:['身体电量','bolt','76','分','体能','BODY'],
    stress:['压力','waves','28','分','压力','STRESS'],
    resp:['呼吸频率','lungs','16','次/分','呼吸','RESP'],
    recovery:['恢复时间','restore','9','小时','恢复','REC H'],
    notices:['通知数量','chat','3','条','通知','MSG'],
    alarm:['闹钟数量','alarm','2','个','闹钟','ALRM'],
    days:['系统剩余续航','battery','12.5','天','续航','DAYS'],
    solar:['太阳能强度','sun','45%','%','光照','SUN'],
    target:['步数目标','target','10000','步','目标','S GOAL'],
    remain:['剩余步数','foot','3518','步','还差','LEFT'],
    floorGoal:['楼层目标','stairs','20','层','楼标','F GOAL'],
    downFloors:['下楼层数','stairs','8','层','下楼','DOWN'],
    descent:['楼层下降','fall','24','米','下降','DN M'],
    moderate:['中等强度','activity','22','分钟','中强','MOD'],
    vigorous:['高强度','fire','8','分钟','高强','VIG'],
    week:['本周强度分钟','activity','116','分钟','本周','W MIN'],
    weekGoal:['周强度目标','target','150','分钟','周标','W GOAL'],
    weekPct:['周强度进度','target','77%','%','周进','W %'],
    oxygen:['血氧饱和度','oxygen','98%','%','血氧','SPO2'],
    feels:['体感温度','thermo','16','°C','体感','FEEL'],
    clouds:['云量','cloud','36%','%','云量','CLOUD'],
    visibility:['能见度','eye','15.0','千米','视距','VIS'],
    dew:['露点温度','water','10','°C','露点','DEW'],
    uv:['紫外线指数','sun','4.2','指数','紫外','UV'],
    bearing:['风向角度','compass','225','度','风向','DIR'],
    sunrise:['日出时间','sunup','06:42','当地时分','日出','RISE'],
    sunset:['日落时间','sundown','17:38','当地时分','日落','SET'],
    utc:['世界时 UTC','globe','02:08','时分','世时','UTC'],
    none:K.metrics.none
  };
  const groups=[
    ['日常活动',['steps','km','kcal','goal','target','remain','floors','climb','floorGoal','downFloors','descent']],
    ['运动健康',['hr','body','stress','resp','oxygen','recovery','active','moderate','vigorous','week','weekGoal','weekPct']],
    ['天气环境',['temp','feels','humidity','wind','rain','high','low','alt','pressure','uv','clouds','visibility','dew','bearing']],
    ['时间设备',['battery','days','solar','notices','alarm','sunrise','sunset','utc']]
  ];
  const weatherIds=['temp','pressure','humidity','wind','rain','high','low','feels','clouds','visibility','dew','uv','bearing','sunrise','sunset'];
  const historyIds=['alt','body','oxygen'],positionIds=['sunrise','sunset'];
  const panel=f=>panelById(f?.panel);
  const faceName=f=>panel(f)?.name||(f.photo?'自选照片':K.theme(f.theme).name);
  const fieldIds=f=>panel(f)?f.fields:f.data;
  const panelById=id=>panels.find(q=>q.id===id)||K.studios?.find(q=>q.id===id);
  function panelFace(id){
    const t=panelById(id)||panels[0],f=K.face(t.theme,t.seed);
    return Object.assign(f,t.flex?{arrange:'grid'}:{},{panel:t.id,fields:t.fields.slice(),accent:t.accent,ink:t.ink,font:t.font,dual:t.dual,
      dateStyle:'zh',bar:'none',text:t.text||'#fcfbf4',rings:!t.flex||!!t.rings,cn:t.cn,zone:0,secondary:t.secondary});
  }
  function normalizePanel(f,v){
    const t=panel(v);if(!t)return f;
    f.panel=t.id;f.theme=t.theme;f.layout='ridge';f.bar='none';
    f.fields=t.flex?K.uniqueFields(Array.isArray(v.fields)?v.fields:t.fields):t.fields.map((k,i)=>typeof v.fields?.[i]==='string'&&Object.hasOwn(readouts,v.fields[i])?v.fields[i]:k);
    if(t.flex)K.normalizeComposition(f,v);
    f.zone=Number.isFinite(v.zone)?Math.min(840,Math.max(-720,Math.round(v.zone/15)*15)):0;
    f.rings=t.flex?!!v.rings&&f.fields.length>0:v.rings!==false;f.cn=typeof v.cn==='boolean'?v.cn:t.cn;
    f.secondary=K.hex(v.secondary,t.secondary);
    f.size=Math.max(75,Math.min(110,f.size));f.dataSize=Math.max(90,Math.min(110,f.dataSize));
    f.shift=Math.max(-2,Math.min(2,f.shift));
    if(t.flex&&f.place)K.reflowManual(f);
    return f;
  }
  function caption(f,id){return readouts[id]?.[f.cn?4:5]||'';}
  function panelMetrics(f){
    const ids=fieldIds(f).slice();
    if(f.panel==='pulse')ids.push('hr');
    if(f.panel==='trek')ids.push('alt');
    if(f.rings||f.panel==='chrono')ids.push('goal','battery');
    return Array.from(new Set(ids.filter(x=>x!=='none')));
  }
  const zoneName=m=>'UTC'+(m===0?'':(m<0?'-':'+')+Math.floor(Math.abs(m)/60)+(m%60?':'+String(Math.abs(m)%60).padStart(2,'0'):''));
  const tzClock=(f,clock)=>{
    const n=(clock.h*60+clock.m-(clock.offset??480)+f.zone+2880)%1440;
    const fmt=n=>String(n).padStart(2,'0');return fmt(Math.floor(n/60))+':'+fmt(n%60);
  };
  const panelPrompts=[
    [/登山|爬山|徒步|等高线|海拔(?:图|曲线|走势)|山径/,'trek'],
    [/气象|天气|降雨|月海|月夜|海浪/,'weather'],
    [/心率(?:图|曲线|走势|趋势|矩阵)|健康|训练|恢复|心电/,'pulse'],
    [/三眼|机械|指针|复古/,'chrono'],[/双时|两地|时区|夜航|世界时|航空|utc/i,'flight'],[/雪山|雪峰|雪岭|远征|金山|全览/,'expedition']
  ];
  function findPanel(prompt,force=false){
    const t=panelPrompts.find(([r])=>r.test(prompt));
    if(t&&(force||/多数据|全能|全功能|全数据|进阶|仪表|全览|专业|多功能|丰富|八项|双时|两地|时区|三眼|指针|气象|趋势|曲线|夜航|健康|等高线|矩阵|山径|机械|天气|爬山|训练|登山|海拔图/.test(prompt)))return t[1];
    return /多数据|进阶|全能|全功能|全数据|多功能|专业版|信息丰富|八项/.test(prompt)?'expedition':'';
  }
  function panelGenerate(old,prompt,opt){
    const r=K.rng(opt.seed),pick=a=>a[Math.floor(r()*a.length)],parts=opt.parts;
    const chosenPanel=panel(old),asked=findPanel(prompt,true);
    const id=parts?chosenPanel.id:asked||pick(panels.filter(t=>t.id!==opt.exclude&&t.id!==chosenPanel?.id)).id;
    const f=parts?K.copy(old):panelFace(id),rules=K.promptOptions(prompt);
    const fields=Object.keys(readouts).filter(k=>k!=='none');
    const newPalette=['#ff8f43','#63dbfe','#70e8ae','#efd254','#ff6265','#c6a3ff'];
    if(!parts||parts.includes('art')){
      f.seed=opt.seed;
      if(parts&&f.photo){f.photoX=Math.floor(r()*101);f.photoY=Math.floor(r()*101);f.zoom=114+Math.floor(r()*65);}
    }
    if(!parts||parts.includes('color')){
      if(parts||opt.exclude===id||opt.vary)f.accent=pick(newPalette.filter(h=>h!==f.accent));
      f.accent=rules.accent||opt.palette?.[0]||f.accent;
      f.ink=opt.palette?.[1]||f.ink;
      if(/双色/.test(prompt))f.dual=true;
      if(/单色/.test(prompt))f.dual=false;
    }
    if(!parts||parts.includes('type')){
      if(parts&&!rules.size&&!/(?:12|24)\s*小时/.test(prompt)||opt.exclude===id)f.font=pick(K.fonts.filter(q=>q[0]!==f.font))[0];
      f.font=rules.font||f.font;f.size=rules.size||f.size;
      if(/12\s*小时/.test(prompt))f.hour12=true;
      if(/24\s*小时/.test(prompt))f.hour12=false;
    }
    if(!parts||parts.includes('data')){
      const ordered=[],hidden=[];
      for(const k of fields){
        const aliases={body:'身体电量|身体能量|体能电量',battery:'(?<!身体|体能)电量|电池',steps:'步数(?!进度|目标)|步伐',active:'活动时间|强度分钟',km:'距离|公里|里程',notices:'通知|消息',alarm:'闹钟',climb:'爬升',temp:'气温|温度',rain:'降雨|降水',resp:'呼吸',recovery:'恢复',solar:'太阳能|光照',high:'最高温',low:'最低温',goal:'步数进度|达标率',days:'续航|余天'};
        const m=new RegExp(aliases[k]||readouts[k][0]).exec(prompt);if(!m)continue;
        if(/(?:不要|不显示|去掉|移除|关闭|隐藏|不想要|不需要)\s*$/.test(prompt.slice(0,m.index)))hidden.push(k);
        else ordered.push([k,m.index]);
      }
      const add=ordered.sort((a,b)=>a[1]-b[1]).map(x=>x[0]);
      if(add.length){
        const arr=rules.only?add:[...new Set([...add,...f.fields])];
        f.fields=f.fields.map((_,i)=>arr[i]||'none');
      }else if(parts&&!hidden.length&&!prompt.trim()){
        const choices=fields.filter(k=>!f.fields.includes(k));
        f.fields[Math.floor(r()*f.fields.length)]=pick(choices);
      }
      f.fields=f.fields.map(k=>hidden.includes(k)?'none':k);
      if(rules.date!==undefined)f.date=rules.date;
      if(/中文/.test(prompt)){f.cn=true;f.dateStyle='zh';}
      if(/英文/.test(prompt)){f.cn=false;f.dateStyle='en';}
      if(/关闭外环|隐藏外环|去掉外环/.test(prompt))f.rings=false;
      if(/大号数据|数据放大/.test(prompt))f.dataSize=110;
      const t=prompt.match(/UTC\s*([+-])\s*(\d{1,2})(?::(\d\d))?/i);
      if(t)f.zone=(t[1]==='-'?-1:1)*(+t[2]*60+Number(t[3]||0));
    }
    return K.normalizeFace(f);
  }
  // Rows specify vertical centers of the values. Empty positions stay in place on an instrument.
  function panelGeometry(f,w){
    if(panel(f)?.flex)return K.studioGeometry(f,w);
    const t=panel(f),px=v=>Math.round(v*w),cx=px(.5),kind=t.id,raw=[],arcs=[],lines=[];
    const def=(key,width,height,chars)=>({key,w:px(width),h:px(height),chars});
    const date=K.dateBox(f,px);
    let center=.492,height=.167,width=.11,dy=.104,footer=.904;
    let chart=null,zone=null,hands=null;
    const row=(y,xs,group,opts={})=>xs.forEach((x,i)=>{
      const name=group+(xs.length===3?['左','中','右'][i]:i?'右':'左');
      raw.push({x,y,name,...opts});
    });
    const three=[.258,.5,.742],low=[.289,.5,.711],two=[.376,.624];
    const chartAt=(id,x,y,r,b,labelX,labelY)=>({id,x:px(x),y:px(y),right:px(r),bottom:px(b),labelX:px(labelX),labelY:px(labelY)});
    switch(kind){
      case 'expedition':
        row(.318,three,'上排');row(.667,three,'中排');row(.812,two,'下排');
        height=.170;width=.116;center=.476;break;
      case 'pulse':
        dy=.104;row(.246,low,'上排');row(.785,low,'下排');
        chart=chartAt('hr',.156,.526,.594,.645,.730,.609);
        center=.395;height=.167;width=.119;footer=.884;break;
      case 'trek':
        dy=.097;chart=chartAt('alt',.217,.181,.56,.279,.68,.259);
        row(.635,three,'上排');row(.787,low,'下排');center=.423;height=.165;width=.116;footer=.889;break;
      case 'weather':
        dy=.099;row(.269,[.263,.737],'上排');row(.616,three,'中排');row(.775,low,'下排');
        center=.417;height=.168;width=.112;footer=.888;break;
      case 'chrono':
        dy=.104;center=.501;height=.145;width=.106;
        row(.683,three,'上排');row(.816,two,'下排');footer=.921;
        hands={x:cx,y:px(.256),r:px(.087)};
        break;
      case 'flight':
        dy=.103;center=.401;row(.245,low,'上排');row(.770,low,'下排');
        height=.151;width=.114;footer=.88;
        zone={x:px(.622),y:px(.574),name:zoneName(f.zone)};
        break;
    }
    const labelDist=px(.059);
    const slots=raw.map((v,i)=>({x:px(v.x),y:px(v.y),ly:px(v.y)-labelDist,id:f.fields[i],name:v.name,i})).filter(a=>a.id!=='none');
    if(chart)slots.push({x:chart.labelX,y:chart.labelY,ly:chart.labelY-labelDist,id:chart.id,fixed:true,chart:true});
    const arc=(x,y,r,from,span,id,pen,col)=>arcs.push({x:px(x),y:px(y),r:px(r),from,span,id,pen:Math.max(2,px(pen)),col});
    if(hands){
      for(const [pos,id] of [[.282,'goal'],[.718,'battery']]){
        slots.push({x:px(pos),y:px(.328),ly:px(.271),id,fixed:true,gauge:true});
        arc(pos,.302,.101,132,276,id,.0115,id==='goal'?f.accent:f.secondary);
      }
    }
    if(f.rings){
      const wide=kind==='trek'||kind==='flight',spread=wide?104:118;
      arc(.5,.5,.453,180+spread/2,-spread,'goal',wide?.018:.014,f.accent);
      arc(.5,.5,.453,-spread/2,spread,'battery',wide?.018:.014,f.secondary);
    }
    const sc=f.size/100,ds=f.dataSize/100;
    const time=def(f.font,width*sc,height*sc,'0123456789'),gap=px(.041*sc);
    const y=px(center+f.shift*.005);
    const data=def('barlow',.0295*ds,.054*ds,'0123456789.%-k:');
    const tiny=def('mono',.031,.042,'0123456789:');
    const digit=[[cx-Math.round(gap/2)-time.w*2,y-Math.floor(time.h/2)],[cx+Math.round(gap/2),y-Math.floor(time.h/2)]];
    return {w,px,t,time,date,data,tiny,digit,cx,y,gap,slots,dy:px(dy),barY:px(footer),dateColor:kind==='expedition'&&!f.photo?'#171811':f.text,
      iconH:px(.04),raw,arcs,chart,zone,hands,lines,kind};
  }
  Object.assign(K,{panels,groups,historyIds,positionIds,panel,panelById,panelFace,panelGeometry,normalizePanel,panelGenerate,panelMetrics,findPanel,faceName,fieldIds,zoneName,tzClock,weatherIds,readouts,caption});
})(window.K);
