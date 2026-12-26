'use strict';
// Inline local desktop resources to make a self-contained, network-free preview.
// node docs/trial.cjs [output.html]
const path=require('node:path'),fs=require('node:fs');
const web=path.join(__dirname,'../web');
const read=(...args)=>fs.readFileSync(path.join(...args),'utf8');
const b64=(...args)=>fs.readFileSync(path.join(...args)).toString('base64');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function parts(){
  const css=read(web,'style.css').split(':root')[0].replace(/url\("fonts\/([^"]+)"\)/g,(_,f)=>'url("data:font/ttf;base64,'+b64(web,'fonts',f)+'")')+read(__dirname,'trial.css');
  const licenses=fs.readdirSync(path.join(web,'fonts')).filter(f=>f.endsWith('.txt')).sort().map(f=>read(web,'fonts',f)).join('\n\n');
  const assets=Object.fromEntries(['crane','wave','eclipse','tiger'].map(k=>[k,'data:image/png;base64,'+b64(web,'illustrations',k+'.png')]));
  const source=['devices','model','art','motion','render','panels','studio-faces','composition','studio-art','panel-art'].map(f=>read(web,f+'.js')).join('\n');
  if(!source.includes("'illustrations/'+key+'.png'"))throw Error('Check new art path');
  const embedded=source.replace("'illustrations/'+key+'.png'",()=>JSON.stringify(assets)+'[key]')+'\n'+read(__dirname,'trial.js');
  if(/<\/script/i.test(embedded))throw Error('Script delimiter in source');
  return {
    css,
    body:read(__dirname,'trial-section.html'),
    licenses:'<details class="tryLicense"><summary>试排所用字体及开放字体许可</summary><pre style="font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere;max-height:260px;overflow:auto">'+escape(licenses)+'</pre></details>',
    js:'<script>\n'+embedded+'\n</script>'
  };
}
function standalone(){
  const v=parts();
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; font-src data:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">'+
    '<title>刻野 · 表盘试排</title><style>*{box-sizing:border-box}html{background:#f5f5ef;color:#1a2b20;font:16px/1.7 "Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif}body{width:min(1130px,93%);margin:0 auto;padding:clamp(15px,4vh,46px) 0}h2,p{margin:0}.eyebrow{color:#ae4719;font-size:14px;font-weight:bold;letter-spacing:2px}h2{font-size:clamp(24px,3vw,36px);margin:6px 0 21px}summary{cursor:pointer}details{color:#59665d;font-size:13px;margin-top:20px;padding-top:16px;border-top:1px solid #d7ded7}button:focus-visible,input:focus-visible{outline:3px solid #cb7636;outline-offset:3px}'+
    v.css+'</style></head><body><main>'+v.body+v.licenses+'</main>'+v.js+'</body></html>';
}
module.exports={parts,standalone};
if(require.main===module){
  const output=path.resolve(process.argv[2]||path.join(__dirname,'../out/刻野-先试排.html'));
  fs.mkdirSync(path.dirname(output),{recursive:true});
  fs.writeFileSync(output,standalone(),'utf8');
  console.log('Offline preview',fs.statSync(output).size,'bytes');
}
