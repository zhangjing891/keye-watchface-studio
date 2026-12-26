using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace Keye {
    internal static class TransferCache {
        internal static readonly ToolPackage[] Packages={ToolPackage.Java,ToolPackage.Sdk,ToolPackage.Helper,ToolPackage.Manager};
        internal static string PathFor(string root,ToolPackage pkg,bool create){
            ToolSetup.ValidateRoot(root);
            using(var user=WindowsIdentity.GetCurrent()){
                var cache=Path.Combine(root,".keye-cache-"+App.Hash(App.Utf8.GetBytes(user.User.Value)).Substring(0,12));
                if(create&&!Directory.Exists(cache)){
                    var acl=new DirectorySecurity();
                    acl.SetAccessRuleProtection(true,false);
                    acl.AddAccessRule(new FileSystemAccessRule(user.User,FileSystemRights.FullControl,
                        InheritanceFlags.ContainerInherit|InheritanceFlags.ObjectInherit,PropagationFlags.None,AccessControlType.Allow));
                    Directory.CreateDirectory(cache,acl);
                }
                if(Directory.Exists(cache)&&((File.GetAttributes(cache)&FileAttributes.ReparsePoint)!=0||
                    !user.User.Equals(Directory.GetAccessControl(cache).GetOwner(typeof(SecurityIdentifier)))))
                    throw new IOException("缓存目录无效，请选择其他本机工具目录。");
                return Path.Combine(cache,pkg.Sha256+".part");
            }
        }
        internal static long Length(string path,long max){
            var f=new FileInfo(path);
            if(!f.Exists)return 0;
            if((f.Attributes&FileAttributes.ReparsePoint)!=0)throw new IOException("缓存不接受链接文件。");
            if(f.Length>max)return 0;
            return f.Length;
        }
        internal static long Cached(string root,ToolPackage pkg){
            try{return Length(PathFor(root,pkg,false),pkg.Length);}catch{return 0;}
        }
        internal static string[] Pick(IWin32Window parent){
            using(var dialog=new OpenFileDialog{Multiselect=true,RestoreDirectory=true,CheckFileExists=true,Title="选择官方压缩包（可多选）",
                Filter="原版压缩包 (*.zip, *.tar.gz)|*.zip;*.tar.gz"}){
                return dialog.ShowDialog(parent)==DialogResult.OK?dialog.FileNames:null;
            }
        }
        internal static string Import(string root,string[] files,CancellationToken stop){
            if(files==null||files.Length==0)return "";
            if(files.Length>Packages.Length)throw new IOException("每次最多选择 4 个工具压缩包。");
            ToolSetup.ValidateRoot(root);
            Directory.CreateDirectory(SdkConfig.StateDirectory);
            using(var held=new FileStream(Path.Combine(SdkConfig.StateDirectory,"setup.lock"),FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None)){
                var results=new List<string>();
                foreach(var file in files){
                    stop.ThrowIfCancellationRequested();
                    var length=new FileInfo(file).Length;
                    var pkg=Packages.FirstOrDefault(p=>p.Length==length);
                    if(pkg==null)throw new InvalidDataException(Path.GetFileName(file)+" 大小与支持的安装包不符。请按列表下载指定版本。");
                    string path=PathFor(root,pkg,true);
                    if(Path.GetFullPath(file).Equals(path,StringComparison.OrdinalIgnoreCase))throw new IOException("请从其他目录选择安装包。");
                    var tmp=path+"."+Guid.NewGuid().ToString("N").Substring(0,8);
                    try{
                        using(var input=File.OpenRead(file))
                        using(var output=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                            if(input.Length!=length)throw new IOException("文件已变化，请重试。");
                            input.CopyTo(output);
                        }
                        if(ToolPackage.FileHash(tmp,stop)!=pkg.Sha256)throw new InvalidDataException(pkg.Name+" 的 SHA-256 不匹配，已拒绝导入。");
                        if(File.Exists(path)){Length(path,pkg.Length);File.Replace(tmp,path,null);}
                        else File.Move(tmp,path);
                        results.Add(pkg.Name);
                    }finally{if(File.Exists(tmp))File.Delete(tmp);}
                }
                return "已校验并缓存 "+string.Join("、",results)+"。回到安装窗口确认后即可使用。";
            }
        }
    }
}
