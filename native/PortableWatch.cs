using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text.RegularExpressions;
using System.Threading;

namespace Keye {
    // Minimal Windows Portable Devices bindings. Only open Garmin USB devices.
    // Unused COM slots are named only to retain the native vtable order.
    internal sealed class PortableWatch : IDisposable {
        [StructLayout(LayoutKind.Sequential,Pack=4)]
        struct Key {
            public Guid fmt;public uint id;
            public Key(string guid,uint pid){fmt=new Guid(guid);id=pid;}
        }
        const string Obj="ef6b490d-5cd8-437a-affc-da8b60ee4a3c",Client="204d9f0c-2292-4080-9f42-40664e70f859";
        static Key Name=new Key(Obj,4),Original=new Key(Obj,12),Parent=new Key(Obj,3),Size=new Key(Obj,11),Format=new Key(Obj,6),
            Kind=new Key(Obj,7),Access=new Key(Client,9),AppName=new Key(Client,2),Security=new Key(Client,8),
            Resource=new Key("e81e79be-34f0-41bf-b53f-f1a06ae87842",0);
        static Guid Generic=new Guid("0085e0a6-8d34-45d7-bc5c-447e59c73d48"),Unspecified=new Guid("30000000-ae6c-4804-98ba-c57b46965fe7");

