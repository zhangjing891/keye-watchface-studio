#if TEST
using System;
using System.IO;
using System.Threading.Tasks;
namespace Keye {
    internal static partial class Tests {
        // Reproducible screenshots and editable examples. All values on the desktop are illustrative.
        static async Task Pictures(){
            await Step("const p=K.project();await K.app.restore(p,false);K.$('toast').hidden=true;");
            await Click("tab","style");
            await Step("K.app.showParts('type');K.$('partPrompt').value='换成方正的科技感数字';K.$('partPrompt').focus();K.$('partPrompt').blur()");
            await Shot("part-time");
            await Click("redesign");await Until("!K.$('dialog').open");
            Check(await Script("K.app.project.faces[0].font==='orbit'&&K.app.project.faces[0].size===100&&K.app.project.faces[0].seed===720")=="true","change only the requested typeface");
            await Png("after-font","K.app.png('face')");
            await Click("tab","style");
            await Step("let p=K.project();p.faces[1]=K.face('pure',128);Object.assign(p.faces[1],{data:['none','battery','none'],bar:'none',dateStyle:'zh'});await K.app.restore(p,false);K.$('toast').hidden=true;");
            await Click("power","0");await Script("document.activeElement.blur()");await Shot("power-two");await Click("close");
            await Step("let p=K.project();p.title='林间和星轨';p.faces=[K.face('forest',452),K.face('orbit',900)];Object.assign(p.faces[0],{dataSize:119,data:['steps','hr','battery'],dateStyle:'zh',label:'向山而行'}); Object.assign(p.faces[1],{hour12:true,data:['steps','goal','battery'],dateStyle:'md',bar:'battery',dual:true});await K.app.restore(p,false);");
            await Png("pair-forest","K.app.png('both')");
            await Png("poster-forest","K.app.png('share')");
            File.WriteAllText(Path.Combine(dir,"forest-orbit.keye"),await Script("K.app.project"));
            await Click("tab","data");await Shot("forest-data");
            await Step("let p=K.project();p.title='竞速和留白';p.faces=[K.face('pace',128),K.face('pure',128)];Object.assign(p.faces[0],{data:['km','hr','kcal'],dateStyle:'zh',dataSize:117,bar:'battery'}); Object.assign(p.faces[1],{data:['none','none','none'],dateStyle:'md',bar:'none',size:106});await K.app.restore(p,false)");
            await Png("pair-pace","K.app.png('both')");
            File.WriteAllText(Path.Combine(dir,"pace-minimal.keye"),await Script("K.app.project"));
            await Step("let p=K.project();p.device='fr965';p.title='月下潮汐';p.faces=[K.face('ocean',128),K.face('orbit',900)];Object.assign(p.faces[0],{dateStyle:'zh',data:['km','active','hr'],bar:'battery',size:108,dataSize:120});await K.app.restore(p,false)");
            await Png("965-display","K.app.png('real')");await Png("965-always","K.app.png('ambient')");
            await Png("poster-ocean","K.app.png('share')");
            File.WriteAllText(Path.Combine(dir,"fr965-zh.keye"),await Script("K.app.project"));
            await Click("tab","style");await Click("ambient");await Shot("oled-ambient");await Click("ambient");await Shot("oled-watch");
            await Step("await K.app.restore(K.project(),false);K.$('toast').hidden=true;");
            await Click("ai");await Script("(()=>{const p=K.$('provider');p.value='1';p.dispatchEvent(new Event('change'));p.blur()})()");
            await Shot("ai-config");await Click("close");
            await Click("device");await Click("detectDevice");
            await Until("!document.querySelector('[data-a=detectDevice]').disabled",150);
            await Shot("detect");await Click("close");
            await Script("localStorage.clear()");Console.WriteLine("Review pictures ready.");
        }
    }
}
#endif

