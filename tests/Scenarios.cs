#if TEST
using System;
using System.Collections.Generic;
using System.Linq;
using System.IO;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Net.Http;

namespace Keye {
    using Map=Dictionary<string,object>;
    internal static partial class Tests {
        sealed class ModelMetadataTest: HttpMessageHandler {
            internal HttpStatusCode status;
            internal bool received;
            protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage req,CancellationToken token){
                received=true;
                if(req.Method!=HttpMethod.Get||req.RequestUri.AbsoluteUri!="https://api.openai.com/v1/models/gpt-6.3-astra"||
                   req.Headers.Authorization.ToString()!="Bearer qa-only"||req.Content!=null)throw new Exception("Unexpected model query");
                var text=status==HttpStatusCode.OK?"{\"object\":\"model\",\"id\":\"gpt-6.3-astra\"}":"qa-only";
                return Task.FromResult(new HttpResponseMessage(status){Content=new StringContent(text)});
            }
        }
        static void NativeChecks(string root){
            var metadata=new Map{{"url","https://example.invalid/"},{"key","qa-only"},{"model","gpt-6.3-astra"},{"image","ignored"}};
            foreach(var code in new[]{200,401,403,404,429,307}){
                var fixture=new ModelMetadataTest{status=(HttpStatusCode)code};string message;
                try{message=ModelClient.VerifyOpenAI(metadata,CancellationToken.None,fixture).GetAwaiter().GetResult();}
                catch(Exception ex){message=ex.Message;}
                Check(fixture.received&&(code==200?message.Contains("当前项目能查看"):message.Contains("HTTP "+code))&&!message.Contains("qa-only"),"read-only official model check without network, HTTP "+code);
            }
            Check(WatchLink.GuessModel("fenix 7 Pro Sapphire Solar","006-B4375-00")=="fenix7pro","device suggestion from full model");
            Check(WatchLink.GuessModel("unknown","006-B9999-00")==null,"no speculative device fallback");
            var astra=new Uri("https://api.openai.com/v1/chat/completions");
            var testInput=new Map{{"prompt","query"},{"key","qa-secret-excluded"},{"image",""}};
            var data=ModelClient.BuildRequest(astra,"gpt-6.3-astra",testInput);
            var encoded=App.Json().Serialize(data);
            Check((string)data["model"]=="gpt-6.3-astra"&&!(bool)data["store"]&&(string)data["reasoning_effort"]=="low"&&
                (int)data["max_completion_tokens"]==4000&&encoded.Contains("json_object")&&!encoded.Contains("qa-secret")&&!encoded.Contains("image_url"),
                "GPT-6.3 Astra Chat Completions JSON body, no secret or image");
            Check(!ModelClient.BuildRequest(new Uri("http://127.0.0.1/v1/chat/completions"),"gpt-6.3-astra",testInput).ContainsKey("reasoning_effort"),"OpenAI-specific options do not affect compatible providers");
            string profile=Path.Combine(root,"compiler.json");
            File.WriteAllText(profile,"{\"deviceId\":\"fenix7pro\",\"partNumbers\":[{\"number\":\"006-B4375-00\"}],\"note\":\"006-B9999-00\"}");
            Check(WatchLink.Match("fenix7pro","fenix 7 Pro Sapphire Solar","006-B4375-00",profile),"exact Garmin part number");
            Check(!WatchLink.Match("fenix7pro","fenix 7 Pro","006-B9999-00",profile),"reject metadata outside partNumbers");
            Check(!WatchLink.Match("fenix7","fenix 7 Pro","006-B4375-00",profile),"reject profile ID mismatch");
            var cfg=new SdkConfig{Profile=profile,Id="fenix7pro"};
            string xml="<Device xmlns='http://www.garmin.com/xmlschemas/GarminDevice/v2'><Model><PartNumber>006-B4375-00</PartNumber><Description>fenix 7 Pro Sapphire Solar</Description></Model><Id>TEST</Id></Device>";
            string title,token,other;
            using(var ms=new MemoryStream(Encoding.UTF8.GetBytes(xml)))Check(WatchLink.ReadModel(ms,cfg,out title,out token),"parse valid device XML");
            using(var ms=new MemoryStream(Encoding.UTF8.GetBytes(xml.Replace("TEST","OTHER"))))Check(WatchLink.ReadModel(ms,cfg,out title,out other)&&token!=other,"distinguish identical model units");
            using(var ms=new MemoryStream(Encoding.UTF8.GetBytes(xml.Replace("www.garmin.com","test.invalid"))))Check(!WatchLink.ReadModel(ms,cfg,out title,out other),"reject foreign XML namespace");
            Check(Toolchain.Diagnostic(new string('x',2300)+"\nERROR: invalid device model",root).Contains("invalid device model"),"actionable compiler error after usage block");
            foreach(var s in new[]{"../A","fenix7pro -r","", "not-a-device"}){
                var rejected=false;try{Storage.ValidateDevice(s);}catch{rejected=true;}Check(rejected,"reject unknown compiler target");
            }
            using(var ms=new MemoryStream(Encoding.UTF8.GetBytes(xml.Replace("<Id>TEST</Id>",""))))Check(!WatchLink.ReadModel(ms,cfg,out title,out token),"reject missing unit identity before confirmation");
            Check(!WatchLink.Match("fenix7pro","fenix 7 Pro","006-B4375-00",Path.Combine(root,"missing.json")),"reject vanished device profile");
            var path=Path.Combine(root,"林间设计.keye");
            File.WriteAllText(path,"{}");
            Check(Storage.StartupProject(new[]{path})=="{}"&&Storage.StartupProject(new[]{profile})==null&&Storage.StartupProject(new string[0])==null,"start only with local .keye project argument");
            Storage.Atomic(path,new byte[]{1,2});Storage.Atomic(path,new byte[]{3,4,5});
            Check(File.ReadAllBytes(path).SequenceEqual(new byte[]{3,4,5}),"replace saved design atomically");
            foreach(var url in new[]{"http://example.invalid/v1","https://user:secret@example.invalid","https://example.invalid/?key=demo","file:///C:/no"}){
                var rejected=false;
                try{ModelClient.Generate(new Map{{"url",url},{"model","test"}},CancellationToken.None).GetAwaiter().GetResult();}
                catch(Exception err){rejected=err.Message.Contains("HTTPS");}
                Check(rejected,"reject unsafe AI endpoint");
            }
        }
        // Bind only the loopback interface. This fixture has no connection to any external model provider.
        static async Task<string> Respond(TcpListener listener,string reply,int status=200){
            using(var client=await listener.AcceptTcpClientAsync())
            using(var net=client.GetStream()){
                var data=new MemoryStream();var buf=new byte[8192];
                var deadline=new CancellationTokenSource(TimeSpan.FromSeconds(10));
                string headers="";int headerLen=0,length=-1;
                while(data.Length<4000000){
                    int n=await net.ReadAsync(buf,0,buf.Length,deadline.Token);if(n==0)break;data.Write(buf,0,n);
                    if(length<0){
                        var text=Encoding.ASCII.GetString(data.GetBuffer(),0,(int)data.Length);
                        int at=text.IndexOf("\r\n\r\n",StringComparison.Ordinal);if(at<0)continue;
                        headerLen=at+4;headers=text.Substring(0,at);
                        string line=headers.Split('\n').First(x=>x.StartsWith("Content-Length:",StringComparison.OrdinalIgnoreCase));
                        length=int.Parse(line.Substring(line.IndexOf(':')+1).Trim());
                        if(headers.IndexOf("100-continue",StringComparison.OrdinalIgnoreCase)>=0){
                            byte[] ok=Encoding.ASCII.GetBytes("HTTP/1.1 100 Continue\r\n\r\n");await net.WriteAsync(ok,0,ok.Length);
                        }
                    }
                    if(data.Length>=headerLen+length)break;
                }
                string body=Encoding.UTF8.GetString(data.GetBuffer(),headerLen,length);
                byte[] res=Encoding.UTF8.GetBytes(App.Json().Serialize(new{choices=new[]{new{message=new{content=reply}}}}));
                string h="HTTP/1.1 "+status+" "+(status==200?"OK":"Error")+"\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: "+res.Length+"\r\nConnection: close\r\n\r\n";
                var head=Encoding.ASCII.GetBytes(h);await net.WriteAsync(head,0,head.Length);await net.WriteAsync(res,0,res.Length);
                return headers+"\n"+body;
            }
        }
        static async Task AiTests(){
            var listener=new TcpListener(IPAddress.Loopback,0);listener.Start();
            try{
                string endpoint="http://127.0.0.1:"+((IPEndPoint)listener.LocalEndpoint).Port+"/v1/chat/completions";
                await Click("ai");
                await Script("(()=>{let p=K.$('provider');p.value='5';p.dispatchEvent(new Event('change'));K.$('apiURL').value='"+endpoint+"';K.$('apiModel').value='mock-dial';K.$('apiKey').value='qa-placeholder';})()");
                await Click("saveAI");await Script("K.$('toast').hidden=true");
                const string resp="{\"designs\":[{\"theme\":\"forest\",\"accent\":\"#82deab\",\"size\":500},{\"theme\":\"orbit\",\"font\":\"mono\",\"data\":[\"kcal\",\"km\",\"active\"]}]}";
                var server=Respond(listener,resp);
                await Script("K.$('prompt').value='蓝绿森林与星空'");await Click("generate");
                if(await Task.WhenAny(server,Task.Delay(8000))!=server)throw new Exception("Loopback model request not received");
                var req=await server;
                await Until("K.app.project.faces[1].theme==='orbit'&&!K.$('generate').disabled");
                Check(req.Contains("Bearer qa-placeholder")&&req.Contains("mock-dial")&&req.Contains("蓝绿森林")&&!req.Contains("base64,"),"local Chat Completions request, image off by default");
                Check(await Script("K.app.project.faces[0].size===112&&K.app.project.faces[1].font==='mono'&&!JSON.stringify(K.app.project).includes('qa-placeholder')&&!JSON.stringify(localStorage).includes('qa-placeholder')")=="true","AI response bounded and key omitted from project and draft");
                await Click("ai");await Script("K.$('sendImage').checked=true");await Click("saveAI");
                server=Respond(listener,"{\"designs\":[{\"theme\":\"summit\",\"accent\":\"#f0a441\",\"font\":\"bebas\"}]}");
                await Script("K.app.showParts('color')");await Click("redesign");
                if(await Task.WhenAny(server,Task.Delay(8000))!=server)throw new Exception("Multimodal request not received");
                req=await server;await Until("!K.$('dialog').open");
                Check(req.Contains("image_url")&&req.Contains("data:image/jpeg;base64,"),"image sent only after opt-in, loopback");
                Check(await Script("K.app.project.faces[0].theme==='forest'&&K.app.project.faces[0].accent==='#f0a441'&&K.app.project.faces[1].theme==='orbit'")=="true","AI selective redesign preserved unselected parts");
                var old=await Script("JSON.stringify(K.app.project)");
                server=Respond(listener,"invalid");await Click("generate");await server;await Until("!K.$('generate').disabled");
                Check(old==await Script("JSON.stringify(K.app.project)"),"malformed model response preserves work");
                server=Respond(listener,"",401);await Click("generate");await server;await Until("!K.$('generate').disabled");
                Check(await Script("K.$('toast').textContent.includes('401')&&!K.$('toast').textContent.includes('qa-placeholder')")=="true","API error translated without credentials");
                await Step("const p=K.app.project;p.ref='';await K.app.restore(p,false)");
                await Click("ai");Check(await Script("!K.$('sendImage').checked&&K.$('sendImage').disabled")=="true","changing the reference revokes previous consent");
                await Script("K.$('apiURL').dispatchEvent(new Event('input'))");
                Check(await Script("K.$('apiKey').value===''&&!K.$('sendImage').checked")=="true","changing endpoint clears key and photo consent");
                await Click("close");
                await Step("const p=K.project();p.faces[0]=K.panelFace('expedition');await K.app.restore(p,false)");
                server=Respond(listener,"{\"designs\":[{\"fields\":[\"wind\",\"temp\",\"humidity\",\"steps\",\"hr\",\"battery\",\"km\",\"climb\"]}]}");
                await Script("K.app.showParts('data')");await Click("redesign");req=await server;
                await Until("!K.$('dialog').open");
                Check(req.Contains("multi-data instrument")&&!req.Contains("base64,")&&await Script("K.app.project.faces[0].fields[0]==='wind'&&K.app.project.faces[0].fields.length===8&&K.app.project.faces[0].panel==='expedition'")=="true","AI can edit dashboard metrics without changing layout or resending prior photo");
                await Step("const p=K.project();p.faces[0]=K.fitted('crane',K.fill(['oxygen','resp'],12));window.originalMetrics=p.faces[0].fields.join();await K.app.restore(p,false)");
                await Click("ai");await Field("apiModel","gpt-6.3-astra");await Click("saveAI");
                server=Respond(listener,"{\"designs\":[{\"panel\":\"tiger\",\"fields\":[\"hr\"]},{\"panel\":\"bau\",\"fields\":[]}]}");
                await Script("K.$('prompt').value='换两款更有设计感的艺术风格'");await Click("generate");
                if(await Task.WhenAny(server,Task.Delay(8000))!=server)throw new Exception("Art request not received");
                req=await server;await Until("!K.$('generate').disabled");
                Check(req.Contains("gpt-6.3-astra")&&req.Contains("exactly 12 unique fields")&&!req.Contains("Pick 3 metrics")&&!req.Contains("base64,")&&await Script("K.app.project.faces.map(t=>t.panel).join()==='tiger,bau'&&K.app.project.faces.every(t=>t.fields.join()===originalMetrics)")=="true","loopback art model keeps all twelve selected metrics in order and changes both visuals");
                server=Respond(listener,"{\"designs\":[{\"panel\":\"crane\",\"fields\":[\"battery\",\"sunrise\",\"steps\",\"invalid\"]},{\"panel\":\"crane\"}]}");
                await Script("K.$('prompt').value='艺术风格，4项数据，体感温度和风速'");await Click("generate");
                if(await Task.WhenAny(server,Task.Delay(8000))!=server)throw new Exception("Four-field request not received");
                req=await server;await Until("!K.$('generate').disabled");
                Check(req.Contains("exactly 4 unique fields")&&await Script("K.app.project.faces.every(t=>t.fields.length===4&&t.fields.slice(0,2).join()==='feels,wind'&&!t.fields.includes('sunrise'))&&K.app.project.faces[0].panel!==K.app.project.faces[1].panel")=="true","AI fallback respects requested metrics, ignores unsolicited location data and returns distinct faces");
                server=Respond(listener,"{\"designs\":[{\"panel\":\"crane\",\"arrange\":\"grid\",\"orbit\":{\"start\":315,\"ccw\":false,\"step\":120}},{\"panel\":\"wave\",\"arrange\":\"stars\",\"place\":[[0.1,0.1]]}]}");
                await Script("K.$('prompt').value='6项数据，环绕，三点钟开始，逆时针，间距34度'");await Click("generate");
                if(await Task.WhenAny(server,Task.Delay(8000))!=server)throw new Exception("Orbit request not received");
                req=await server;await Until("!K.$('generate').disabled");
                Check(req.Contains("orbit object")&&await Script("K.app.project.faces.every(f=>f.arrange==='orbit'&&f.orbit.start===90&&f.orbit.ccw&&f.orbit.step===34&&!f.place&&f.fields.length===6)")=="true","explicit bearing, direction and spacing take priority over model response and injected coordinates");
                server=Respond(listener,"{\"designs\":[{\"arrange\":\"sweep\",\"flipX\":true}]}");
                await Script("K.app.showParts('data')");await Script("K.$('partPrompt').value='偏心，时间靠右'");await Click("redesign");
                if(await Task.WhenAny(server,Task.Delay(8000))!=server)throw new Exception("Mirror request not received");
                await server;await Until("!K.$('dialog').open");
                Check(await Script("K.app.project.faces[0].arrange==='sweep'&&K.app.project.faces[0].flipX&&K.app.project.faces[1].arrange==='orbit'")=="true","AI partial layout-only response supported and isolated from B");
                await Script("K.$('prompt').value='艺术，13项数据'");await Click("generate");
                Check(!listener.Pending()&&await Script("K.$('toast').textContent.includes('最多 12')")=="true","excess quota rejected before contacting a provider");
                await Click("ai");await Script("K.$('provider').value='0'");await Click("saveAI");
            }finally{listener.Stop();}
        }
        static int Simulate(string path,string file){
            var bundle=App.Json().Deserialize<Map>(File.ReadAllText(Path.Combine(path,file)));
            var tick=System.Diagnostics.Stopwatch.StartNew();
            var message=Toolchain.Build(null,new Map{{"bundle",bundle}},"simulate",CancellationToken.None).GetAwaiter().GetResult();
            Console.WriteLine(message+" elapsed "+tick.Elapsed.TotalSeconds);
            Check(tick.Elapsed.TotalSeconds<48,"simulator request returns while running");
            var end=DateTime.UtcNow.AddMinutes(5);
            while(System.Diagnostics.Process.GetProcessesByName("simulator").Any()&&DateTime.UtcNow<end)Thread.Sleep(300);
            Thread.Sleep(1200);return 0;
        }
        static int CompileMatrix(string path,string prefix){
            string dir=Path.Combine(path,"matrix");
            int fails=0,pass=0;
            foreach(var file in Directory.GetFiles(dir,"*.json").Where(p=>Path.GetFileName(p).StartsWith(prefix,StringComparison.Ordinal)).OrderBy(t=>t)){
                var bundle=App.Json().Deserialize<Map>(File.ReadAllText(file));var device=App.Str(bundle,"id");
                var cfg=SdkConfig.Detect(device);
                string scratch=Path.Combine(dir,"test-"+Guid.NewGuid().ToString("N"));
                try{
                    var prg=Toolchain.Compile(bundle,cfg,scratch,Path.Combine(path,"keys"),false,CancellationToken.None).GetAwaiter().GetResult();
                    File.Copy(prg,Path.ChangeExtension(file,".prg"),true);
                    Check(File.Exists(prg)&&!File.Exists(Path.Combine(scratch,"developer.der")),Path.GetFileName(file)+" "+device+" "+new FileInfo(prg).Length+" bytes, no plaintext key");
                    pass++;
                }catch(Exception ex){Console.Error.WriteLine("FAIL "+file+" "+ex.Message);fails++;}
                finally{if(Directory.Exists(scratch))Directory.Delete(scratch,true);}
            }
            Console.WriteLine("Builds passed "+pass+"; failed "+fails);
            return (pass==0||fails>0)?1:0;
        }
        static async Task Until(string expr,int attempts=90){
            for(int i=0;i<attempts;i++){if(await Script("!!("+expr+")")=="true")return;await Task.Delay(80);}
            throw new Exception("Timeout: "+expr+"; status "+await Script("K.$('toast').textContent+' '+(K.$('notice')?.textContent||'')"));
        }
        static async Task Step(string expr){
            await Script("(()=>{window._step='pending';(async()=>{"+expr+"})().then(()=>window._step='ok',e=>window._step=e.stack||e.message)})()");
            await Until("_step!=='pending'");
            var state=await Script("_step");if(state!="\"ok\"")throw new Exception(state);
        }
        static async Task Field(string key,string val){
            await Script("(()=>{const e=K.$('"+key+"');e.value="+App.Json().Serialize(val)+";e.dispatchEvent(new Event('change',{bubbles:true}))})()");await Task.Delay(40);
        }
        static async Task Png(string name,string expr){
            var url=App.Json().Deserialize<string>(await Script(expr));
            File.WriteAllBytes(Path.Combine(dir,name+".png"),Storage.Png(url));
        }
        static async Task BuildVariant(string name,string expr){
            string raw=await Script("(()=>{const p=K.project(),f=p.faces[0];"+expr+";return K.build(p,K.app.ref,false)})()");
            var bundle=App.Json().Deserialize<Map>(raw);
            var md=Path.Combine(dir,"matrix");Directory.CreateDirectory(md);
            File.WriteAllText(Path.Combine(md,name+".json"),raw);
            var bytes=Storage.Archive(bundle);
            using(var zip=new ZipArchive(new MemoryStream(bytes))){
                Check(zip.GetEntry("manifest.xml")!=null&&zip.GetEntry("resources/Dial.png")!=null&&zip.GetEntry("source/Keye.mc")!=null&&
                    zip.Entries.All(x=>!x.FullName.Contains("..")&&!x.FullName.Contains("der")&&!x.FullName.Contains("dpapi")),name+" project and resources");
            }
        }
    }
}
#endif

