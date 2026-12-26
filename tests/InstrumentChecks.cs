#if TEST
using System;
using System.IO;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
namespace Keye {
    using Map=Dictionary<string,object>;
    internal static partial class Tests {
        static async Task InstrumentChecks(){
            string geo=await Script(@"(()=>{
              let count=0,errors=[];
              for(const t of K.panels)for(const w of [...new Set(K.devices.map(t=>t.size))])
              for(const size of [75,100,110])for(const shift of [-2,0,2])for(const dataSize of [90,100,110])for(const dateStyle of ['en','zh']){
                const f={...K.panelFace(t.id),size,shift,dataSize,dateStyle};
                const g=K.geom(f,w),a=[];count++;
                const add=(x,y,width,h,tag)=>a.push([x-width/2,y-h/2,x+width/2,y+h/2,tag]);
                add(g.cx,g.y,g.time.w*4+g.gap,g.time.h,'clock');
                add(g.cx,g.dy,g.date.w*(dateStyle==='en'?9:8),g.date.h,'date');
                add(g.cx,g.barY,.351*w,.035*w,'sign');
                for(const [i,m] of g.slots.entries()){
                  const cap=m.fixed?(m.id==='battery'||m.id==='goal'?4:m.id==='hr'?3:5):5;
                  add(m.x,m.y,g.data.w*cap,g.data.h,'data'+i);
                  add(m.x,m.ly,m.gauge?.047*w:.142*w,m.gauge?.047*w:.039*w,'label'+i);
                }
                if(g.hands)add(g.hands.x,g.hands.y,g.hands.r*1.56,g.hands.r*1.56,'hands');
                if(g.chart){const q=g.chart;add((q.x+q.right)*.5,(q.y+q.bottom)*.5,q.right-q.x,q.bottom-q.y,'plot')}
                if(g.zone){add(g.zone.x,g.zone.y,g.data.w*5,g.data.h,'utc');add(w*.3445,.5745*w,.279*w,.075*w,'name')}
                for(const [i,b] of a.entries()){
                  function report(k){if(errors.length<3)errors.push([t.id,w,size,shift,dataSize,b[4],k]);}
                  for(const x of [b[0],b[2]])for(const y of [b[1],b[3]]){
                    const radius=Math.hypot(x-w/2,y-w/2);
                    if(radius>w/2+.5||Math.abs(x-w/2)>w*.236&&radius>w*.444)report('clip');
                  }
                  for(const q of a.slice(i+1)){
                    const ov=Math.min(Math.min(b[2],q[2])-Math.max(b[0],q[0]),Math.min(b[3],q[3])-Math.max(b[1],q[1]));
                    if(ov>.49)report(q[4]);
                  }
                }
              }
              return {count,errors};
            })()");
            Console.WriteLine("Instruments "+geo);
            Check(geo.Contains("\"errors\":[]"),"instrument time, date, arcs, five-digit values, labels, charts and subdial geometry");
            Check(await Script(@"(()=>{
              for(const t of K.panels)for(const d of [K.device('fr255s'),K.device('fenix7pro'),K.device('fr965')])for(const name of Object.keys(K.readouts)){
                const f=K.panelFace(t.id);
                f.fields=f.fields.map(()=>name);f.date=false;f.rings=false;
                const s=K.source(f,d);
                if(/undefined|NaN|6482|2386|4\.76|sampleBpm|sampleAlt/.test(s))return false;
                if(s.includes('var info =')===false&&s.includes('info.'))return false;
                if(!s.includes('private var _data')&&s.includes('_data,'))return false;
              }return true;
            })()")=="true","all instrument metrics across 3 devices emit real readings only");
            Check(await Script("K.tzClock({zone:-210},K.demo)==='22:38'&&K.tzClock({zone:345},K.demo)==='07:53'")=="true","second clock supports half and quarter hour offsets across midnight");
            Check(await Script("K.generate(K.face('summit',1),'双时区 UTC+5:30').zone===330&&K.generate(K.face('forest',1),'健康心率曲线').panel==='pulse'")=="true","local prompts create appropriate dashboard");
            Check(await Script("K.generate(K.panelFace('pulse'),'蓝色',{parts:['color']}).fields.join()===K.panelFace('pulse').fields.join()")=="true","instrument partial edits preserve data");
            Check(await Script("K.panels.every(t=>{const p=K.project();p.faces[0]=K.panelFace(t.id);return K.build(p,null,false).files['manifest.xml'].includes('SensorHistory')===['expedition','pulse','trek'].includes(t.id)})")=="true","request sensor history permission only when used");
        }
        // Test-only. Start the Garmin simulator once. File > Kill App advances the sequence.
        static int Tour(string root,string[] ids) {
            if(ids.Length<1)throw new Exception("Specify test case names.");
            var cfg=SdkConfig.Detect("fenix7pro");
            if(!cfg.CanSimulate)throw new Exception("Missing fēnix 7 Pro runtime");
            var dir=Path.Combine(root,"tour-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(dir);
            var jobs=new List<string>();
            try{
                foreach(string id in ids){
                    if(!System.Text.RegularExpressions.Regex.IsMatch(id,"^[a-z0-9-]+$"))throw new Exception("Invalid case id");
                    var bundle=App.Json().Deserialize<Map>(File.ReadAllText(Path.Combine(root,"matrix","pro-"+id+".json")));
                    string output=Path.Combine(dir,id);
                    jobs.Add(Toolchain.Compile(bundle,cfg,output,Path.Combine(root,"keys"),true,CancellationToken.None).GetAwaiter().GetResult());
                    Console.WriteLine("Ready "+id);
                }
                var shell=Path.Combine(cfg.Bin,"shell.exe");
                foreach(var prg in jobs){
                    if(System.Diagnostics.Process.GetProcessesByName("simulator").Length==0)throw new Exception("Start the simulator first.");
                    Console.WriteLine("Simulating "+Path.GetFileName(Path.GetDirectoryName(prg)));
                    var console=Toolchain.RunJava(cfg,Path.GetDirectoryName(prg),"com.garmin.monkeybrains.monkeydodeux.MonkeyDoDeux","-f \""+prg+"\" -d fenix7pro -s \""+shell+"\"",360000,CancellationToken.None).GetAwaiter().GetResult();
                    Console.WriteLine(console);
                    if(console.IndexOf("Unhandled Exception",StringComparison.OrdinalIgnoreCase)>=0)throw new Exception("Simulator runtime error.");
                }
                return 0;
            }finally{if(Directory.Exists(dir))Directory.Delete(dir,true);}
        }
    }
}
#endif
