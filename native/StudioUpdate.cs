using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Reflection;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace Keye {
    using Map=Dictionary<string,object>;
    internal sealed class StudioUpdate {
        internal const string Repo="zhangjing891/keye-watchface-studio";
        internal const string Releases="https://github.com/"+Repo+"/releases";
        internal const string Latest="https://api.github.com/repos/"+Repo+"/releases/latest";
        internal const string Name="KeyeStudio.exe";
        internal static string Current=>Assembly.GetExecutingAssembly().GetName().Version.ToString(3);
        internal readonly string VersionText,Hash,Notes;
        internal readonly long Size;
        internal readonly bool Newer;
        internal string Url=>Releases+"/download/v"+VersionText+"/"+Name;
        private StudioUpdate(string version,string hash,long size,string notes,string current){
            VersionText=version;Hash=hash;Size=size;Notes=notes;
            Newer=Version.Parse(version)>Version.Parse(current);
        }
        internal Map Describe()=>new Map{{"current",Current},{"version",VersionText},{"newer",Newer},{"size",Size},{"hash",Hash},{"notes",Notes}};
        private static string Stable(string tag){
            if(!Regex.IsMatch(tag??"",@"\Av(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})\z",RegexOptions.CultureInvariant)||!Version.TryParse(tag.Substring(1),out _))
                throw new InvalidDataException("只支持正式版标签 v主版本.次版本.修订号。");
            return tag.Substring(1);
        }
        private static void Validate(string hash,long length){
            if(!Regex.IsMatch(hash??"",@"\A[a-f0-9]{64}\z")||length<500000||length>160000000)
                throw new InvalidDataException("发布信息缺少有效的文件长度或 SHA-256，已停止更新。");
        }
        internal static StudioUpdate FromApi(Map data,string current){
            if(!data.TryGetValue("draft",out var isDraft)||!false.Equals(isDraft)||!data.TryGetValue("prerelease",out var preview)||!false.Equals(preview))
                throw new InvalidDataException("尚无可安装的正式版本。");
            string version=Stable(App.Str(data,"tag_name"));
            if(Version.Parse(version)<=Version.Parse(current))return new StudioUpdate(version,"",0,"",current);
            var assets=data.TryGetValue("assets",out var files)?files as ArrayList:null;
            var matches=assets?.OfType<Map>().Where(a=>App.Str(a,"name")==Name).ToArray();
            if(matches==null||matches.Length!=1||App.Str(matches[0],"state")!="uploaded"||
                App.Str(matches[0],"browser_download_url")!=Releases+"/download/v"+version+"/"+Name)
                throw new InvalidDataException("未找到当前仓库正式发布的 Windows 程序。");
            var asset=matches[0];
            string digest=App.Str(asset,"digest").ToLowerInvariant();
            if(!digest.StartsWith("sha256:",StringComparison.Ordinal))throw new InvalidDataException("无法核对发布文件摘要。");
            if(!asset.TryGetValue("size",out var length)||!long.TryParse(Convert.ToString(length),out var size))throw new InvalidDataException("无法确认更新大小。");
            Validate(digest.Substring(7),size);
            string notes=App.Str(data,"body").Trim();
            return new StudioUpdate(version,digest.Substring(7),size,notes.Substring(0,Math.Min(notes.Length,1500)),current);
        }
        private static async Task<string> Read(HttpResponseMessage response,int max,CancellationToken stop){
            if(!response.IsSuccessStatusCode)throw new HttpRequestException("HTTP "+(int)response.StatusCode);
            if(response.Content.Headers.ContentLength>max)throw new InvalidDataException("发布信息过大。");
            using(var input=await response.Content.ReadAsStreamAsync().ConfigureAwait(false))
            using(stop.Register(()=>input.Dispose()))
            using(var ms=new MemoryStream()){
                var bytes=new byte[16384];int n;
                while((n=await input.ReadAsync(bytes,0,bytes.Length,stop).ConfigureAwait(false))!=0){
                    if(ms.Length+n>max)throw new InvalidDataException("发布信息超出大小限制。");
                    ms.Write(bytes,0,n);
                }
                return App.Utf8.GetString(ms.ToArray());
            }
        }
        internal static string Sum(string body){
            var entries=Regex.Matches(body,@"(?im)^([a-f0-9]{64})  KeyeStudio\.exe\r?$").Cast<Match>().ToArray();
            if(entries.Length!=1)throw new InvalidDataException("发布校验清单无效。");
            return entries[0].Groups[1].Value.ToLowerInvariant();
        }
        private static async Task<HttpResponseMessage> Headers(HttpClient client,string url,CancellationToken stop){
            Uri uri=new Uri(url);
            for(int hop=0;hop<5;hop++){
                var r=await client.GetAsync(uri,HttpCompletionOption.ResponseHeadersRead,stop).ConfigureAwait(false);
                if(r.StatusCode==System.Net.HttpStatusCode.OK)return r;
                using(r){
                    if(!new[]{301,302,303,307,308}.Contains((int)r.StatusCode))throw new HttpRequestException("HTTP "+(int)r.StatusCode);
                    if(!ToolPackage.AllowedRedirect(r.Headers.Location,true))throw new InvalidDataException("更新来源校验失败。");
                    uri=r.Headers.Location;
                }
            }
            throw new InvalidDataException("更新重定向过多。");
        }
        // Public web releases still work when the anonymous GitHub API hits its rate limit.
        internal static async Task<StudioUpdate> ViaRelease(HttpClient client,string current,CancellationToken stop){
            string version;
            using(var r=await client.GetAsync(Releases+"/latest",HttpCompletionOption.ResponseHeadersRead,stop).ConfigureAwait(false)){
                var location=r.Headers.Location;
                string prefix=Releases+"/tag/";
                if(!new[]{301,302,303,307,308}.Contains((int)r.StatusCode)||location==null||!location.IsAbsoluteUri||
                    !location.OriginalString.StartsWith(prefix,StringComparison.Ordinal))throw new InvalidDataException("无法读取项目最新正式版标签。");
                version=Stable(location.OriginalString.Substring(prefix.Length));
            }
            if(Version.Parse(version)<=Version.Parse(current))return new StudioUpdate(version,"",0,"",current);
            string baseUrl=Releases+"/download/v"+version+"/";
            string hash;
            using(var checks=await Headers(client,baseUrl+"SHA256SUMS.txt",stop).ConfigureAwait(false))
                hash=Sum(await Read(checks,32768,stop).ConfigureAwait(false));
            using(var exe=await Headers(client,baseUrl+Name,stop).ConfigureAwait(false)){
                long size=exe.Content.Headers.ContentLength??0;
                Validate(hash,size);
                return new StudioUpdate(version,hash,size,"已从 GitHub 正式发布页核对版本和 SHA-256。可打开发布页查看详细说明。",current);
            }
        }
        internal static HttpClient Client(){
            var client=new HttpClient(ToolPackage.Transport()){Timeout=Timeout.InfiniteTimeSpan};
            client.DefaultRequestHeaders.UserAgent.ParseAdd("KeyeStudio/"+Current);
            return client;
        }
        internal static async Task<StudioUpdate> Check(CancellationToken stop){
#if TEST
            if(TestResponse!=null)return TestResponse;
#endif
            using(var client=Client()){
                try{
                    using(var timeout=CancellationTokenSource.CreateLinkedTokenSource(stop)){
                        timeout.CancelAfter(12000);
                        using(var response=await client.GetAsync(Latest,HttpCompletionOption.ResponseHeadersRead,timeout.Token).ConfigureAwait(false)){
                            string body=await Read(response,1048576,timeout.Token).ConfigureAwait(false);
                            return FromApi(App.Json().Deserialize<Map>(body),Current);
                        }
                    }
                }catch(Exception){stop.ThrowIfCancellationRequested();}
                try{
                    using(var timeout=CancellationTokenSource.CreateLinkedTokenSource(stop)){
                        timeout.CancelAfter(24000);
                        return await ViaRelease(client,Current,timeout.Token).ConfigureAwait(false);
                    }
                }catch(Exception e){
                    stop.ThrowIfCancellationRequested();
                    throw new IOException("暂时无法核实 GitHub 正式版。"+(e is InvalidDataException?e.Message:NetworkCheck.Advice(e))+" 当前版本仍可正常使用。");
                }
            }
        }
#if TEST
        internal static StudioUpdate TestResponse;
#endif
        internal ToolPackage Package()=>new ToolPackage("刻野 "+VersionText,"Upgrade",Url,Hash,Size,0);
        internal async Task Stage(Action<string,long,long> progress,CancellationToken stop){
            if(!Newer||Version.Parse(VersionText)<=Version.Parse(Current))throw new InvalidOperationException("此版本无需更新。");
            Validate(Hash,Size);
            string target=Application.ExecutablePath;
            UpdateHandoff.CheckFolder(target,Size);
            var updates=UpdateHandoff.Root;
            Directory.CreateDirectory(updates);
            if((File.GetAttributes(updates)&FileAttributes.ReparsePoint)!=0)throw new IOException("升级缓存目录无效。");
            using(var lease=new FileStream(Path.Combine(updates,"upgrade.lock"),FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None)){
                string package=Path.Combine(updates,Hash+".part");
                using(var client=Client())await Package().Download(client,package,progress,stop).ConfigureAwait(false);
                stop.ThrowIfCancellationRequested();
                progress("正在核对程序版本",0,0);
                UpdateHandoff.Verify(package,VersionText,Hash,stop);
                stop.ThrowIfCancellationRequested();
                UpdateHandoff.Begin(target,package,VersionText,Hash);
            }
        }
    }
}
