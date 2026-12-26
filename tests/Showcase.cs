#if TEST
using System;
using System.IO;
using System.Threading.Tasks;
namespace Keye {
    internal static partial class Tests {
        static async Task CompareExportedArtwork(){
            await Step(@"window.matchesExport=async (f,d)=>{
              const w=d.size,g=K.geom(f,w);
              const current=K.paint(K.surface(w),f,{real:true,d}).getContext('2d').getImageData(0,0,w,w).data;
              const image=new Image();image.src=K.exportResources(f,d,null)['Dial.png'];await image.decode();
              const dst=K.surface(w),ctx=dst.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
              const exported=ctx.getImageData(0,0,w,w).data;
              let checked=0,diff=0;
              const verify=(x,y)=>{const off=(y*w+x)*4;checked++;if(current[off]!==exported[off]||current[off+1]!==exported[off+1]||current[off+2]!==exported[off+2])diff++;};
              for(const m of g.slots){
                const halfX=Math.floor(w*(g.compact?.074:.086)),halfY=Math.floor(.02*w);
                for(let y=m.ly-halfY;y<=m.ly+halfY;y++)for(let x=m.x-halfX;x<=m.x+halfX;x++)verify(x,y);
              }
              if(!checked||diff)throw Error([f.panel,f.arrange,d.id,diff,checked].join(' '));
              return checked;
            };window.totalStatic=0;window.testDials=0;");
            foreach(string name in new[]{"fenix7pro","fr965","fr255s"}){
                foreach(string id in StudioIds){
                    await Step("for(const [form] of K.arrangements){const f=K.ordered(K.fitted('"+id+"',K.fill([],12)),form);totalStatic+=await matchesExport(f,K.device('"+name+"'));testDials++;}");
                }
                foreach(string id in StudioIds){
                    await Step("const base=K.fitted('"+id+"',K.fill([],12));for(const f of [K.mirrored(K.ordered(base,'sweep'),true),K.mirrored(K.ordered(base,'stars'),true),K.withOrbit(K.ordered(base,'orbit'),{start:17,ccw:true}),K.withOrbit(K.ordered(K.fitted(base.panel,base.fields.slice(0,6)),'orbit'),{start:90,step:34,ccw:true})]){totalStatic+=await matchesExport(f,K.device('"+name+"'));testDials++;}");
                }
                Console.WriteLine("Exported vs preview cumulative checks "+await Script("[testDials,totalStatic]"));
            }
            Check(await Script("testDials===216&&totalStatic>10000")=="true","all exported static reading titles match preview pixel for pixel on 216 faces");
        }
        static async Task Showcase(){
            await Step(@"localStorage.clear();await K.app.restore(K.project(),false);
              const base=K.fitted('eclipse',K.fill([],8));
              const free=K.ordered(base,'orbit');
              free.place=[[.283,.20],[.16,.39],[.143,.58],[.295,.8],[.717,.20],[.84,.39],[.857,.58],[.705,.8]];
              window.demoForms=[...K.arrangements.map(([key])=>K.ordered(base,key)),K.normalizeFace(free)];
              if(!demoForms[5].place?.every(Boolean))throw Error('Missing pins');
              window.demoCases=[0,1,2,3,4].flatMap(K.samplePair);
              window.contact=(faces,labels,cols,header,sub,real=false)=>{
                const w=real?260:cols===3?410:338, gap=cols===3?58:40,height=w+97;
                const c=K.surface((w+gap)*cols+gap,166+Math.ceil(faces.length/cols)*height),ctx=c.getContext('2d');
                const ink='#17231d',accent='#b74622';
                ctx.fillStyle='#f2f2eb';ctx.fillRect(0,0,c.width,c.height);
                const txt=(s,x,y,px,col=ink,align='left',bold=false)=>{
                  ctx.font=(bold?'700 ':'500 ')+px+'px Microsoft YaHei UI,Microsoft YaHei,sans-serif';
                  ctx.fillStyle=col;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(s,x,y);
                };
                ctx.fillStyle=accent;ctx.fillRect(gap,40,7,43);
                txt(header,gap+23,61,38,ink,'left',true);txt(sub,gap,114,21,'#54635c');
                txt('刻野   /   1.4.0',c.width-gap,64,23,ink,'right',true);
                ctx.fillStyle='#d8ddd4';ctx.fillRect(gap,143,c.width-gap*2,1);
                faces.forEach((f,i)=>{
                  const x=gap+i%cols*(w+gap),y=178+Math.floor(i/cols)*height;
                  ctx.save();ctx.shadowColor='#192b2625';ctx.shadowBlur=17;ctx.shadowOffsetY=10;
                  ctx.drawImage(K.paint(K.surface(w),f,{w,real}),x,y,w,w);ctx.restore();
                  txt(labels[i],x+w/2,y+w+40,cols===3?24:20,ink,'center',true);
                });return c.toDataURL();
              };");
            await Png("six-ways",@"contact(demoForms,['方阵','环绕','月弧','偏心','星簇','手动拖放 · 双侧弧线'],3,'星环旅人  /  同一组数据的六种摆法','8 项读数保持一致。前五款使用预设排布，最后一款由环绕手动调整。')");
            await Png("arc-ways",@"contact([
                ...K.samplePair(8),
                K.withOrbit(K.samplePair(8)[1],{start:225,step:36,ccw:false}),
                ...K.samplePair(9),
                K.withOrbit(K.ordered(K.samplePair(9)[0],'orbit'),{start:15,ccw:true,step:31})],
                ['十二点起 · 顺时针均分','三点起 · 逆时针 34°','七点半起 · 顺时针 36°','左侧时间 · 右侧读数','右侧时间 · 左侧读数','起点 15° · 逆时针 31°'],3,
                '让数据沿着表圈走','上排用同一组六项数据，下排用同一组十项数据。转动起点、调整间距，或把时间换到另一侧。')");
            await Png("ten-ways",@"contact(demoCases,demoCases.map((f,i)=>K.faceName(f)+'  ·  '+K.arrangeTitle(f.arrange)+'  /  '+f.fields.length+' 项'),5,'十款表盘  /  从三项到十二项','五组设计均可在「案例库」打开。画面使用演示时间和示例读数。')");
            await Png("ten-ways-mip",@"contact(demoCases,demoCases.map(f=>K.faceName(f)+'  ·  '+K.arrangeTitle(f.arrange)+'  /  '+f.fields.length+' 项'),5,'十款表盘  /  屏幕模拟','fēnix 7 Pro    260 × 260    MIP 64 色    ·    本机近似效果，使用演示数据。',true)");
            for(int n=0;n<6;n++)await Png("layout-"+n,"K.paint(K.surface(620),demoForms["+n+"],{w:620}).toDataURL()");
            var ids=new[]{"a986ee63fba14b658967a8919c8b0ba3","7a085b4129854a429c2facf91843bdb4","a924fbe03a2e4386bad890a187455812"};
            var titles=new[]{"星环·方阵和环绕","星环·月弧和偏心","星环·星簇和手动双弧"};
            for(int i=0;i<3;i++){
                await Step("const p=K.project();p.id='"+ids[i]+"';p.title='"+titles[i]+"';p.faces=demoForms.slice("+(2*i)+","+(2*i+2)+");await K.app.restore(p,false);");
                File.WriteAllText(Path.Combine(dir,"layout-"+i+".keye"),await Script("K.app.project"));
                await Step("const x=JSON.stringify(K.app.project),px=K.app.png('both');await K.app.restore(K.project(),false);await K.app.loadDesign(new File([x],'pair.keye'));if(K.app.png('both')!==px||JSON.stringify(K.app.project)!==x)throw Error('Comparison round trip');");
                Check(await Script("K.app.project.faces.every(f=>f.fields.join()===demoForms[0].fields.join()&&f.panel==='eclipse'&&!K.placementConflict(f))")=="true","reopened arrangement pair "+(i+1));
            }
            await Click("choose","1");await Click("arrange");await Field("moveWhich","2");await Shot("move-twin");
            await Click("close");
            await BuildVariant("art-twin","p.faces[0]=demoForms[5];");
            await Script("localStorage.clear()");
        }
    }
}
#endif
