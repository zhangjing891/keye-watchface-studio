using System;
using System.Collections.Generic;
using System.Collections;
using System.IO;
using System.Linq;
using System.Management;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Xml;
using System.Xml.Linq;
namespace Keye {
    // Limit access to genuine GARMIN/GarminDevice.xml + APPS trees, never a guessed drive letter.
    internal sealed class WatchLink {
        internal bool Ok;
        internal string Message,Target,Suggested;
        private string identity;
        private string drive;
        private PortableWatch mtp;
        private string mtpFolder;
        internal static Task<T> InSta<T>(Func<T> fn){
            var result=new TaskCompletionSource<T>(TaskCreationOptions.RunContinuationsAsynchronously);
            var thread=new Thread(()=>{try{result.TrySetResult(fn());}catch(Exception ex){result.TrySetException(ex);}});
            thread.SetApartmentState(ApartmentState.STA);thread.IsBackground=true;thread.Start();
            return result.Task;
        }
        private static string Clean(string name){
            if(name==null)return "";
            return Regex.Replace(name.Normalize(NormalizationForm.FormD).ToLowerInvariant(),@"[^a-z0-9]","");
        }
        private static bool Candidate(string name) => Regex.IsMatch(Clean(name),@"^(garmin|fenix|enduro|epix|venu|vivoactive|forerunner|fr\d)")||name.Contains("佳明");
        private static bool Bluetooth(){
            try{
                using(var query=new ManagementObjectSearcher("SELECT Name FROM Win32_PnPEntity WHERE PNPClass='Bluetooth' AND Present=TRUE"))
                using(var rows=query.Get()){
                    foreach(ManagementObject row in rows)if(Candidate(Convert.ToString(row["Name"])))return true;
                }
            }catch{}
            return false;
        }
        internal static bool Match(string id,string title,string part,string profile) {
            if(!string.IsNullOrEmpty(profile)){
                if(!File.Exists(profile))return false;
                try{
                    if(new FileInfo(profile).Length>4000000||string.IsNullOrWhiteSpace(part))return false;
                    var cfg=App.Json().Deserialize<Dictionary<string,object>>(File.ReadAllText(profile));
                    if(App.Str(cfg,"deviceId")!=id)return false;
                    var parts=cfg["partNumbers"] as ArrayList;
                    return parts!=null&&parts.OfType<Dictionary<string,object>>().Any(row=>
                        Regex.IsMatch(part,@"\A006-[A-Z0-9]{5}-[A-Z0-9]{2}\z",RegexOptions.IgnoreCase)&&
                        string.Equals(App.Str(row,"number"),part,StringComparison.OrdinalIgnoreCase));
                }catch{return false;}
            }
            string t=Clean(title);
            if(t.StartsWith("garmin"))t=t.Substring(6);
            // Only accept an exact model. Never infer 7 vs 7S vs 7X or a Wi-Fi variant from screen size.
            if(Regex.IsMatch(id,@"^fenix[67](s|x)?(pro)?$")){
                string clean=Regex.Replace(t,@"(?:sapphire|solar|edition|47mm|51mm|42mm)+$","");
                if(clean!=id)return false;
                bool large=id.EndsWith("xpro")||id.EndsWith("x"),small=id.EndsWith("spro")||id.EndsWith("s");
                if(t.Contains("47mm")&&(large||small))return false;
                if(t.Contains("51mm")&&!large)return false;
                if(t.Contains("42mm")&&!small)return false;
                return true;
            }
            if(id.StartsWith("fr"))t=t.Replace("forerunner","fr").Replace("music","m");
            if(id.StartsWith("epix"))t=t.Replace("epixprogen2","epix2pro").Replace("epixgen2","epix2");
            if(id=="fenix847mm"||id=="fenix8pro47mm")t=t.Replace("51mm","47mm");
            return id==t;
        }
        internal static string GuessModel(string title,string part){
            if(string.IsNullOrEmpty(title)||title.Length>150||string.IsNullOrEmpty(part))return null;
            // Suggestions never authorize a write. Check part number again using the installed profile.
            var names=Storage.ModelIds().Where(id=>Match(id,title,part,null)).ToArray();
            if(names.Length==1){
                var cfg=SdkConfig.Detect(names[0]);
                if(Match(names[0],title,part,cfg.Profile))return names[0];
            }
            var byPart=new List<string>();
            foreach(var id in Storage.ModelIds()){
                var cfg=SdkConfig.Detect(id);
                if(cfg.Profile!=null&&Match(id,title,part,cfg.Profile))byPart.Add(id);
            }
            return byPart.Count==1?byPart[0]:null;
        }
        internal static bool ReadModel(string file,SdkConfig info,out string title,out string token,out string modelPart) {
            title=token=modelPart="";
            if(!File.Exists(file)||new FileInfo(file).Length>4000000)return false;
            using(var stream=File.OpenRead(file))return ReadModel(stream,info,out title,out token,out modelPart);
        }
        internal static bool ReadModel(Stream stream,SdkConfig info,out string title,out string token) {
            string skip;
            return ReadModel(stream,info,out title,out token,out skip);
        }
        internal static bool ReadModel(Stream stream,SdkConfig info,out string title,out string token,out string modelPart) {
            title=token=modelPart="";
            var settings=new XmlReaderSettings{DtdProcessing=DtdProcessing.Prohibit,XmlResolver=null,MaxCharactersInDocument=4000000};
            using(var xml=XmlReader.Create(stream,settings)){
                var doc=XDocument.Load(xml);var root=doc.Root;
                if(root==null||root.Name.LocalName!="Device"||!root.Name.NamespaceName.StartsWith("http://www.garmin.com/xmlschemas/GarminDevice/",StringComparison.Ordinal))return false;
                var model=root.Elements().FirstOrDefault(e=>e.Name.LocalName=="Model");
                if(model==null)return false;
                title=model.Elements().FirstOrDefault(e=>e.Name.LocalName=="Description")?.Value??"";
                string part=model.Elements().FirstOrDefault(e=>e.Name.LocalName=="PartNumber")?.Value??"";
                modelPart=part;
                var unit=root.Elements().FirstOrDefault(e=>e.Name.LocalName=="Id")?.Value??"";
                // The identifier is used only in memory to bind the confirmation to this connected device.
                if(string.IsNullOrWhiteSpace(unit)||unit.Length>160)return false;
                token=App.Hash(Encoding.UTF8.GetBytes(unit+"|"+part+"|"+title));
                return title.Length>0 && title.Length<150 && part.Length>0 && Match(info.Id,title,part,info.Profile);
            }
        }
        private static bool NormalDirectory(string folder) => Directory.Exists(folder)&&(File.GetAttributes(folder)&FileAttributes.ReparsePoint)==0;
        internal static string CopyVolume(string source,string dir,string name){
            if(!Regex.IsMatch(name,@"\AKY[A-F0-9]{6}\.PRG\z")||!NormalDirectory(dir))throw new IOException("无法确认目标路径，未写入。");
            var target=Path.Combine(dir,name);byte[] bytes=File.ReadAllBytes(source);
            var drive=new DriveInfo(Path.GetPathRoot(Path.GetFullPath(dir)));
            if(drive.AvailableFreeSpace<bytes.LongLength)throw new IOException("手表剩余空间不足，请先在手表上清理空间。未写入任何文件。");
            using(var writer=new FileStream(target,FileMode.CreateNew,FileAccess.Write,FileShare.None)){writer.Write(bytes,0,bytes.Length);writer.Flush(true);}
            if(!File.ReadAllBytes(target).SequenceEqual(bytes))throw new IOException("回读校验失败。请在手表目录检查 "+name+"，暂勿重试。");
            return name;
        }
        internal static WatchLink Scan(SdkConfig info,string source,string name,WatchLink expected=null){
            var matches=new List<WatchLink>();
            var failed=new List<string>();bool seen=false;
            var opened=new List<PortableWatch>();
            string deviceError=null,otherPart=null;
            try{
                if(source!=null&&(expected==null||!expected.Ok||string.IsNullOrEmpty(expected.identity)||string.IsNullOrWhiteSpace(info.Profile)||!File.Exists(info.Profile)))throw new IOException("请先检测手表和机型包，再确认安装。");
                foreach(var volume in DriveInfo.GetDrives()){
                    if(volume.DriveType!=DriveType.Removable||!volume.IsReady)continue;
                    try{
                        string folder=Path.Combine(volume.RootDirectory.FullName,"GARMIN"), title,token,modelPart;
                        if(!NormalDirectory(folder))continue;
                        seen=true;
                        if(!ReadModel(Path.Combine(folder,"GarminDevice.xml"),info,out title,out token,out modelPart)){
                            if(title!=""&&title.Length<150){failed.Add(title);otherPart=modelPart;}continue;
                        }
                        var apps=Path.Combine(folder,"APPS");if(!NormalDirectory(apps))continue;
                        matches.Add(new WatchLink{Target=title,identity=token,drive=apps});
                    }catch{seen=true;}
                }
                try{
                    foreach(string uid in PortableWatch.Connected()){
                        seen=true;
                        try{
                            var wpd=new PortableWatch(uid,source!=null);
                            opened.Add(wpd);
                            foreach(var store in wpd.AppStores()){
                                string title,token,modelPart;
                                using(var xml=new MemoryStream(store.Item2,false)){
                                    if(!ReadModel(xml,info,out title,out token,out modelPart)){if(title!=""&&title.Length<150){failed.Add(title);otherPart=modelPart;}continue;}
                                }
                                matches.Add(new WatchLink{Target=title,identity=token,mtp=wpd,mtpFolder=store.Item1});
                            }
                        }catch(Exception e){deviceError="USB 设备访问失败，请关闭占用设备的程序，再确认手表已进入 MTP 模式。Windows 0x"+e.HResult.ToString("X8");}
                    }
                }catch{deviceError="系统未提供 Windows 便携设备服务，请检查 MTP 驱动和数据线。";}
                if(matches.Count!=1){
                    var msg=matches.Count>1?"有多块型号相同的手表，请仅保留要安装的一块。":
                        failed.Any()?"已检测到 "+failed[0]+"，与所选机型不匹配或无法验证。":
                        deviceError!=null?deviceError:
                        seen?"已发现设备，但没有可验证的 GarminDevice.xml 和 APPS 目录。":
                        Bluetooth()?"仅检测到蓝牙配对，尚未识别 USB 手表存储。":"尚未连接可用的 USB 手表。";
                    return new WatchLink{Message=msg,Target=failed.Count==1?failed[0]:null,
                        Suggested=source==null&&matches.Count==0&&failed.Count==1?GuessModel(failed[0],otherPart):null};
                }
                var link=matches[0];
                if(source!=null){
                    if(link.identity!=expected.identity)throw new IOException("连接的设备已更换，请重新检测后确认。");
                    if(!Regex.IsMatch(name,@"\AKY[A-F0-9]{6}\.PRG\z"))throw new Exception("安装文件名不正确。");
                    if(link.drive!=null)CopyVolume(source,link.drive,name);
                    else link.mtp.AddNew(link.mtpFolder,name,File.ReadAllBytes(source));
                    link.Message="已回读校验 "+link.Target+" 上的 GARMIN/APPS/"+name+"。";
                }
                link.Ok=true;return link;
            }finally{
                foreach(var device in opened)device.Dispose();
            }
        }
    }
}
