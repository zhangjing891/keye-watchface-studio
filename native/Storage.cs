using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Xml;
using System.Xml.Linq;

namespace Keye {
    using Map = Dictionary<string,object>;
    internal static class Storage {
        // Only an explicitly passed, local .keye file can be opened at startup.
        // The UI cannot request an arbitrary path from the desktop process.
        internal static string StartupProject(string[] args) {
            if(args==null||args.Length!=1||!string.Equals(Path.GetExtension(args[0]),".keye",StringComparison.OrdinalIgnoreCase))return null;
            var path=Path.GetFullPath(args[0]);
            if(path.StartsWith(@"\\",StringComparison.Ordinal)||new DriveInfo(Path.GetPathRoot(path)).DriveType==DriveType.Network)
                throw new IOException("请先将设计文件保存到本机，再拖入刻野。");
            var input=new FileInfo(path);
            if(!input.Exists||input.Length>7600000||(input.Attributes&FileAttributes.ReparsePoint)!=0)
                throw new IOException("无法打开设计文件，请确认文件已下载到本机，大小不超过 7.6 MB。");
            return File.ReadAllText(path,App.Utf8);
        }
        private static string SafeName(string name) {
            var s=string.Concat(name.Take(90).Select(ch=>Path.GetInvalidFileNameChars().Contains(ch)?'_':ch)).Trim(' ','.');
            return string.IsNullOrWhiteSpace(s)?"Keye":s;
        }
        public static string Pick(IWin32Window parent,string name,string ext,string type) {
            using(var save=new SaveFileDialog {Filter=type+" (*."+ext+")|*."+ext, AddExtension=true,DefaultExt=ext,
                FileName=SafeName(name)+"."+ext,RestoreDirectory=true,OverwritePrompt=true,CheckPathExists=true}){
                if(save.ShowDialog(parent)!=DialogResult.OK)return null;
                if(!string.Equals(Path.GetExtension(save.FileName),"."+ext,StringComparison.OrdinalIgnoreCase))throw new Exception("文件扩展名应为 ."+ext);
                return save.FileName;
            }
        }
        public static void Atomic(string path,byte[] bytes) {
            string temp=Path.Combine(Path.GetDirectoryName(path),Guid.NewGuid().ToString("N")+".part");
            try{
                File.WriteAllBytes(temp,bytes);
                if(File.Exists(path))File.Replace(temp,path,null);else File.Move(temp,path);
            }finally{if(File.Exists(temp))File.Delete(temp);}
        }
        public static byte[] Png(string data){
            const string header="data:image/png;base64,";
            if(!data.StartsWith(header,StringComparison.Ordinal)||data.Length>14000000)throw new Exception("图片格式无效");
            var bytes=Convert.FromBase64String(data.Substring(header.Length));
            if(bytes.Length<33||!bytes.Take(8).SequenceEqual(new byte[]{137,80,78,71,13,10,26,10}))throw new Exception("PNG 数据损坏");
            return bytes;
        }
        public static string Save(IWin32Window parent, Map msg) {
            var kind=App.Str(msg,"kind");if(kind!="keye"&&kind!="png")throw new Exception("不支持此格式");
            var path=Pick(parent,App.Str(msg,"name"),kind,kind=="keye"?"刻野设计":"PNG 图片");
            if(path==null)return null;
            var body=App.Str(msg,"body");
            Atomic(path,kind=="png"?Png(body):App.Utf8.GetBytes(body));return path;
        }
        private static readonly Lazy<Dictionary<string,int>> Devices=new Lazy<Dictionary<string,int>>(()=>{
            string raw=App.Html("devices.js");
            var items=App.Json().Deserialize<List<Map>>(raw.Substring(raw.IndexOf('[')).Trim().TrimEnd(';'));
            return items.Where(x=>Regex.IsMatch(App.Str(x,"id"),@"\A[a-z0-9]{3,35}\z")).ToDictionary(x=>App.Str(x,"id"),x=>Convert.ToInt32(x["size"]));
        });
        internal static IEnumerable<string> ModelIds()=>Devices.Value.Keys;
        internal static int ModelSize(string id)=>Devices.Value[ValidateDevice(id)];
        internal static string ValidateDevice(string id) {
            if(string.IsNullOrEmpty(id)||!Devices.Value.ContainsKey(id))throw new Exception("当前版本没有收录该机型。");
            return id;
        }
        public static Dictionary<string,byte[]> Files(Map bundle){
            var id=ValidateDevice(App.Str(bundle,"id"));
            var sources=bundle["files"] as Map;
            var output=new Dictionary<string,byte[]>();
            foreach(var pair in sources) {
                if(!Regex.IsMatch(pair.Key,@"\A(?:manifest\.xml|monkey\.jungle|README\.md|source/Keye\.mc|resources/(?:resources\.xml|(?:Launcher|Dial)\.png|(?:TimeDigits|SmallDigits|DayText|SleepDigits)\.(?:png|fnt)))\z"))throw new Exception("工程含有未识别的文件");
                var value=(string)pair.Value;
                output.Add(pair.Key,pair.Key.EndsWith(".png")?Png(value):App.Utf8.GetBytes(value));
            }
            if(App.Str(sources,"monkey.jungle")!="project.manifest = manifest.xml\n" ||!App.Str(sources,"manifest.xml").Contains("<iq:product id=\""+id+"\"/>"))throw new Exception("机型与工程清单不匹配。");
            var selected=new Dictionary<string,string>{{"anton","anton"},{"barlow","barlowcondensed"},{"grotesk","spacegrotesk"},{"mono","dmmono"},{"raj","rajdhani"},{"bebas","bebasneue"},{"orbit","orbitron"}};
            foreach(var lic in new[]{selected[App.Str(bundle,"font")],"barlowcondensed","spacegrotesk","dmmono"}.Distinct()) {
                var file=lic+"-OFL.txt";output.Add("licenses/"+file,App.Bytes("web/fonts/"+file));
            }
            return output;
        }
        internal static void WriteProject(Map bundle, string root){
            foreach(var file in Files(bundle)){
                var path=Path.Combine(root,file.Key.Replace('/','\\'));Directory.CreateDirectory(Path.GetDirectoryName(path));
                File.WriteAllBytes(path,file.Value);
            }
        }
        public static byte[] Archive(Map bundle) {
            var files=Files(bundle);
            using(var mem=new MemoryStream()){
                using(var zip=new ZipArchive(mem,ZipArchiveMode.Create,true,Encoding.UTF8)){
                    foreach(var kv in files) using(var entry=zip.CreateEntry(kv.Key,CompressionLevel.Optimal).Open())entry.Write(kv.Value,0,kv.Value.Length);
                }
                return mem.ToArray();
            }
        }
        public static string SaveBundle(IWin32Window parent,Map msg) {
            var path=Pick(parent,App.Str(msg,"name")+"-ConnectIQ","zip","Connect IQ 工程");
            if(path==null)return null;
            Atomic(path,Archive((Map)msg["bundle"]));return "工程已保存到 "+path;
        }
    }
    internal static class ModelClient {
        internal static async Task<string> VerifyOpenAI(Map input,CancellationToken stop,HttpMessageHandler transport=null){
            string key=App.Str(input,"key"),model=App.Str(input,"model");
            if(string.IsNullOrWhiteSpace(key)||key.Length>1024||key.Any(c=>c<'!'||c>'~'))throw new Exception("请检查 OpenAI 项目密钥。");
            if(!Regex.IsMatch(model,@"\A[a-zA-Z0-9][a-zA-Z0-9._:-]{0,159}\z")||model.StartsWith("sk-",StringComparison.OrdinalIgnoreCase))
                throw new Exception("请填写模型 ID，例如 gpt-6.3-astra。");
            // A read-only metadata request. No prompts, images, device information or project files.
            var uri=new Uri("https://api.openai.com/v1/models/"+Uri.EscapeDataString(model));
            using(var client=new HttpClient(transport??new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false})){
                client.Timeout=TimeSpan.FromSeconds(20);
                client.MaxResponseContentBufferSize=128000;
                client.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("Bearer",key);
                try{
                    using(var res=await client.GetAsync(uri,stop)){
                        int status=(int)res.StatusCode;
                        if(!res.IsSuccessStatusCode){
                            string hint=status==401?"密钥无效或已失效。":status==403?"当前密钥可能没有读取模型的权限，请检查项目设置。":
                                status==404?"未找到模型，或当前项目看不到该模型。":status==429?"服务请求受限，请稍后再试。":
                                "检查未完成，请核对网络与模型名称。";
                            throw new Exception("OpenAI 返回 HTTP "+status+"。"+hint);
                        }
                        var raw=await res.Content.ReadAsStringAsync();
                        bool valid=false;
                        try{var result=App.Json().Deserialize<Map>(raw);valid=App.Str(result,"id")==model&&App.Str(result,"object")=="model";}catch{}
                        if(!valid)throw new Exception("模型信息不匹配，请核对模型名称。");
                        return "当前项目能查看 "+model+"。本次没有生成内容，尚未验证生成权限和可用额度。";
                    }
                }catch(HttpRequestException){throw new Exception("无法连接 OpenAI，请检查网络后再试。");}
            }
        }
        internal static Map BuildRequest(Uri uri,string model,Map input) {
            var text=App.Str(input,"prompt");var image=App.Str(input,"image");
            object content=text;
            if(image!=""){
                if(!image.StartsWith("data:image/jpeg;base64,")||image.Length>2400000)throw new Exception("参考图过大");
                content=new object[]{new{type="text",text},new{type="image_url",image_url=new{url=image}}};
            }
            var body=new Map{{"model",model},{"messages",new object[]{new{role="system",content="Design a watch face. Output only a valid JSON object for the provided schema."},new{role="user",content}}},{"stream",false}};
            if(string.Equals(uri.Host,"api.openai.com",StringComparison.OrdinalIgnoreCase)){
                body["store"]=false;
                if(model=="gpt-6.3-astra"){
                    body["reasoning_effort"]="low";
                    body["response_format"]=new{type="json_object"};
                    body["max_completion_tokens"]=4000;
                }
            }
            return body;
        }
        internal static async Task<string> Generate(Map input, CancellationToken stop) {
            Uri uri;var key=App.Str(input,"key");var model=App.Str(input,"model");
            if(!Uri.TryCreate(App.Str(input,"url"),UriKind.Absolute,out uri)
              ||!(uri.Scheme=="https"||(uri.Scheme=="http"&&uri.IsLoopback))
              ||uri.UserInfo!=""||uri.Query!=""||uri.Fragment!="")throw new Exception("请指定 HTTPS 模型接口或本机地址。");
            if(model.Length>160||string.IsNullOrWhiteSpace(model)||key.Length>1024||key.Any(char.IsControl))throw new Exception("请检查模型名称和密钥");
            var body=BuildRequest(uri,model,input);
            using(var client=new HttpClient(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false})){
                client.Timeout=TimeSpan.FromSeconds(140);
                client.MaxResponseContentBufferSize=1200000;
                if(key!="")client.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("Bearer",key);
                try{
                    using(var send=new StringContent(App.Json().Serialize(body),Encoding.UTF8,"application/json"))
                    using(var res=await client.PostAsync(uri,send,stop)){
                        if(!res.IsSuccessStatusCode){
                            int status=(int)res.StatusCode;
                            string hint=status==401?"请检查项目 API 密钥是否有效。":status==403||status==404?"请核对模型名称、接口地址和项目访问权限。":status==429?"请求受限，请检查额度，稍后再试。":status>=300&&status<400?"为保护密钥，已阻止重定向。请使用最终地址。":"请检查模型、接口地址和图片支持。";
                            throw new Exception("AI 服务返回 HTTP "+status+"。"+hint);
                        }
                        var raw=await res.Content.ReadAsStringAsync();
                        try{
                            var choices=(ArrayList)App.Json().Deserialize<Map>(raw)["choices"];
                            string answer=App.Str(((Map)choices[0])["message"] as Map,"content");
                            if(string.IsNullOrWhiteSpace(answer))throw new FormatException();
                            return answer;
                        }catch{throw new Exception("未收到兼容 Chat Completions 的文本响应。");}
                    }
                }catch(HttpRequestException){throw new Exception("无法连接模型接口，请检查网络和服务地址。");}
            }
        }
    }
}

