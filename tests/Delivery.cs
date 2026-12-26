#if TEST
using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Threading;
using System.Threading.Tasks;
namespace Keye {
    using Map=Dictionary<string,object>;
    internal static partial class Tests {
        private sealed class TestHttp:HttpMessageHandler{
            readonly Func<HttpRequestMessage,HttpResponseMessage> response;
            internal TestHttp(Func<HttpRequestMessage,HttpResponseMessage> fn){response=fn;}
            protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage r,CancellationToken stop){
                stop.ThrowIfCancellationRequested();return Task.FromResult(response(r));
            }
        }
        static Map OfferData(string ver,string digest,long length){
            return new Map{{"tag_name","v"+ver},{"draft",false},{"prerelease",false},{"body","作品库与动态表盘"},
                {"assets",new ArrayList{new Map{{"name","KeyeStudio.exe"},{"size",length},{"state","uploaded"},
                {"digest","sha256:"+digest},{"browser_download_url",StudioUpdate.Releases+"/download/v"+ver+"/KeyeStudio.exe"}}}}};
        }
        static async Task<int> DeliveryChecks(string root,string[] args){
            if(args.Length<2)throw new ArgumentException("production executable and an original tool archive required");
            string pc=Path.Combine(root,"pc-"+Guid.NewGuid().ToString("N").Substring(0,7));
            Directory.CreateDirectory(pc);SdkConfig.Sandbox=pc;
            var none=CancellationToken.None;
            string work=Path.Combine(pc,Guid.NewGuid().ToString("N"));
            string deep=Path.Combine(@"\\?\"+work,"external-mir",new string('a',100),new string('b',100),"source");
            Directory.CreateDirectory(deep);
            File.WriteAllText(Path.Combine(deep,"Keye.mir"),"temporary");
            await MustFail(()=>Task.Run(()=>Toolchain.DeleteBuildDirectory(root,work)),"refuse cleanup outside expected parent");
            Toolchain.DeleteBuildDirectory(pc,work);
            Check(!Directory.Exists(work),"clean mirrored Connect IQ files past MAX_PATH");
            Check(WatchLink.Match("fenix7pro","fēnix 7 Pro Sapphire Solar 47 mm","",null)&&
                !WatchLink.Match("fenix7pro","fēnix 7 Pro Sapphire Solar 51 mm","",null)&&
                !WatchLink.Match("fenix7x","fēnix 7X 47 mm","",null),"USB variant and size check");
            int reads=0;
            var desired=new byte[]{12,23,45};
            Check(PortableWatch.VerifyReadback(()=>{
                switch(++reads){
                    case 1:throw new IOException();
                    case 2:return null;
                    case 3:throw new System.Runtime.InteropServices.COMException();
                    case 4:return new byte[]{12,23};
                    default:return desired;
                }
            },desired,i=>{})&&reads==5,"delayed MTP readback succeeds with no second write");
            Check(!PortableWatch.VerifyReadback(()=>new byte[]{1},desired,i=>{}),"persistent MTP mismatch fails closed");
            var bytes=Enumerable.Range(0,32768).Select(i=>(byte)(i%251)).ToArray();
            var package=new ToolPackage("test","test","https://developer.garmin.com/test.zip",App.Hash(bytes),bytes.Length,0);
            string output=Path.Combine(pc,"archive.tmp");
            Action<string,long,long> progress=(s,n,t)=>{};
            foreach(var mode in new[]{"range","ignore","wrong-start","stale"}){
                int count=0;
                File.WriteAllBytes(output,mode=="stale"?new byte[331]:bytes.Take(331).ToArray());
                using(var client=new HttpClient(new TestHttp(req=>{
                    count++;
                    if(count==1)Check(req.Headers.Range?.Ranges.Single().From==331,mode+" asks for remaining bytes");
                    if(mode=="ignore"||count>1)return new HttpResponseMessage(HttpStatusCode.OK){Content=new ByteArrayContent(bytes)};
                    var response=new HttpResponseMessage(HttpStatusCode.PartialContent){Content=new ByteArrayContent(bytes.Skip(331).ToArray())};
                    response.Content.Headers.ContentRange=new ContentRangeHeaderValue(mode=="wrong-start"?330:331,bytes.Length-1,bytes.Length);
                    return response;
                }))){
                    await package.Download(client,output,progress,none);
                    Check(File.ReadAllBytes(output).SequenceEqual(bytes)&&count==((mode=="wrong-start"||mode=="stale")?2:1),mode+" verifies full digest and recovers");
                }
            }
            File.Delete(output);
            using(var client=new HttpClient(new TestHttp(req=>new HttpResponseMessage(HttpStatusCode.Redirect){
                Headers={Location=new Uri("https://example.org/other")}}))){
                await MustFail(()=>package.Download(client,output,progress,none),"reject foreign redirect","跳转");
            }
            var source=Path.GetFullPath(args[0]);
            string sha=ToolPackage.FileHash(source,none),version=StudioUpdate.Current;
            long length=new FileInfo(source).Length;
            var data=OfferData(version,sha,length);
            var offer=StudioUpdate.FromApi(data,"1.5.9");
            Check(offer.Newer&&offer.Hash==sha&&offer.Size==length&&offer.Url.EndsWith("/v"+version+"/KeyeStudio.exe"),"stable newer release and exact asset");
            Check(!StudioUpdate.FromApi(data,version).Newer&&!StudioUpdate.FromApi(data,"1.20.0").Newer,"no reinstall or downgrade, numeric order");
            foreach(string name in new[]{"draft","prerelease","tag_name","digest","foreign","oversized","multiple"}){
                var item=OfferData(version,sha,length);var list=(ArrayList)item["assets"];var asset=(Map)list[0];
                if(name=="tag_name")item[name]="v1.6.0-beta";
                else if(name=="digest")asset[name]="sha256:abcd";
                else if(name=="foreign")asset["browser_download_url"]="https://example.com/KeyeStudio.exe";
                else if(name=="oversized")asset["size"]=long.MaxValue;
                else if(name=="multiple")list.Add(asset);
                else item[name]=true;
                await MustFail(()=>Task.FromResult(StudioUpdate.FromApi(item,"1.0.0")),"reject "+name);
            }
            using(var client=new HttpClient(new TestHttp(req=>{
                if(req.RequestUri.AbsolutePath.EndsWith("/latest"))return new HttpResponseMessage(HttpStatusCode.Redirect){Headers={Location=new Uri(StudioUpdate.Releases+"/tag/v"+version)}};
                if(req.RequestUri.Host=="github.com")return new HttpResponseMessage(HttpStatusCode.Redirect){Headers={Location=new Uri("https://release-assets.githubusercontent.com"+req.RequestUri.AbsolutePath)}};
                return new HttpResponseMessage(HttpStatusCode.OK){Content=req.RequestUri.AbsolutePath.EndsWith("SHA256SUMS.txt")?
                    (HttpContent)new StringContent(sha+"  KeyeStudio.exe\n"):new StreamContent(File.OpenRead(source))};
            }))){
                var fallback=await StudioUpdate.ViaRelease(client,"1.5.0",none);
                Check(fallback.Hash==sha&&fallback.Size==length&&fallback.Newer,"GitHub web fallback uses versioned sums and exact exe");
            }
            await MustFail(()=>Task.FromResult(StudioUpdate.Sum(sha+"  KeyeStudio.exe\n"+sha+"  KeyeStudio.exe\n")),"duplicate checksum refused");
            UpdateHandoff.Verify(source,version,sha,none);Check(true,"validated x64 product, version and hash");
            await MustFail(()=>Task.Run(()=>UpdateHandoff.Verify(source,"99.0.0",sha,none)),"mismatched binary version");
            await MustFail(()=>Task.Run(()=>UpdateHandoff.Verify(source,version,new string('0',64),none)),"mismatched digest");
            string target=Path.Combine(pc,"刻野 测试副本.exe"),old=App.Hash(bytes);
            File.WriteAllBytes(target,bytes);UpdateHandoff.CheckFolder(target,length);
            await MustFail(()=>Task.Run(()=>UpdateHandoff.Replace(target,source,version,sha,"bad",Guid.NewGuid().ToString("N"))),"changed destination blocked");
            Check(ToolPackage.FileHash(target,none)==old&&!Directory.GetFiles(pc,".keye-*").Any(),"failed handoff leaves original intact");
            string backup=UpdateHandoff.Replace(target,source,version,sha,old,Guid.NewGuid().ToString("N"));
            Check(ToolPackage.FileHash(target,none)==sha&&ToolPackage.FileHash(backup,none)==old,"atomic replacement and original backup");
            UpdateHandoff.Rollback(target,backup,old,sha);
            Check(ToolPackage.FileHash(target,none)==old&&!File.Exists(backup),"rollback restores the exact original");
            Check(UpdateHandoff.Apply(new[]{"--keye-apply","1","4.0.0",sha})==2,"handoff rejects calls from outside private switch directory");
            var archive=Path.GetFullPath(args[1]);
            var cached=TransferCache.Import(ToolSetup.Root,new[]{archive},none);
            Check(cached.Contains(ToolPackage.Java.Name)&&TransferCache.Cached(ToolSetup.Root,ToolPackage.Java)==ToolPackage.Java.Length,"import and validate original archive");
            await MustFail(()=>Task.FromResult(TransferCache.Import(ToolSetup.Root,new[]{target},none)),"wrong offline package refused");
            var plan=ToolSetup.Plan(SdkConfig.Detect("fr965"),false);
            Check((long)plan["cached"]==ToolPackage.Java.Length&&(long)plan["bytes"]==ToolPackage.Sdk.Length+ToolPackage.Helper.Length,"cached transfer excluded from estimate");
            using(var offline=new HttpClient(new TestHttp(req=>throw new Exception("must not access network")))){
                var installed=await ToolPackage.Java.Prepare(offline,ToolSetup.Root,progress,none);
                Check(ToolChecks.Java(Path.Combine(installed,"bin","java.exe"))!=null&&TransferCache.Cached(ToolSetup.Root,ToolPackage.Java)==0,"zero network offline Java, cache cleared");
            }
            return 0;
        }
        static async Task<int> OnlineChecks(string root,string[] args){
            var none=CancellationToken.None;
            var checks=await NetworkCheck.Run(none);
            Console.WriteLine(App.Json().Serialize(checks));
            var latest=await StudioUpdate.Check(none);
            Console.WriteLine("Release check: "+latest.VersionText+" newer="+latest.Newer);
            if(args.Length==0)return 0;
            using(var cts=new CancellationTokenSource(TimeSpan.FromMinutes(5)))
            using(var client=StudioUpdate.Client()){
                var expected=Path.GetFullPath(args[0]);
                var actual=await StudioUpdate.ViaRelease(client,"1.0.0",cts.Token);
                Check(actual.Newer&&actual.Hash==ToolPackage.FileHash(expected,none)&&new FileInfo(expected).Length==actual.Size,"live fallback checksum equals shipped file");
                string path=Path.Combine(root,"upgrade-validation.part");
                using(var seed=File.OpenRead(expected))
                using(var dest=new FileStream(path,FileMode.Create,FileAccess.Write)){
                    byte[] part=new byte[300000];int bytes=seed.Read(part,0,part.Length);dest.Write(part,0,bytes);
                }
                await actual.Package().Download(client,path,(s,n,t)=>{},cts.Token);
                UpdateHandoff.Verify(path,actual.VersionText,actual.Hash,none);
                Check(true,"live partial asset resumed, verified and identified");
                File.Delete(path);
            }
            return 0;
        }
    }
}
#endif
