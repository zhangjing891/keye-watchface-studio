using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace Keye {
    using Map=Dictionary<string,object>;
    internal sealed class SdkConfig {
        public string Bin, Java, Profile, Version, Id, JavaVersion;
        public bool BadSdk, BadJava, BadProfile;
        internal string ProfileHome => ToolChecks.ProfileHome(Profile,Id);
        public bool Ready => Bin!=null && Java!=null && Profile!=null;
        public bool CanSimulate => Ready && File.Exists(Path.Combine(Bin,"simulator.exe")) && File.Exists(Path.Combine(Bin,"shell.exe")) &&
            File.Exists(Path.Combine(Path.GetDirectoryName(Profile),"simulator.json")) && File.Exists(Path.Combine(Path.GetDirectoryName(Profile),Id+".bin"));
        public bool IsReference {
            get{
                var fingerprint=App.Str(Settings(),"referenceProfileHash");
                return fingerprint!=""&&Profile!=null&&new FileInfo(Profile).Length<4000000&&App.Hash(File.ReadAllBytes(Profile))==fingerprint;
            }
        }
        internal static string Home => App.Home;
#if TEST
        internal static string Sandbox;
        internal static bool Isolated => !string.IsNullOrEmpty(Sandbox);
#else
        internal static bool Isolated => false;
#endif
        internal static string StateDirectory {
            get{
#if TEST
                if(Isolated)return Sandbox;
#endif
                return Home;
            }
        }
        internal static string Roaming => Isolated ? Path.Combine(StateDirectory,"roaming") : Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
        private static string Config => Path.Combine(StateDirectory,"tools.json");
        private static readonly object settingsGate=new object();
        private static string Read(string file){
            try{if(File.Exists(file)&&new FileInfo(file).Length<65536)return File.ReadAllText(file).Trim().Trim('"');}catch{}return "";
        }
        internal static Map Settings() {
            try{return App.Json().Deserialize<Map>(Read(Config))??new Map();}catch{return new Map();}
        }
        internal static void SetFolder(string key,string path){
            lock(settingsGate){
                Directory.CreateDirectory(StateDirectory);
                var data=Settings();data[key]=path;
                Storage.Atomic(Config,App.Utf8.GetBytes(App.Json().Serialize(data)));
            }
        }
        private static IEnumerable<string> JavaLocations(Map map) {
            yield return App.Str(map,"java");
            if(Isolated)yield break;
            yield return Environment.GetEnvironmentVariable("KEYE_JAVA");
            string home=Environment.GetEnvironmentVariable("JAVA_HOME");
            if(!string.IsNullOrEmpty(home))yield return Path.Combine(home,"bin","java.exe");
            foreach(string p in (Environment.GetEnvironmentVariable("PATH")??"").Split(';')){
                string path=p.Trim().Trim('"');if(ToolChecks.Local(path))yield return Path.Combine(path,"java.exe");
            }
            foreach(var folder in new[]{"Eclipse Adoptium","Java","Microsoft","Zulu","Amazon Corretto"}){
                var root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),folder);
                if(Directory.Exists(root)){
                    foreach(var item in Subdirs(root))yield return Path.Combine(item,"bin","java.exe");
                }
            }
        }
        private static string[] Subdirs(string root){
            try{return Directory.GetDirectories(root).OrderByDescending(x=>x).ToArray();}catch{return new string[0];}
        }
        internal static string FindBin(string path){
            if(!ToolChecks.Local(path))return null;
            if(ToolChecks.Compiler(path))return Path.GetFullPath(path);
            if(ToolChecks.Compiler(Path.Combine(path,"bin")))return Path.GetFullPath(Path.Combine(path,"bin"));
            return null;
        }
        public static SdkConfig Detect(string id) {
            Storage.ValidateDevice(id);
            var result=new SdkConfig{Id=id};
            var data=Settings();
            var ciq=Path.Combine(Roaming,"Garmin","ConnectIQ");
            var local=Path.Combine(Isolated?StateDirectory:Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Garmin","ConnectIQ");
            string current=Read(Path.Combine(ciq,"current-sdk.cfg"));
            var bins=new List<string>{App.Str(data,"sdk"),current};
            if(!Isolated)bins.AddRange(new[]{Environment.GetEnvironmentVariable("CIQ_HOME"),Environment.GetEnvironmentVariable("CONNECTIQ_HOME")});
            foreach(var r in new[]{ciq,local}){
                var dir=Path.Combine(r,"Sdks");
                if(Directory.Exists(dir))bins.AddRange(Subdirs(dir));
            }
            result.Bin=bins.Select(FindBin).FirstOrDefault(b=>b!=null);
            if(result.Bin!=null)result.Version=Read(Path.Combine(result.Bin,"version.txt"));
            else result.BadSdk=bins.Any(p=>ToolChecks.Local(p)&&Directory.Exists(p));
            foreach(var file in JavaLocations(data).Distinct(StringComparer.OrdinalIgnoreCase)){
                if(!ToolChecks.Local(file)||!File.Exists(file))continue;
                var version=ToolChecks.Java(file);
                if(version!=null){result.Java=file;result.JavaVersion=version;break;}
                result.BadJava=true;
            }
            var deviceRoots=new List<string>();
            foreach(var r in new[]{ciq,local}){
                deviceRoots.Add(Path.Combine(r,"Devices"));
                foreach(var config in new[]{"device-path.cfg","devices.cfg","storage-path.cfg","download-path.cfg","current-devices.cfg"}){
                    string path=Read(Path.Combine(r,config));
                    if(ToolChecks.Local(path)){
                        deviceRoots.Add(path);deviceRoots.Add(Path.Combine(path,"Devices"));
                    }
                }
            }
            if(result.Bin!=null){
                var parent=Directory.GetParent(result.Bin);
                for(int j=0;j<3&&parent!=null;j++,parent=parent.Parent)deviceRoots.Add(Path.Combine(parent.FullName,"Devices"));
            }
            // A deliberate manual selection takes priority. Prefer Garmin over an automatic copy.
            var candidates=new[]{App.Str(data,"manualProfile."+id)}.Concat(deviceRoots.Select(r=>Path.Combine(r,id,"compiler.json")))
                .Concat(new[]{App.Str(data,"profile."+id)});
            foreach(var compiler in candidates.Distinct(StringComparer.OrdinalIgnoreCase)){
                if(!ToolChecks.Local(compiler))continue;
                if(ToolChecks.Profile(compiler,id)){result.Profile=compiler;break;}
                if(Directory.Exists(Path.GetDirectoryName(compiler)))result.BadProfile=true;
            }
            return result;
        }
    }
    internal static class Toolchain {
        public static async Task<Map> Status(string id){
            var info=await Task.Run(()=>SdkConfig.Detect(id));
            var res=await Task.Run(()=>ToolSetup.Describe(info));
#if TEST
            if(SdkConfig.Isolated){res["usb"]=false;res["msg"]="未连接 USB 手表";return res;}
#endif
            var query=WatchLink.InSta(()=>WatchLink.Scan(info,null,null));
            if(await Task.WhenAny(query,Task.Delay(9000))!=query){
                res["usb"]=false;res["msg"]="设备响应超时，请重新插拔数据线，或关闭正在访问设备的其他程序。";
            } else {
                var link=await query;res["usb"]=link.Ok;res["msg"]=link.Message;res["target"]=link.Target;res["suggested"]=link.Ok?id:link.Suggested;
            }
            return res;
        }
        public static bool Choose(IWin32Window parent,string kind,string id){
            if(kind=="root"||kind=="profile"){
                Storage.ValidateDevice(id);
                using(var win=new FolderBrowserDialog{Description=kind=="root"?"选择存放编译工具的本机目录，将在其中创建 KeyeTools 子文件夹":"选择 "+id+" 的机型包目录，里面应有 compiler.json",ShowNewFolderButton=kind=="root"}){
                    if(win.ShowDialog(parent)!=DialogResult.OK)return false;
                    if(kind=="root"){
                        string path=Path.Combine(win.SelectedPath,"KeyeTools");
                        ToolSetup.ValidateRoot(path);SdkConfig.SetFolder("toolRoot",path);
                    }else{
                        string path=Path.Combine(win.SelectedPath,"compiler.json");
                        if(!ToolChecks.Profile(path,id))throw new Exception("目录内没有与所选型号、屏幕尺寸和表盘类型匹配的 compiler.json。");
                        SdkConfig.SetFolder("manualProfile."+id,path);
                    }
                    return true;
                }
            }
            if(kind=="sdk"){
                using(var win=new FolderBrowserDialog{Description="选择 Connect IQ SDK 目录，里面应有 bin\\monkeybrains.jar",ShowNewFolderButton=false}){
                    if(win.ShowDialog(parent)!=DialogResult.OK)return false;
                    var found=SdkConfig.FindBin(win.SelectedPath);if(found==null)throw new Exception("该目录中没有找到 Connect IQ 编译器。请选择已下载 SDK 的根目录或 bin 目录。");
                    SdkConfig.SetFolder("sdk",found);return true;
                }
            }
            if(kind=="java"){
                using(var win=new OpenFileDialog{Filter="Java 运行环境 (java.exe)|java.exe",Title="选择已安装 Java 的 bin\\java.exe",RestoreDirectory=true,CheckFileExists=true}){
                    if(win.ShowDialog(parent)!=DialogResult.OK)return false;
                    if(ToolChecks.Java(win.FileName)==null)throw new Exception("请选择 64 位 Java 17 或以上版本的 bin\\java.exe。");
                    SdkConfig.SetFolder("java",win.FileName);return true;
                }
            }
            return false;
        }
        internal static byte[] SigningKey(string directory){
            Directory.CreateDirectory(directory);
            var path=Path.Combine(directory,"developer-key.dpapi");
            if(!File.Exists(path)){
                var options=new CngKeyCreationParameters{ExportPolicy=CngExportPolicies.AllowPlaintextExport|CngExportPolicies.AllowExport};
                options.Parameters.Add(new CngProperty("Length",BitConverter.GetBytes(4096),CngPropertyOptions.None));
                using(var rsa=CngKey.Create(CngAlgorithm.Rsa,null,options)){
                    byte[] der=rsa.Export(CngKeyBlobFormat.Pkcs8PrivateBlob);
                    try{
                        var protectedKey=ProtectedData.Protect(der,null,DataProtectionScope.CurrentUser);
                        using(var file=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None))file.Write(protectedKey,0,protectedKey.Length);
                    }finally{Array.Clear(der,0,der.Length);}
                }
            }
            return ProtectedData.Unprotect(File.ReadAllBytes(path),null,DataProtectionScope.CurrentUser);
        }
        internal static string Diagnostic(string log,string root){
            var lines=log.Replace(root,"工程").Replace(App.Home,"刻野").Split(new[]{'\r','\n'},StringSplitOptions.RemoveEmptyEntries);
            var errors=lines.Where(x=>Regex.IsMatch(x,@"(?i)^\s*(?:error\b|fatal\b)|exception|not supported|not found|not a valid|not recognized")).Take(5).ToArray();
            var clean=string.Join("\n",errors.Length>0?errors:lines.Reverse().Take(6).Reverse());
            string hint="佳明工具未能完成操作。";
            if(Regex.IsMatch(clean,@"(?i)invalid device|device.*not found|device.*not supported|unable to load device"))hint="机型包不可用。请在 SDK Manager 的 Devices 页面更新所选机型。";
            if(Regex.IsMatch(clean,@"(?i)unsupportedclassversion|newer version of.*java"))hint="Java 版本过旧，请选择较新的 64 位 Java。";
            if(Regex.IsMatch(clean,@"(?i)out of memory|memory limit|too large"))hint="资源超出限制。可先简化背景或减少数据后再试。";
            return hint+(clean.Length==0?"":"\n"+clean.Substring(0,Math.Min(950,clean.Length)));
        }
        internal static void DeleteBuildDirectory(string parent,string root){
            var dir=Path.GetFullPath(root);
            if(!string.Equals(Path.GetDirectoryName(dir),Path.GetFullPath(parent),StringComparison.OrdinalIgnoreCase)||
                !Regex.IsMatch(Path.GetFileName(dir),@"\A[0-9a-f]{32}\z"))throw new IOException("临时工程目录不匹配。");
            if(!Directory.Exists(dir))return;
            if((File.GetAttributes(dir)&FileAttributes.ReparsePoint)!=0)throw new IOException("无法清理重定向的临时工程。");
            // Connect IQ mirrors the full project path inside external-mir, often exceeding MAX_PATH.
            if(Regex.IsMatch(dir,@"\A[A-Za-z]:\\"))dir=@"\\?\"+dir;
            Directory.Delete(dir,true);
        }
        private static void RemoveBuild(string root){
            try{DeleteBuildDirectory(Path.Combine(SdkConfig.StateDirectory,"Builds"),root);}catch{}
        }
        private static async Task ReleaseSimulation(Task<string> session,string root){
            try{await session.ConfigureAwait(false);}catch{}finally{RemoveBuild(root);}
        }
        internal static async Task<string> RunJava(SdkConfig info,string root,string main,string args,int timeout,CancellationToken stop) {
            string jar=Path.Combine(info.Bin,"monkeybrains.jar");
            var si=new ProcessStartInfo(info.Java,"-Xms48m -Xmx768m -Dfile.encoding=UTF-8 -cp \""+jar+"\" "+main+" "+args) {
                WorkingDirectory=root,UseShellExecute=false,CreateNoWindow=true,RedirectStandardError=true,RedirectStandardOutput=true,
                StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8
            };
            if(info.ProfileHome!=null)si.EnvironmentVariables["APPDATA"]=info.ProfileHome;
            else if(info.Profile!=null){
                // The compiler looks under APPDATA, not in the selected project folder.
                string home=Path.Combine(root,"tool-data"),cfg=ToolChecks.ProfilePath(home,info.Id);
                Directory.CreateDirectory(Path.GetDirectoryName(cfg));
                if(!File.Exists(cfg))File.Copy(info.Profile,cfg);
                si.EnvironmentVariables["APPDATA"]=home;
            }
            stop.ThrowIfCancellationRequested();
            using(var proc=new Process{StartInfo=si}){
                proc.Start();
                var output=proc.StandardOutput.ReadToEndAsync();var error=proc.StandardError.ReadToEndAsync();
                var exited=Task.Run(()=>proc.WaitForExit());
                if(await Task.WhenAny(exited,Task.Delay(timeout,stop))!=exited){
                    try{proc.Kill();proc.WaitForExit(1000);}catch{}
                    stop.ThrowIfCancellationRequested();
                    throw new Exception("佳明工具执行超时。请检查 Java 和所选机型包。");
                }
                var log=((await output)+"\n"+(await error)).Trim();
                if(proc.ExitCode!=0||Regex.IsMatch(log,@"(?im)^\s*(ERROR|FATAL):")) throw new Exception(Diagnostic(log,root));
                return log;
            }
        }
        internal static async Task<string> Compile(Map bundle,SdkConfig info,string root,string keyDir,bool debug,CancellationToken stop){
            if(App.Str(bundle,"id")!=info.Id)throw new Exception("工程和编译目标不一致。");
            Storage.WriteProject(bundle,root);
            string signingFile=Path.Combine(root,"developer.der");
            try{
                var der=await Task.Run(()=>SigningKey(keyDir));
                try{File.WriteAllBytes(signingFile,der);}finally{Array.Clear(der,0,der.Length);}
                var prg=Path.Combine(root,"KEYE.PRG");
                await RunJava(info,root,"com.garmin.monkeybrains.Monkeybrains","-f monkey.jungle -d "+Storage.ValidateDevice(info.Id)+" -y developer.der -o KEYE.PRG -O 1 "+(debug?"":"-r"),120000,stop);
                if(!File.Exists(prg)||new FileInfo(prg).Length<200)throw new Exception("未能生成有效 PRG 文件，请核对 SDK 及机型包。");
                return prg;
            }finally{if(File.Exists(signingFile))File.Delete(signingFile);}
        }
        public static async Task<string> Build(IWin32Window parent,Map msg,string action,CancellationToken stop){
            var bundle=(Map)msg["bundle"];var info=SdkConfig.Detect(App.Str(bundle,"id"));
            if(!info.Ready)throw new Exception("请先完成 Connect IQ SDK、机型包和 Java 设置。");
            if(Compatibility.Inspect(info).TryGetValue("incompatible",out var incompatible)&&true.Equals(incompatible))
                throw new Exception("这个机型包的 Connect IQ 版本低于工程要求的 3.1.0，请更新机型包。");
            string save=null;
            if(action=="compile"){
                save=Storage.Pick(parent,App.Str(msg,"name"),"prg","Garmin 表盘");
                if(save==null)return null;
            }
            string uid=App.Str(bundle,"uid");
            if(!Regex.IsMatch(uid,@"\A[0-9a-f]{32}\z")||!App.Str(bundle["files"] as Map,"manifest.xml").Contains("application id=\""+uid+"\""))throw new Exception("表盘标识无效。");
            string root=Path.Combine(SdkConfig.StateDirectory,"Builds",Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(root);
            bool held=false;
            try{
                var prg=await Compile(bundle,info,root,Path.Combine(SdkConfig.StateDirectory,"Signing"),action=="simulate",stop);
                if(action=="trial")return "试编译通过 · "+info.Id+" · PRG 文件 "+Math.Ceiling(new FileInfo(prg).Length/1024.0)+" KB。未写入手表。";
                if(action=="compile"){ Storage.Atomic(save,File.ReadAllBytes(prg));return "安装文件已保存到 "+save;}
                if(action=="simulate"){
                    var exe=Path.Combine(info.Bin,"simulator.exe");var shell=Path.Combine(info.Bin,"shell.exe");
                    if(!SimulatorProfile.Confirm(parent,info,stop))return null;
                    if(!Process.GetProcessesByName("simulator").Any()){
                        var start=new ProcessStartInfo(exe){UseShellExecute=false,WorkingDirectory=info.Bin};
                        using(var emulator=Process.Start(start)){
                            await Task.Delay(3200,stop);
                            if(emulator.HasExited)throw new IOException("模拟器未能启动，请检查 SDK 和机型资料。");
                        }
                    }
                    // monkeydo stays attached as long as the watch face is running. The compiler has
                    // already removed the plaintext key. Keep the project only for this session.
                    var session=RunJava(info,root,"com.garmin.monkeybrains.monkeydodeux.MonkeyDoDeux","-f \""+prg+"\" -d "+info.Id+" -s \""+shell+"\"",Timeout.Infinite,stop);
                    if(await Task.WhenAny(session,Task.Delay(4300,stop))==session){
                        var result=await session;
                        if(result.IndexOf("error",StringComparison.OrdinalIgnoreCase)>=0)throw new Exception(Diagnostic(result,root));
                    }else{
                        held=true;
                        _=ReleaseSimulation(session,root);
                    }
                    return "已提交给 Connect IQ 模拟器，请在模拟器中检查实际画面。";
                }
                if(action!="install")throw new Exception("不支持该操作");
                var fileName="KY"+uid.Substring(0,6).ToUpperInvariant()+".PRG";
                var target=await WatchLink.InSta(()=>WatchLink.Scan(info,null,null));
                if(!target.Ok)throw new Exception(target.Message);
                if(MessageBox.Show(parent,"即将在 "+target.Target+" 新增测试表盘 "+App.Str(bundle,"short")+"。\n\n文件名 "+fileName+"。不会覆盖同名文件。传输期间请保持 USB 连接。","确认新增到这块手表",MessageBoxButtons.OKCancel,MessageBoxIcon.Information,MessageBoxDefaultButton.Button2)!=DialogResult.OK)return null;
                var upload=await WatchLink.InSta(()=>WatchLink.Scan(info,prg,fileName,target));
                if(!upload.Ok)throw new Exception(upload.Message);
                return upload.Message;
            } finally {
                if(!held)RemoveBuild(root);
            }
        }
    }
}

