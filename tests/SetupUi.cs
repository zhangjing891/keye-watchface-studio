#if TEST
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
namespace Keye {
    internal static partial class Tests {
        private sealed class WaitingTransport:HttpMessageHandler {
            protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage req,CancellationToken token) {
                await Task.Delay(30000,token);
                throw new Exception("test should already be cancelled");
            }
        }
        static async Task SetupUi(string[] files) {
            if(!SdkConfig.Isolated)throw new Exception("requires a clean test profile");
            ToolSetup.TestTransport=()=>new WaitingTransport();
            ToolSetup.TestDevice=(exe,session,id,token)=>{throw new Exception("unplanned account operation");};
            ToolSetup.TestOfficial=exe=>{throw new Exception("unplanned manager operation");};
            const string disabled="document.querySelector('[data-a=setupStart]').disabled";
            const string clickAgree="K.$('toolConsent').click()";
            const string clickHelper="K.$('helperConsent').click()";
            await Click("help");await Click("notices");
            await Until("document.querySelectorAll('#modal details').length===8");
            Check(await Script("K.$('modal').textContent.includes('Microsoft Corporation')&&K.$('modal').textContent.includes('SIL OPEN FONT LICENSE')")=="true","single EXE has component and font notices");
            await Click("close");
            await Click("device");await Click("deviceSet","fr965");await Click("watch");
            await Until("K.$('toolMode')");
            Check(await Script(disabled+"&&document.querySelectorAll('.toolComponents .warn').length===3&&!document.querySelector('[data-a=install]')")=="true","three missing components, download locked, no direct watch transfer");
            Check(await Script("K.$('toolSize').textContent.includes('217.0 MB')||K.$('toolSize').textContent.includes('217.1 MB')")=="true","download estimate");
            Check(!File.Exists(Path.Combine(SdkConfig.StateDirectory,"tools.json")),"no install on opening");
            await Shot("setup-first");
            // A portable path keeps release documentation independent of the test computer.
            await Script("K.$('toolPath').textContent='%LOCALAPPDATA%\\\\KeyeDialStudio\\\\Tools'");
            await Shot("setup-guide");
            await Script(clickAgree);
            Check(await Script(disabled)=="true","separate helper consent");
            await Field("toolMode","official");
            Check(await Script("!"+disabled+"&&K.$('helperConsent').closest('div').hidden")=="true","official alternative requires no helper");
            await Shot("setup-official");
            await Field("toolMode","auto");
            await Resize(895,575);
            await Click("setupJump");
            Check(await Script("document.activeElement===K.$('helperConsent')&&K.$('helperConsent').getBoundingClientRect().bottom<document.querySelector('.actionRow').getBoundingClientRect().top")=="true","small window jump to outstanding confirmation");
            await Script(clickHelper);
            Check(await Script("!"+disabled)=="true","explicit approval unlocks setup");
            await Shot("setup-compact");
            Check(await Script("Array.from(document.querySelectorAll('.actionRow button')).every(e=>e.getBoundingClientRect().bottom<innerHeight)&&K.$('modal').scrollWidth<=K.$('modal').clientWidth+2")=="true","small window actions fit");
            await Resize(1380,866);
            await Click("setupStart");
            await Until("K.$('toolHeadline')?.textContent.includes('Temurin')");
            Check(await Script("K.$('dialog').dataset.lock==='1'&&document.querySelector('[data-a=close]').disabled&&!K.$('dialog').dispatchEvent(new Event('cancel',{cancelable:true}))")=="true","running and protected from accidental close");
            await Shot("setup-progress");
            await Click("cancelSetup");
            await Until("K.$('toolResult')?.textContent.includes('取消')",150);
            Check(await Script(disabled+"&&!K.$('dialog').dataset.lock&&!K.$('toolConsent').checked&&!K.$('helperConsent').checked")=="true","cancel returns to clean choices");
            Check(!Directory.GetDirectories(ToolSetup.Root,".setup-*").Any(),"cancel clears partial files");
            if(files.Length==0){await Click("close");return;}
            if(files.Length!=6)throw new Exception("setup-ui requires the same fixture set as --setup");
            var src=new Dictionary<string,string>{{ToolPackage.Java.Url,files[0]},{ToolPackage.Sdk.Url,files[1]},{ToolPackage.Helper.Url,files[2]},{ToolPackage.Manager.Url,files[3]}};
            var seen=new List<string>();
            ToolSetup.TestTransport=()=>new PackageTransport(src,seen);
            ToolSetup.TestDevice=(exe,session,id,token)=>{
                Check(id=="fr965","current model selected in GUI");
                throw new Exception("机型包下载未完成。请检查网络后重试。");
            };
            await Script(clickAgree);await Script(clickHelper);await Click("setupStart");
            await Until("K.$('toolProgress')?.value>1",500);
            await Shot("setup-transfer");
            await Until("K.$('toolResult')",1500);
            Console.WriteLine(await Script("K.$('toolResult').textContent"));
            Check(await Script("K.$('toolResult').textContent.includes('机型包下载未完成')&&document.querySelectorAll('.toolComponents .warn').length===1&&K.$('toolSize').textContent.includes('仅下载机型包')")=="true","recover from a device download failure without reinstalling Java and SDK");
            await Shot("setup-retry");
            ToolSetup.TestDevice=(exe,session,id,token)=>{
                var to=Path.GetDirectoryName(ToolChecks.ProfilePath(session,id));Directory.CreateDirectory(to);
                foreach(string file in Directory.GetFiles(files[4]))File.Copy(file,Path.Combine(to,Path.GetFileName(file)));
                return Task.CompletedTask;
            };
            await Script(clickAgree);await Script(clickHelper);await Click("setupStart");
            await Until("K.$('toolResult')",260);
            Check(await Script("K.$('toolResult').textContent.includes('就绪')&&!document.querySelector('[data-a=setupStart]')&&!document.querySelector('[data-a=compile]').disabled&&document.querySelector('[data-a=install]').disabled")=="true","recheck allows PRG and still gates USB writes");
            Check(seen.SequenceEqual(new[]{ToolPackage.Java.Url,ToolPackage.Sdk.Url,ToolPackage.Helper.Url}),"no extra downloads in UI");
            await Shot("setup-ready");
            await Click("refreshWatch");await Until("document.querySelector('[data-a=compile]')");
            Check(await Script("!document.querySelector('[data-a=setupStart]')&&!K.$('toolConsent')")=="true","already installed stays offline");
            await Click("close");await Click("device");await Click("deviceSet","fenix7pro");await Click("watch");
            await Until("K.$('toolMode')");
            Check(await Script("K.$('toolSize').textContent.includes('仅下载机型包')&&document.querySelector('.toolComponents .warn').innerText.includes('fenix7pro')")=="true","another model only prompts for its own profile");
            await Shot("setup-model");
            await Click("close");await Click("device");await Click("deviceSet","fr965");
            SdkConfig.SetFolder("java","");
            await Click("watch");await Until("K.$('toolSize')");
            Check(await Script("!"+disabled+"&&!K.$('toolMode')&&!K.$('toolConsent')&&!K.$('helperConsent')&&document.querySelectorAll('.toolComponents .warn').length===1")=="true","Java-only repair needs no Garmin login or license prompt");
            await Shot("setup-java");await Click("close");
            await Script("localStorage.clear()");
        }
    }
}
#endif
