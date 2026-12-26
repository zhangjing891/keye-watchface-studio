'use strict';
// Optional exhaustive geometry regression. Run with Node 18+ from this source tree.
global.window=global;
for(const file of ['devices','model','render','panels','studio-faces','composition','panel-mc','connectiq'])require('../web/'+file+'.js');
const assert=require('node:assert/strict');
const widths=[...new Set(K.devices.map(d=>d.size))];
const problems={},exhaustive=process.argv.includes('--all');
let count=0,boxesChecked=0,centers=0;
let label='';
function report(tag,notes){
  if(!problems[tag])problems[tag]={count:0,first:[label,notes]};
  problems[tag].count++;
}
function test(f,w){
  const g=K.geom(f,w),n=f.fields.length,seq=K.orbitState(f);
  count++;
  label=[w,n,f.orbit.start,seq.ccw,seq.step];
  assert.equal(n,g.slots.length);assert.equal(n,g.raw.length);
  const boxes=[];
  const box=(x,y,b,h,tag)=>{
    const x0=x-b/2,y0=y-h/2,x1=x+b/2,y1=y+h/2;
    boxesChecked++;
    const r=Math.hypot(Math.abs(x-w/2)+b/2,Math.abs(y-w/2)+h/2);
    if(r>w/2+.51)report('clip '+tag,r);
    if(f.rings&&r>.466*w&&Math.abs(y-w/2)+h/2<.88*(Math.abs(x-w/2)+b/2))report('rim '+tag,r/w);
    for(const q of boxes){
      const overlap=Math.min(x1-q[0],q[2]-x0,y1-q[1],q[3]-y0);
      if(overlap>.5)report('overlap '+tag+' '+q[4],[x,y,b,h,q,overlap]);
    }
    boxes.push([x0,y0,x1,y1,tag]);
  };
  box(g.cx,g.y,g.time.w*4+g.gap,g.time.h,'time');
  if(f.date)box(g.cx,g.dy,g.date.w*(f.dateStyle==='en'?9:8),g.date.h,'date');
  if(f.label)box(g.cx,g.barY,.314*w,.031*w,'label');
  const length=n<=5?.363:.372;
  for(const m of g.slots){
    const rad=(seq.start+(seq.ccw?-1:1)*m.i*seq.step)*Math.PI/180;
    if(Math.abs(m.x-w*(.5+length*Math.sin(rad)))>.501||Math.abs((m.ly+m.y)/2-w*(.5-length*Math.cos(rad)))>1.001||m.y<=m.ly)report('center',m);
    if(m.id!==f.fields[m.i]||m.x!==Math.round(g.raw[m.i].x*w)||m.y!==Math.round(g.raw[m.i].y*w))report('order',m);
    centers++;
    box(m.x,m.y,5*g.data.w,g.data.h,'reading');
    box(m.x,m.ly,g.px(.147),g.px(f.cn?.037:.043),'title');
  }
}
for(let n=1;n<=12;n++){
  const {min,max}=K.orbitState({},n);
  const f=Object.assign(K.ordered(K.fitted('polar',K.fill([],n)),'orbit'),{size:110,dataSize:110,label:'十个字测试最长的署名',date:true,rings:true});
  const choices=exhaustive?[...Array(Math.ceil(max)-min).keys()].map(i=>min+i).concat(0):[...new Set([0,min,Math.floor((min+max)/2)])];
  for(const step of choices)for(let start=0;start<360;start++)for(const ccw of [false,true]){
    f.orbit={start,ccw,step};f.shift=ccw?-2:2;f.cn=false;f.dateStyle='zh';
    for(const w of widths)test(f,w);
  }
  for(const {id} of K.studios)for(const w of widths)for(const start of [0,15,89,163,231,342])for(const ccw of [true,false])for(const dateStyle of ['zh','en','none']){
    test({...f,panel:id,orbit:{start,ccw,step:start%2?min:0},size:75,dataSize:90,cn:true,dateStyle,date:dateStyle!=='none',label:start===0?'':'署名',rings:start!==231},w);
  }
  console.log('checked through',n,'readings, cumulative',count,'layouts');
}
console.log(JSON.stringify({count,widths,centers,boxesChecked,problems}));
assert.deepEqual(problems,{});
