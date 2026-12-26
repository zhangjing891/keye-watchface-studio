using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Xml;

namespace Keye {
    using Map = Dictionary<string,object>;
    internal static class Compatibility {
        // compiler.json can list several regional hardware revisions with different API levels.
        // The optional SDK symbol file describes interfaces, not a guarantee of sensor data.
        internal static Map Inspect(SdkConfig info){
            var result=new Map{{"known",false},{"apiKnown",false}};
            if(info.Profile==null)return result;
            try{
                if(!ToolChecks.Profile(info.Profile,info.Id))return result;
                var cfg=App.Json().Deserialize<Map>(File.ReadAllText(info.Profile));
                var parts=((ArrayList)cfg["partNumbers"]).OfType<Map>().ToArray();
                var versions=parts.Select(p=>Version.TryParse(App.Str(p,"connectIQVersion"),out var v)?v:null)
                    .Where(v=>v!=null).OrderBy(v=>v).ToList();
                var watch=((ArrayList)cfg["appTypes"]).OfType<Map>().First(a=>string.Equals(App.Str(a,"type"),"watchFace",StringComparison.OrdinalIgnoreCase));
                int memory;
                if(watch.TryGetValue("memoryLimit",out var limit)&&int.TryParse(Convert.ToString(limit),out memory)&&memory>0)
                    result["memory"]=memory;
                result["screen"]=App.Str(cfg,"displayType");
                result["width"]=Storage.ModelSize(info.Id);
                result["known"]=true;
                result["partial"]=versions.Count!=parts.Length;
                if(versions.Count>0){
                    result["min"]=versions.First().ToString();
                    result["max"]=versions.Last().ToString();
                    result["incompatible"]=versions.Count==parts.Length&&versions.Last()<new Version(3,1,0);
                    result["mixed"]=versions.First()<new Version(3,1,0);
                }
                var file=new FileInfo(Path.Combine(Path.GetDirectoryName(info.Profile),info.Id+".api.debug.xml"));
                if(!file.Exists||file.Length>16000000)return result;
                var supported=new HashSet<string>(StringComparer.Ordinal);
                var selected=new HashSet<string>{"getCurrentConditions","getElevationHistory","getOxygenSaturationHistory",
                    "getBodyBatteryHistory","getHeartRateHistory","getSunrise","getSunset","batteryInDays","solarIntensity",
                    "timeToRecovery","respirationRate","stressScore","metersClimbed","metersDescended","floorsClimbed",
                    "floorsClimbedGoal","floorsDescended","activeMinutesDay","activeMinutesWeek","activeMinutesWeekGoal",
                    "notificationCount","alarmCount","uvIndex","visibility","cloudCover","windBearing","dewPoint"};
                using(var reader=XmlReader.Create(file.FullName,new XmlReaderSettings{XmlResolver=null,DtdProcessing=DtdProcessing.Prohibit,MaxCharactersInDocument=16000000})){
                    while(reader.Read()){
                        if(reader.NodeType!=XmlNodeType.Element)continue;
                        string name=reader.LocalName=="functionEntry"?reader.GetAttribute("name"):
                            reader.LocalName=="entry"&&reader.GetAttribute("field")=="true"?reader.GetAttribute("symbol"):null;
                        if(name!=null&&selected.Contains(name))supported.Add(name);
                    }
                }
                if(supported.Count>0){
                    result["apiKnown"]=true;
                    result["symbols"]=supported.OrderBy(x=>x).ToArray();
                }
            }catch(Exception e)when(e is IOException||e is UnauthorizedAccessException||e is XmlException||e is ArgumentException||e is InvalidOperationException){
                // Incomplete optional metadata must not prevent installing the rest of the toolchain.
            }
            return result;
        }
    }
}
