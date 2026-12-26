using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace Keye {
    using Map=Dictionary<string,object>;
    internal sealed class ToolSetup {
        internal static string Root {
            get{
                var configured=App.Str(SdkConfig.Settings(),"toolRoot");
                return string.IsNullOrEmpty(configured)?Path.Combine(SdkConfig.StateDirectory,"Tools"):configured;
            }
        }
        internal static void ValidateRoot(string path){
            if(!ToolChecks.Local(path)||path.Length>105||path.Contains(";")||path.Contains("\"")||
                !string.Equals(Path.GetFullPath(path),path,StringComparison.OrdinalIgnoreCase))
                throw new IOException("请选择较短的本机磁盘目录（工具目录不超过 105 个字符，不能包含分号）。");
            for(var p=new DirectoryInfo(path);p!=null;p=p.Parent){
                if(p.Exists&&(p.Attributes&FileAttributes.ReparsePoint)!=0)
                    throw new IOException("安装目录包含链接。请改选普通本机文件夹。");
            }
        }
        private static long Free(string path){
            try{return new DriveInfo(Path.GetPathRoot(path)).AvailableFreeSpace;}catch{return -1;}
        }
        internal static string Missing(SdkConfig info)=>(info.Java==null?"J":"")+(info.Bin==null?"S":"")+(info.Profile==null?"D":"");
        private static string Assistant(bool official,CancellationToken stop){
            string file=App.Str(SdkConfig.Settings(),official?"sdkManager":"deviceHelper");
            if(!ToolChecks.Local(file))return null;
            try{return ToolPackage.VerifiedExe(file,official?ToolPackage.ManagerHash:ToolPackage.CliHash,stop)?file:null;}
            catch(IOException){return null;}catch(UnauthorizedAccessException){return null;}
        }
        internal static Map Plan(SdkConfig info,bool official){
            long bytes=0,peak=0,used=0,cached=0;
            var sizes=new Map();
            Action<string,ToolPackage> count=(key,p)=>{
                var stored=TransferCache.Cached(Root,p);
                var remaining=p.Length-stored;
                cached+=stored;sizes[key]=remaining;
                bytes+=remaining;peak=Math.Max(peak,used+remaining+p.Unpacked);used+=p.Unpacked;
            };
            if(info.Java==null)count("java",ToolPackage.Java);
            if(info.Bin==null)count("sdk",ToolPackage.Sdk);
            if(info.Profile==null){
                if(Assistant(official,CancellationToken.None)==null)count("profile",official?ToolPackage.Manager:ToolPackage.Helper);
                else sizes["profile"]=0;
                peak=Math.Max(peak,used+64L*1024*1024);
            }
            return new Map{{"bytes",bytes},{"cached",cached},{"space",peak==0?0:peak+48L*1024*1024},{"sizes",sizes}};
        }
        internal static Map Describe(SdkConfig info){
            var props=new Map{{"sdk",info.Bin!=null},{"profile",info.Profile!=null},{"java",info.Java!=null},
                {"version",info.Version??""},{"javaVersion",info.JavaVersion??""},{"reference",info.IsReference},
                {"badJava",info.BadJava},{"badSdk",info.BadSdk},{"badProfile",info.BadProfile},
                {"simulator",info.CanSimulate},{"missing",Missing(info)},{"root",Root},{"free",Free(Root)}};
            props["compat"]=Compatibility.Inspect(info);
            props["simulation"]=SimulatorProfile.Status(info);
            if(!info.Ready){
                props["auto"]=Plan(info,false);
                props["official"]=Plan(info,true);
            }
            return props;
        }
        internal static void Open(string url){
            Process.Start(new ProcessStartInfo(url){UseShellExecute=true});
        }
        private readonly Action<Map> report;
        private readonly CancellationToken stop;
        private string current;
        internal ToolSetup(Action<Map> report,CancellationToken cancel){this.report=report;stop=cancel;}
        private void Update(string title,long done=0,long total=0,string phase="work"){
            stop.ThrowIfCancellationRequested();
            report(new Map{{"item",current},{"title",title},{"done",done},{"total",total},{"phase",phase}});
        }
        private void Transfer(string label,long done,long total)=>Update(label,done,total);

        // Explicit hooks exist only in the separate test executable. No WebView message can
        // override an endpoint, command, installer digest or device source.
#if TEST
        internal static Func<HttpMessageHandler> TestTransport;
        internal static Func<string,string,string,CancellationToken,Task> TestDevice;
        internal static Action<string> TestOfficial;
#endif
        private static HttpMessageHandler NewTransport(){
#if TEST
            if(SdkConfig.Isolated&&TestTransport!=null)return TestTransport();
#endif
            return ToolPackage.Transport();
        }
        private async Task InstallTools(HttpClient client,string root,SdkConfig info){
            if(info.Java==null){
                current="java";
                var dir=await ToolPackage.Java.Prepare(client,root,Transfer,stop);
                string runtime=Path.Combine(dir,"bin","java.exe");
                SdkConfig.SetFolder("java",runtime);
                Update("Java 17 已安装",1,1,"ok");
            }
            if(info.Bin==null){
                current="sdk";
                var dir=await ToolPackage.Sdk.Prepare(client,root,Transfer,stop);
                SdkConfig.SetFolder("sdk",Path.Combine(dir,"bin"));
                Update("Connect IQ SDK 已安装",1,1,"ok");
            }
            if(info.Java==null||info.Bin==null){
                var updated=SdkConfig.Detect(info.Id);
                if(updated.Java==null||updated.Bin==null)throw new Exception("编译工具未通过检查，请重新选择 SDK 或 Java。");
                current="verify";
                Update("正在用 Java 验证编译器");
                var version=await Toolchain.RunJava(new SdkConfig{Java=updated.Java,Bin=updated.Bin},root,
                    "com.garmin.monkeybrains.Monkeybrains","-v",30000,stop);
                if(!Regex.IsMatch(version,@"(?i)Connect IQ Compiler version:\s*\d+\."))throw new Exception("无法核实编译器版本，请重选 SDK 后再试。");
            }
        }
        private async Task<string> GetAssistant(HttpClient client,string root,bool official){
            var file=Assistant(official,stop);
            if(file!=null)return file;
            var package=official?ToolPackage.Manager:ToolPackage.Helper;
            string folder=await package.Prepare(client,root,Transfer,stop);
            file=Path.Combine(folder,official?"sdkmanager.exe":ToolPackage.CliFile);
            SdkConfig.SetFolder(official?"sdkManager":"deviceHelper",file);
            return file;
        }
        internal static bool LoginPage(string line,out string url){
            url=null;
            var m=Regex.Match(line??"",@"\APlease login at: http://localhost:([0-9]{4,5})/login\z");
            if(!m.Success)return false;
            int port=int.Parse(m.Groups[1].Value);
            if(port<1024||port>65535)return false;
            url="http://localhost:"+port+"/login";
            return true;
        }
        internal static ProcessStartInfo HelperStart(string exe,string command,string session){
            var start=new ProcessStartInfo(exe,command){
                WorkingDirectory=session,UseShellExecute=false,CreateNoWindow=true,RedirectStandardError=true,
                RedirectStandardOutput=true,StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8
            };
            // Never pass account passwords, existing Garmin session files or an OpenAI key to this process.
            var env=start.EnvironmentVariables;
            env.Clear();
            foreach(var k in new[]{"SystemRoot","WINDIR","SystemDrive","NO_PROXY"}){
                var v=Environment.GetEnvironmentVariable(k);
                if(!string.IsNullOrWhiteSpace(v))env[k]=v;
            }
            foreach(var k in new[]{"HTTPS_PROXY","HTTP_PROXY"}){
                Uri proxy;
                if(Uri.TryCreate(Environment.GetEnvironmentVariable(k),UriKind.Absolute,out proxy)&&
                   (proxy.Scheme=="https"||proxy.Scheme=="http")&&proxy.UserInfo==""&&proxy.Query==""&&proxy.Fragment=="")
                    env[k]=proxy.AbsoluteUri;
            }
            env["PATH"]=Environment.SystemDirectory;
            foreach(var k in new[]{"APPDATA","LOCALAPPDATA","USERPROFILE","HOME","TEMP","TMP"})env[k]=session;
            return start;
        }
        private async Task<string> HelperCommand(string exe,string session,string args,bool login,int seconds,string hint){
            stop.ThrowIfCancellationRequested();
            if(!ToolPackage.VerifiedExe(exe,ToolPackage.CliHash,stop))throw new InvalidDataException("下载助手文件已变动，已停止运行。");
            using(var proc=new Process{StartInfo=HelperStart(exe,args,session)})
            using(var timeout=CancellationTokenSource.CreateLinkedTokenSource(stop)){
                timeout.CancelAfter(TimeSpan.FromSeconds(seconds));
                proc.Start();
                try{
                    using(var abort=timeout.Token.Register(()=>{try{if(!proc.HasExited)proc.Kill();}catch{}})){
                        var stderr=proc.StandardError.BaseStream.CopyToAsync(Stream.Null);
                        bool launched=false;
                        string line,agreement=null;
                        while((line=await proc.StandardOutput.ReadLineAsync().ConfigureAwait(false))!=null){
                            stop.ThrowIfCancellationRequested();
                            string url;
                            if(login&&!launched&&LoginPage(line,out url)){
                                launched=true;
                                Update("等待你在浏览器中登录 Garmin",0,0,"login");
                                Open(url);
                            }
                            if(args=="agreement view"){
                                var m=Regex.Match(line,@"\ACurrent Hash:\s*([0-9a-fA-F]{32})\z");
                                if(m.Success)agreement=m.Groups[1].Value;
                            }
                        }
                        await stderr.ConfigureAwait(false);
                        await Task.Run(()=>proc.WaitForExit()).ConfigureAwait(false);
                        stop.ThrowIfCancellationRequested();
                        if(timeout.IsCancellationRequested)throw new TimeoutException(login?"登录等待超时，请重试或使用佳明官方管理器。":hint);
                        if(proc.ExitCode!=0||login&&!launched)throw new Exception(hint);
                        return agreement;
                    }
                }finally{
                    try{if(!proc.HasExited){proc.Kill();proc.WaitForExit(3500);}}catch{}
                }
            }
        }
        private async Task DownloadProfile(string helper,string session,string id){
#if TEST
            if(SdkConfig.Isolated&&TestDevice!=null){await TestDevice(helper,session,id,stop);return;}
#endif
            string agreementError="无法核对佳明开发者协议。请检查网络，查看最新协议，或改用佳明官方管理器。";
            Update("正在核对已勾选的 Garmin 开发者协议");
            string revision=await HelperCommand(helper,session,"agreement view",false,45,agreementError);
            if(revision==null)throw new Exception(agreementError);
            // Never acknowledge a new release of the agreement on an older prompt.
            if(!revision.Equals("CC737BBBA104D7740D5BBCF27D0F6382",StringComparison.OrdinalIgnoreCase))
                throw new Exception("Garmin 开发者协议已更新，请查看最新协议并改用佳明官方管理器。");
            await HelperCommand(helper,session,"agreement accept --agreement-hash "+revision,false,45,agreementError);
            Update("正在准备佳明网页登录");
            await HelperCommand(helper,session,"login",true,420,"佳明登录未完成。请检查浏览器或改用佳明官方管理器。");
            Update("已登录，正在从 Garmin 下载 "+id+" 机型包");
            await HelperCommand(helper,session,"device download --device "+Storage.ValidateDevice(id),false,210,
                "未能下载 "+id+" 的机型包。请检查佳明账号和网络，或改用佳明官方管理器。");
        }
        private async Task Automatic(string helper,string root,string id){
            var sessions=Path.Combine(SdkConfig.StateDirectory,"SetupSessions");
            Directory.CreateDirectory(sessions);
            if((File.GetAttributes(sessions)&FileAttributes.ReparsePoint)!=0)
                throw new IOException("登录临时目录不能使用链接。请改选佳明官方管理器。");
            // A previous power failure may have interrupted cleanup. We hold the setup lease here.
            foreach(var dir in Directory.GetDirectories(sessions,"session-*"))ToolPackage.Clean(sessions,dir,"session-");
            var session=ToolPackage.PrivateDirectory(sessions,"session-");
            try{
                await DownloadProfile(helper,session,id);
                stop.ThrowIfCancellationRequested();
                Update("正在检查机型、分辨率与表盘支持");
                var cfg=ToolChecks.ProfilePath(session,id);
                if(!ToolChecks.Profile(cfg,id))throw new InvalidDataException("机型包与所选型号不符或资料不全，已停止安装。");
                var from=Path.GetDirectoryName(cfg);
                for(var dir=new DirectoryInfo(from);dir!=null;dir=dir.Parent){
                    if((dir.Attributes&FileAttributes.ReparsePoint)!=0)throw new InvalidDataException("机型目录含链接，已停止安装。");
                    if(dir.FullName.Equals(session,StringComparison.OrdinalIgnoreCase))break;
                }
                // Copy only the selected profile's resource files, never the helper's session or settings.
                var stage=ToolPackage.PrivateDirectory(root,".device-");
                try{
                    var to=Path.GetDirectoryName(ToolChecks.ProfilePath(stage,id));
                    Directory.CreateDirectory(to);
                    long length=0;int count=0;
                    foreach(var f in new DirectoryInfo(from).EnumerateFiles()){
                        stop.ThrowIfCancellationRequested();
                        if(!Regex.IsMatch(f.Name,@"\A[a-zA-Z0-9_.+ -]+\.(?:json|bin|xml|png|svg|mss|fnt|ttf|otf|dat|txt)\z",RegexOptions.IgnoreCase)||
                           string.Equals(f.Name,"token.json",StringComparison.OrdinalIgnoreCase))continue;
                        if((f.Attributes&FileAttributes.ReparsePoint)!=0||++count>1800||(length+=f.Length)>64L*1024*1024)throw new InvalidDataException("机型资料大小或格式异常。");
                        File.Copy(f.FullName,ToolPackage.Destination(to,f.Name));
                    }
                    if(!ToolChecks.Profile(Path.Combine(to,"compiler.json"),id))throw new InvalidDataException("复制后的机型资料未通过验证。");
                    string final=Path.Combine(root,"Device-"+id+"-"+Guid.NewGuid().ToString("N").Substring(0,8));
                    stop.ThrowIfCancellationRequested();
                    Directory.Move(stage,final);
                    SdkConfig.SetFolder("profile."+id,ToolChecks.ProfilePath(final,id));
                }finally{ToolPackage.Clean(root,stage,".device-");}
            }finally{
                ToolPackage.Clean(sessions,session,"session-");
                if(Directory.Exists(session))throw new IOException("登录临时目录暂时被占用，请关闭下载助手并在本机清理 "+session);
            }
        }
        private async Task Official(string exe,string id){
            stop.ThrowIfCancellationRequested();
            if(!ToolPackage.VerifiedExe(exe,ToolPackage.ManagerHash,stop))throw new InvalidDataException("官方管理器未通过验证。");
#if TEST
            if(SdkConfig.Isolated&&TestOfficial!=null)TestOfficial(exe);
            else
#endif
            using(Process.Start(new ProcessStartInfo(exe){WorkingDirectory=Path.GetDirectoryName(exe),UseShellExecute=false})){}
            Update("等待 SDK Manager 下载 "+id,0,0,"manager");
            for(int i=0;i<360;i++){
                await Task.Delay(2000,stop);
                if(SdkConfig.Detect(id).Profile!=null)return;
            }
            throw new TimeoutException("还没有找到 "+id+" 的机型包。下载完成后点「重新检测」即可。");
        }
        internal async Task<Map> Run(string id,string expected,string mode,bool agreed,bool allowHelper){
            Storage.ValidateDevice(id);
            if(mode!="auto"&&mode!="official")throw new Exception("请重新选择安装方式。");
            bool official=mode=="official";
            Directory.CreateDirectory(SdkConfig.StateDirectory);
            FileStream lease;
            try{lease=new FileStream(Path.Combine(SdkConfig.StateDirectory,"setup.lock"),FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None);}
            catch(IOException){throw new IOException("其他窗口正在准备工具，或本机设置目录不可写。");}
            using(lease){
                stop.ThrowIfCancellationRequested();
                var info=SdkConfig.Detect(id);
                string missing=Missing(info);
                if(info.Ready)return Describe(info);
                if(missing!=expected)throw new Exception("本机工具状态已变化。请重新检测后确认下载内容。");
                if((info.Bin==null||info.Profile==null)&&!agreed)throw new Exception("请先阅读并同意 Garmin Connect IQ 开发者协议。");
                if(info.Profile==null&&!official&&!allowHelper)throw new Exception("请确认使用开源机型下载助手，或改选佳明官方管理器。");
                string root=Root;
                ValidateRoot(root);
                long space=(long)Plan(info,official)["space"],free=Free(root);
                if(free>=0&&free<space)throw new IOException("可用空间不足，请更换工具目录。");
                Directory.CreateDirectory(root);
                using(var client=new HttpClient(NewTransport())){
                    client.Timeout=Timeout.InfiniteTimeSpan;
                    client.DefaultRequestHeaders.UserAgent.ParseAdd("KeyeStudio/1.6");
                    await InstallTools(client,root,info);
                    if(info.Profile==null&&SdkConfig.Detect(id).Profile==null){
                        current="profile";
                        string helper=await GetAssistant(client,root,official);
                        if(official)await Official(helper,id);else await Automatic(helper,root,id);
                        Update(id+" 机型包已就绪",1,1,"ok");
                    }
                }
                current="verify";Update("正在复检编译环境");
                var final=SdkConfig.Detect(id);
                if(!final.Ready)throw new Exception("还有组件未就绪，请重新检测后继续。");
                return Describe(final);
            }
        }
    }
}
