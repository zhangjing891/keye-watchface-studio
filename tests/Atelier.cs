#if TEST
using System;
using System.IO;
using System.Threading.Tasks;
using System.Linq;
using System.Collections.Generic;
namespace Keye {
    using Map=Dictionary<string,object>;
    internal static partial class Tests {
        static readonly string[] StudioIds={"crane","wave","eclipse","tiger","deco","bau","track","polar"};
        static async Task Plan(string act,string val){
            await Script("document.querySelector('[data-plan="+act+"][data-key=\""+val+"\"]').click()");
            await Task.Delay(45);
        }
        // Debug copies only. Assert completion at the end of a real onUpdate in the Garmin simulator.
        static int ArtDebug(string root,string[] requested){
            foreach(var key in requested){
                if(!System.Text.RegularExpressions.Regex.IsMatch(key,"^[a-z0-9-]+$"))throw new Exception("Invalid case name");
                var src=Path.Combine(root,key.StartsWith("art-")?"matrix":"art-builds",key+".json");
                var p=App.Json().Deserialize<Map>(File.ReadAllText(src));var files=(Map)p["files"];
                var program=(string)files["source/Keye.mc"];
                int at=program.LastIndexOf("    }\n}\n",StringComparison.Ordinal);
                if(at<0)throw new Exception("No onUpdate tail");
                files["source/Keye.mc"]=program.Insert(at,"        System.println(\"FRAME_OK_"+key+"\");\n");
                var cfg=SdkConfig.Detect(App.Str(p,"id"));
                if(!cfg.CanSimulate){
                    // A test runner may use an isolated APPDATA for the device files passed to Java.
                    string id=App.Str(p,"id");
                    var profile=Path.Combine(Environment.GetEnvironmentVariable("APPDATA"),"Garmin","ConnectIQ","Devices",id,"compiler.json");
                    if(File.Exists(profile)&&App.Str(App.Json().Deserialize<Map>(File.ReadAllText(profile)),"deviceId")==id)cfg.Profile=profile;
                }
                if(!cfg.CanSimulate)throw new Exception("Missing simulator profile for "+App.Str(p,"id"));
                var debug=Path.Combine(root,"art-debug",key);
                var file=Toolchain.Compile(p,cfg,debug,Path.Combine(root,"keys"),true,System.Threading.CancellationToken.None).GetAwaiter().GetResult();
                Check(File.Exists(file)&&!File.Exists(Path.Combine(debug,"developer.der")),"debug "+key+" ready");
            }
            return 0;
        }
        static async Task ArtBuilds(){
            await Step("localStorage.clear();await K.app.restore(K.project(),false);");
            var titles=new[]{"丹鹤朝阳和浮世逐浪","星环旅人和翡翠夜巡","鎏金穹顶和几何唱片","极速仪表和冰原罗盘","十二项的丹鹤和星环","浮世逐浪·整圈与斜弧","鎏金穹顶·左右偏心"};
            var ids=new[]{"ab7a546571594851a0ea78718751b147","96811b6fa32641a6977516df23e0275e","8db3b9760dc64e2db6d0b50de648baf2","01db846f94684f63ac2382a40c03fc52","ccaf74c58b714c128e807e8c0cc36f06","75ce67fb54fd47dc80c04a17d1131caf","9747869b18674702822b98632b2eb1f8"};
            var names=StudioIds.Concat(new[]{"crane12","eclipse12","orb-ring","orb-arc","offset-left","offset-right"}).ToArray();
            var folder=Path.Combine(dir,"art-builds");Directory.CreateDirectory(folder);
            var all=new HashSet<string>();
            for(int n=0;n<titles.Length;n++){
                var pair="K.samplePair("+(n<5?n:n+3)+")";
                await Step("const p=K.project();p.title='"+titles[n]+"';p.id='"+ids[n]+"';p.faces="+pair+";await K.app.restore(p,false);K.$('toast').hidden=true;");
                File.WriteAllText(Path.Combine(dir,"pair-new-"+n+".keye"),await Script("K.app.project"));
                await Png("pair-new-"+n,"K.app.png('both')");
                await Step("const x=K.app.project;await K.app.restore(K.project(),false);await K.app.loadDesign(new File([JSON.stringify(x)],'edition.keye'));if(JSON.stringify(K.app.project)!==JSON.stringify(x))throw Error('roundtrip')");
                for(int side=0;side<2;side++){
                    var key=names[n*2+side];
                    await Click("choose",side.ToString());
                    await Png("hd-"+key,"K.app.png('face')");
                    await Png("mip-"+key,"K.app.png('real')");
                    await Png("share-"+key,"K.app.png('share')");
                    string raw=await Script("K.build(K.app.project,null,false)");
                    var bundle=App.Json().Deserialize<Map>(raw);
                    Check(all.Add(App.Str(bundle,"uid"))&&App.Str(bundle,"id")=="fenix7pro","reopened "+key+" exported with independent ID");
                    File.WriteAllText(Path.Combine(folder,key+".json"),raw);
                    File.WriteAllBytes(Path.Combine(folder,key+".zip"),Storage.Archive(bundle));
                }
            }
            for(int i=0;i<4;i++)await BuildVariant("art-all-"+i,"p.faces[0]=K.fitted('"+StudioIds[i]+"',K.groups.flatMap(g=>g[1]).slice("+(12*i)+","+(12*i+12)+"));p.faces[0].arrange=K.arrangements["+(i+1)+"][0];");
            await BuildVariant("art-free","p.faces[0]=K.fitted('crane',['steps','hr','battery']);p.faces[0].place=[[.22,.38],null,[.75,.33]];if(!K.geom(p.faces[0],260).manual)throw Error('missing manual coordinates');");
            await BuildVariant("art-grid","p.faces[0]=K.fitted('tiger',K.fill([],12,1));");
            await BuildVariant("art-zero","p.faces[0]=K.fitted('crane',[]);p.faces[0].date=false;");
            await BuildVariant("art-fr255s","p.device='fr255s';p.faces[0]=K.ordered(K.panelFace('track'),'bow');Object.assign(p.faces[0],{dataSize:110,label:'向山而行',size:110,cn:false});");
            await BuildVariant("art-fr965","p.device='fr965';p.faces[0]=K.fitted('eclipse',K.fill(['oxygen','sunrise','sunset'],12,2));p.faces[0].arrange='sweep';");
            await BuildVariant("art-fenix6","p.device='fenix6';p.faces[0]=K.fitted('polar',K.fill(['oxygen','sunrise','sunset'],12,2));p.faces[0].arrange='orbit';");
            await BuildVariant("art-full-weather","p.faces[0]=K.fitted('bau',K.fill(['sunrise','sunset','uv','dew','visibility','clouds','bearing'],12,3));p.faces[0].arrange='bow';");
            await BuildVariant("art-activity","p.faces[0]=K.fitted('deco',K.fill(['alt','body','oxygen','days','solar','utc','weekGoal','weekPct'],12,1));p.faces[0].date=false;p.faces[0].arrange='stars';");
            await Script("localStorage.clear()");
        }
        static async Task Atelier(bool pictures){
            await Step("localStorage.clear();await K.app.restore(K.project(),false);");
            Check(await Script("K.artLoaded()&&K.studios.length===8&&new Set(K.groups.flatMap(g=>g[1])).size===45&&Object.keys(K.readouts).length===46")=="true","illustrations and metric catalog loaded");
            await Click("library");await Shot("new-library");
            Check(await Script("K.examples.length===12&&document.querySelectorAll('[data-case]').length===12")=="true","twelve editable pairs available in the app");
            await Script("document.querySelector('[data-case=\\\"4\\\"]').click()");
            await Script("K.$('libScreen').click()");
            Check(await Script("K.$('libFace0').width===260&&K.$('libFace1').width===260&&K.$('libData0').textContent===K.$('libData1').textContent")=="true","side-by-side MIP previews of both full art faces");
            await Shot("new-lib12");await Resize(895,575);await Shot("new-libsmall");await Resize(1380,866);
            await Script("document.querySelector('[data-sample=both]').click()");
            Check(await Script("K.app.project.faces.every(f=>f.fields.length===12)&&K.app.project.device==='fenix7pro'")=="true","apply an editable example pair without changing the device");
            await Click("library");await Script("document.querySelector('[data-case=\\\"7\\\"]').click()");
            await Script("document.querySelector('[data-sample=\\\"1\\\"]').click()");
            Check(await Script("K.app.project.faces[0].panel==='flight'&&K.app.project.faces[1].panel==='eclipse'")=="true","apply just one library example");
            await Click("undo");await Until("K.app.project.faces[0].panel==='crane'");await Click("undo");await Until("!K.app.project.faces[0].panel");
            await Script("K.$('toast').hidden=true");
            await Click("category","art");await Click("instrument","crane");await Shot("new-art");
            await Click("planner");await Plan("count","12");await Shot("new-planner");
            await Click("close");
            foreach(string mode in new[]{"hd","mip"}){
                string grid=@"(()=>{let w="+(mode=="hd"?"423":"260")+@",c=K.surface((w+20)*4,(w+20)*2),ctx=c.getContext('2d');
                    ctx.fillStyle='#e8ece7';ctx.fillRect(0,0,c.width,c.height);
                    K.studios.forEach(({id},i)=>ctx.drawImage(K.paint(K.surface(w),K.panelFace(id),{real:w===260,w:w}),10+i%4*(w+20),10+Math.floor(i/4)*(w+20)));
                    return c.toDataURL()})()";
                await Png("new-"+mode,grid);
            }
            await Png("new-counts",@"(()=>{let w=260,c=K.surface(1400,840),ctx=c.getContext('2d');ctx.fillStyle='#e4e9e6';ctx.fillRect(0,0,c.width,c.height);
                for(let n=0;n<=12;n++){const f=K.fitted('crane',K.fill([],n));
                  ctx.drawImage(K.paint(K.surface(w),f,{real:true}),10+n%5*280,10+Math.floor(n/5)*280);}
                return c.toDataURL()})()");
            if(pictures)return;
            await Click("ai");await Field("provider","1");
            await Shot("new-openai");
            Check(await Script("K.$('apiModel').value==='gpt-6.3-astra'&&K.$('apiURL').value==='https://api.openai.com/v1/chat/completions'&&K.$('apiURL').readOnly&&!K.$('apiKey').value&&!K.$('sendImage').checked")=="true","OpenAI endpoint and Astra prefilled, no secret in a fresh session");
            await Click("verifyOpenAI");
            Check(await Script("K.$('dialog').open&&K.$('notice').innerText.includes('API 密钥')")=="true","visibility check stops locally when key is missing");
            await Click("saveAI");
            Check(await Script("K.$('dialog').open&&K.$('notice').innerText.includes('API 密钥')")=="true","OpenAI requires a key and gives instructions");
            await Field("apiKey","Bearer example-qa-only");await Click("saveAI");
            Check(await Script("!K.$('dialog').open&&K.$('engine').innerText.includes('OpenAI')&&!JSON.stringify(localStorage).includes('example-qa-only')")=="true","save engine selection locally in memory with no network request");
            await Click("ai");Check(await Script("K.$('apiKey').value==='example-qa-only'")=="true","one Bearer prefix stripped");
            await Field("provider","0");await Click("saveAI");
            await Click("ai");await Field("provider","1");
            Check(await Script("K.$('apiKey').value===''")=="true","switch to local clears API credentials");await Click("close");
            await Script("K.$('toast').hidden=true");
            await Click("planner");
            Check(await Script("K.$('plSlots').children.length===4&&document.querySelectorAll('[data-plan=count]').length===13")=="true","start with existing four readings and 0 to 12 selector");
            await Plan("count","12");await Plan("slot","11");await Plan("group","1");await Plan("metric","oxygen");
            await Plan("count","2");await Plan("count","12");
            Check(await Script("K.$('plSlots').lastElementChild.innerText.includes('血氧')")=="true","re-expand restores the twelfth custom metric");
            await Plan("side","1");await Plan("style","tiger");await Plan("real","");
            Check(await Script("K.$('plFace').width===260&&K.$('plReal').classList.contains('on')")=="true","MIP preview uses exact device resolution");
            await Plan("group","2");await Shot("new-weather");
            await Resize(895,575);await Shot("new-small");
            Check(await Script("document.documentElement.scrollWidth<=innerWidth&&K.$('planner').scrollWidth<=K.$('planner').clientWidth+2&&document.querySelector('[data-plan=pair]').getBoundingClientRect().bottom<=innerHeight+1")=="true","small-window scrolling and primary action layout");
            await Resize(1380,866);await Plan("pair","");
            Check(await Script("K.app.project.faces.map(f=>f.panel).join()==='crane,tiger'&&K.app.project.faces.every(f=>f.fields.length===12&&f.fields[11]==='oxygen'&&new Set(f.fields).size===12)")=="true","make A and B with one set of twelve unique readings");
            await Script("K.$('toast').hidden=true");await Click("compare");await Shot("new-compare");await Click("compare");
            await Click("tab","data");await Shot("new-data");await Field("slot10","sunset");
            Check(await Script("K.app.project.faces[0].fields[10]==='sunset'&&K.app.project.faces[1].fields[10]!=='sunset'")=="true","edit item eleven on A, preserve B");
            await Field("slot11","steps");
            Check(await Script("K.app.project.faces[0].fields[0]==='oxygen'&&K.app.project.faces[0].fields[11]==='steps'")=="true","twelfth field swaps with first");
            await Field("slot11","none");
            Check(await Script("K.app.project.faces[0].fields.length===11&&!K.app.project.faces[0].fields.includes('none')")=="true","hide causes an adaptive reflow");
            await Click("undo");await Until("K.app.project.faces[0].fields.length===12");
            await Step("const c=K.$('large'),r=c.getBoundingClientRect(),m=K.geom(K.app.project.faces[0],600).slots[11];c.dispatchEvent(new MouseEvent('click',{clientX:r.x+r.width*m.x/600,clientY:r.y+r.height*m.y/600,bubbles:true}));");
            Check(await Script("document.querySelectorAll('[data-a=panelSwap]').length===46&&K.$('modalTitle').innerText.includes('第 12 项')")=="true","tap the last slot on the actual canvas");
            await Shot("new-pick");await Click("panelSwap","11|uv");
            Check(await Script("K.app.project.faces[0].fields[11]==='uv'")=="true","direct dial replacement");
            await Step("const p=K.app.project;window.savedArt=JSON.stringify(p);window.savedPixels=K.app.png('real');await K.app.restore(K.project(),false);await K.app.loadDesign(new File([savedArt],'twelve.keye'));K.$('toast').hidden=true;");
            Check(await Script("JSON.stringify(K.app.project)===savedArt&&K.app.png('real')===savedPixels")=="true","saved A/B design reopens with identical 260 px output");
            await Click("choose","1");await Click("planner");
            Check(await Script("document.querySelector('.plSide.on').dataset.key==='1'&&K.$('plName').innerText.includes('翡翠夜巡')")=="true","starting on B keeps the correct preview selected");
            await Plan("count","0");await Script("K.$('plDate').click()");await Plan("style","eclipse");await Shot("new-zero");
            await Plan("one","");
            Check(await Script("K.app.project.active===1&&K.app.project.faces[1].fields.length===0&&!K.app.project.faces[1].date&&!K.app.project.faces[1].rings&&JSON.stringify(K.app.project.faces[0])===JSON.stringify(JSON.parse(savedArt).faces[0])")=="true","one-face edit removes all readings on B only");
            Check(await Script("(()=>{let files=K.build(K.app.project,null,false).files;return !files['resources/SmallDigits.fnt']&&!files['resources/DayText.fnt']&&!files['source/Keye.mc'].includes('ActivityMonitor')})()")=="true","time-only watch project excludes unused fonts and data access");
            await Click("planner");await Plan("count","8");await Field("plDeck","3");
            await Plan("slot","0");await Plan("metric","wind");await Plan("one","");
            Check(await Script("K.app.project.faces[1].fields.join()==='wind,feels,humidity,rain,high,low,temp,pressure'")=="true","weather preset and selection swap");
            await Click("category","art");await Click("instrument","bau");
            Check(await Script("K.app.project.faces[1].fields.length===8&&K.app.project.faces[1].fields[0]==='wind'")=="true","switching templates keeps selected metrics");
            await Click("shuffle");
            Check(await Script("K.app.project.faces.every(f=>f.fields.length===8&&f.fields[0]==='wind')")=="true","shuffle does not discard custom selection");
            await Script("K.$('prompt').value='水墨仙鹤，10 个数据，步数、心率和血氧'");await Click("generate");
            Check(await Script("K.app.project.faces.every(f=>f.panel==='crane'&&f.fields.length===10&&f.fields.slice(0,3).join()==='steps,hr,oxygen')")=="true","ten-metric art request in Chinese");
            await Script("K.$('prompt').value='几何，12小时制，三项数据，心率、体感温度和日落'");await Click("generate");
            Check(await Script("K.app.project.faces.every(f=>f.panel==='bau'&&f.fields.join()==='hr,feels,sunset'&&f.hour12)")=="true","clock format is separate from Chinese data count");
            Check(await Script(@"(()=>{for(const n of [0,1,2,3,4,5,6,7,8,9,10,11,12]){let f=K.generate(K.project().faces[0],'星环 '+n+' 项数据');if(f.fields.length!==n)return false;}for(const prompt of ['13项数据','十三项','１００个指标']){try{K.wantedCount(prompt);return false}catch{}}return true;})()")=="true","quota range and full-width overflow");
            Check(await Script(@"(()=>{for(const key of Object.keys(K.readouts).filter(k=>k!=='none')){
                const p=K.project();p.faces[0]=K.fitted('wave',[key]);
                const files=K.build(p,null,false).files,m=files['manifest.xml'],src=files['source/Keye.mc'];
                if(m.includes('Positioning')!==K.positionIds.includes(key)||m.includes('SensorHistory')!==K.historyIds.includes(key)||/undefined|NaN|6482|2386|4\.76/.test(src)||src.includes('enableLocationEvents'))return false;
              }return true;})()")=="true","all 45 single-metric projects use only relevant permissions and never request GPS fixes");
            Check(await Script("(()=>{const a=K.fitted('crane',K.fill(['oxygen','week'],12)),b=K.generate(a,'改成海浪版画',{parts:['art']});return b.panel==='wave'&&b.fields.join()===a.fields.join()&&a.font===b.font&&a.text===b.text&&a.accent===b.accent})()")=="true","local partial artwork changes preserve typography, palette and a dozen fields");
            await Step("const p=K.project();p.faces=K.samplePair(0);p.faces[0].photo=true;p.ref=K.paint(K.surface(540),K.panelFace('eclipse')).toDataURL('image/jpeg',.84);window.artPhoto=p.ref;await K.app.restore(p,false);");
            await Click("planner");await Plan("count","9");await Plan("one","");
            Check(await Script("K.app.project.faces[0].fields.length===9&&K.app.project.faces[0].photo&&K.app.project.ref===artPhoto")=="true","reflow with a custom background retains the reference");
            var geo=await Script(@"(()=>{
 const errors=[],stats={},widths=[...new Set(K.devices.map(t=>t.size))];let count=0;
 const report=(key,f,w,n,extra)=>{stats[key]=(stats[key]||0)+1;if(!errors.some(q=>q[0]===key))errors.push([key,f.panel,n,w,f.size,f.shift,f.dataSize,f.date,f.label,extra]);};
 for(const v of K.studios)for(let n=0;n<=12;n++)for(const w of widths)
 for(const size of [75,100,110])for(const shift of [-2,2])for(const dataSize of [90,110])for(const dateType of ['zh','en','none'])for(const label of ['','向山而行']){
  const f=Object.assign(K.fitted(v.id,K.fill([],n)),{size,shift,dataSize,label,date:dateType!=='none',dateStyle:dateType,rings:n>0});
  const g=K.geom(f,w);count++;
  const boxes=[];
  const box=(x,y,b,h,name)=>boxes.push([x-b/2,y-h/2,x+b/2,y+h/2,name]);
  if(g.slots.length!==n||g.raw.length!==n)report('count',f,w,n);
  box(g.cx,g.y,g.time.w*4+g.gap,g.time.h,'time');
  if(f.date)box(g.cx,g.dy,g.date.w*(dateType==='en'?9:8),g.date.h,'date');
  if(label)box(g.cx,g.barY,.314*w,.031*w,'footer');
  for(const [i,m] of g.slots.entries()){
    box(m.x,m.y,5*g.data.w,g.data.h,'reading');
    box(m.x,m.ly,(g.compact?.147:.173)*w,(g.compact?.037:.04)*w,'title');
  }
  for(const [i,a] of boxes.entries()){
    for(const x of [a[0],a[2]])for(const y of [a[1],a[3]]){
      const radius=Math.hypot(x-w/2,y-w/2);
      if(radius>w/2+.51)report('clip '+a[4],f,w,n,[x,y,radius]);
      if(f.rings&&radius>.466*w&&Math.abs(y-w*.5)<.88*Math.abs(x-w*.5))report('rim '+a[4],f,w,n,[x,y,radius]);
    }
    for(let j=i+1;j<boxes.length;j++){
      const b=boxes[j];
      const ov=Math.min(Math.min(a[2],b[2])-Math.max(a[0],b[0]),Math.min(a[3],b[3])-Math.max(a[1],b[1]));
      if(ov>.50)report('overlap '+a[4]+' '+b[4],f,w,n,[a,b,ov]);
    }
  }
 }
 return {count,errors,stats};
})()");
            Console.WriteLine("Adaptive "+geo);
            Check(geo.Contains("\"errors\":[]"),"adaptive geometry, bounds, title, footer, date and ring clearance");
            await Script("localStorage.clear()");
        }
    }
}
#endif
