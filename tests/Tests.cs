#if TEST
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Drawing;
using System.Threading.Tasks;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
namespace Keye {
    using Map=Dictionary<string,object>;
    internal static partial class Tests {
        static void Check(bool cond,string label){if(!cond)throw new Exception(label);Console.WriteLine("PASS  "+label);}
        internal static int Native(string[] args) {
            var outDir=Path.GetFullPath(args[1]);Directory.CreateDirectory(outDir);
            if(args.Length>2&&args[2]=="--delivery")return DeliveryChecks(outDir,args.Skip(3).ToArray()).GetAwaiter().GetResult();
            if(args.Length>2&&args[2]=="--online")return OnlineChecks(outDir,args.Skip(3).ToArray()).GetAwaiter().GetResult();
            if(args.Length>2&&args[2]=="--setup")return SetupChecks(outDir,args.Skip(3).ToArray()).GetAwaiter().GetResult();
            if(args.Length>2&&args[2]=="--downloads")return SetupDownloads(outDir).GetAwaiter().GetResult();
            if(args.Length==6&&args[2]=="--local-matrix"){
                SdkConfig.Sandbox=Path.Combine(outDir,"matrix-pc");
                SdkConfig.SetFolder("java",Path.GetFullPath(args[3]));
                SdkConfig.SetFolder("sdk",Path.GetFullPath(args[4]));
                foreach(string id in Storage.ModelIds()){
                    string file=ToolChecks.ProfilePath(Path.GetFullPath(args[5]),id);
                    if(ToolChecks.Profile(file,id))SdkConfig.SetFolder("profile."+id,file);
                }
                return CompileMatrix(outDir,"");
            }
            if(args.Length>2&&args[2]=="--art-debug")return ArtDebug(outDir,args.Skip(3).ToArray());
            if(args.Length>3&&args[2]=="--frame-debug"){
                SdkConfig.Sandbox=Path.Combine(outDir,"matrix-pc");
                return ArtDebug(outDir,args.Skip(3).ToArray());
            }
            if(args.Length>2&&args[2]=="--art-examples")return CompileExamples(outDir,true);
            if(args.Length>2&&args[2]=="--examples")return CompileExamples(outDir);
            if(args.Length>2&&args[2]=="--tour")return Tour(outDir,args.Skip(3).ToArray());
            if(args.Length>2&&args[2]=="--matrix")return CompileMatrix(outDir,args.Length>3?args[3]:"");
            if(args.Length>2&&args[2]=="--simulate")return Simulate(outDir,args.Length>=4?args[3]:"sample.json");
            if(args.Length>2&&args[2]=="--wpd"){
                var devices=PortableWatch.Connected();
                Console.WriteLine("Garmin devices: "+devices.Count);
                foreach(var id in devices)using(var dev=new PortableWatch(id,false)){
                    foreach(var store in dev.AppStores()){
                        var apps=dev.Items(store.Item1);
                        Console.WriteLine("Definition: "+store.Item2.Length+" bytes; apps objects: "+apps.Count+"; PRG files: "+apps.Count(x=>(x.File??x.Title).EndsWith(".prg",StringComparison.OrdinalIgnoreCase)));
                        if(args.Length>3){
                            var matched=apps.Where(x=>x.Match(args[3])).ToList();
                            Console.WriteLine("Same name: "+matched.Count);
                            if(matched.Count==1)Console.WriteLine("SHA256 of readback: "+App.Hash(dev.Read(matched[0].Id,8000000)));
                        }
                    }
                }
                return 0;
            }
            if(args.Length>2&&args[2]=="--probe"){
                var test=SdkConfig.Detect("fenix7pro");
                if(args.Length>3)test.Profile=Path.GetFullPath(args[3]);
                var found=WatchLink.Scan(test,null,null);
                Console.WriteLine("USB match: "+found.Ok+"   "+found.Target+"   "+found.Message);
                return found.Ok?0:1;
            }
            var root=Path.Combine(outDir,"scratch-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(root);
            try {
                Check(WatchLink.Match("fenix7pro","fēnix 7 Pro","",null),"target model");
                Check(!WatchLink.Match("fenix7pro","fēnix 7X Pro","",null),"reject other size");
                Check(!WatchLink.Match("fenix7pro","fēnix 7","",null),"reject other model");
                NativeChecks(root);
                var fake=Path.Combine(root,"example");File.WriteAllText(fake,"test data");
                WatchLink.CopyVolume(fake,root,"KY123456.PRG");
                File.WriteAllText(fake,"changed");bool failed=false;
                try{WatchLink.CopyVolume(fake,root,"KY123456.PRG");}catch(IOException){failed=true;}
                Check(failed&&File.ReadAllText(Path.Combine(root,"KY123456.PRG"))=="test data","create only, no overwrite");
                var key=Toolchain.SigningKey(root);
                Check(key.Length>2000&&Toolchain.SigningKey(root).SequenceEqual(key),"DPAPI signing key round trip");
                var cfg=SdkConfig.Detect("fenix7pro");
                Console.WriteLine("Java: "+(cfg.Java!=null)+" SDK: "+cfg.Version+" profile: "+(cfg.Profile!=null));
                if(args.Length>2&&(args[2]=="--compile"||args[2]=="--release")){
                    bool release=args[2]=="--release";
                    var bundle=App.Json().Deserialize<Map>(File.ReadAllText(Path.Combine(outDir,"sample.json")));
                    string file=Toolchain.Compile(bundle,cfg,Path.Combine(root,"compile"),release?Path.Combine(App.Home,"Signing"):Path.Combine(outDir,"keys"),!release,CancellationToken.None).GetAwaiter().GetResult();
                    File.Copy(file,Path.Combine(outDir,release?"Keye-release.prg":"Keye-test.prg"),true);
                    Check(File.Exists(file),"Connect IQ build");
                }
                return 0;
            }finally{if(Directory.Exists(root))Directory.Delete(root,true);}
        }
        static WebView2 web;static Form form;static string dir;
        static async Task<string> Script(string s) {
            var r=await web.ExecuteScriptAsync("(()=>{try{const value=("+s+");return value===undefined?'__undefined__':value;}catch(e){return 'ERR:'+(e.stack||e.message);}})()");
            if(r.StartsWith("\"ERR:"))throw new Exception(r);
            if(r=="null")throw new Exception("Invalid test expression or unexpected null: "+s.Substring(0,Math.Min(130,s.Length)));
            return r;
        }
        static async Task Click(string a,string v=null){
            var selector="[data-a="+a+"]"+(v==null?"":"[data-v=\""+v+"\"]");
            await Script("document.querySelector('"+selector+"').click()");await Task.Delay(55);
        }
        static async Task Shot(string file) {
            await Task.Delay(300);
            using(var fs=File.Create(Path.Combine(dir,file+".png")))await web.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,fs);
            Console.WriteLine(file+" "+await Script("[innerWidth,innerHeight,document.querySelector('.editor').scrollHeight,document.querySelector('.editor').clientHeight]"));
        }
        static async Task Resize(int w,int h){
            form.ClientSize=new Size(w,h);await Task.Delay(230);
            var factor=Convert.ToDouble(await Script("devicePixelRatio"),System.Globalization.CultureInfo.InvariantCulture)/web.ZoomFactor;
            web.ZoomFactor=1.0/factor;await Task.Delay(150);
        }
        internal static async Task Run(Form host,WebView2 view,string[] args) {
            form=host;dir=Path.GetFullPath(args[0]);web=view;
            if(args.Length>1&&args[1]=="--setup-ui")SdkConfig.Sandbox=Path.Combine(dir,"pc-"+Guid.NewGuid().ToString("N").Substring(0,8));
            await Resize(1380,866);
            for(int i=0;i<80;i++){
                if(await Script("!!window.K?.app")=="true")break;
                await Task.Delay(100);
            }
            Check(await Script("!!window.K?.app")=="true","startup completed");
            // Only the isolated test profile is used. Reset leftovers from interrupted UI runs.
            if(await Script("!!localStorage.getItem('keye.draft')")=="true"){
                await Step("localStorage.clear();await K.app.restore(K.project(),false);K.$('saveState').textContent='本机草稿';K.$('toast').hidden=true;");
            }
            if(await Script("K.app.project.faces.every(f=>K.flexible(f))")=="true"){
                Check(await Script("K.app.project.faces.map(f=>f.arrange).join()==='bow,orbit'&&K.app.project.faces.every(f=>f.fields.length===7)")=="true","fresh project features two free-form examples");
                await Shot("welcome");
            }
            await Step("await K.app.restore(K.project(),false);");
            await Shot("home");
            Check(await Script("!!window.K?.app")=="true","WebView2 app initialized");
            Console.WriteLine(await Script("Array.from(document.fonts).map(x=>[x.family,x.status])"));
            Check(await Script("Array.from(document.fonts).every(f=>f.status==='loaded')")=="true","all bundled fonts ready");
            Console.WriteLine(await Script("document.querySelector('.case').naturalWidth"));
            Check(await Script("document.querySelector('.case').naturalWidth>1000")=="true","embedded image");
            if(args.Length>1&&args[1]=="--quick")return;
            if(args.Length>1&&args[1]=="--check-designs"){await CheckDesigns(args.Skip(2).ToArray());return;}
            if(args.Length>1&&args[1]=="--workspace"){await Workspace(args.Skip(2).ToArray());return;}
            if(args.Length>1&&args[1]=="--reopen"){await Reopen();return;}
            if(args.Length>1&&args[1]=="--setup-ui"){await SetupUi(args.Skip(2).ToArray());return;}
            if(args.Length>1&&(args[1]=="--forms"||args[1]=="--arrangements")){await Forms(args[1]=="--forms");return;}
            if(args.Length>1&&args[1]=="--rotation"){await Rotation();return;}
            if(args.Length>1&&args[1]=="--visual-proof"){await CompareExportedArtwork();return;}
            if(args.Length>1&&args[1]=="--showcase"){await Showcase();return;}
            if(args.Length>1&&args[1]=="--studio-export"){await ArtBuilds();return;}
            if(args.Length>1&&(args[1]=="--atelier"||args[1]=="--studio-art")){await Atelier(args[1]=="--studio-art");return;}
            if(args.Length>1&&(args[1]=="--panels"||args[1]=="--art")){await Panels(args[1]=="--art");return;}
            if(args.Length>1&&args[1]=="--extended"){await Extended();return;}
            if(args.Length>1&&args[1]=="--pictures"){await Pictures();return;}
            var input=await Script("K.build(K.app.project,K.app.ref,false)");
            var bundle=App.Json().Deserialize<Map>(input);
            File.WriteAllText(Path.Combine(dir,"sample.json"),input);
            File.WriteAllBytes(Path.Combine(dir,"sample.zip"),Storage.Archive(bundle));
            Storage.WriteProject(bundle,Path.Combine(dir,"sample"));
            File.WriteAllBytes(Path.Combine(dir,"face.png"),Storage.Png(App.Json().Deserialize<string>(await Script("K.app.png('face')"))));
            File.WriteAllBytes(Path.Combine(dir,"compare.png"),Storage.Png(App.Json().Deserialize<string>(await Script("K.app.png('both')"))));
            File.WriteAllText(Path.Combine(dir,"sample.keye"),await Script("K.app.project"));
            if(args.Length>1&&args[1]=="--sample")return;
            await Click("compare");await Shot("dual");await Click("compare");
            await Click("view","real");await Script("document.getElementById('toast').hidden=true");await Shot("mip");
            await Click("view","visual");await Click("tab","data");await Shot("data");
            await Click("set","2");Check(await Script("K.app.project.faces[0].data.join(',')==='steps,floors,km'")=="true","data preset");
            await Click("undo");await Click("tab","font");await Click("font","orbit");await Shot("type");
            await Click("undo");await Click("tab","style");await Click("partial");await Shot("part");
            await Click("redesign");await Task.Delay(230);
            Check(await Script("K.app.project.faces[0].seed!==720&&K.app.project.faces[0].font==='anton'&&K.app.project.faces[1].seed===128")=="true","scoped redesign");
            await Click("undo");await Click("device");await Shot("device");await Click("deviceSet","fr965");
            await Click("ambient");await Shot("ambient");await Click("ambient");await Click("undo");
            await Click("ai");await Shot("ai");await Click("close");await Click("export");await Shot("export");await Click("close");
            await Script("document.getElementById('toast').hidden=true");
            await Click("watch");
            for(int i=0;i<110&&await Script("!!document.getElementById('scanning')")=="true";i++)await Task.Delay(100);
            await Shot("watch"); Console.WriteLine(await Script("document.getElementById('modal').innerText"));
            await Click("close");
            await Resize(1040,680);await Shot("compact");
            await Resize(895,575);await Shot("small");
            await Resize(1600,1000);await Shot("wide");
            await Resize(1380,866);
            for(int i=0;i<6;i++){
                var name=KName(i);
                await Click("theme",name);
                File.WriteAllBytes(Path.Combine(dir,name+".png"),Storage.Png(App.Json().Deserialize<string>(await Script("K.app.png('face')"))));
            }
            await Click("theme","summit");
            await Script("localStorage.clear()");
            Console.WriteLine("Visual test suite completed.");
        }
        static string KName(int i)=>new[]{"summit","ocean","forest","orbit","pace","pure"}[i];
    }
}
#endif
