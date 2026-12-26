using System;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;

namespace Keye {
    // The Windows simulator resolves the real roaming profile even when Monkey C honors APPDATA.
    // Never merge, replace or delete a device folder installed by Garmin or another program.
    internal static class SimulatorProfile {
        private static string Target(SdkConfig info)=>ToolChecks.ProfilePath(SdkConfig.Roaming,info.Id);
        private static bool Complete(string file,string id){
            if(!ToolChecks.Profile(file,id))return false;
            var folder=Path.GetDirectoryName(file);
            return new[]{"simulator.json",id+".bin"}.All(name=>{
                var item=new FileInfo(Path.Combine(folder,name));
                return item.Exists&&item.Length>0&&(item.Attributes&FileAttributes.ReparsePoint)==0;
            });
        }
        internal static string Status(SdkConfig info){
            if(!info.CanSimulate)return "missing";
            try{
                var file=Target(info);
                if(!Directory.Exists(Path.GetDirectoryName(file)))return "copy";
                if(!Complete(file,info.Id))return "conflict";
                if(!string.Equals(info.Profile,file,StringComparison.OrdinalIgnoreCase)&&
                    ToolPackage.FileHash(info.Profile,CancellationToken.None)!=ToolPackage.FileHash(file,CancellationToken.None))return "conflict";
                return "ready";
            }catch{return "conflict";}
        }
        internal static void Sync(SdkConfig info,CancellationToken stop){
            if(Status(info)!="copy"||!Complete(info.Profile,info.Id))throw new IOException("模拟器机型目录已存在或资料不完整，未更改任何已有机型。");
            var target=Path.GetDirectoryName(Target(info));
            var root=Path.GetDirectoryName(target);
            if(!ToolChecks.Local(root))throw new IOException("请使用 Garmin SDK Manager 准备本机模拟资料。");
            for(var p=new DirectoryInfo(root);p!=null;p=p.Parent)
                if(p.Exists&&(p.Attributes&FileAttributes.ReparsePoint)!=0)throw new IOException("Garmin 设备目录含链接，请使用官方管理器下载。");
            Directory.CreateDirectory(root);
            string stage=ToolPackage.PrivateDirectory(root,".keye-");
            try{
                var from=new DirectoryInfo(Path.GetDirectoryName(info.Profile));
                if((from.Attributes&FileAttributes.ReparsePoint)!=0)throw new InvalidDataException("机型资料不可包含链接。");
                int count=0;long total=0;
                foreach(var f in from.EnumerateFiles()){
                    stop.ThrowIfCancellationRequested();
                    if(!Regex.IsMatch(f.Name,@"\A[a-zA-Z0-9_.+ -]+\.(?:svg|png|mss|fnt|ttf|otf|dat)\z",RegexOptions.IgnoreCase)&&
                        !new[]{"compiler.json","simulator.json",info.Id+".bin",info.Id+".api.debug.xml"}.Contains(f.Name,StringComparer.OrdinalIgnoreCase))continue;
                    if((f.Attributes&FileAttributes.ReparsePoint)!=0||++count>1800||(total+=f.Length)>64L*1024*1024)
                        throw new InvalidDataException("模拟器机型资料超出限制。");
                    File.Copy(f.FullName,ToolPackage.Destination(stage,f.Name));
                }
                var cfg=Path.Combine(stage,"compiler.json");
                if(!Complete(cfg,info.Id)||ToolPackage.FileHash(cfg,stop)!=ToolPackage.FileHash(info.Profile,stop))
                    throw new InvalidDataException("模拟器机型资料未通过校验。");
                stop.ThrowIfCancellationRequested();
                Directory.Move(stage,target);
            }finally{ToolPackage.Clean(root,stage,".keye-");}
        }
        internal static bool Confirm(IWin32Window window,SdkConfig info,CancellationToken stop){
            switch(Status(info)){
                case "ready":return true;
                case "copy":
                    if(MessageBox.Show(window,"Windows 模拟器还需要在当前用户的 Garmin 设备目录中读取 "+info.Id+
                        " 资料。\n\n将从已选择的机型包新增以下文件夹，保留已有机型。\n"+
                        Path.GetDirectoryName(Target(info))+"\n\n确认复制并启动模拟器吗？","准备模拟器机型资料",MessageBoxButtons.OKCancel,MessageBoxIcon.Information,MessageBoxDefaultButton.Button2)!=DialogResult.OK)return false;
                    Sync(info,stop);
                    return true;
                case "conflict":throw new IOException("Garmin 默认目录已有不同版本或不完整的机型包。请在官方 SDK Manager 更新 "+info.Id+"，再选择同一份机型资料。原目录不会被覆盖。");
                default:throw new IOException("请在 SDK Manager 下载带模拟器资源的完整机型包和 Windows SDK。");
            }
        }
    }
}
