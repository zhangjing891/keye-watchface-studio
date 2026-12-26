using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;

namespace Keye {
    // A copy of the CURRENT EXE runs from a private stage. Its only permitted destination
    // is the matching, still-running parent binary. No target path comes from the WebView.
    internal static class UpdateHandoff {
        internal static string Root=>Path.Combine(SdkConfig.StateDirectory,"Updates");
        private const string Prefix="switch-";
        private const string Helper="KeyeSwitch.exe";
        private const string Incoming="payload.exe";
        private static bool Plain(string path)=>File.Exists(path)&&(File.GetAttributes(path)&FileAttributes.ReparsePoint)==0;
        internal static void CheckFolder(string file,long length){
            if(!ToolChecks.Local(file)||!Plain(file)||Path.GetExtension(file).ToLowerInvariant()!=".exe"||file.Length>200)
                throw new IOException("请将刻野移至路径较短的本机文件夹后重试。");
            var dir=Path.GetDirectoryName(file);
            for(var folder=new DirectoryInfo(dir);folder!=null;folder=folder.Parent){
                if((folder.Attributes&FileAttributes.ReparsePoint)!=0)throw new IOException("更新目录不能使用文件夹链接，请手动下载新版。");
            }
            if(new DriveInfo(Path.GetPathRoot(dir)).AvailableFreeSpace<length*3+16000000)
                throw new IOException("程序所在磁盘空间不足，请清理空间后再试。");
            try{
                string temp=Path.Combine(dir,".keye-"+Guid.NewGuid().ToString("N")+".tmp");
                using(new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None,4096,FileOptions.DeleteOnClose)){}
            }catch(Exception e)when(e is IOException||e is UnauthorizedAccessException){
                throw new IOException("程序目录不可写。请移到自己的文件夹，或从 GitHub 手动下载新版。");
            }
        }
        internal static void Verify(string file,string version,string hash,CancellationToken stop){
            if(!Plain(file)||ToolPackage.FileHash(file,stop)!=hash)throw new InvalidDataException("更新文件校验未通过，未替换程序。");
            var v=FileVersionInfo.GetVersionInfo(file);
            var assembly=AssemblyName.GetAssemblyName(file);
            if(assembly.Name!="KeyeStudio"||v.ProductName!="Keye Dial Studio"||assembly.ProcessorArchitecture!=ProcessorArchitecture.Amd64||
                assembly.Version.ToString()!=version+".0"||v.FileVersion!=version+".0")
                throw new InvalidDataException("下载的程序版本、名称或架构与发行记录不符。");
        }
        private static string Event(string name,string id)=>@"Local\KeyeStudio."+name+"."+id;
        internal static void Begin(string target,string package,string version,string hash){
            string dir=ToolPackage.PrivateDirectory(Root,Prefix);
            string id=Path.GetFileName(dir).Substring(Prefix.Length);
            bool launched=false;
            try{
                string helper=Path.Combine(dir,Helper);
                File.Copy(target,helper);
                File.Move(package,Path.Combine(dir,Incoming));
                using(var ready=new EventWaitHandle(false,EventResetMode.ManualReset,Event("ready",id))){
                    var args="--keye-apply "+Process.GetCurrentProcess().Id+" "+version+" "+hash;
                    using(var worker=Process.Start(new ProcessStartInfo(helper,args){UseShellExecute=false,WorkingDirectory=dir,CreateNoWindow=true})){
                        for(var i=0;i<180;i++){
                            if(ready.WaitOne(100)){launched=true;return;}
                            if(worker.HasExited)break;
                        }
                        if(!worker.HasExited){try{worker.Kill();worker.WaitForExit(2000);}catch{}}
                        throw new IOException("未能启动升级程序，原程序已保留。请检查程序目录是否可写，或手动下载新版。");
                    }
                }
            }finally{if(!launched)ToolPackage.Clean(Root,dir,Prefix);}
        }
        internal static void Confirm(string[] args){
            if(args.Length!=2||args[0]!="--keye-updated"||!Regex.IsMatch(args[1],@"\A[0-9a-f]{32}\z"))return;
            try{
                using(var ready=EventWaitHandle.OpenExisting(Event("healthy",args[1])))ready.Set();
            }catch(WaitHandleCannotBeOpenedException){return;}
            var dir=Path.Combine(Root,Prefix+args[1]);
            System.Threading.Tasks.Task.Run(()=>{
                for(int i=0;i<30&&Directory.Exists(dir);i++){
                    Thread.Sleep(1000);
                    ToolPackage.Clean(Root,dir,Prefix);
                }
            });
        }
        internal static string Replace(string target,string source,string version,string hash,string original,string id){
            if(!Regex.IsMatch(id,@"\A[0-9a-f]{32}\z"))throw new InvalidDataException();
            string staging=Path.Combine(Path.GetDirectoryName(target),".keye-"+id+".tmp");
            string backup=target+"."+StudioUpdate.Current+"-"+id.Substring(0,8)+".bak";
            if(File.Exists(backup))throw new IOException("备份路径已存在。");
            File.Copy(source,staging);
            try{
                Verify(staging,version,hash,CancellationToken.None);
                if(!Plain(target)||ToolPackage.FileHash(target,CancellationToken.None)!=original)throw new IOException("原程序已变化，请重新检查更新。");
                File.Replace(staging,target,backup);
                return backup;
            }finally{if(File.Exists(staging))File.Delete(staging);}
        }
        internal static void Rollback(string target,string backup,string original,string current){
            if(!Plain(target)||!Plain(backup)||ToolPackage.FileHash(target,CancellationToken.None)!=current||
               ToolPackage.FileHash(backup,CancellationToken.None)!=original)throw new IOException("文件已变化，请使用原版备份手动恢复。");
            File.Replace(backup,target,null);
        }
        private static Process Launch(string path,string args)=>Process.Start(new ProcessStartInfo(path,args){
            UseShellExecute=false,WorkingDirectory=Path.GetDirectoryName(path)
        });
        internal static int Apply(string[] args){
            bool handed=false;
            string target=null,backup=null,original=null;
            try{
                string self=Application.ExecutablePath,stage=Path.GetDirectoryName(self),key=Path.GetFileName(stage);
                if(args.Length!=4||Path.GetFileName(self)!=Helper||!Regex.IsMatch(key,@"\Aswitch-[0-9a-f]{32}\z")||
                    !string.Equals(Path.GetDirectoryName(stage),Root,StringComparison.OrdinalIgnoreCase)||
                    !int.TryParse(args[1],out var pid)||pid==Process.GetCurrentProcess().Id||!Version.TryParse(args[2],out var version)||
                    version<=Version.Parse(StudioUpdate.Current)||!Regex.IsMatch(args[3],@"\A[0-9a-f]{64}\z"))return 2;
                string id=key.Substring(Prefix.Length),source=Path.Combine(stage,Incoming);
                using(var ready=EventWaitHandle.OpenExisting(Event("ready",id)))
                using(var parent=Process.GetProcessById(pid)){
                    target=parent.MainModule.FileName;
                    original=ToolPackage.FileHash(self,CancellationToken.None);
                    if(!Plain(target)||original!=ToolPackage.FileHash(target,CancellationToken.None)||target.Equals(self,StringComparison.OrdinalIgnoreCase))return 2;
                    CheckFolder(target,new FileInfo(source).Length);
                    Verify(source,args[2],args[3],CancellationToken.None);
                    ready.Set();
                    if(!parent.WaitForExit(30000))return 3;
                    handed=true;
                }
                using(var lease=new FileStream(Path.Combine(Root,"upgrade.lock"),FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None)){
                    for(int i=0;;i++){
                        try{backup=Replace(target,source,args[2],args[3],original,id);break;}
                        catch(IOException)when(i<4){Thread.Sleep(700);}
                    }
                    using(var ok=new EventWaitHandle(false,EventResetMode.ManualReset,Event("healthy",id)))
                    using(var app=Launch(target,"--keye-updated "+id)){
                        for(int i=0;i<600;i++){
                            if(ok.WaitOne(100))return 0;
                            if(app.HasExited)throw new IOException("新版未能启动。");
                        }
                        // Never force-close an application that might have unsaved work.
                        MessageBox.Show("未能确认启动状态。已保留原程序备份\n"+backup,"刻野 · 软件更新");
                        return 4;
                    }
                }
            }catch(Exception e){
                if(!handed)return 2;
                string message=e.Message;
                try{
                    if(backup!=null)Rollback(target,backup,original,args[3]);
                    if(Plain(target)&&ToolPackage.FileHash(target,CancellationToken.None)==original){
                        using(Launch(target,"")){}
                        message+="\n已重新打开旧版本。";
                    }
                }catch{message+="\n请检查程序目录中的 .bak 备份或手动下载正式版。";}
                MessageBox.Show(message,"刻野 · 更新未完成",MessageBoxButtons.OK,MessageBoxIcon.Warning);
                return 1;
            }
        }
    }
}
