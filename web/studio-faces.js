'use strict';
// An adaptive face has only the readings selected by the user. Title, date and clock
// are separate from the quota. Every position is shared by the desktop and watch.
(function(K){
  const limit=12;
  const decks=[
    ['日常',['steps','hr','battery','km','temp','kcal','remain','body','notices','stress','floors','days']],
    ['训练',['hr','body','stress','recovery','active','kcal','steps','km','resp','week','weekPct','battery']],
    ['徒步',['alt','climb','km','steps','hr','temp','pressure','wind','rain','battery','descent','solar']],
    ['天气',['temp','feels','humidity','rain','high','low','wind','pressure','clouds','bearing','uv','visibility']],
    ['出行',['utc','days','notices','alarm','steps','battery','km','hr','temp','wind','rain','remain']]
  ];
  const studios=[
    ['crane','丹鹤朝阳','summit',1723,'#ff724d','#f0cc87','#151413','#fffaed','grotesk',false,['steps','hr','battery','km'],/丹鹤|水墨|仙鹤|红日|国风|鹤|朱日|中式/,'朱砂与墨色，给时间留一片安静的纸面。'],
    ['wave','浮世逐浪','ocean',2496,'#72e4ff','#ffbb52','#02182f','#fff4db','bebas',false,['temp','wind','rain','steps','hr','battery'],/版画|浮世|逐浪|海浪|浪花|帆船/,'用木刻线条和暖色夕照衬托海浪。'],
    ['eclipse','星环旅人','orbit',3121,'#ff90af','#bdb2ff','#140e27','#fff1ff','orbit',true,['steps','hr','battery'],/宇航|宇宙|星环|太空|星球|星际|行星/,'紫色行星环和远行者，配双色数字。'],
    ['tiger','翡翠夜巡','forest',4285,'#fac35e','#5fe4b2','#031c18','#fcf5d5','anton',false,['hr','body','stress','recovery','steps','km','kcal','battery'],/虎|翡翠|热带|雨林|珐琅/,'墨绿密林、矿物金与虎眼，夜色里的珐琅画。'],
    ['deco','鎏金穹顶','pure',5135,'#eeb965','#f9df9f','#091521','#fff0cb','bebas',false,['steps','km','kcal','hr','body','stress','battery','days','notices','alarm'],/鎏金|穹顶|装饰艺术|金色|黑金|deco/i,'金线放射、阶梯拱门与对称细节。'],
    ['bau','几何唱片','pure',6429,'#bd3217','#1755ae','#f4e9cf','#161c20','grotesk',false,['steps','hr','km','kcal','battery'],/包豪斯|几何|唱片|瑞士|构成|色块|bauhaus/i,'米白纸面配蓝、红、黄，拼出唱片和日出。'],
    ['track','极速仪表','pace',7111,'#d9fa44','#54e5d5','#0c1014','#f4f7ee','raj',true,decks[1][1],/极速|赛道|仪表|荧光|高密度/,'上下分区，时间居中，左右外环看步数达标和电量。'],
    ['polar','冰原罗盘','summit',8553,'#82d9ff','#ffa16d','#071928','#edf8ff','barlow',false,decks[2][1].slice(0,9),/罗盘|冰原|极地|导航/,'冰蓝导航刻线与细橙指示，刻线仅作装饰。']
  ].map(([id,name,theme,seed,accent,secondary,ink,text,font,dual,fields,match,note],n)=>({id,name,theme,seed,accent,secondary,ink,text,font,dual,fields,match,note,cn:true,flex:true,art:n<6,rings:n>=6}));
  const arts=studios.filter(t=>t.art);
  const flexible=f=>!!K.panel(f)?.flex;
  const uniqueFields=list=>[...new Set(list.filter(k=>typeof k==='string'&&k!=='none'&&Object.hasOwn(K.readouts,k)))].slice(0,limit);
  const countField=f=>K.fieldIds(f).filter(x=>x!=='none').length;
  const fill=(first,n,deck=0,ignore=[])=>uniqueFields([...first,...(decks[deck]||decks[0])[1],...Object.keys(K.readouts)].filter(k=>!ignore.includes(k)&&(!K.positionIds.includes(k)||first.includes(k)))).slice(0,Math.max(0,Math.min(n,limit)));
  function fitted(id,items,base=null){
    const face=K.panelFace(id);
    if(base){
      for(const key of ['date','hour12','label','dateStyle','cn','motion'])if(base[key]!==undefined)face[key]=base[key];
      if(base.panel===id)Object.assign(face,K.copy(base));
      if(flexible(base)){
        face.arrange=base.arrange;K.setOrbit(face,base.orbit);if(base.flipX)face.flipX=true;
        if(base.place&&items.length===base.fields.length)face.place=K.copy(base.place);
      }
    }
    face.fields=uniqueFields(items);
    return K.normalizeFace(face);
  }
  function stylePreview(id,base){
    if(!K.panelById(id)?.flex)return K.panelFace(id);
    if(flexible(base))return fitted(id,base.fields,base);
    const forms={crane:'bow',wave:'sweep',eclipse:'orbit',tiger:'stars',deco:'sweep',bau:'stars',track:'bow',polar:'orbit'};
    return K.ordered(K.panelFace(id),forms[id]);
  }
  function starterProject(){
    const p=K.project(),items=fill([],7);
    p.faces=[K.ordered(fitted('crane',items),'bow'),K.ordered(fitted('eclipse',items),'orbit')];
    return p;
  }
  function wantedCount(str){
    const m=str.normalize('NFKC').match(/(\d+|[零一二三四五六七八九十两百]+)\s*(?:个|项|组|种|格|条|处)\s*(?:(?:运动|健康|自选|天气|日常|训练|户外)\s*)?(?:数据|指标|读数|信息|参数|显示项|字段|位置|数值|项目|槽位|(?=$|[，。,、；：: ]))/);
    if(!m)return null;
    const cn=['零','一','二','三','四','五','六','七','八','九','十','十一','十二'].indexOf(m[1].replace('两','二'));
    const n=/^\d+$/.test(m[1])?Number(m[1]):cn>=0?cn:Infinity;
    if(n>limit)throw Error('单屏最多 12 项。可在 A、B 方案中分别保留不同的指标。');
    return n;
  }
  const styleFor=s=>studios.find(t=>t.match.test(s))?.id;
  function wantsStudio(old,s,opt={}){
    if(opt.parts)return flexible(old);
    const named=mentions(s).add;
    const explicitPanel=/雪峰全览|心率矩阵|山径海拔|深蓝气象|机械三眼|双时夜航|双时区|心率(?:图|曲线|趋势)|海拔(?:图|曲线|趋势)|三眼|指针/.test(s);
    return opt.art||!!K.layoutFor(s)||wantedCount(s)!==null||!!styleFor(s)||/艺术|插画|按数量|自由排版/.test(s)||
      !explicitPanel&&(!opt.classic&&!opt.pro&&flexible(old)||named.length>3||!old.panel&&named.some(k=>!Object.hasOwn(K.metrics,k))&&!K.findPanel(s));
  }
  const aliases={steps:'步数|步伐',hr:'心率|心跳',km:'公里|距离|里程',battery:'电量|电池',body:'身体电量|体能|身体能量',kcal:'卡路里|热量',resp:'呼吸频率|呼吸',oxygen:'血氧饱和度|血氧',recovery:'恢复时间|恢复',goal:'步数进度|达标率',target:'步数目标|目标步数',remain:'剩余步数|还差几步',floorGoal:'楼层目标',downFloors:'下楼层数|下楼',climb:'楼层爬升|爬升',descent:'楼层下降|下降',temp:'气温|温度',feels:'体感温度|体感',dew:'露点温度|露点',high:'日最高温|最高温',low:'日最低温|最低温',rain:'下雨概率|降水概率|降雨|降水',days:'系统剩余续航|剩余续航|续航天数|续航',alarm:'闹钟数量|闹钟',notices:'通知数量|通知|消息',solar:'太阳能强度|太阳能|光照',utc:'世界时 UTC|世界时|UTC',week:'本周强度分钟|本周强度',active:'活动时间|强度分钟',sunrise:'日出时间|日出',sunset:'日落时间|日落',uv:'紫外线指数|紫外线|UV',bearing:'风向角度|风向'};
  function mentions(s){
    const dict={};
    for(const [id,v] of Object.entries(K.readouts))if(id!=='none')for(const word of [v[0],...(aliases[id]||'').split('|')])if(word)dict[word.toLowerCase()]=id;
    const re=new RegExp(Object.keys(dict).sort((a,b)=>b.length-a.length).join('|'),'gi');
    const add=[],remove=[];let last=-1,hide=false;
    for(const m of s.matchAll(re)){
      // A sunset over the mountains is an illustration unless the user asks for a solar time.
      if(['日出','日落'].includes(m[0])&&/(?:雪山|山峰|金山|风景|海边|海面|余晖|插画|风格|风光|背景|图案|夕阳)/.test(s)&&!/(?:显示|看|含|加|给我|数据|指标)\s*$/.test(s.slice(0,m.index)))continue;
      const p=s.slice(Math.max(0,last),m.index);
      hide=/(不要|不显示|去掉|移除|关闭|隐藏|不看|不需要)\s*$/.test(p)||(hide&&/^[、与和及 ]+$/.test(p));
      (hide?remove:add).push(dict[m[0].toLowerCase()]);last=m.index+m[0].length;
    }
    return {add:uniqueFields(add),remove:uniqueFields(remove)};
  }
  function readingPlan(old,prompt,defaults,opt={}){
    const rules=K.promptOptions(prompt),hint=wantedCount(prompt),{add,remove}=mentions(prompt),current=flexible(old);
    const prev=current?old.fields:hint!==null||opt.fromCurrent?K.fieldIds(old):defaults;
    if(hint!==null&&hint<add.length)throw Error('已指定 '+add.length+' 项数据，请增大显示数量或减少指定的指标。');
    let count=hint??(rules.noMetrics&&!add.length?0:rules.only&&add.length?add.length:prev.filter(x=>x!=='none'&&!remove.includes(x)).length);
    if(hint===null&&!rules.only)count=Math.max(count,add.length);
    const deck=/徒步|户外|山野/.test(prompt)?2:/训练|健康/.test(prompt)?1:/气象|天气/.test(prompt)?3:/出行/.test(prompt)?4:0;
    const prefer=deck&&!current&&hint!==null?decks[deck][1]:prev;
    const items=fill([...add,...prefer],count,deck,remove);
    return {items,add,remove,count,deck,keep:current&&hint===null&&!add.length&&!remove.length&&!rules.noMetrics};
  }
  function studioGenerate(old,prompt,opt={}){
    const {parts,seed,exclude}=opt,r=K.rng(seed),rules=K.promptOptions(prompt),requested=styleFor(prompt);
    const preferArt=opt.art||!opt.pro&&(K.panel(old)?.art||/艺术|插画/.test(prompt));
    const pool=studios.filter(t=>t.id!==exclude&&t.id!==old.panel&&(!preferArt||t.art));
    const id=parts?old.panel:requested||pool[Math.floor(r()*pool.length)].id;
    const current=flexible(old),f=parts?K.copy(old):K.panelFace(id);
    const affects=k=>!parts||parts.includes(k);
    if(affects('art')){
      if(parts){
        const picks=studios.filter(t=>t.art===K.panel(old).art&&t.id!==old.panel);
        const alternate=requested||(!prompt.trim()&&!old.photo?picks[Math.floor(r()*picks.length)].id:null);
        if(alternate){f.panel=alternate;f.theme=K.panel(f).theme;f.photo=false;}
      }
      f.seed=seed;
      if(f.photo){f.zoom=121+Math.round(r()*55);f.photoX=Math.floor(r()*101);f.photoY=Math.floor(r()*101);}
    }
    if(affects('type')){
      if(rules.font)f.font=rules.font;
      else if(exclude===id||parts&&!rules.size&&!/\d+\s*小时/.test(prompt))f.font=K.fonts.filter(t=>t[0]!==f.font)[Math.floor(r()*(K.fonts.length-1))][0];
      if(rules.size)f.size=rules.size;
      if(/12\s*小时/.test(prompt))f.hour12=true;
      if(/24\s*小时/.test(prompt))f.hour12=false;
    }
    if(affects('color')){
      const defaultColor=(parts||exclude===id)?f.secondary:f.accent;
      if(parts||exclude===id)f.secondary=f.accent;
      f.accent=rules.accent||opt.palette?.[0]||defaultColor;
      if(opt.palette?.[1]){f.ink=opt.palette[1];if(K.luma(f.text)<.5)f.text='#fcfbf4';}
      if(/双色/.test(prompt))f.dual=true;if(/单色/.test(prompt))f.dual=false;
    }
    if(affects('data')){
      const {items,count}=readingPlan(old,prompt,f.fields,opt);
      f.fields=items;
      const layout=K.layoutFor(prompt);
      K.setOrbit(f,{...(current?old.orbit:null),...(layout==='orbit'?K.orbitPrompt(prompt):null)});
      if(layout){f.arrange=layout;delete f.place;}
      else if(current&&prompt){
        f.arrange=old.arrange;
        if(old.place&&count===old.fields.length)f.place=K.copy(old.place);
      }else if(!parts){
        const pool=K.arrangements.map(k=>k[0]).filter(k=>k!==old.arrange&&k!==opt.excludeForm);
        f.arrange=pool[Math.floor(r()*pool.length)];
      }
      const facing=K.facing(prompt)??(current&&old.flipX);
      if(facing)f.flipX=true;else delete f.flipX;
      if(!layout&&current&&!!old.flipX!==!!facing&&f.place&&f.arrange!=='orbit')f.place=K.mirrored(old,facing).place;
      if(parts&&!prompt&&count){
        const a=Object.keys(K.readouts).filter(k=>k!=='none'&&!K.positionIds.includes(k)&&!f.fields.includes(k));
        f.fields[Math.floor(r()*count)]=a[Math.floor(r()*a.length)];
      }
      if(current&&!parts){for(const key of ['date','dateStyle','hour12','cn','label'])if(!(/\d+\s*小时/.test(prompt)&&key==='hour12'))f[key]=old[key];}
      if(rules.date!==undefined)f.date=rules.date;
      if(rules.timeOnly&&!f.fields.length)f.label='';
      if(/中文/.test(prompt)){f.cn=true;f.dateStyle='zh';}
      if(/英文/.test(prompt)){f.cn=false;f.dateStyle='en';}
      if(/(?:关闭|隐藏|去掉|不要)外环/.test(prompt))f.rings=false;else if(/外环/.test(prompt))f.rings=true;
      if(/大号数据|数据放大/.test(prompt))f.dataSize=110;
    }
    return K.normalizeFace(f);
  }
  const byCount=[[],[1],[2],[3],[2,2],[3,2],[3,3],[4,3],[4,4],[3,3,3],[4,3,3],[4,4,3],[4,4,4]];
  function studioGeometry(f,w){return K.resolveComposition(f,gridGeometry(f,w));}
  function gridGeometry(f,w){
    const t=K.panel(f),px=n=>Math.round(n*w),cx=px(.5),n=f.fields.length,compact=n>=7;
    const def=(key,width,height,chars)=>({key,w:px(width),h:px(height),chars});
    const raw=[],arcs=[],sets=[],dense=n>=9,rows=byCount[n],classic=!t.art;
    let line=rows.length;
    const scale=f.size/100,ds=f.dataSize/100;
    let center=[.633,.563,.454,.350][line],height=[.222,.188,.159,.138][line],width=[.15,.132,.113,.102][line];
    let dy=[.832,.885,.881,.874][line],footer=[.906,.937,.934,.931][line];
    const hero=[.55,.484,.389,.298][line];
    const groups=[];
    if(classic){
      center=.48;dy=.094;footer=.912;height=n>8?.16:.192;width=n>8?.114:.13;
      if(n>8){
        const top=n===12?4:3,mid=n-top>=7?4:3;
        groups.push([top,.252],[mid,.681],[n-top-mid,.81]);
      }else if(n>=4){
        groups.push([Math.ceil(n/2),.278],[Math.floor(n/2),.753]);
      }else if(n)groups.push([n,.753]);
    }else{
      const yy=[[],[.782],[.640,.778],[.528,.655,.783]][line];
      rows.forEach((q,i)=>groups.push([q,yy[i]]));
      if(!f.date){
        const delta=n>=4?.028:.03;
        center+=delta*.5;
        for(const row of groups)row[1]+=delta;
        footer=.902;
      }
      if(f.label&&f.date){dy-=.008;footer-=.005;}
    }
    const time=def(f.font,width*scale,height*scale,'0123456789');
    const y=px(center+f.shift*.005),gap=px(.04*scale);
    const digit=[[cx-Math.round(gap*.5)-time.w*2,y-Math.floor(time.h/2)],[cx+Math.round(gap*.5),y-Math.floor(time.h/2)]];
    const date=K.dateBox(f,px);
    if(dense||f.label){date.w=px(f.dateStyle==='zh'?.039:.032);date.h=px(.043);}
    const data=def('barlow',(compact?.025:n>=4?.029:.033)*ds,(compact?.049:n>=4?.054:.062)*ds,'0123456789.%-k:');
    const tiny=def('mono',.031,.042,'0123456789:');
    const distance=px(compact?.054:n>=4?.058:.066);
    const spread=(q,y)=>{
      if(q===2)return .278;
      if(q===3)return y>.79||y<.25?.213:.235;
      if(q===4)return y>.79?.157:(y>.75||y<.31)?.167:.194;
      return 0;
    };
    groups.forEach(([amount,yy],j)=>{
      const dx=spread(amount,yy);
      const points=[];
      for(let i=0;i<amount;i++){
        const x=.5+(i-(amount-1)*.5)*dx;
        raw.push({x,y:yy,name:'第 '+(raw.length+1)+' 项',row:j,col:i});
        points.push(x);
      }
      sets.push({y:yy,points});
    });
    const slots=raw.map((a,i)=>({id:f.fields[i],i,x:px(a.x),y:px(a.y),ly:px(a.y)-distance,name:a.name,row:a.row,col:a.col}));
    if(f.rings&&n){
      for(const [id,start,span,col] of [['goal',215,-79,f.accent],['battery',-35,79,f.secondary]]){
        arcs.push({id,x:cx,y:cx,r:px(f.motion&&f.motion!=='off'?.453:.476),from:start,span,col,pen:Math.max(2,px(.009))});
      }
    }
    return {t,kind:t.id,w,px,cx,y,time,date,data,tiny,digit,dy:px(dy),dateColor:f.text,barY:px(footer),gap,raw,slots,sets,iconH:px(compact?.034:.04),
      hero:hero+(f.date?0:.015),groups:line,arcs,compact,classic,lines:[],zone:null,hands:null,chart:null};
  }
  Object.assign(K,{stylePreview,starterProject,studios,arts,limit,decks,flexible,uniqueFields,countField,fill,fitted,wantedCount,mentions,styleFor,wantsStudio,readingPlan,studioGenerate,studioGeometry});
})(window.K);
