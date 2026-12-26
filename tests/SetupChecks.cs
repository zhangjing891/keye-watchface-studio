#if TEST
using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;

namespace Keye {
    using Map=Dictionary<string,object>;
    internal static partial class Tests {
        private sealed class PackageTransport:HttpMessageHandler{
            readonly Dictionary<string,string> archives;
            readonly List<string> seen;
            public PackageTransport(Dictionary<string,string> a,List<string> s){archives=a;seen=s;}
            protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken stop){
                stop.ThrowIfCancellationRequested();
                string url=request.RequestUri.OriginalString;
                seen.Add(url);
                if(!archives.ContainsKey(url))throw new Exception("unplanned download");
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK){Content=new StreamContent(File.OpenRead(archives[url]))});
            }
        }
        private static async Task MustFail(Func<Task> run,string label,string match=""){
            try{await run();}catch(Exception e){
                if(!string.IsNullOrEmpty(match)&&!e.Message.Contains(match))throw;
                Check(true,label);return;
            }
            throw new Exception("not rejected: "+label);
        }
        private static async Task<int> SetupDownloads(string root){
            // Network smoke test for the two public GitHub assets only. No sign-in and no acceptance.
            using(var client=new HttpClient(ToolPackage.Transport())){
                client.DefaultRequestHeaders.UserAgent.ParseAdd("KeyeStudio/1.6");
                client.Timeout=Timeout.InfiniteTimeSpan;
                foreach(var pkg in new[]{ToolPackage.Helper,ToolPackage.Java}){
                    using(var cts=new CancellationTokenSource(TimeSpan.FromMinutes(6))){
                        var folder=await pkg.Prepare(client,root,(s,n,t)=>{if(n==0||n==t)Console.WriteLine(s+" "+n);},cts.Token);
                        Check(Directory.Exists(folder),"verified public download + extraction: "+pkg.Name);
                    }
                }
            }
            return 0;
        }
        private static async Task<int> SetupChecks(string root,string[] files){
            string pc=Path.Combine(root,"pc-"+Guid.NewGuid().ToString("N").Substring(0,8));
            Directory.CreateDirectory(pc);
            SdkConfig.Sandbox=pc;
            var seen=new List<string>();
            var reports=new List<Map>();
            var svc=new ToolSetup(reports.Add,CancellationToken.None);
            const string id="fr965";
            Check(SdkConfig.Detect(id).Ready==false&&ToolSetup.Missing(SdkConfig.Detect(id))=="JSD","no user profile, existing Java or SDK leaks into clean pc");
            Check(!ToolPackage.AllowedRedirect(new Uri("https://github.com.other.example/asset"),true)&&
                  !ToolPackage.AllowedRedirect(new Uri("http://release-assets.githubusercontent.com/file"),true)&&
                  !ToolPackage.AllowedRedirect(new Uri("https://someone@developer.garmin.com/sdk"),false)&&
                  !ToolPackage.AllowedRedirect(new Uri("https://developer.garmin.com:8080/sdk"),false)&&
                  ToolPackage.AllowedRedirect(new Uri("https://release-assets.githubusercontent.com/file"),true),"only approved TLS asset hosts");
            string to;
            Check(ToolSetup.LoginPage("Please login at: http://localhost:52972/login",out to)&&
                  !ToolSetup.LoginPage("Please login at: http://localhost:52972/login?next=other",out to)&&
                  !ToolSetup.LoginPage("Please login at: http://localhost:100000/login",out to)&&
                  !ToolSetup.LoginPage("Please login at: http://other:54321/login",out to),"strict loopback login URL");
            var si=ToolSetup.HelperStart("unused","login",pc);
            Check(si.EnvironmentVariables["APPDATA"]==pc&&si.EnvironmentVariables["USERPROFILE"]==pc&&
                  si.EnvironmentVariables["GARMIN_USERNAME"]==null&&si.EnvironmentVariables["GARMIN_PASSWORD"]==null&&si.EnvironmentVariables["OPENAI_API_KEY"]==null,"isolated helper, no account secrets");
            foreach(string path in new[]{"../outside","a/../file","//remote/share","C:/unsafe","file:stream","x\\y","con.txt","trailing. "})
                await MustFail(()=>Task.FromResult(ToolPackage.Destination(pc,path)),"reject unsafe archive name "+path);
            var fake=Path.Combine(pc,"invalid");Directory.CreateDirectory(fake);
            string java=Path.Combine(fake,"java.exe");
            File.WriteAllText(java,"incomplete");File.WriteAllText(Path.Combine(fake,"monkeybrains.jar"),"not a jar");
            SdkConfig.SetFolder("java",java);SdkConfig.SetFolder("sdk",fake);
            string incomplete=ToolChecks.ProfilePath(SdkConfig.Roaming,id);Directory.CreateDirectory(Path.GetDirectoryName(incomplete));
            File.WriteAllText(incomplete,"{\"deviceId\":\"fr965\"}");
            var bad=SdkConfig.Detect(id);
            Check(bad.BadJava&&bad.BadSdk&&bad.BadProfile&&!bad.Ready,"broken compiler, incomplete device and invalid Java detected");
            await MustFail(()=>svc.Run(id,"JSD","auto",false,true),"Garmin agreement must be accepted","协议");
            await MustFail(()=>svc.Run(id,"JSD","auto",true,false),"helper consent required","助手");
            await MustFail(()=>svc.Run("unknown","JSD","auto",true,true),"unknown device rejected","机型");
            await MustFail(()=>svc.Run(id,"J","auto",true,true),"stale plan rejected","变化");
            using(var held=new FileStream(Path.Combine(pc,"setup.lock"),FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None))
                await MustFail(()=>svc.Run(id,"JSD","auto",true,true),"concurrent operation rejected","其他窗口");
            string dummy=Path.Combine(pc,"test.zip");
            File.WriteAllBytes(dummy,new byte[128]);
            var mock=new ToolPackage("test","invalid","https://developer.garmin.com/unused.zip",new string('0',64),128,0);
            using(var client=new HttpClient(new PackageTransport(new Dictionary<string,string>{{mock.Url,dummy}},seen))){
                await MustFail(()=>mock.Prepare(client,pc,(a,n,t)=>{},CancellationToken.None),"wrong digest blocked","SHA-256");
                using(var cancel=new CancellationTokenSource()){
                    await MustFail(()=>mock.Prepare(client,pc,(a,n,t)=>{if(n>0)cancel.Cancel();},cancel.Token),"cancel while downloading");
                }
            }
            Check(!Directory.GetDirectories(pc,".setup-*").Any()&&!Directory.Exists(Path.Combine(pc,"invalid-")),"failed staging directories cleaned");
            if(files.Length==0)return 0;
            if(files.Length!=6)throw new ArgumentException("Expected JRE, SDK, helper, manager archives, fr965 directory and a fr965 sample JSON");
            var src=new Dictionary<string,string>{{ToolPackage.Java.Url,files[0]},{ToolPackage.Sdk.Url,files[1]},{ToolPackage.Helper.Url,files[2]},{ToolPackage.Manager.Url,files[3]}};
            ToolSetup.TestTransport=()=>new PackageTransport(src,seen);
            seen.Clear();reports.Clear();
            // Simulate the account-gated download with a real, previously available local device.
            // Never run a login or a license acceptance command in these tests.
            ToolSetup.TestDevice=(exe,home,target,ct)=>{
                Check(target==id&&ToolPackage.VerifiedExe(exe,ToolPackage.CliHash,ct),"pinned helper and exact device selected");
                string dir=Path.GetDirectoryName(ToolChecks.ProfilePath(home,target));
                Directory.CreateDirectory(dir);
                File.WriteAllText(Path.Combine(home,"Garmin","ConnectIQ","token.json"),"fake-test-only");
                File.WriteAllText(Path.Combine(dir,"compiler.json"),"{\"deviceId\":\"fenix7pro\"}");
                return Task.CompletedTask;
            };
            string current=Path.Combine(ToolSetup.Root,ToolPackage.Java.Folder);
            Directory.CreateDirectory(current);var marker=Path.Combine(current,"keep");File.WriteAllText(marker,"untouched");
            var stale=Path.Combine(pc,"SetupSessions","session-"+Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(stale);File.WriteAllText(Path.Combine(stale,"token.json"),"fake-test-only");
            var unrelated=Path.Combine(pc,"SetupSessions","session-unrelated");Directory.CreateDirectory(unrelated);
            await MustFail(()=>svc.Run(id,"JSD","auto",true,true),"wrong device after java and sdk rejected","机型包与所选型号");
            Check(!Directory.Exists(stale)&&Directory.Exists(unrelated),"only old private sessions cleaned after interruption");
            Check(File.ReadAllText(marker)=="untouched"&&File.ReadAllText(java)=="incomplete","existing directories never overwritten");
            Check(seen.SequenceEqual(new[]{ToolPackage.Java.Url,ToolPackage.Sdk.Url,ToolPackage.Helper.Url}),"only needed packages downloaded");
            var partial=SdkConfig.Detect(id);
            Check(partial.Java!=null&&partial.Bin!=null&&partial.Version=="9.3.1"&&partial.Profile==null,"successful components preserved on device failure");
            Check(!Directory.EnumerateFiles(pc,"token.json",SearchOption.AllDirectories).Any(),"temporary login removed on failure");
            ToolSetup.TestDevice=(exe,home,target,ct)=>{
                var dir=Path.GetDirectoryName(ToolChecks.ProfilePath(home,target));
                Directory.CreateDirectory(dir);
                foreach(var input in Directory.GetFiles(files[4]))File.Copy(input,Path.Combine(dir,Path.GetFileName(input)));
                File.WriteAllText(Path.Combine(dir,"do-not-copy.exe"),"unused");
                File.WriteAllText(Path.Combine(home,"Garmin","ConnectIQ","token.json"),"fake-test-only");
                return Task.CompletedTask;
            };
            var complete=await svc.Run(id,"D","auto",true,true);
            var final=SdkConfig.Detect(id);
            Check(final.Ready&&final.CanSimulate&&(bool)complete["profile"]&&ToolSetup.Missing(final)=="","fresh automatic setup passes recheck");
            Check(final.ProfileHome!=null&&final.ProfileHome.StartsWith(pc)&&!File.Exists(Path.Combine(Path.GetDirectoryName(final.Profile),"do-not-copy.exe")),"client-only profile with data files only");
            Check(!Directory.EnumerateFiles(pc,"token.json",SearchOption.AllDirectories).Any(),"temporary login removed on success");
            await svc.Run(id,"","auto",false,false);
            Check(seen.Count==3&&ToolSetup.Missing(SdkConfig.Detect("fr255s"))=="D","same pc no repeat and only profile for another model");
            var sample=App.Json().Deserialize<Map>(File.ReadAllText(files[5]));
            var program=await Toolchain.Compile(sample,final,Path.Combine(pc,"compile"),Path.Combine(pc,"testkeys"),false,CancellationToken.None);
            Check(File.Exists(program)&&new FileInfo(program).Length>3000,"real PRG built using freshly prepared runtime, SDK and isolated profile");
            Check(!File.Exists(Path.Combine(pc,"compile","developer.der")),"no plaintext signing key left");
            SdkConfig.SetFolder("profile."+id,"");
            ToolSetup.TestOfficial=exe=>{
                Check(ToolPackage.VerifiedExe(exe,ToolPackage.ManagerHash,CancellationToken.None),"official manager hash");
                File.Copy(Path.Combine(files[4],"compiler.json"),incomplete,true);
            };
            var official=await svc.Run(id,"D","official",true,false);
            Check(seen.Last()==ToolPackage.Manager.Url&&seen.Count==4&&(bool)official["profile"],"manager-only mode rechecks profile and does not run the helper");
            Check(!Directory.EnumerateFiles(pc,"*.part",SearchOption.AllDirectories).Any()&&reports.Any(r=>App.Str(r,"phase")=="ok"),"no partial downloads and progress reported");
            Console.WriteLine("Test PC "+pc);
            return 0;
        }
    }
}
#endif
