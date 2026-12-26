#if TEST
using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
namespace Keye {
    internal static partial class Tests {
        static async Task CheckDesigns(string[] paths){
            if(paths.Length==0)throw new ArgumentException("Provide .keye sample files");
            foreach(var path in paths){
                var file=new FileInfo(path);
                if(!string.Equals(file.Extension,".keye",StringComparison.OrdinalIgnoreCase)||file.Length>7600000)throw new ArgumentException("Invalid sample");
                var input=App.Json().Serialize(File.ReadAllText(file.FullName));
                await Step("const text="+input+@";
                    const raw=JSON.parse(text);
                    await K.app.loadDesign(new File([text],'sample.keye',{type:'application/json'}));
                    const p=K.app.project,d=K.device(p.device);
                    if(p.device!==raw.device||p.active!==(raw.active||0))throw Error('target changed');
                    for(const [i,f] of p.faces.entries()){
                        const expected=raw.faces[i],motion=expected.motion||'off';
                        if(f.motion!==motion||f.panel!==expected.panel||JSON.stringify(f.fields||f.data)!==JSON.stringify(expected.fields||expected.data))throw Error('changed fields or motion');
                        const report=K.designReport(f,d,null);
                        if(!Number.isFinite(report.min)||!report.rows.length)throw Error('inspection failed');
                        if(K.source(f,d).includes('rimDot')!==(motion!=='off'))throw Error('motion in export');
                        const preview=K.paint(K.surface(d.size),f,{d,real:true});
                        if(preview.width!==d.size||preview.toDataURL().length<1000)throw Error('blank preview');
                    }");
                Console.WriteLine("PASS  both designs, diagnostic and watch source "+file.Name);
            }
        }
        static async Task SaveToShelf(string name,string action="shelfSave"){
            await Click("shelf");await Until("K.$('workCount')?.textContent.includes('件')");
            await Click(action);await Until("K.$('workName')");
            await Script("K.$('workName').value="+App.Json().Serialize(name));
            await Click("shelfConfirm");await Until("!K.$('dialog').open");
        }
        static async Task Reopen(){
            await Click("shelf");await Until("K.$('workCount')?.textContent.includes('件')");
            Check(await Script("document.querySelectorAll('.workCard').length===3&&document.querySelectorAll('.workStar.filled').length===1")=="true","separate process restored local projects and favourite");
            await Script("Array.from(document.querySelectorAll('.workCard')).find(c=>c.textContent.includes('随身照片')).querySelector('.workThumb').click()");
            await Until("!K.$('dialog').open");
            Check(await Script("K.app.project.faces[0].photo&&!!K.app.ref&&K.app.project.ref.startsWith('data:image/jpeg')&&K.app.project.measurements[0].end===72")=="true","photo and measurements survive WebView restart");
            await Shot("recovered-photo");
        }
        static async Task Workspace(string[] args){
            SdkConfig.Sandbox=Path.Combine(dir,"test-pc");
            await Step(@"await new Promise((ok,no)=>{const req=indexedDB.deleteDatabase('keye-portfolio');req.onsuccess=ok;req.onerror=no;});
                window.act=(a,v='')=>K.app.action({dataset:{a,v}});
                window.hasRoom=()=>[document.querySelector('.top'),document.querySelector('.stageFoot'),K.$('modal')].every(el=>el.scrollWidth<=el.clientWidth+2);
                window.dynamicProject=(j)=>{const p=K.project();p.faces=K.samplePair(j);p.title=K.examples[j][0];return p;};
                await K.app.restore(dynamicProject(10),false);");
            var legacy=await Script("(()=>{const p=K.project();delete p.faces[0].motion;p.faces[1].motion='bad';return K.fromFile(p).faces.every(f=>f.motion==='off')})()");
            Check(legacy=="true","legacy and undefined motion are static");
            await Click("shelf");await Until("document.querySelector('.workEmpty')");
            await Shot("shelf-empty");await Click("close");
            await Click("library");await Script("document.querySelector('[data-case=\"10\"]').click()");
            await Shot("motion-cases");await Script("document.querySelector('[data-sample=both]').click()");
            Check(await Script("K.app.project.faces.map(f=>f.motion).join()==='comet,tide'")=="true","dynamic case loaded");
            await Click("motion");
            await Script("document.querySelector('[data-mode=solar]').click()");
            await Until("K.$('motionTime').textContent.includes('昼夜')");
            await Shot("motion");await Script("K.$('useMotion').click()");
            Check(await Script("K.app.project.faces.map(f=>f.motion).join()==='solar,tide'")=="true","only active motion is edited");
            await Click("undo");await Until("K.app.project.faces[0].motion==='comet'");
            await Click("motion");await Script("document.querySelector('[data-mode=duet]').click()");
            await Resize(895,575);await Shot("motion-small");
            Check(await Script("hasRoom()&&K.$('useMotion').getBoundingClientRect().bottom<=innerHeight")=="true","compact window motion actions accessible");
            await Click("close");await Resize(1380,866);
            Check(await Script("K.app.project.faces[0].motion==='comet'")=="true","cancel leaves original unchanged");
            Check(await Script(@"(()=>{const d=K.device('fr965'),stamp=(f,m,ambient)=>K.paint(K.surface(400),f,{d,clock:{...K.demo,m,stepPct:m,battery:m},w:400,ambient}).toDataURL();
                return [10,11].flatMap(j=>K.samplePair(j)).every(f=>{const plain={...f,motion:'off'},a=K.surface(400),b=K.surface(400),g=K.geom(f,400);
                K.drawMotion(a.getContext('2d'),f,g,{h:10,m:6,stepPct:80,battery:10});K.drawMotion(b.getContext('2d'),f,g,{h:10,m:42,stepPct:30,battery:95});
                return a.toDataURL()!==b.toDataURL()&&stamp(f,25,true)===stamp(plain,25,true)&&stamp(f,25,false)!==stamp(plain,25,false)&&
                  K.source(f,d).includes('rimDot')&&!K.source(plain,d).includes('rimDot')&&K.source(f,d).indexOf('if (_sleeping)')<K.source(f,d).indexOf('dc.drawBitmap');});})()")=="true","four moving layers, sleep ignores motion, real generated source");
            await Step("const p=dynamicProject(10);p.device='fr965';await K.app.restore(p,false);K.$('toast').hidden=true;");
            await SaveToShelf("星际晚风");
            await Step("window.first=K.app.project.id;await act('shelf');await act('shelfStar',first);await act('close');");
            for(int i=0;i<7;i++){
                await Step("await act('shelfSave');K.$('workName').value='星际晚风 "+i+"';await act('shelfConfirm','save');");
            }
            await Step("await act('shelf');await act('shelfHistory',first);");
            await Shot("history");
            Check(await Script("document.querySelectorAll('[data-a=shelfVersion]').length===6&&K.$('modal').textContent.includes('星际晚风 1')&&!K.$('modal').textContent.includes('星际晚风 0')")=="true","history capped at five plus latest");
            await Script("document.querySelectorAll('[data-a=shelfVersion]')[2].click()");
            await Until("K.app.project.title==='星际晚风 4'&&!K.$('dialog').open");
            await Step("await act('shelf');await act('shelfRescue');");
            Check(await Script("K.app.project.title==='星际晚风 6'")=="true","restore pre-switch draft");
            await Step("await act('shelf');await act('shelfMore',first);await act('shelfRename',first);K.$('workName').value='星际晚风';await act('shelfRenameOK',first);await act('close');");
            await Click("choose","1");await SaveToShelf("海浪之旅","shelfCopy");
            Check(await Script("first!==K.app.project.id&&K.app.project.title==='海浪之旅'")=="true","save copy has its own identity");
            await Step("const p=dynamicProject(11);p.device='fenix7pro';p.active=1;await K.app.restore(p,false);");
            await SaveToShelf("冰原步道");
            await Step("const p=dynamicProject(11);p.device='fr255s';await K.app.restore(p,false);");
            await SaveToShelf("晨光与飞羽");
            await Click("shelf");await Until("document.querySelectorAll('.workCard').length===4");
            await Shot("shelf");await Resize(895,575);
            Check(await Script("hasRoom()")=="true","compact portfolio fits");await Shot("shelf-small");
            await Click("shelfFilter");
            Check(await Script("document.querySelectorAll('.workCard').length===1")=="true","filter favourite");
            await Click("shelfFilter");
            await Script("(()=>{const e=K.$('workQuery');e.value='冰原';e.dispatchEvent(new Event('input'))})()");
            Check(await Script("K.$('workGrid').textContent.includes('冰原步道')&&!K.$('workGrid').textContent.includes('星际晚风')")=="true","search title and style");
            await Click("close");await Resize(1380,866);
            await Step("await act('shelf');await act('shelfDelete',K.app.project.id);await act('shelfErase',K.app.project.id);await act('close');");
            await Step("const p=K.project();p.faces[0].photo=true;p.ref=K.paint(K.surface(420),K.panelFace('deco'),{w:420}).toDataURL('image/jpeg',.9);p.measurements[0]={start:90,end:72,hours:48};await K.app.restore(p,false);");
            await SaveToShelf("随身照片");
            await Step(@"await act('shelf');const other=[...document.querySelectorAll('.workCard')].find(c=>c.textContent.includes('海浪之旅')).querySelector('.workThumb').dataset.v;
                await act('shelfDelete',other);await act('shelfErase',other);await act('close');");
            await Step(@"const p=K.project();p.title='低对比度测试';p.faces[0]=K.face('pure',24);p.faces[0].text=p.faces[0].ink;await K.app.restore(p,false);");
            await Click("inspect");await Until("K.$('compatReport')?.textContent.includes('机型包')");
            await Shot("inspect-missing");
            Check(await Script("!!document.querySelector('[data-v=contrast]')&&document.querySelector('[data-a=inspectTrial]').disabled")=="true","low contrast and unavailable SDK detected");
            await Click("inspectFix","contrast");
            await Until("K.app.project.faces[0].text==='#ffffff'");
            await Click("close");await Click("undo");
            Check(await Script("K.app.project.faces[0].text==='#101112'")=="true","readability improvement reversible");
            Check(await Script(@"(()=>{const f=K.samplePair(10)[0],d=K.device('fr965'),compat={known:true,width:454,partial:true};
                return K.compatibility(f,d,{compat}).some(x=>x.name.startsWith('机型包')&&x.level==='wait');})()")=="true","incomplete firmware metadata remains unverified");
            await Click("watch");await Until("K.$('toolConsent')");await Click("sources");
            await Until("document.querySelectorAll('[data-a=openToolSource]').length===4");
            await Shot("import");
            Check(await Script("K.$('networkRows').innerText.includes('Connect IQ SDK')&&K.$('networkRows').textContent.includes('SHA-256')")=="true","official package sources and digests exposed");await Click("close");
            if(args.Length==3){
                SdkConfig.SetFolder("java",Path.GetFullPath(args[0]));SdkConfig.SetFolder("sdk",Path.GetFullPath(args[1]));
                SdkConfig.SetFolder("profile.fr965",ToolChecks.ProfilePath(Path.GetFullPath(args[2]),"fr965"));
                var fixture=SdkConfig.Detect("fr965");
                var target=ToolChecks.ProfilePath(SdkConfig.Roaming,"fr965");
                if(!File.Exists(target)){
                    Check(SimulatorProfile.Status(fixture)=="copy","private profile needs native simulator sync");
                    SimulatorProfile.Sync(fixture,System.Threading.CancellationToken.None);
                    Check(File.Exists(target)&&SimulatorProfile.Status(fixture)=="ready","native simulator reads verified matching device");
                    await MustFail(()=>Task.Run(()=>SimulatorProfile.Sync(fixture,System.Threading.CancellationToken.None)),"never replace existing simulator model");
                }
                await Step("const p=dynamicProject(11);p.device='fr965';p.active=1;await K.app.restore(p,false);");
                await Click("inspect");await Until("K.$('compatReport')?.textContent.includes('5.2.0')");
                Console.WriteLine(await Script("K.$('compatReport').textContent"));
                Check(await Script("K.$('compatReport').textContent.includes('128 KB')&&!document.querySelector('[data-a=inspectTrial]').disabled")=="true","profile API and watch memory available");
                await Shot("inspect");await Click("inspectTrial");
                await Until("K.$('trialResult')?.classList.contains('good')||K.$('trialResult')?.classList.contains('warn')",900);
                Console.WriteLine(await Script("K.$('trialResult').textContent"));
                await Shot("trial");Check(await Script("K.$('trialResult').classList.contains('good')")=="true","release PRG dry run without USB");
                Check(!Directory.GetFiles(SdkConfig.StateDirectory,"developer.der",SearchOption.AllDirectories).Any(),"no unprotected key after trial");
                await Click("close");
            }
            var update=OfferData("1.7.0",new string('e',64),16000000);
            update["body"]="# Example\n| 功能 | 怎样使用 |\n| --- | --- |\n| 作品库 | 收藏或搜索 |\n| 动态 | <img> |\n";
            StudioUpdate.TestResponse=StudioUpdate.FromApi(update,StudioUpdate.Current);
            await Click("updates");await Click("updateCheck");await Until("document.querySelector('[data-a=updateInstall]')");
            Check(await Script("K.$('updateBell').classList.contains('available')&&K.$('updateStatus').textContent.includes('1.7.0')")=="true","new version notification and explicit confirmation");
            Check(await Script("document.querySelector('.releaseSummary').textContent==='• 作品库　收藏或搜索\\n• 动态　<img>'&&!document.querySelector('.releaseSummary img')")=="true","update summary extracts features as plain text");
            await Shot("offer-TEST");await Click("updateSkip");
            Check(await Script("localStorage.getItem('keye.update.skip')==='1.7.0'&&!K.$('updateBell').classList.contains('available')")=="true","skip just this release");
            await Click("updates");await Script("K.$('autoUpdate').click()");
            Check(await Script("localStorage.getItem('keye.update.auto')==='no'")=="true","periodic checks can be disabled");
            await Click("updateInstall");await Until("K.$('notice')?.textContent.includes('测试模式')");
            await Click("close");
            StudioUpdate.TestResponse=StudioUpdate.FromApi(OfferData(StudioUpdate.Current,new string('e',64),16000000),StudioUpdate.Current);
            await Click("updates");await Click("updateCheck");await Until("K.$('updateStatus')?.textContent.includes('最新正式版')");
            await Script("K.$('autoUpdate').click()");await Shot("updates");await Click("close");
            StudioUpdate.TestResponse=null;
            await Step("const p=dynamicProject(10);p.device='fr965';p.title='完整的长标题测试 · 这是一个很长的表盘名称';await K.app.restore(p,false);K.$('toast').hidden=true;");
            foreach(int width in new[]{895,970,971,1079,1081,1130,1271,1380}){
                await Resize(width,width<1100?575:866);
                Check(await Script("hasRoom()&&document.querySelector('.top').lastElementChild.getBoundingClientRect().right<innerWidth")=="true","header and stage fit "+width);
                if(width==895)await Shot("workspace-small");
            }
            await Step("const p=dynamicProject(10);p.device='fr965';p.title='星与潮';await K.app.restore(p,false);K.$('toast').hidden=true;");
            await Shot("workspace");await Click("motion");await Script("document.querySelector('[data-mode=tide]').click()");await Shot("tide");await Click("close");
            await Step("K.$('prompt').value='动态表盘，流星分针，星环旅人，8项数据';await act('generate')");
            Check(await Script("K.app.project.faces.every(f=>f.motion==='comet')")=="true","prompt selects a real motion style");
            foreach(int j in new[]{10,11}){
                string project=await Script("dynamicProject("+j+")");
                File.WriteAllText(Path.Combine(dir,"dynamic-"+j+".keye"),project,App.Utf8);
                foreach(int index in new[]{0,1}){
                    var mode=new[]{"comet","tide","solar","duet"}[(j-10)*2+index];
                    foreach(string id in new[]{"fenix6","fenix7pro","fr255s","fr965"})
                        await BuildVariant("art-"+mode+"-"+id,"p.device='"+id+"';p.faces=K.samplePair("+j+");p.active="+index);
                }
            }
            await BuildVariant("art-bare-duet","p.device='fr965';f.data=['none','none','none'];f.date=false;f.bar='none';f.motion='duet'");
            await BuildVariant("art-chrono-tide","p.device='fenix7pro';p.faces[0]=K.panelFace('chrono');p.faces[0].motion='tide'");
            await BuildVariant("art-dense-duet","p.device='fenix6';p.faces[0]=K.samplePair(4)[1];p.faces[0].motion='duet'");
            await BuildVariant("art-sun-forecast","p.device='fr965';p.faces[0]=K.fitted('wave',['sunrise','sunset','body','oxygen','temp','stress','days','hr']);p.faces[0].motion='solar'");
        }
    }
}
#endif
