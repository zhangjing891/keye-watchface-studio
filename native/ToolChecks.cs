using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text.RegularExpressions;

namespace Keye {
    using Map=Dictionary<string,object>;

    // A file called java.exe or compiler.json does not by itself mean we can build.
    // Detection only reads files. Do not launch programs found on PATH during a USB scan.
    internal static class ToolChecks {
        private static readonly object gate=new object();
        private static readonly Dictionary<string,Tuple<long,long>> jars=new Dictionary<string,Tuple<long,long>>(StringComparer.OrdinalIgnoreCase);
        internal static bool Local(string path){
            try{
                return !string.IsNullOrWhiteSpace(path)&&Regex.IsMatch(path,@"\A[A-Za-z]:[\\/]")&&
                    new DriveInfo(Path.GetPathRoot(path)).DriveType==DriveType.Fixed;
            }catch{return false;}
        }
        internal static string Java(string file){
            try{
                if(!Local(file)||!File.Exists(file)||!string.Equals(Path.GetFileName(file),"java.exe",StringComparison.OrdinalIgnoreCase))return null;
                using(var stream=File.OpenRead(file))
                using(var r=new BinaryReader(stream)){
                    if(stream.Length<512||r.ReadUInt16()!=0x5a4d)return null;
                    stream.Position=60;int offset=r.ReadInt32();
                    if(offset<64||offset>stream.Length-6)return null;
                    stream.Position=offset;
                    if(r.ReadUInt32()!=0x4550||r.ReadUInt16()!=0x8664)return null;
                }
                var info=FileVersionInfo.GetVersionInfo(file);
                string version=info.ProductVersion??info.FileVersion??"";
                var m=Regex.Match(version,@"^(\d{1,3})(?:[.+_-]|$)");
                if(!m.Success||int.Parse(m.Groups[1].Value)<17)return null;
                var bin=Path.GetDirectoryName(file);
                // JDK/JRE layouts since Java 9. A stub left by an uninstalled JDK isn't usable.
                if(new FileInfo(Path.Combine(bin,"server","jvm.dll")).Length<1024||
                   new FileInfo(Path.Combine(bin,"..","lib","modules")).Length<1024)return null;
                return m.Groups[1].Value+" · x64";
            }catch{return null;}
        }
        internal static bool Compiler(string bin){
            try{
                if(!Local(bin))return false;
                var jar=new FileInfo(Path.Combine(bin,"monkeybrains.jar"));
                if(!jar.Exists||jar.Length<10000||jar.Length>250000000||
                   new FileInfo(Path.Combine(bin,"api.db")).Length<1024||
                   new FileInfo(Path.Combine(bin,"api.mir")).Length<1024)return false;
                lock(gate){
                    Tuple<long,long> cached;
                    if(jars.TryGetValue(jar.FullName,out cached)&&cached.Item1==jar.Length&&cached.Item2==jar.LastWriteTimeUtc.Ticks)return true;
                    using(var stream=jar.OpenRead())
                    using(var zip=new ZipArchive(stream,ZipArchiveMode.Read)){
                        var item=zip.GetEntry("com/garmin/monkeybrains/Monkeybrains.class");
                        if(item==null||item.Length<8)return false;
                        using(var x=item.Open())if(x.ReadByte()!=0xca||x.ReadByte()!=0xfe||x.ReadByte()!=0xba||x.ReadByte()!=0xbe)return false;
                    }
                    if(jars.Count>32)jars.Clear();
                    jars[jar.FullName]=Tuple.Create(jar.Length,jar.LastWriteTimeUtc.Ticks);
                }
                return true;
            }catch{return false;}
        }
        internal static bool Profile(string file,string id){
            try{
                if(!Local(file)||!File.Exists(file)||new FileInfo(file).Length>4000000)return false;
                var cfg=App.Json().Deserialize<Map>(File.ReadAllText(file));
                if(App.Str(cfg,"deviceId")!=id)return false;
                var res=cfg["resolution"] as Map;
                int size=Storage.ModelSize(id);
                if(Convert.ToInt32(res["width"])!=size||Convert.ToInt32(res["height"])!=size)return false;
                var parts=(cfg["partNumbers"] as ArrayList).OfType<Map>();
                var types=(cfg["appTypes"] as ArrayList).OfType<Map>();
                return parts.Any(p=>Regex.IsMatch(App.Str(p,"number"),@"\A006-[A-Z0-9]{5}-[A-Z0-9]{2}\z",RegexOptions.IgnoreCase))
                    &&types.Any(a=>string.Equals(App.Str(a,"type"),"watchFace",StringComparison.OrdinalIgnoreCase));
            }catch{return false;}
        }
        internal static string ProfilePath(string appData,string id)=>Path.Combine(appData,"Garmin","ConnectIQ","Devices",Storage.ValidateDevice(id),"compiler.json");
        internal static string ProfileHome(string path,string id){
            if(string.IsNullOrWhiteSpace(path))return null;
            var tail=Path.DirectorySeparatorChar+Path.Combine("Garmin","ConnectIQ","Devices",id,"compiler.json");
            return path.EndsWith(tail,StringComparison.OrdinalIgnoreCase)?path.Substring(0,path.Length-tail.Length):null;
        }
    }
}
