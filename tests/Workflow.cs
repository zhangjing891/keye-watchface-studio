#if TEST
using System;
using System.IO;
using System.Threading.Tasks;
namespace Keye {
    internal static partial class Tests {
        static async Task Extended(){
            await Step("localStorage.clear();await K.app.restore(K.project(),false);");
            await Script("K.$('toast').hidden=true");
            await Png("share","K.app.png('share')");
            await Png("screen","K.app.png('real')");
            Check(await Script("K.app.png('share').length>100000")=="true","portrait share card exported");
            Check(await Script("K.devices.length===50&&new Set(K.devices.map(x=>x.id)).size===50")=="true","50 unique watch model entries");
            Check(await Script("(()=>{const o=K.face('summit',720);let g=K.generate(o,'极简，白色大字，只显示时间');return g.theme==='pure'&&g.size===112&&!g.date&&g.bar==='none'&&g.data.every(a=>a==='none')})()")=="true","local time-only prompt");
            Check(await Script("(()=>{let o=K.face('summit',720),g=K.generate(o,'隐藏心率，改成蓝色',{parts:['data']});return g.data[1]==='none'&&g.accent===o.accent&&g.seed===720})()")=="true","negative prompt and isolation");
            Check(await Script("(()=>{let o=K.face('summit',1),g=K.generate(o,'中文星期，只显示电量和步数，隐藏进度条');return g.dateStyle==='zh'&&g.data.join()==='battery,steps,none'&&g.bar==='none'})()")=="true","Chinese dates and metric order");
            Check(await Script("K.measurement({start:20,end:25,hours:1})===null&&K.measurement({start:120,end:60,hours:12})===null&&K.dailyUse({start:90,end:82,hours:48})==='4.0'")=="true","measured daily use formula and input bounds");
            Check(await Script("(()=>{const o=K.face('summit',720);o.label='前一款';const g=K.generate(o,'只显示时间');return g.label===''&&!g.date&&K.geom(g,260).y===130})()")=="true","a clock-only request removes the old signature and centers the time");
            Check(await Script("K.generate(K.face('summit',720),'不要步数和心率',{parts:['data']}).data.join()==='none,none,battery'")=="true","compound negative metric request");
            await Click("power","0");await Shot("power");
            await Script("(()=>{for(const [k,v] of Object.entries({start:90,end:82,hours:48})){const e=K.$('usage-'+k);e.value=v;e.dispatchEvent(new Event('input'))}})()");
            await Click("logUsage","0");Check(await Script("K.app.project.measurements[0].end===82&&K.$('cards').innerText.includes('4.0%')")=="true","show recorded total watch use on selected card");
            await Click("swatch","#ffca4c");
            Check(await Script("!K.app.project.measurements[0]")=="true","measurement invalidated after design edit");
            await Click("undo");Check(await Script("K.app.project.measurements[0].start===90")=="true","measurement restored with undo");
            await Click("redo");Check(await Script("K.app.project.faces[0].accent==='#ffca4c'")=="true","redo");
            await Click("undo");await Click("undo");
            await Click("tab","data");await Field("dateStyle","zh");await Field("data0","battery");
            Check(await Script("K.app.project.faces[0].data.join()==='battery,hr,steps'")=="true","moving a metric swaps its old position");
            await Step("const e=document.querySelector('[data-range=dataSize]');e.value='120';for(const n of ['input','change'])e.dispatchEvent(new Event(n,{bubbles:true}));");
            await Script("K.$('toast').hidden=true");await Shot("chinese");
            await Png("chinese-screen","K.app.png('real')");
            await Step("const e=K.$('signature');e.value='向山而行';e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('focusout',{bubbles:true}));");
            Check(await Script("K.app.project.faces[0].label==='向山而行'&&!K.build(K.app.project,null,false).files['source/Keye.mc'].includes('dc.fillRectangle')")=="true","Chinese signature replaces bar in device code");
            await Step("window.testDesign=K.app.project;await K.app.restore(K.project(),false);await K.app.loadDesign(new File([JSON.stringify(testDesign)],'roundtrip.keye'));");
            Check(await Script("JSON.stringify(testDesign)===JSON.stringify(K.app.project)")=="true","editable project reload preserved both variants and settings");
            await Step("await K.app.restore(K.project(),false);");
            await Click("tab","style");
            await Script("K.$('prompt').value='松林薄雾，浅绿色，中文星期，只显示心率和电量'");
            await Click("generate");await Script("K.$('toast').hidden=true");
            Check(await Script("K.app.project.faces.every(f=>f.theme==='forest'&&f.dateStyle==='zh'&&f.data.join()==='hr,battery,none')")=="true","two local variations from prompt");
            await Click("compare");await Shot("prompt");await Click("compare");
            await Step("await K.app.restore(K.project(),false);K.$('prompt').value='';window.testPhoto=async t=>{let c=K.surface(960,540),ctx=c.getContext('2d');ctx.scale(1.6,1.6);K.drawArt(ctx,K.face(t,452));let blob=await new Promise(r=>c.toBlob(r,'image/png'));await K.app.readRef(new File([blob],t+'.png',{type:'image/png'}))};await testPhoto('ocean');");
            await Script("document.activeElement.blur()");await Shot("reference");await Click("photo");await Shot("photo");
            await Step("const p=K.app.project;window.beforeShot=p;await K.app.restore({...p,faces:[{...p.faces[0],zoom:139,photoY:100,photoX:52,shade:20},p.faces[1]]},false);");
            await Png("poster-photo","K.app.png('share')");
            await Step("await K.app.restore(window.beforeShot,false)");
            Check(await Script("K.app.project.ref.startsWith('data:image/jpeg;base64,')&&K.app.project.faces[0].photo")=="true","image import, resize and removal of original metadata");
            await Step("const e=document.querySelector('[data-range=zoom]');e.value='145';for(const n of ['input','change'])e.dispatchEvent(new Event(n,{bubbles:true}));const c=K.$('large'),r=c.getBoundingClientRect();for(const [type,px] of [['pointerdown',.5],['pointermove',.65],['pointerup',.65]])c.dispatchEvent(new PointerEvent(type,{clientX:r.x+r.width*px,clientY:r.y+r.height*.5,bubbles:true,pointerId:1}));");
            Check(await Script("K.app.project.faces[0].zoom===145&&K.app.project.faces[0].photoX<50")=="true","photo drag moves crop");
            await Script("window.firstPhoto=K.app.png('real')");await Click("choose","1");
            await Step("await testPhoto('forest');");await Click("palette");
            Check(await Script("K.app.project.faces[1].accent!=='#65cfff'")=="true","extract and apply local reference palette");
            await Click("reference");await Click("photo");await Click("choose","0");
            Check(await Script("firstPhoto===K.app.png('real')&&K.app.project.photos[0]!==''&&K.app.project.faces[1].photo")=="true","different images remain independent on A and B");
            await Step("window.twoPhotos=K.app.project;await K.app.restore(K.project(),false);await K.app.loadDesign(new File([JSON.stringify(twoPhotos)],'multiple.keye'));");
            Check(await Script("firstPhoto===K.app.png('real')&&K.app.project.faces[1].photo")=="true","saved photo design reload is pixel-identical");
            await BuildVariant("photo-f7","p.ref=K.photoFor(K.app.project);Object.assign(f,{photo:true,zoom:140,photoX:22,shade:44,dateStyle:'zh',font:'mono',label:'向山而行',dataSize:115});");
            await AiTests();
            await Step("await K.app.restore(K.project(),false);K.$('prompt').value='';K.$('toast').hidden=true;");
            await BuildVariant("tiny-mip","p.device='fr255s';Object.assign(f,{font:'raj',size:112,layout:'split',theme:'pace',dateStyle:'zh',dual:true,dataSize:125,data:['active','floors','km'],bar:'battery'});");
            await BuildVariant("older-f6","p.device='fenix6';Object.assign(f,{font:'bebas',theme:'forest',dateStyle:'md',data:['steps','kcal','goal'],bar:'steps'});");
            await BuildVariant("oled-fr965","p.device='fr965';Object.assign(f,K.face('ocean',128),{dateStyle:'zh',data:['km','active','hr'],bar:'battery',size:108,dataSize:120});");
            await BuildVariant("minimal-f7","Object.assign(f,K.face('pure',128),{hour12:true,date:false,data:['none','none','none'],bar:'none'});");
            await BuildVariant("steps-f7","Object.assign(f,K.face('orbit',128),{dateStyle:'dm',data:['none','none','none'],bar:'steps',dual:true});");
            await BuildVariant("daily-f7","Object.assign(f,{dateStyle:'zh',dataSize:120});");
            await BuildVariant("sport-f7","Object.assign(f,K.face('pace',128),{data:['km','kcal','goal'],size:112,bar:'battery',hour12:true});");
            await Geometry();
            await Script("localStorage.clear()");Console.WriteLine("Extended workflow suite completed.");
        }
        static async Task Geometry(){
            var result=await Script(@"(()=>{
              let count=0,issues=[];
              const widths=[...new Set(K.devices.map(d=>d.size))];
              for(const w of widths)for(const [font] of K.fonts)for(const [layout] of K.layouts)for(const size of [75,100,112])for(const shift of [-6,0,6])for(const ds of [90,125])for(const n of [0,1,2,3]){
                const f=K.face('summit',711);Object.assign(f,{font,layout,size,shift,dataSize:ds,data:['steps','hr','battery'].map((v,i)=>i<n?v:'none')});
                const g=K.geom(f,w);count++;
                const rects=g.digit.map(([x,y])=>[x,y,x+2*g.time.w,y+g.time.h,'time']);
                rects.push([g.cx-4.5*g.date.w,g.dy-g.date.h*.5,g.cx+4.5*g.date.w,g.dy+g.date.h*.5,'date']);
                for(const a of g.slots){
                  const half=g.data.w*(a.id==='steps'?2.5:2);
                  rects.push([a.x-half,a.y-g.data.h*.5,a.x+half,a.y+g.data.h*.5,'value']);
                  const cy=a.y-g.px(.068),r=g.iconH*.5;
                  rects.push([a.x-r,cy-r,a.x+r,cy+r,'icon']);
                }
                for(const [index,b] of rects.entries()){
                  let issue='';
                  for(const x of [b[0],b[2]])for(const y of [b[1],b[3]])if(Math.hypot(x-w/2,y-w/2)>w/2+.001)issue='clip';
                  for(const q of rects.slice(index+1)){
                    if(Math.min(b[2],q[2])-Math.max(b[0],q[0])>0.5&&Math.min(b[3],q[3])-Math.max(b[1],q[1])>0.5)issue='overlap '+q[4];
                  }
                  if(issue&&issues.length<4)issues.push([issue,w,layout,size,shift,ds,n,b]);
                }
              }
              return {count,issues};
            })()");
            Console.WriteLine("Geometry "+result);Check(result.Contains("\"issues\":[]"),"bounds and overlap checks across resolutions, font, scale, layout and metric counts");
            var plans=await Script(@"(()=>{
              for(let m=0;m<9;m++)for(let n=0;n<9;n++)for(let k=0;k<9;k++){
                const f=K.face('summit',720);f.data=[m,n,k].map(i=>Object.keys(K.metrics)[i]);
                const s=K.source(f,K.devices[0]);
                if(s.includes('undefined')||s.includes('NaN')||s.includes('getHeartRateHistory')!==f.data.includes('hr'))return f.data;
              }return true;
            })()");
            Check(plans=="true","all 729 data combinations generate valid fields");
            await Png("render-matrix",@"(()=>{let c=K.surface(1500,1750),ctx=c.getContext('2d');ctx.fillStyle='#e9eae4';ctx.fillRect(0,0,1500,1750);
              K.fonts.forEach(([font],row)=>K.themes.forEach((t,col)=>{
                const f=K.face(t.id,128+col);Object.assign(f,{font,layout:K.layouts[(row+col)%3][0],size:[75,100,112][row%3],dateStyle:row%2?'en':'zh',dataSize:row%2?100:125,shift:row%3===1?-6:6});
                ctx.drawImage(K.paint(K.surface(230),f,{real:row%2===0,w:230}),col*250+10,row*250+10,230,230);
              }));return c.toDataURL()})()");
        }
    }
}
#endif

