using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace Keye {
    using Map=Dictionary<string,object>;
    internal static class NetworkCheck {
        internal static string Advice(Exception ex){
            var we=ex.GetBaseException() as WebException??ex.InnerException as WebException;
            var status=we?.Status;
            if(status==WebExceptionStatus.NameResolutionFailure||status==WebExceptionStatus.ProxyNameResolutionFailure)
                return "域名解析失败，请检查 DNS 和代理设置。";
            if(status==WebExceptionStatus.SecureChannelFailure||status==WebExceptionStatus.TrustFailure)
                return "HTTPS 验证失败，请检查系统时间、证书与代理。";
            if(ex is OperationCanceledException||status==WebExceptionStatus.Timeout)return "连接超时，可更换网络或在浏览器下载指定版本。";
            if(ex is IOException&&((ex.HResult&0xffff)==112||(ex.HResult&0xffff)==39))return "磁盘空间不足，请更换目录。";
            if(Regex.IsMatch(ex.Message,@"^HTTP \d{3}$"))return ex.Message+"，请稍后重试或检查代理。";
            return "请检查网络、代理和磁盘空间，或导入原版压缩包。";
        }
        internal static Uri ExplicitProxy(){
            string value=Environment.GetEnvironmentVariable("HTTPS_PROXY");
            if(Uri.TryCreate(value,UriKind.Absolute,out var proxy)&&proxy.Scheme=="http"&&proxy.UserInfo==""&&proxy.Query==""&&proxy.Fragment==""&&proxy.AbsolutePath=="/")
                return proxy;
            return null;
        }
        private static async Task<Map> Probe(HttpClient client,string name,string url,CancellationToken stop){
            var row=new Map{{"name",name},{"ok",false}};
            var timer=Stopwatch.StartNew();
            using(var timeout=CancellationTokenSource.CreateLinkedTokenSource(stop)){
                timeout.CancelAfter(12500);
                try{
                    // Headers only. No account, device, design or model data is transmitted.
                    using(var req=new HttpRequestMessage(HttpMethod.Get,url))
                    using(var response=await client.SendAsync(req,HttpCompletionOption.ResponseHeadersRead,timeout.Token).ConfigureAwait(false)){
                        var code=(int)response.StatusCode;
                        var redirect=new[]{301,302,303,307,308}.Contains(code);
                        bool tlsOnly=req.RequestUri.IdnHost=="sso.garmin.com"&&code==404;
                        bool ok=response.IsSuccessStatusCode||redirect||tlsOnly;
                        row["ok"]=ok;
                        row["detail"]=ok?(tlsOnly?"HTTPS 可达 · 根路径 404，未验证登录":redirect?"可达 · 返回跳转":"可达")+" · "+timer.ElapsedMilliseconds+" ms":
                            "HTTP "+code+(code==407?" · 需代理认证":code==403||code==429?" · 访问受限或已限流":" · 请检查此地址的访问权限");
                    }
                }catch(Exception e)when(e is HttpRequestException||e is OperationCanceledException||e is WebException||e is IOException){
                    stop.ThrowIfCancellationRequested();row["detail"]=Advice(e);
                }
            }
            return row;
        }
        internal static async Task<Map> Run(CancellationToken stop){
            using(var client=new HttpClient(ToolPackage.Transport())){
                client.Timeout=Timeout.InfiniteTimeSpan;
                client.DefaultRequestHeaders.UserAgent.ParseAdd("KeyeStudio/1.6");
                var results=await Task.WhenAll(
                    Probe(client,"Garmin · SDK 下载",ToolPackage.Sdk.Url,stop),
                    Probe(client,"Garmin · 登录域名","https://sso.garmin.com/",stop),
                    Probe(client,"GitHub · Java 安装包",ToolPackage.Java.Url,stop),
                    Probe(client,"GitHub · 机型下载助手",ToolPackage.Helper.Url,stop),
                    Probe(client,"GitHub · 更新接口",StudioUpdate.Latest,stop));
                return new Map{{"rows",results},{"route",ExplicitProxy()==null?"Windows 系统代理设置":"HTTPS_PROXY 代理"}};
            }
        }
    }
}