        [ComImport,Guid("a1567595-4c2f-4574-a6fa-ecef917b9a40"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IManager {void GetDevices(IntPtr list,ref uint count);void RefreshDeviceList();}
        [ComImport,Guid("625e2df8-6392-4cf0-9ad1-3cfa5f17775c"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IDevice {
            void Open([MarshalAs(UnmanagedType.LPWStr)]string path,IValues client);
            void _SendCommand();void Content(out IContent content);void _Capabilities();void _Cancel();void Close();
        }
        [ComImport,Guid("6a96ed84-7c73-4480-9938-bf5af477d426"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IContent {
            void EnumObjects(uint flags,[MarshalAs(UnmanagedType.LPWStr)]string parent,IntPtr filter,out IIDs ids);
            void Properties(out IProperties p);void Transfer(out IResources r);void _CreatePropertiesOnly();
            void CreateObjectWithPropertiesAndData(IValues values,out IStream stream,ref uint buffer,IntPtr cookie);
        }
        [ComImport,Guid("10ece955-cf41-4728-bfa0-41eedf1bbf19"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IIDs {void Next(uint count,[MarshalAs(UnmanagedType.LPWStr)]out string id,out uint n);}
        [ComImport,Guid("7f6d695c-03df-4439-a809-59266beee3a6"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IProperties {
            void _Supported();void _Attributes();void GetValues([MarshalAs(UnmanagedType.LPWStr)]string id,IntPtr keys,out IValues values);
        }
        [ComImport,Guid("fd8878ac-d841-4d17-891c-e6829cdb6934"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IResources {
            void _Supported();void _Attributes();void GetStream([MarshalAs(UnmanagedType.LPWStr)]string id,ref Key key,uint mode,ref uint buf,out IStream stream);
        }
        [ComImport,Guid("6848f6f2-3155-4f86-b6f5-263eeeab3143"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IValues {
            void _Count();void _At();void _SetValue();void _GetValue();
            void SetString(ref Key key,[MarshalAs(UnmanagedType.LPWStr)]string value);
            void GetString(ref Key key,[MarshalAs(UnmanagedType.LPWStr)]out string value);
            void SetU32(ref Key key,uint value);void _GetU32();void _SetI32();void _GetI32();
            void SetU64(ref Key key,ulong value);void GetU64(ref Key key,out ulong value);
            void _SetI64();void _GetI64();void _SetFloat();void _GetFloat();void _SetError();void _GetError();
            void _SetKey();void _GetKey();void _SetBool();void _GetBool();void _SetUnknown();void _GetUnknown();
            void SetGuid(ref Key key,ref Guid value);
        }
        static T New<T>(string clsid) => (T)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid(clsid),true));
        static IValues Values()=>New<IValues>("0c15d503-d017-47ce-9016-7b3f978721cc");
        static void Release(object value){if(value!=null&&Marshal.IsComObject(value))Marshal.ReleaseComObject(value);}
        internal static List<string> Connected(){
            var found=new List<string>();
            var manager=New<IManager>("0af10cec-2ecd-4b92-9581-34f6ae0637f3");
            try{
                manager.RefreshDeviceList();
                uint n=0;manager.GetDevices(IntPtr.Zero,ref n);
                if(n==0||n>256)return found;
                int len=(int)n;
                var mem=Marshal.AllocCoTaskMem(IntPtr.Size*len);
                for(int i=0;i<len;i++)Marshal.WriteIntPtr(mem,i*IntPtr.Size,IntPtr.Zero);
                try{
                    manager.GetDevices(mem,ref n);
                    for(int i=0;i<Math.Min(len,n);i++){
                        string id=Marshal.PtrToStringUni(Marshal.ReadIntPtr(mem,i*IntPtr.Size));
                        if(id!=null&&id.IndexOf("vid_091e&",StringComparison.OrdinalIgnoreCase)>=0)found.Add(id);
                    }
                }finally{
                    for(int i=0;i<len;i++)Marshal.FreeCoTaskMem(Marshal.ReadIntPtr(mem,i*IntPtr.Size));
                    Marshal.FreeCoTaskMem(mem);
                }
            }finally{Release(manager);}
            return found;
        }
        IDevice device;IContent content;IProperties props;IResources resources;
        readonly bool writable;
        internal PortableWatch(string id,bool write){
            writable=write;
            IValues client=Values();
            try{
                client.SetString(ref AppName,"Keye Dial Studio");
                client.SetU32(ref Access,write?0xc0000000U:0x80000000U);
                client.SetU32(ref Security,2);
                device=New<IDevice>("f7c0039a-4762-488a-b4b3-760ef9a1ba9b");
                device.Open(id,client);
                device.Content(out content);
                content.Properties(out props);content.Transfer(out resources);
            }catch{Dispose();throw;}
            finally{Release(client);}
        }
        public void Dispose(){
            Release(resources);resources=null;Release(props);props=null;Release(content);content=null;
            if(device!=null){try{device.Close();}catch{}Release(device);device=null;}
        }
        internal sealed class Item {
            internal string Id,File,Title;internal ulong Bytes;
            internal bool Match(string s)=>string.Equals(File,s,StringComparison.OrdinalIgnoreCase)||string.Equals(Title,s,StringComparison.OrdinalIgnoreCase);
        }
        internal List<Item> Items(string parent){
            var results=new List<Item>();
            IIDs ids;content.EnumObjects(0,parent,IntPtr.Zero,out ids);
            try{
                while(true){
                    uint got;string id;ids.Next(1,out id,out got);if(got==0)break;
                    if(results.Count>=4096)throw new IOException("手表目录过大，已停止检查。");
                    IValues values;props.GetValues(id,IntPtr.Zero,out values);
                    var item=new Item{Id=id};
                    try{
                        try{values.GetString(ref Original,out item.File);}catch(COMException){}
                        try{values.GetString(ref Name,out item.Title);}catch(COMException){}
                        try{values.GetU64(ref Size,out item.Bytes);}catch(COMException){}
                        if(string.IsNullOrEmpty(item.File)&&string.IsNullOrEmpty(item.Title))throw new IOException("有文件无法确定名称，已停止检查。");
                        results.Add(item);
                    }finally{Release(values);}
                }
            }finally{Release(ids);}
            return results;
        }
        internal IEnumerable<Tuple<string,byte[]>> AppStores(){
            foreach(var storage in Items("DEVICE")){
                List<Item> roots;
                try{roots=Items(storage.Id);}catch(COMException){continue;}
                var garmin=roots.SingleOrDefault(i=>i.Match("GARMIN"));
                if(garmin==null)continue;
                var children=Items(garmin.Id);
                var apps=children.SingleOrDefault(i=>i.Match("APPS"));var xml=children.SingleOrDefault(i=>i.Match("GarminDevice.xml"));
                if(apps!=null&&xml!=null)yield return Tuple.Create(apps.Id,Read(xml.Id,4000000));
            }
        }
        internal byte[] Read(string id,int limit){
            IStream stream;uint buf=0;resources.GetStream(id,ref Resource,0,ref buf,out stream);
            IntPtr count=Marshal.AllocCoTaskMem(4);
            try{
                var bytes=new byte[Math.Min(65536,buf==0?16384:(int)Math.Min(buf,65536U))];
                using(var result=new MemoryStream()){
                    while(true){
                        Marshal.WriteInt32(count,0);stream.Read(bytes,bytes.Length,count);
                        int got=Marshal.ReadInt32(count);if(got==0)break;
                        if(got<0||got>bytes.Length||result.Length+got>limit)throw new IOException("设备返回的文件大小不合预期。");
                        result.Write(bytes,0,got);
                        if(got<bytes.Length)break;
                    }
                    return result.ToArray();
                }
            }finally{Marshal.FreeCoTaskMem(count);Release(stream);}
        }
        internal void AddNew(string folder,string filename,byte[] data){
            if(!writable||!Regex.IsMatch(filename,@"\AKY[A-F0-9]{6}\.PRG\z")||data.Length<200||data.Length>8000000)throw new IOException("无法确认传输内容。");
            if(Items(folder).Any(i=>i.Match(filename)||i.Match(Path.GetFileNameWithoutExtension(filename))))throw new IOException("手表上已有同名文件，未覆盖。");
            var values=Values();IStream stream=null;
            var count=Marshal.AllocCoTaskMem(4);
            try{
                values.SetString(ref Parent,folder);
                values.SetString(ref Name,filename);
                values.SetString(ref Original,filename);
                values.SetU64(ref Size,(ulong)data.Length);
                values.SetGuid(ref Kind,ref Generic);values.SetGuid(ref Format,ref Unspecified);
                uint optimal=0;
                content.CreateObjectWithPropertiesAndData(values,out stream,ref optimal,IntPtr.Zero);
                int size=optimal==0?16384:(int)Math.Min(optimal,65536U);
                var chunk=new byte[size];
                for(int i=0;i<data.Length;i+=size){
                    int amount=Math.Min(size,data.Length-i);
                    Buffer.BlockCopy(data,i,chunk,0,amount);Marshal.WriteInt32(count,0);
                    stream.Write(chunk,amount,count);
                    if(Marshal.ReadInt32(count)!=amount)throw new IOException("传输中断。");
                }
                stream.Commit(0);
            }catch(Exception ex){
                if(stream!=null)try{stream.Revert();}catch{}
                throw new IOException("未确认写入 "+filename+"。请先检查手表目录，暂勿重试。Windows 0x"+ex.HResult.ToString("X8"),ex);
            }finally{Marshal.FreeCoTaskMem(count);Release(stream);Release(values);}
            // Some MTP implementations publish metadata first and briefly reject stream reads.
            // Retry enumeration and readback only. Never retry the create or the write.
            if(VerifyReadback(()=>{
                var hits=Items(folder).Where(x=>x.Match(filename)).Take(2).ToArray();
                return hits.Length==1?Read(hits[0].Id,data.Length):null;
            },data,Thread.Sleep))return;
            throw new IOException("手表未能回读校验 "+filename+"。请先检查 GARMIN/APPS，暂勿重试。");
        }
        internal static bool VerifyReadback(Func<byte[]> read,byte[] expected,Action<int> delay){
            for(int i=0;i<12;i++){
                delay(i<4?200:500);
                try{var bytes=read();if(bytes!=null&&bytes.SequenceEqual(expected))return true;}
                catch(Exception e)when(e is COMException||e is IOException){}
            }
            return false;
        }
    }
}

