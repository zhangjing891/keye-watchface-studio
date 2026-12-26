using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Security.AccessControl;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace Keye {
    // Only compiled-in assets can be fetched. The WebView never supplies a URL, path or command.
    internal sealed class ToolPackage {
        internal readonly string Name,Folder,Url,Sha256;
        internal readonly long Length,Unpacked;
        internal ToolPackage(string name,string folder,string url,string hash,long length,long unpacked){
            Name=name;Folder=folder;Url=url;Sha256=hash;Length=length;Unpacked=unpacked;
        }
        internal static readonly ToolPackage Java=new ToolPackage("Temurin Java 17","Java-17.0.21.1",
            "https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.21.1%2B2/OpenJDK17U-jre_x64_windows_hotspot_17.0.21.1_2.zip",
            "739d8f2fd286dc2736d55cc8c9260980baefd275ad48cda242335bb0f08e0795",43874958,131140890);
        internal static readonly ToolPackage Sdk=new ToolPackage("Connect IQ SDK 9.3.1","SDK-9.3.1",
            "https://developer.garmin.com/downloads/connect-iq/sdks/connectiq-sdk-win-9.3.1-2026-12-07-7ab200325.zip",
            "4ec6b3a6d5421b79460b2fba3fdeb369295ffb888ab1a87ba959c55c4860da3c",178813212,259229105);
        internal static readonly ToolPackage Manager=new ToolPackage("佳明 SDK Manager","Manager-1.0.17",
            "https://developer.garmin.com/downloads/connect-iq/sdk-manager/connectiq-sdk-manager-windows.zip",
            "39daf10b6d3f50ddef2001e68f0baf1c6bf21c08e2d290583184db79b70eabd2",2712049,7416418);
        internal static readonly ToolPackage Helper=new ToolPackage("机型下载助手","DeviceHelper-0.8.4",
            "https://github.com/lindell/connect-iq-sdk-manager-cli/releases/download/v0.8.4/connect-iq-sdk-manager-cli_0.8.4_Windows_x86_64.tar.gz",
            "989cb7e037330213ada7d77a977adac7dc05468465998c503684e2abc9f790bf",4826794,11817676);
        internal const string CliFile="connect-iq-sdk-manager.exe";
        internal const string CliHash="61382afdf57be8c0322aa24810bcba3b9c2f9789f794d089be9227afaca11d73";
        internal const string ManagerHash="73ba35f103b6d65ac08fe381ae9a69213bb1528ef2897457727945caf0d70254";
        internal const string Agreement="https://developer.garmin.com/downloads/connect-iq/sdks/agreement.html";
        internal static string FileHash(string path,CancellationToken stop){
            using(var hash=SHA256.Create())
            using(var input=File.OpenRead(path)){
                var buffer=new byte[131072];int n;
                while((n=input.Read(buffer,0,buffer.Length))!=0){
                    stop.ThrowIfCancellationRequested();
                    hash.TransformBlock(buffer,0,n,null,0);
                }
                hash.TransformFinalBlock(buffer,0,0);
                return BitConverter.ToString(hash.Hash).Replace("-","").ToLowerInvariant();
            }
        }
        internal static bool VerifiedExe(string path,string expected,CancellationToken stop){
            return File.Exists(path)&&new FileInfo(path).Length<=16000000&&FileHash(path,stop)==expected;
        }
        internal static string PrivateDirectory(string parent,string prefix){
            var path=Path.Combine(parent,prefix+Guid.NewGuid().ToString("N"));
            // Isolate helper sessions and tool binaries even if a shared local drive is chosen.
            var acl=new DirectorySecurity();
            acl.SetAccessRuleProtection(true,false);
            using(var user=WindowsIdentity.GetCurrent()){
                acl.AddAccessRule(new FileSystemAccessRule(user.User,FileSystemRights.FullControl,
                    InheritanceFlags.ContainerInherit|InheritanceFlags.ObjectInherit,PropagationFlags.None,AccessControlType.Allow));
            }
            if(Directory.Exists(path))throw new IOException("临时目录冲突，请重试。");
            Directory.CreateDirectory(path,acl);
            return path;
        }
        internal static void Clean(string parent,string dir,string prefix){
            if(string.IsNullOrWhiteSpace(dir))return;
            try{
                if(!string.Equals(Path.GetFullPath(parent).TrimEnd('\\'),Path.GetDirectoryName(Path.GetFullPath(dir)),StringComparison.OrdinalIgnoreCase)||
                   !Regex.IsMatch(Path.GetFileName(dir),@"\A"+Regex.Escape(prefix)+"[0-9a-f]{32}"+@"\z"))return;
                if(Directory.Exists(dir)&&(File.GetAttributes(dir)&FileAttributes.ReparsePoint)==0)Directory.Delete(dir,true);
            }catch(IOException){}catch(UnauthorizedAccessException){}
        }
        internal static bool AllowedRedirect(Uri uri,bool github){
            if(uri==null||!uri.IsAbsoluteUri||uri.Scheme!="https"||!uri.IsDefaultPort||uri.UserInfo!=""||uri.Fragment!="")return false;
            return github ? new[]{"release-assets.githubusercontent.com","github-releases.githubusercontent.com","objects.githubusercontent.com"}.Contains(uri.IdnHost)
                          : uri.IdnHost=="developer.garmin.com";
        }
        internal static HttpMessageHandler Transport(){
            var h=new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false,UseDefaultCredentials=false};
            // .NET Framework normally uses the Windows proxy. Also support an explicit HTTPS_PROXY.
            var proxy=NetworkCheck.ExplicitProxy();
            if(proxy!=null)h.Proxy=new WebProxy(proxy);
            return h;
        }
        private async Task DownloadOnce(HttpClient client,string path,long offset,Action<long> report,CancellationToken stop){
            var uri=new Uri(Url);bool github=uri.Host=="github.com";
            for(int redirects=0;redirects<=4;redirects++){
                stop.ThrowIfCancellationRequested();
                using(var idle=CancellationTokenSource.CreateLinkedTokenSource(stop)){
                    idle.CancelAfter(45000);
                    using(var request=new HttpRequestMessage(HttpMethod.Get,uri)){
                    if(offset>0)request.Headers.Range=new System.Net.Http.Headers.RangeHeaderValue(offset,null);
                    using(var response=await client.SendAsync(request,HttpCompletionOption.ResponseHeadersRead,idle.Token).ConfigureAwait(false)){
                        int code=(int)response.StatusCode;
                        if(new[]{301,302,303,307,308}.Contains(code)){
                            Uri next;
                            if(response.Headers.Location==null||!Uri.TryCreate(uri,response.Headers.Location,out next)||!AllowedRedirect(next,github))
                                throw new InvalidDataException(Name+" 的下载跳转未通过安全检查，请使用手动设置。");
                            uri=next;continue;
                        }
                        if(code==408||code==429||code>=500)throw new HttpRequestException("HTTP "+code);
                        if(code==416&&offset>0){File.Delete(path);throw new HttpRequestException("HTTP 416");}
                        if(code==206){
                            var range=response.Content.Headers.ContentRange;
                            if(range==null||range.Unit!="bytes"||range.From!=offset||range.Length!=Length||range.To!=Length-1){
                                if(offset>0)File.Delete(path);
                                throw new HttpRequestException("服务器未返回对应字节范围");
                            }
                        }else if(code==200)offset=0;
                        else throw new InvalidDataException(Name+" 下载失败（HTTP "+code+"）。请检查代理或从官方来源手动下载。");
                        if(response.Content.Headers.ContentLength.HasValue&&response.Content.Headers.ContentLength.Value!=Length-offset)
                            throw new InvalidDataException(Name+" 的文件大小与发布记录不符。已停止安装，请检查官方版本。");
                        using(var input=await response.Content.ReadAsStreamAsync().ConfigureAwait(false))
                        using(var close=idle.Token.Register(()=>input.Dispose()))
                        using(var output=new FileStream(path,offset==0?FileMode.Create:FileMode.Append,FileAccess.Write,FileShare.None,131072,true)){
                            if(output.Length!=offset)throw new IOException("本地缓存已变化");
                            byte[] buffer=new byte[131072];
                            long total=offset;
                            var timer=Stopwatch.StartNew();
                            while(true){
                                idle.CancelAfter(45000);
                                int n=await input.ReadAsync(buffer,0,buffer.Length,idle.Token).ConfigureAwait(false);
                                if(n==0)break;
                                total+=n;
                                if(total>Length)throw new InvalidDataException(Name+" 下载内容异常，已停止安装。");
                                await output.WriteAsync(buffer,0,n,stop).ConfigureAwait(false);
                                if(timer.ElapsedMilliseconds>=140||total==Length){report(total);timer.Restart();}
                            }
                            if(total!=Length)throw new HttpRequestException();
                        }
                        return;
                    }
                    }
                }
            }
            throw new InvalidDataException(Name+" 下载重定向过多。");
        }
        internal async Task Download(HttpClient client,string path,Action<string,long,long> report,CancellationToken stop){
            for(int retry=0;;retry++){
                stop.ThrowIfCancellationRequested();
                long offset=TransferCache.Length(path,Length);
                string title=(offset>0?"正在续传 ":retry==0?"正在下载 ":"正在重试 ")+Name;
                report(title,offset,Length);
                try{
                    if(offset<Length)await DownloadOnce(client,path,offset,n=>report(title,n,Length),stop).ConfigureAwait(false);
                    stop.ThrowIfCancellationRequested();
                    report("校验 "+Name+" · SHA-256",0,0);
                    if(FileHash(path,stop)==Sha256)return;
                    File.Delete(path);
                    if(offset>0&&retry<2)continue;
                    throw new InvalidDataException(Name+" 的 SHA-256 校验不一致，文件不会运行。请检查版本或选择本机已有工具。");
                }catch(Exception e)when(e is HttpRequestException||e is OperationCanceledException||e is WebException||e is ObjectDisposedException||e is IOException){
#if TEST
                    Console.WriteLine("Transfer: "+(e.InnerException as WebException)?.Status+" "+e.GetBaseException().GetType().Name+" / TLS "+ServicePointManager.SecurityProtocol);
#endif
                    stop.ThrowIfCancellationRequested();
                    if(retry>=2)throw new IOException(Name+" 下载中断。"+NetworkCheck.Advice(e)+" 已下载的部分会在重试时复用。");
                    await Task.Delay(1100*(retry+1),stop).ConfigureAwait(false);
                }
            }
        }
        internal static string Destination(string root,string relative){
            if(string.IsNullOrWhiteSpace(relative)||relative.Contains("\\")||relative.StartsWith("/")||
               relative.Split('/').Any(p=>p.Length==0||p.EndsWith(".")||p.EndsWith(" ")||
                p.IndexOfAny(Path.GetInvalidFileNameChars())>=0||Regex.IsMatch(p,@"^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)",RegexOptions.IgnoreCase)))
                throw new InvalidDataException("安装包内的文件名无效。");
            var path=Path.GetFullPath(Path.Combine(root,relative.Replace('/','\\')));
            if(!path.StartsWith(Path.GetFullPath(root).TrimEnd('\\')+"\\",StringComparison.OrdinalIgnoreCase))throw new InvalidDataException("安装路径无效。");
            return path;
        }
        private static void Transfer(Stream input,Stream output,long count,CancellationToken stop){
            var buffer=new byte[65536];
            while(count>0){
                stop.ThrowIfCancellationRequested();
                int n=input.Read(buffer,0,(int)Math.Min(buffer.Length,count));
                if(n<=0)throw new InvalidDataException("安装包不完整。");
                output.Write(buffer,0,n);count-=n;
            }
        }
        internal void ExpandZip(string archive,string root,Action<string,long,long> report,CancellationToken stop){
            using(var archiveStream=File.OpenRead(archive))
            using(var zip=new ZipArchive(archiveStream,ZipArchiveMode.Read)){
                if(zip.Entries.Count>10000||zip.Entries.Sum(e=>e.Length)!=Unpacked)throw new InvalidDataException("安装包目录与已验证版本不一致。");
                long completed=0;var timer=Stopwatch.StartNew();
                string title="正在安装 "+Name;
                report(title,0,Unpacked);
                foreach(var e in zip.Entries){
                    stop.ThrowIfCancellationRequested();
                    if(((e.ExternalAttributes>>16)&0xf000)==0xa000||(e.ExternalAttributes&0x400)!=0)throw new InvalidDataException("不支持链接文件。");
                    var relative=e.FullName;
                    if(this==Java){
                        const string jre="jdk-17.0.21.1+2-jre/";
                        if(!relative.StartsWith(jre,StringComparison.Ordinal))throw new InvalidDataException("Java 压缩包目录不匹配。");
                        relative=relative.Substring(jre.Length);
                    }
                    if(relative.EndsWith("/")||relative=="")continue;
                    string target=Destination(root,relative);
                    Directory.CreateDirectory(Path.GetDirectoryName(target));
                    using(var input=e.Open())
                    using(var output=new FileStream(target,FileMode.CreateNew,FileAccess.Write,FileShare.None))Transfer(input,output,e.Length,stop);
                    completed+=e.Length;
                    if(timer.ElapsedMilliseconds>160||completed==Unpacked){report(title,completed,Unpacked);timer.Restart();}
                }
            }
        }
        // This fixed SHA-256-pinned archive is a gzip tar. Extract only the three known regular files.
        private static void ExpandCli(string archive,string root,CancellationToken stop){
            var wanted=new HashSet<string>{"LICENSE","README.md",CliFile};
            using(var src=File.OpenRead(archive))
            using(var stream=new GZipStream(src,CompressionMode.Decompress)){
                long size=0;
                for(int i=0;i<32&&wanted.Count>0;i++){
                    byte[] buf=new byte[512];int n=0;
                    while(n<512){int k=stream.Read(buf,n,512-n);if(k==0)throw new InvalidDataException("下载助手压缩包不完整。");n+=k;}
                    string name=Encoding.ASCII.GetString(buf,0,100).TrimEnd('\0');
                    if(name=="")break;
                    long len=Convert.ToInt64(Encoding.ASCII.GetString(buf,124,12).Trim(' ','\0'),8);
                    size+=len;
                    if(len<0||size>16000000)throw new InvalidDataException("下载助手压缩包大小异常。");
                    if((buf[156]==0||buf[156]==(byte)'0')&&wanted.Remove(name)){
                        using(var output=new FileStream(Destination(root,name),FileMode.CreateNew,FileAccess.Write,FileShare.None))Transfer(stream,output,len,stop);
                    }else Transfer(stream,Stream.Null,len,stop);
                    Transfer(stream,Stream.Null,(512-len%512)%512,stop);
                }
            }
            if(wanted.Count!=0||!VerifiedExe(Path.Combine(root,CliFile),CliHash,stop))throw new InvalidDataException("下载助手校验失败。");
        }
        internal async Task<string> Prepare(HttpClient http,string root,Action<string,long,long> report,CancellationToken stop){
            string work=PrivateDirectory(root,".setup-");
            try{
                string archive=TransferCache.Packages.Contains(this)?TransferCache.PathFor(root,this,true):Path.Combine(work,"download.part");
                string payload=Path.Combine(work,"payload");
                await Download(http,archive,report,stop).ConfigureAwait(false);
                Directory.CreateDirectory(payload);
                if(this==Helper)ExpandCli(archive,payload,stop);else ExpandZip(archive,payload,report,stop);
                stop.ThrowIfCancellationRequested();
                if(this==Java&&ToolChecks.Java(Path.Combine(payload,"bin","java.exe"))==null)throw new InvalidDataException("Java 17 验证失败。");
                if(this==Sdk&&!ToolChecks.Compiler(Path.Combine(payload,"bin")))throw new InvalidDataException("Connect IQ SDK 验证失败。");
                if(this==Manager&&!VerifiedExe(Path.Combine(payload,"sdkmanager.exe"),ManagerHash,stop))throw new InvalidDataException("SDK Manager 验证失败。");
                string final=Path.Combine(root,Folder);
                if(Directory.Exists(final)||File.Exists(final))final+="-"+Guid.NewGuid().ToString("N").Substring(0,8);
                Directory.Move(payload,final);
                try{File.Delete(archive);}catch(IOException){}catch(UnauthorizedAccessException){}
                return final;
            }finally{Clean(root,work,".setup-");}
        }
    }
}
