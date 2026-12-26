#if TEST
using System;
using System.IO;
using System.Threading.Tasks;
namespace Keye {
    internal static partial class Tests {
        static int CompileExamples(string dir,bool flexible=false){
            string source=Path.Combine(dir,flexible?"art-builds":"example-builds");
            var config=SdkConfig.Detect("fenix7pro");
            var cases=Directory.GetFiles(source,"*.json");Check(cases.Length==(flexible?14:6),"expected number of independent examples");
            var ids=new System.Collections.Generic.HashSet<string>();
            foreach(var file in cases){
                var bundle=App.Json().Deserialize<System.Collections.Generic.Dictionary<string,object>>(File.ReadAllText(file));
                Check(ids.Add(App.Str(bundle,"uid"))&&App.Str(bundle,"id")=="fenix7pro","independent UID and exact device for "+Path.GetFileNameWithoutExtension(file));
                string temp=Path.Combine(source,"scratch-"+Guid.NewGuid().ToString("N"));
                try{
                    var path=Toolchain.Compile(bundle,config,temp,Path.Combine(App.Home,"Signing"),false,System.Threading.CancellationToken.None).GetAwaiter().GetResult();
                    var prg=File.ReadAllBytes(path);
                    File.WriteAllBytes(Path.ChangeExtension(file,"prg"),prg);
                    Check(prg.Length>1000&&!File.Exists(Path.Combine(temp,"developer.der")),App.Str(bundle,"short")+" "+prg.Length+" bytes, SHA-256 "+App.Hash(prg));
                }finally{if(Directory.Exists(temp))Directory.Delete(temp,true);}
            }
            return 0;
        }
        static async Task Panels(bool onlyArt) {
            await Step("localStorage.clear();await K.app.restore(K.project(),false);");
            Check(await Script("K.panels.length===6 && K.panelFace('expedition').fields.length===8")=="true","six instrument templates loaded");
            var list=new[]{"expedition","pulse","trek","weather","chrono","flight"};
            foreach(var key in list){
                await Step("const p=K.project();p.faces[0]=K.panelFace('"+key+"');await K.app.restore(p,false);");
                await Png("pro-"+key,"K.app.png('face')");
                await Png("mip-"+key,"K.app.png('real')");
            }
            await Png("examples",@"(()=>{const c=K.surface(1536,1024),ctx=c.getContext('2d');
              ctx.fillStyle='#eaece8';ctx.fillRect(0,0,1536,1024);
              K.panels.forEach(({id},i)=>ctx.drawImage(K.paint(K.surface(494),K.panelFace(id),{w:494}),i%3*512+9,Math.floor(i/3)*512+9));
              return c.toDataURL()})()");
            await Png("mip-examples",@"(()=>{const c=K.surface(840,560),ctx=c.getContext('2d');
              ctx.fillStyle='#eaece8';ctx.fillRect(0,0,840,560);
              K.panels.forEach(({id},i)=>ctx.drawImage(K.paint(K.surface(260),K.panelFace(id),{real:true}),i%3*280+10,Math.floor(i/3)*280+10));
              return c.toDataURL()})()");
            await Step("await K.app.restore(K.project(),false);");
            await Click("category","pro");await Click("instrument","expedition");
            await Click("choose","1");await Click("category","pro");await Click("instrument","pulse");await Click("choose","0");
            await Shot("pro-studio");
            await Step("const c=K.$('large'),r=c.getBoundingClientRect();c.dispatchEvent(new MouseEvent('click',{clientX:r.x+r.width*.258,clientY:r.y+r.height*.318,bubbles:true}));document.activeElement.blur();");
            Check(await Script("document.querySelectorAll('[data-a=panelSwap]').length===46")=="true","tap on instrument opens all 45 readings plus hide");
            await Shot("pro-metrics");
            await Click("panelSwap","0|days");
            Check(await Script("K.app.project.faces[0].fields[0]==='days'&&K.app.project.faces[1].fields[0]==='steps'")=="true","pick from dial changes only the selected field");
            await Click("undo");await Click("compare");await Shot("pro-compare");await Click("compare");
            await Click("tab","data");await Shot("pro-data");
            await Field("slot0","steps");
            Check(await Script("K.app.project.faces[0].fields[3]==='alt'&&K.app.project.faces[0].fields[0]==='steps'")=="true","custom instrument field swap");
            await Click("undo");
            if(onlyArt){await Script("localStorage.clear()");return;}
            await InstrumentChecks();
            var titles=new[]{"雪峰全览和心率矩阵","山径海拔和深蓝气象","机械三眼和双时夜航"};
            string examples=Path.Combine(dir,"example-builds");Directory.CreateDirectory(examples);
            for(int n=0;n<3;n++){
                await Step("const p=K.project();p.title='"+titles[n]+"';p.faces=[K.panelFace('"+list[n*2]+"'),K.panelFace('"+list[n*2+1]+"')];await K.app.restore(p,false);");
                File.WriteAllText(Path.Combine(dir,"pair-pro-"+n+".keye"),await Script("K.app.project"));
                for(int side=0;side<2;side++){
                    var key=list[n*2+side];
                    string bundleText=await Script("(()=>{const p=K.app.project;p.active="+side+";return K.build(p,null,false)})()");
                    var bundle=App.Json().Deserialize<System.Collections.Generic.Dictionary<string,object>>(bundleText);
                    File.WriteAllText(Path.Combine(examples,key+".json"),bundleText);
                    File.WriteAllBytes(Path.Combine(examples,key+".zip"),Storage.Archive(bundle));
                }
                await Png("pair-pro-"+n,"K.app.png('both')");
                await Png("share-pro-"+n,"K.app.png('share')");
                await Step("const x=K.app.project;await K.app.restore(K.project(),false);await K.app.loadDesign(new File([JSON.stringify(x)],'instruments.keye'));if(JSON.stringify(K.app.project)!==JSON.stringify(x))throw Error('roundtrip')");
            }
            foreach(var key in list)await BuildVariant("pro-"+key,"p.faces[0]=K.panelFace('"+key+"');");
            await BuildVariant("pro-extras","p.faces[0]=K.panelFace('weather');p.faces[0].fields=['resp','days','solar','low','body','stress','recovery','alt']");
            await BuildVariant("pro-fr965","p.device='fr965';p.faces[0]=K.panelFace('pulse');");
            await BuildVariant("pro-fr255s","p.device='fr255s';p.faces[0]=K.panelFace('flight');p.faces[0].zone=-210;");
            await BuildVariant("pro-fenix6","p.device='fenix6';p.faces[0]=K.panelFace('expedition');");
            await Script("localStorage.clear()");
        }
    }
}
#endif
