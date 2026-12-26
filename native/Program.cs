using System;
using System.Collections;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Runtime.CompilerServices;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("刻野 · 表盘工坊")]
[assembly: AssemblyProduct("Keye Dial Studio")]
[assembly: AssemblyDescription("Local Garmin watch face editor")]
[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]
[assembly: AssemblyVersion("1.6.0.0")]
[assembly: AssemblyFileVersion("1.6.0.0")]

namespace Keye {
    using Map = Dictionary<string, object>;
    internal static class App {
        internal static readonly string Home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "KeyeDialStudio");
        internal static readonly Encoding Utf8 = new UTF8Encoding(false);
        internal static JavaScriptSerializer Json() => new JavaScriptSerializer { MaxJsonLength=16777216, RecursionLimit=35 };
        internal static string Str(Map data, string name) {
            object v;
            return data != null && data.TryGetValue(name,out v) && v is string ? (string)v : "";
        }
        internal static byte[] Bytes(string key) {
            using(Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(key)) {
                if(s==null) return null;
                using(var ms=new MemoryStream()){s.CopyTo(ms);return ms.ToArray();}
            }
        }
        internal static string Html(string key) => Utf8.GetString(Bytes("web/"+key));
        internal static string Hash(byte[] data) {
            using(var sha=SHA256.Create()) return BitConverter.ToString(sha.ComputeHash(data)).Replace("-","").ToLowerInvariant();
        }
        [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)]
        private static extern IntPtr LoadLibrary(string file);
        private static Assembly Resolve(object sender, ResolveEventArgs e) {
            var n=new AssemblyName(e.Name).Name;
            if(n!="Microsoft.Web.WebView2.Core" && n!="Microsoft.Web.WebView2.WinForms")return null;
            return Assembly.Load(Bytes(n+".dll"));
        }
        [STAThread]
        public static int Main(string[] args) {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            try {
                if(args.Length>0&&args[0]=="--keye-apply")return UpdateHandoff.Apply(args);
                Directory.CreateDirectory(Home);
                AppDomain.CurrentDomain.AssemblyResolve+=Resolve;
                var b=Bytes("WebView2Loader.dll");
                var runtime=Path.Combine(Home,"Runtime",Hash(b).Substring(0,16));Directory.CreateDirectory(runtime);
                var loader=Path.Combine(runtime,"WebView2Loader.dll");
                if(!File.Exists(loader)){
                    var tmp=loader+"."+Guid.NewGuid().ToString("N");
                    File.WriteAllBytes(tmp,b);
                    try { File.Move(tmp,loader); } catch(IOException){ if(!File.Exists(loader))throw; File.Delete(tmp); }
                }
                if(Hash(File.ReadAllBytes(loader))!=Hash(b) || LoadLibrary(loader)==IntPtr.Zero)
                    throw new InvalidOperationException("无法加载内置 WebView2 组件。请确认当前用户目录可写。");
                return Run(args);
            } catch(Exception ex){
#if TEST
                Console.Error.WriteLine(ex.ToString());
#else
                MessageBox.Show("无法启动刻野。\n"+ex.Message+"\n请确认 Windows 已安装 Microsoft Edge WebView2 运行时。","刻野",MessageBoxButtons.OK,MessageBoxIcon.Error);
#endif
                return 1;
            }
        }
        [MethodImpl(MethodImplOptions.NoInlining)]
        private static int Run(string[] args) {
#if TEST
            if(args.Length>0&&args[0]=="--native")return Tests.Native(args);
#endif
            using(var w=new StudioWindow(args)) {Application.Run(w);return w.ExitCode;}
        }
    }

    internal sealed class StudioWindow : Form {
        const string Origin="https://keye.invalid/";
        private readonly WebView2 view;
        private readonly string[] args;
        private readonly Dictionary<string,byte[]> resources=new Dictionary<string,byte[]>();
        private readonly CancellationTokenSource stop=new CancellationTokenSource();
        private bool compiling,closeAfterSetup,updating=false,handedOff=false;
        private StudioUpdate offer;
        private CancellationTokenSource setup;
        internal int ExitCode=0;
        internal StudioWindow(string[] args) {
            this.args=args;
            Text="刻野 · 表盘工坊";
            Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            BackColor=Color.White; AutoScaleMode=AutoScaleMode.None;
            var area=Screen.PrimaryScreen.WorkingArea;
            var scale=1f;
            using(var graphics=Graphics.FromHwnd(IntPtr.Zero)) scale=graphics.DpiX/96f;
            StartPosition=FormStartPosition.CenterScreen;
            ClientSize=new Size(Math.Min((int)(1380*scale),area.Width-36), Math.Min((int)(866*scale),area.Height-76));
            MinimumSize=new Size(Math.Min((int)(868*scale),area.Width),Math.Min((int)(590*scale),area.Height));
#if TEST
            StartPosition=FormStartPosition.Manual;
            Location=new Point(-32000,-32000);ShowInTaskbar=false;
            MinimumSize=Size.Empty;ClientSize=new Size(1380,866);
#endif
            view=new WebView2{ Dock=DockStyle.Fill,DefaultBackgroundColor=Color.White };
            Controls.Add(view);
            Shown+=OnReady;
            FormClosing+=(o,e)=>{
                if(handedOff)return;
                if(setup!=null&&e.CloseReason==CloseReason.UserClosing){
                    e.Cancel=true;
                    if(!closeAfterSetup&&MessageBox.Show(this,updating?"正在取得新版。要取消并退出吗？":"工具仍在准备中。要取消本次操作并退出吗？已安装好的组件会保留。","刻野",MessageBoxButtons.OKCancel,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)==DialogResult.OK){
                        if(setup==null){BeginInvoke(new Action(Close));return;}
                        closeAfterSetup=true;setup.Cancel();
                    }
                    return;
                }
                if(compiling&&e.CloseReason==CloseReason.UserClosing){
                    e.Cancel=true;
                    MessageBox.Show(this,"表盘仍在编译或传输中。请等操作完成后再关闭，并保持数据线连接。","刻野",MessageBoxButtons.OK,MessageBoxIcon.Information);
                }
            };
            FormClosed+=(o,e)=>{stop.Cancel();view.Dispose();};
        }
        private async void OnReady(object sender,EventArgs argsIgnored) {
            try {
                string data=Path.Combine(App.Home,"Browser");
#if TEST
                data=Path.GetFullPath(Path.Combine(args[0],"wv-profile"));
#endif
                var env=await CoreWebView2Environment.CreateAsync(null,data);
                await view.EnsureCoreWebView2Async(env);
                var core=view.CoreWebView2;
                var s=core.Settings;
                s.AreDevToolsEnabled=false;s.AreDefaultContextMenusEnabled=false;
                s.IsStatusBarEnabled=false;s.IsZoomControlEnabled=false;s.IsPinchZoomEnabled=false;
                s.AreBrowserAcceleratorKeysEnabled=false;s.IsGeneralAutofillEnabled=false;
                s.IsPasswordAutosaveEnabled=false;s.IsBuiltInErrorPageEnabled=false;
                s.AreHostObjectsAllowed=false;s.IsWebMessageEnabled=true;
                core.NewWindowRequested+=(o,e)=>e.Handled=true;
                core.PermissionRequested+=(o,e)=>e.State=CoreWebView2PermissionState.Deny;
                core.NavigationStarting+=(o,e)=>{if(e.Uri!=Origin+"index.html")e.Cancel=true;};
                core.DownloadStarting+=(o,e)=>e.Cancel=true;
                core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
                core.WebResourceRequested+=(o,e)=>{
                    var uri=new Uri(e.Request.Uri);
                    string key=Uri.UnescapeDataString(uri.AbsolutePath.TrimStart('/'));
                    byte[] buf=null;
                    if(e.Request.Uri.StartsWith(Origin,StringComparison.Ordinal) && !key.Contains("..") && !key.Contains("\\") && !resources.TryGetValue(key,out buf)) {
                        buf=App.Bytes("web/"+key);if(buf!=null)resources[key]=buf;
                    }
                    string type;
                    switch(Path.GetExtension(key).ToLowerInvariant()){
                        case ".html":type="text/html; charset=utf-8";break;
                        case ".js":type="application/javascript; charset=utf-8";break;
                        case ".css":type="text/css; charset=utf-8";break;
                        case ".png":type="image/png";break;
                        case ".ttf":type="font/ttf";break;
                        default:type="text/plain";break;
                    }
                    e.Response=env.CreateWebResourceResponse(new MemoryStream(buf??new byte[0],false),buf==null?404:200,buf==null?"Not Found":"OK",
                        "Content-Type: "+type+"\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n");
                };
                core.WebMessageReceived+=Receive;
                core.NavigationCompleted+=async (o,e)=>{
                    if(!e.IsSuccess){Error(new Exception("加载设计界面失败，错误为 "+e.WebErrorStatus));return;}
#if TEST
                    try{await Tests.Run(this,view,args);Close();}catch(Exception ex){Error(ex);}
#else
                    await Task.Yield();
                    FitView();
#endif
                };
                Resize+=(o,e)=>FitView();
                core.Navigate(Origin+"index.html");
            } catch(Exception ex){Error(ex);}
        }
        private void FitView(){
            if(view.CoreWebView2==null||WindowState==FormWindowState.Minimized)return;
            double scale=1;
            using(var g=CreateGraphics())scale=g.DpiX/96.0;
            view.ZoomFactor=Math.Max(.35,Math.Min(1,Math.Min(ClientSize.Width/(885.0*scale),ClientSize.Height/(565.0*scale))));
        }
        private void Error(Exception ex){
            ExitCode=2;
#if TEST
            Console.Error.WriteLine(ex.ToString());
#else
            MessageBox.Show(this,"请确认已安装 Microsoft Edge WebView2 运行时。\n"+ex.Message,"刻野无法启动",MessageBoxButtons.OK,MessageBoxIcon.Error);
#endif
            Close();
        }
        private async void Receive(object sender,CoreWebView2WebMessageReceivedEventArgs ev){
            if(ev.Source!=Origin+"index.html"||IsDisposed)return;
            var answer=new Map();
            string action=null;
            try{
                var msg=App.Json().Deserialize<Map>(ev.WebMessageAsJson);
                answer["no"]=Convert.ToInt32(msg["no"]);
                action=App.Str(msg,"action");
                answer["result"]=await Dispatch(action,msg);
                answer["ok"]=true;
            }catch(Exception ex){
                answer["ok"]=false;
                answer["error"]=ex is OperationCanceledException&&action=="setup"?
                    "已取消准备。已安装好的组件会保留，可随时继续。":ex is OperationCanceledException?"操作已取消或超时，请重试。":ex.Message;
            }
            if(!IsDisposed&&!view.IsDisposed)view.CoreWebView2.PostWebMessageAsJson(App.Json().Serialize(answer));
        }
        private async Task<Map> PrepareTools(Map msg){
            if(compiling||setup!=null)throw new Exception("正在执行其他操作，请稍后再试。");
            int no=Convert.ToInt32(msg["no"]);
            var id=Storage.ValidateDevice(App.Str(msg,"deviceId"));
            string expected=App.Str(msg,"missing"),mode=App.Str(msg,"mode");
            bool agreed=msg.TryGetValue("agreed",out var consent)&&true.Equals(consent);
            bool helper=msg.TryGetValue("allowHelper",out var allowed)&&true.Equals(allowed);
            using(var cts=CancellationTokenSource.CreateLinkedTokenSource(stop.Token)){
                setup=cts;
                try{
                    IProgress<Map> progress=new Progress<Map>(data=>{
                        if(IsDisposed||view.IsDisposed||setup!=cts||cts.IsCancellationRequested)return;
                        view.CoreWebView2.PostWebMessageAsJson(App.Json().Serialize(new{no,progress=data}));
                    });
                    var service=new ToolSetup(progress.Report,cts.Token);
                    return await Task.Run(()=>service.Run(id,expected,mode,agreed,helper));
                }finally{setup=null;if(closeAfterSetup&&!IsDisposed)BeginInvoke(new Action(Close));}
            }
        }
        private async Task<bool> InstallUpdate(Map msg){
            if(setup!=null||compiling)throw new Exception("请等待其他安装操作完成。");
            var item=offer;
            if(item==null||!item.Newer||item.VersionText!=App.Str(msg,"version")||item.Hash!=App.Str(msg,"hash")||
                !msg.TryGetValue("confirmed",out var confirmed)||!true.Equals(confirmed))
                throw new Exception("请重新检查版本并确认更新。");
#if TEST
            await Task.Yield();
            throw new Exception("测试模式不会替换正在运行的程序。");
#else
            using(var cts=CancellationTokenSource.CreateLinkedTokenSource(stop.Token)){
                setup=cts;updating=true;
                int no=Convert.ToInt32(msg["no"]);
                IProgress<Map> progress=new Progress<Map>(p=>{
                    if(IsDisposed||view.IsDisposed||setup!=cts||cts.IsCancellationRequested)return;
                    view.CoreWebView2.PostWebMessageAsJson(App.Json().Serialize(new{no,progress=p}));
                });
                try{
                    await Task.Run(()=>item.Stage((title,done,total)=>progress.Report(new Map{{"title",title},{"done",done},{"total",total}}),cts.Token));
                    handedOff=true;return true;
                }finally{
                    setup=null;updating=false;
                    if((handedOff||closeAfterSetup)&&!IsDisposed)BeginInvoke(new Action(Close));
                }
            }
#endif
        }
        private async Task<object> Dispatch(string action,Map msg) {
            if(handedOff)throw new Exception("正在重启刻野。");
            switch(action){
                case "startup":return Storage.StartupProject(args);
                case "clientReady":
                    UpdateHandoff.Confirm(args);
#if TEST
                    return new{version=StudioUpdate.Current,automatic=false};
#else
                    return new{version=StudioUpdate.Current,automatic=true};
#endif
                case "updateCheck":
                    if(updating)throw new Exception("正在更新，请稍后重试。");
                    offer=await StudioUpdate.Check(stop.Token);
                    return offer.Describe();
                case "updateInstall":return await InstallUpdate(msg);
                case "updateLink":ToolSetup.Open(StudioUpdate.Releases+"/latest");return true;
                case "notices":
                    return Assembly.GetExecutingAssembly().GetManifestResourceNames()
                        .Where(name=>name=="WebView2-LICENSE.txt"||name.StartsWith("web/fonts/")&&name.EndsWith("-OFL.txt"))
                        .OrderBy(name=>name).ToDictionary(name=>Path.GetFileName(name),name=>App.Utf8.GetString(App.Bytes(name)));
                case "save":return Storage.Save(this,msg);
                case "verifyOpenAI":return await ModelClient.VerifyOpenAI(msg,stop.Token);
                case "ai":return await ModelClient.Generate(msg,stop.Token);
                case "status":return await Toolchain.Status(App.Str(msg,"deviceId"));
                case "network":return await NetworkCheck.Run(stop.Token);
                case "toolSources":
                    return ToolPackageNames();
                case "openToolSource":{
                    var p=TransferCache.Packages.FirstOrDefault(pkg=>pkg.Folder==App.Str(msg,"package"));
                    if(p==null)throw new Exception("所选来源无效。");
                    ToolSetup.Open(p.Url);return true;
                }
                case "importTools":{
                    if(setup!=null||compiling)throw new Exception("请等待当前操作完成。");
                    var files=TransferCache.Pick(this);
                    if(files==null)return null;
                    return await Task.Run(()=>TransferCache.Import(ToolSetup.Root,files,stop.Token));
                }
                case "selectTool":
                    if(setup!=null||compiling)throw new Exception("请等待当前操作完成。");
                    return Toolchain.Choose(this,App.Str(msg,"kind"),App.Str(msg,"deviceId"));
                case "setup":return await PrepareTools(msg);
                case "cancelSetup":setup?.Cancel();return true;
                case "agreementLink":ToolSetup.Open(ToolPackage.Agreement);return true;
                case "helperLink":ToolSetup.Open("https://github.com/lindell/connect-iq-sdk-manager-cli/releases/tag/v0.8.4");return true;
                case "temurinLink":ToolSetup.Open("https://adoptium.net/about/licensing/");return true;
                case "keysLink":
                    System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo("https://platform.openai.com/api-keys"){UseShellExecute=true});return true;
                case "javaLink":
                    System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo("https://adoptium.net/temurin/releases/?os=windows&arch=x64&package=jre&version=17"){UseShellExecute=true});return true;
                case "sdkLink":
                    System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo("https://developer.garmin.com/connect-iq/sdk/"){UseShellExecute=true});return true;
                case "bundle":return Storage.SaveBundle(this,msg);
                case "install":case "compile":case "simulate":case "trial":
                    if(compiling||setup!=null)throw new Exception("有操作正在进行，请稍后再试。");
                    compiling=true;
                    try{return await Toolchain.Build(this,msg,action,stop.Token);}finally{compiling=false;}
                default:throw new InvalidOperationException("未知操作");
            }
        }
        private object ToolPackageNames()=>TransferCache.Packages.Select(p=>new{
            key=p.Folder,name=p.Name,site=new Uri(p.Url).Host,bytes=p.Length,hash=p.Sha256
        }).ToArray();
    }
}

