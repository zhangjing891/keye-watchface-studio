#if TEST
using System;
using System.IO;
using System.Threading.Tasks;
using System.Linq;
namespace Keye {
    internal static partial class Tests {
        static async Task DialInput(string kind,string pt){
            var json=await Script("(()=>{const r=K.$('large').getBoundingClientRect(),a="+pt+";return {type:'"+kind+"',x:r.x+a[0]*r.width,y:r.y+a[1]*r.height,button:'left',buttons:"+ (kind=="mouseReleased"?"0":"1")+",clickCount:1,pointerType:'mouse'};})()");
            await web.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent",json);
            await Task.Delay(50);
        }
        static async Task VerifyDirectPlacement(){
            await Step(@"const p=K.project();
              p.faces[0]=K.fitted('crane',['steps','hr','battery']);p.faces[0].photo=true;p.faces[0].zoom=153;
              p.ref=K.paint(K.surface(500),K.panelFace('wave')).toDataURL('image/jpeg',.91);
              await K.app.restore(p,false);K.$('toast').hidden=true;
              window.liveSlot=i=>K.centerOf(K.geom(K.app.project.faces[0],600).slots[i],600);
              window.trustedMoves=0;
              K.$('large').addEventListener('pointermove',e=>{if(e.isTrusted&&e.buttons)window.trustedMoves++});");
            await DialInput("mousePressed","liveSlot(0)");await DialInput("mouseMoved","[.24,.39]");
            await Shot("direct-drag");await DialInput("mouseReleased","[.24,.39]");
            Check(await Script("(()=>{const f=K.app.project.faces[0];return trustedMoves>0&&Math.abs(f.place?.[0]?.[0]-.24)<.005&&f.photoX===50&&f.photoY===50&&!K.$('dialog').open;})()")=="true","real browser gesture places a reading without moving the photo");
            await DialInput("mousePressed","liveSlot(0)");await DialInput("mouseMoved","[.49,.55]");await DialInput("mouseReleased","[.49,.55]");
            Check(await Script("Math.abs(K.app.project.faces[0].place[0][0]-.24)<.005&&!K.$('dialog').open")=="true","large preview protects clock on drop");
            await DialInput("mousePressed","liveSlot(0)");await DialInput("mouseMoved","liveSlot(2)");await DialInput("mouseReleased","liveSlot(2)");
            Check(await Script("K.app.project.faces[0].fields.join()==='battery,hr,steps'&&!K.$('dialog').open")=="true","dragging onto a second item swaps their order");
            await Click("undo");await Until("K.app.project.faces[0].fields[0]==='steps'");
            await DialInput("mousePressed","liveSlot(0)");await DialInput("mouseReleased","liveSlot(0)");
            Check(await Script("K.$('dialog').open&&K.$('modalTitle').textContent.includes('第 1 项')")=="true","short press still opens the correct indicator dialog");
            await Click("close");
            await DialInput("mousePressed","[.55,.2]");await DialInput("mouseMoved","[.44,.2]");await DialInput("mouseReleased","[.44,.2]");
            Check(await Script("Math.abs(K.app.project.faces[0].place[0][0]-.24)<.005&&K.app.project.faces[0].photoX>51&&!K.$('dialog').open")=="true","dragging outside a reading still pans the background");
            await Step("const p=K.project();p.faces[0]=Object.assign(K.fitted('crane',['steps','hr','battery']),{size:75,place:[[.42,.4],null,[.75,.33]]});await K.app.restore(p,false);");
            await Click("tab","font");
            Check(await Script("K.app.project.faces[0].place.filter(Boolean).length===2")=="true","two manual positions retained at the smaller time size");
            await Step("let el=document.querySelector('[data-range=size]');el.value='110';for(const event of ['input','change'])el.dispatchEvent(new Event(event,{bubbles:true}));");
            Check(await Script("JSON.stringify(K.app.project.faces[0].place)==='[null,null,[0.75,0.33]]'&&K.$('toast').textContent.includes('重叠')")=="true","font change releases only conflicting reading with explanation");
            await Click("undo");await Until("K.app.project.faces[0].place.filter(Boolean).length===2");
            await Click("tab","style");
        }
        static async Task Forms(bool onlyImages){
            await Step("localStorage.clear();await K.app.restore(K.project(),false);");
            await Step(@"window.flowGrid=(w,cols,data,real=false)=>{
              let c=K.surface((w+22)*cols,(w+22)*Math.ceil(data.length/cols)),ctx=c.getContext('2d');
              ctx.fillStyle='#e8ebe6';ctx.fillRect(0,0,c.width,c.height);
              data.forEach(([id,form,n],i)=>{
                const f=K.ordered(K.fitted(id,K.fill(K.panelFace(id).fields,n)),form);
                ctx.drawImage(K.paint(K.surface(w),f,{w,real}),11+i%cols*(w+22),11+Math.floor(i/cols)*(w+22));
              });return c.toDataURL();
            };window.flowFirst=K.studios.map(({id},i)=>[id,['bow','sweep','orbit','stars','sweep','orbit','bow','stars'][i],[7,6,12,5,10,5,12,9][i]]);");
            await Png("flow-preview","flowGrid(390,4,flowFirst)");
            await Png("flow-mip","flowGrid(260,4,flowFirst,true)");
            await Png("flow-full","flowGrid(260,4,K.arrangements.slice(1).flatMap(([key],i)=>[3,6,9,12].map(n=>[['crane','wave','tiger','eclipse'][i],key,n])),true)");
            await Png("flow-same","flowGrid(322,5,K.arrangements.map(([form])=>['eclipse',form,8]))");
            await Png("flow-six","flowGrid(322,5,K.arrangements.map(([form])=>['wave',form,6]))");
            await Step("const p=K.project();p.faces=K.samplePair(1);p.faces[0]=K.ordered(K.fitted('eclipse',K.fill([],8)),'orbit');await K.app.restore(p,false);K.$('toast').hidden=true;window.keepB=JSON.stringify(K.app.project.faces[1]);");
            await Click("tab","style");await Shot("move-home");await Click("arrange");await Shot("move-ui");
            Check(await Script("K.$('moveFace').width===840&&document.querySelectorAll('[data-form]').length===5&&K.$('moveWhich').children.length===8")=="true","placement editor has five previews and a selector for all readings");
            await Script("document.querySelector('[data-form=sweep]').click()");await Field("moveWhich","2");await Shot("move-offset");
            await Script("K.$('moveScreen').click()");
            Check(await Script("K.$('moveFace').width===260&&K.$('moveScreen').getAttribute('aria-pressed')==='true'")=="true","screen preview inside editor uses correct dimensions");
            await Resize(895,575);await Shot("move-small");
            Check(await Script("document.documentElement.scrollWidth<=innerWidth&&K.$('placement').scrollWidth<=K.$('placement').clientWidth+2&&K.$('moveUse').getBoundingClientRect().bottom<=innerHeight+1")=="true","placement editor fits small window");
            await Resize(1380,866);await Script("K.$('moveUse').click()");
            Check(await Script("K.app.project.faces[0].arrange==='sweep'&&JSON.stringify(K.app.project.faces[1])===keepB")=="true","changing A keeps B intact");
            await Click("undo");await Until("K.app.project.faces[0].arrange==='orbit'");
            await Click("tab","font");await Click("form","stars");
            await Script("K.$('toast').hidden=true");await Shot("move-font");
            Check(await Script("K.app.project.faces[0].arrange==='stars'&&K.app.project.faces[0].fields.length===8")=="true","quick placement switch from typography retains the data");
            await Click("arrange");await Script("document.querySelector('[data-form=bow]').click()");await Click("close");
            Check(await Script("K.app.project.faces[0].arrange==='stars'")=="true","cancel leaves the original unchanged");
            await Click("tab","style");await Click("planner");await Plan("arrange","bow");await Plan("side","1");await Plan("style","eclipse");await Plan("arrange","orbit");await Shot("move-planner");
            await Plan("sync","");await Plan("side","0");
            Check(await Script("document.querySelector('[data-plan=arrange].on').dataset.key==='orbit'")=="true","sync B composition to A");
            await Plan("arrange","bow");await Plan("pair","");
            Check(await Script("K.app.project.faces.map(f=>f.arrange).join()==='bow,orbit'&&K.app.project.faces.every(f=>f.panel==='eclipse'&&f.fields.length===8)")=="true","two arrangements on the same art and readings");
            await Script("K.$('toast').hidden=true");await Click("compare");await Shot("move-pair");await Click("compare");
            await Step(@"const p=K.project();p.faces[0]=K.ordered(K.fitted('crane',['steps','hr','battery']),'grid');await K.app.restore(p,false);K.$('toast').hidden=true;
              const g=K.geom(p.faces[0],840);
              window.mpos=i=>K.centerOf(g.slots[i],840);
              window.placementDrag=(src,target,end='pointerup')=>{
                const box=K.$('placeArea'),r=box.getBoundingClientRect();
                const emit=(type,[x,y])=>box.dispatchEvent(new PointerEvent(type,{clientX:r.left+x*r.width,clientY:r.top+y*r.height,button:0,buttons:type==='pointerup'?0:1,pointerId:5,bubbles:true,cancelable:true}));
                emit('pointerdown',src);emit('pointermove',target);emit(end,target);return K.$('moveStatus').textContent;
              };");
            await Click("arrange");
            Check(await Script("placementDrag(mpos(0),[.5,.56]).includes('时间重叠')&&K.$('moveBack').disabled")=="true","reject overlapping time");
            Check(await Script("placementDrag(mpos(0),[.96,.93]).includes('边缘')&&K.$('moveBack').disabled")=="true","reject points outside the circle");
            Check(await Script("placementDrag(mpos(0),[.22,.38],'pointercancel').length>0&&K.$('moveBack').disabled")=="true","interrupted drag rolls back");
            Check(await Script("placementDrag(mpos(0),mpos(1)).includes('步数')&&K.$('moveWhich').value==='1'&&K.$('moveWhich').children[0].innerText.includes('心率')")=="true","drag to swap and follow selection");
            await Script("K.$('moveBack').click()");
            Check(await Script("placementDrag(mpos(0),[.22,.38]).includes('已手动定位')&&!K.$('moveReset').disabled")=="true","place a reading at a free point above the clock");
            await Step("window.posBeforeArrow=parseFloat(K.$('pickRing').style.left);K.$('placeArea').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true,bubbles:true}));");
            Check(await Script("Math.abs(parseFloat(K.$('pickRing').style.left)-posBeforeArrow-500/260)<.18")=="true","Shift and arrow nudge by five device pixels");
            await Script("K.$('moveBack').click()");await Script("K.$('moveReset').click()");
            Check(await Script("K.$('moveReset').disabled&&K.$('moveStatus').textContent.includes('微调')")=="true","reset manual positions");
            await Script("K.$('moveBack').click()");
            await Script("document.querySelector('[data-form=stars]').click()");await Script("document.querySelector('[data-form=grid]').click()");
            Check(await Script("!K.$('moveReset').disabled")=="true","temporary switch retains manual position");
            await Shot("move-free");await Script("K.$('moveUse').click()");
            Check(await Script("Math.abs(K.app.project.faces[0].place[0][0]-.22)<.005&&Math.abs(K.app.project.faces[0].place[0][1]-.38)<.005")=="true","apply saves normalized coordinates");
            await Step("window.savedPlacement=JSON.stringify(K.app.project);window.savedPlacementPng=K.app.png('real');await K.app.restore(K.project(),false);await K.app.loadDesign(new File([savedPlacement],'free.keye'));");
            Check(await Script("JSON.stringify(K.app.project)===savedPlacement&&K.app.png('real')===savedPlacementPng")=="true","reopen manual face with pixel-identical MIP simulation");
            Check(await Script(@"(()=>{const p=K.app.project,f=p.faces[0],g=K.geom(f,260),src=K.build(p,null,false).files['source/Keye.mc'];return g.manual&&!g.blocked&&g.slots.every(m=>src.includes('dc.drawText('+m.x+', '+(m.y-Math.floor(g.data.h/2))+', _data,'))})()")=="true","export uses exact coordinates from the edited face");
            Check(await Script(@"(()=>{const old=K.app.project.faces[0],art=K.generate(old,'换成海浪版画',{parts:['art']}),next=K.generate(old,'星簇',{parts:['data']});return art.panel==='wave'&&art.arrange==='grid'&&JSON.stringify(art.place)===JSON.stringify(old.place)&&next.arrange==='stars'&&!next.place&&K.subset(old,next,['data']).arrange==='stars'&&!K.subset(old,next,['data']).place;})()")=="true","partial artwork retains coordinates and data-only redesign changes arrangement");
            Check(await Script(@"(()=>{const f=K.app.project.faces[0];return K.arrangements.every(([key,word])=>{const a=K.generate(f,word+'，9项数据，训练');return a.arrange===key&&a.fields.length===9&&!a.place;})})()")=="true","local prompt supports all five arrangements");
            Check(await Script(@"(()=>{let f=K.fitted('crane',K.fill([],5));delete f.arrange;const x=K.normalizeFace(f);return x.arrange==='grid'&&!x.place&&K.normalizeFace({...f,arrange:'unknown',place:[[1,0]]}).arrange==='grid';})()")=="true","old files and unknown values retain the legacy grid");
            await Click("planner");await Plan("count","0");await Plan("one","");
            Check(await Script("!K.app.project.faces[0].fields.length&&!K.app.project.faces[0].place&&!document.querySelector('#editor [data-a=arrange]')")=="true","time-only has no draggable targets or leftover coordinates");
            await VerifyDirectPlacement();
            if(onlyImages)return;
            var geo=await Script(@"(()=>{
 const errors=[],stats={},widths=[...new Set(K.devices.map(t=>t.size))];let count=0;
 const report=(key,f,w,n,extra)=>{key=f.arrange+"" ""+n+"" ""+key;stats[key]=(stats[key]||0)+1;if(!errors.some(q=>q[0]===key))errors.push([key,f.panel,n,w,f.size,f.shift,f.dataSize,f.date,f.label,extra]);};
 for(const [kind] of K.arrangements.slice(1))for(const v of K.studios)for(let n=0;n<=12;n++)for(const w of widths)
 for(const size of [75,100,110])for(const shift of [-2,2])for(const dataSize of [90,110])for(const dateType of ['zh','en','none'])for(const label of ['','向山而行']){
  const f=Object.assign(K.fitted(v.id,K.fill([],n)),{arrange:kind,size,shift,dataSize,label,date:dateType!=='none',dateStyle:dateType,rings:n>0});
  const g=K.geom(f,w);count++;
  const boxes=[];
  const box=(x,y,b,h,name)=>boxes.push([x-b/2,y-h/2,x+b/2,y+h/2,name]);
  if(g.slots.length!==n||g.raw.length!==n)report('count',f,w,n);
  box(g.cx,g.y,g.time.w*4+g.gap,g.time.h,'time');
  if(f.date)box(g.cx,g.dy,g.date.w*(dateType==='en'?9:8),g.date.h,'date');
  if(label)box(g.cx,g.barY,.314*w,.031*w,'footer');
  for(const [i,m] of g.slots.entries()){
    box(m.x,m.y,5*g.data.w,g.data.h,'reading');
    box(m.x,m.ly,(g.compact?.147:.173)*w,(g.compact?.037:.04)*w,'title');
  }
  for(const [i,a] of boxes.entries()){
    for(const x of [a[0],a[2]])for(const y of [a[1],a[3]]){
      const radius=Math.hypot(x-w/2,y-w/2);
      if(radius>w/2+.51)report('clip '+a[4],f,w,n,[x,y,radius]);
      if(f.rings&&radius>.466*w&&Math.abs(y-w*.5)<.88*Math.abs(x-w*.5))report('rim '+a[4],f,w,n,[x,y,radius]);
    }
    for(let j=i+1;j<boxes.length;j++){
      const b=boxes[j];
      const ov=Math.min(Math.min(a[2],b[2])-Math.max(a[0],b[0]),Math.min(a[3],b[3])-Math.max(a[1],b[1]));
      if(ov>.50)report('overlap '+a[4]+' '+b[4],f,w,n,[a,b,ov]);
    }
  }
 }
 return {count,errors};
})()");
            Console.WriteLine("Compositions "+geo);
            Check(geo.Contains("\"errors\":[]"),"all art styles and four new compositions, bounds and overlap");
            await Script("localStorage.clear()");
        }
    }
}
#endif
