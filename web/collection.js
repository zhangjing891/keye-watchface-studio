'use strict';
(function(K){
  const {$,icon:I,btn:B,esc:E,modal,close,toast}=K;
  // Keep the small catalogue separate. Listing the shelf never decodes full photos or history.
  let database;
  function db(){
    if(!database)database=new Promise((yes,no)=>{
      const req=indexedDB.open('keye-portfolio',1);
      req.onupgradeneeded=()=>{for(const name of ['index','design','recovery'])req.result.createObjectStore(name);};
      req.onerror=()=>no(req.error);
      req.onsuccess=()=>{
        const con=req.result;
        con.onversionchange=()=>{con.close();database=null;};
        yes(con);
      };
    }).catch(e=>{database=null;throw e;});
    return database;
  }
  async function tx(stores,write,body){
    const con=await db();
    return new Promise((resolve,reject)=>{
      const tr=con.transaction(stores,write?'readwrite':'readonly');
      let result,failure;
      const save=data=>{result=data;};
      const abort=e=>{failure=e;tr.abort();};
      tr.oncomplete=()=>resolve(result);
      tr.onabort=()=>reject(failure||tr.error||Error('未能完成本机存储操作'));
      try{body(name=>tr.objectStore(name),save,abort);}catch(e){abort(e);}
    });
  }
  const read=(name,id)=>tx([name],false,(store,save)=>{
    const r=id===undefined?store(name).getAll():store(name).get(id);
    r.onsuccess=()=>save(r.result);
  });
  const putDraft=p=>tx(['recovery'],true,store=>store('recovery').put(p,'large-draft'));
  const readDraft=()=>read('recovery','large-draft');
  const removeDraft=()=>tx(['recovery'],true,store=>store('recovery').delete('large-draft'));
  const date=t=>new Date(t).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
  const title=s=>s.trim().slice(0,32);
  function describe(p,thumb){
    const f=p.faces[p.active];
    return {id:p.id,title:p.title,device:p.device,thumb,active:p.active,style:K.faceName(f),
      motion:K.motionName(f),names:p.faces.map(a=>K.faceName(a)).join(' '),created:Date.now(),modified:Date.now(),star:false,history:[]};
  }
  async function put(p,thumb){
    const meta=describe(p,thumb);
    await tx(['index','design'],true,(store,save,abort)=>{
      const index=store('index'),design=store('design'),request=index.get(p.id);
      request.onsuccess=()=>{
        try{
          const old=request.result;
          if(old){
            meta.star=old.star;meta.created=old.created;
            meta.history=[{key:old.key,modified:old.modified,title:old.title,device:old.device},...old.history];
            if(meta.history.length>5)design.delete(meta.history.pop().key);
          }
          meta.key=K.uuid();
          design.add(p,meta.key);index.put(meta,p.id);
        }catch(e){abort(e);}
      };
    });
    return meta;
  }
  async function modify(id,fn){
    await tx(['index','design'],true,(store,save,abort)=>{
      const index=store('index'),design=store('design'),r=index.get(id);
      r.onsuccess=()=>{
        if(!r.result){abort(Error('作品已被移除，请刷新作品库'));return;}
        try{fn(r.result,index,design);}catch(e){abort(e);}
      };
    });
  }
  const favorite=id=>modify(id,(m,index)=>{m.star=!m.star;index.put(m,id);});
  const erase=id=>modify(id,(m,index,design)=>{
    index.delete(id);design.delete(m.key);for(const h of m.history)design.delete(h.key);
  });
  const rename=(id,name)=>modify(id,(m,index,design)=>{
    m.title=name;index.put(m,id);
    const request=design.get(m.key);
    request.onsuccess=()=>{const p=request.result;p.title=name;design.put(p,m.key);};
  });
  function portfolio({current,image,openProject,saveFile}){
    let query='',stars=false,sort='recent',items=[],lock=false,token=0;
    function draw(){
      const box=$('workGrid');if(!box)return;
      const key=query.trim().toLocaleLowerCase();
      const filtered=items.filter(m=>(!stars||m.star)&&
        [m.title,m.device,K.device(m.device).name,m.names,m.motion].join(' ').toLocaleLowerCase().includes(key))
        .sort((a,b)=>sort==='title'?a.title.localeCompare(b.title,'zh-CN'):b.modified-a.modified);
      $('workCount').textContent=filtered.length+' / '+items.length+' 件';
      box.innerHTML=filtered.map(m=>{
        const v=E(m.id),currentWork=current().id===m.id;
        return '<article class="workCard'+(currentWork?' current':'')+'">'+
          B('shelfOpen','<img alt="" loading="lazy" src="'+E(m.thumb)+'"><span>'+E(m.style)+' · '+('AB'[m.active])+'</span>','workThumb',v,'title="打开这件作品"')+
          B('shelfStar',I('star'),'workStar'+(m.star?' filled':''),v,'title="'+(m.star?'取消收藏':'收藏作品')+'" aria-pressed="'+m.star+'"')+
          '<div class="workInfo"><b title="'+E(m.title)+'">'+E(m.title)+'</b><small>'+E(K.device(m.device).name)+' · '+date(m.modified)+'</small></div>'+
          '<div class="workActions">'+B('shelfOpen','打开','subtle',v)+B('shelfHistory','版本 '+(m.history.length+1),'subtle',v)+B('shelfMore','管理','subtle',v)+'</div></article>';
      }).join('')||'<div class="workEmpty">'+I(items.length?'albums':'save')+'<b>'+(items.length?'没有找到匹配的作品':'收下你的第一件作品')+'</b><p>'+
        (items.length?'换个关键词，或切回全部作品。':'点「保存当前设计」一起收录 A、B 方案。以后还能回到之前的版本。')+'</p></div>';
      $('starFilter').setAttribute('aria-pressed',stars);
    }
    async function show(){
      const n=++token;
      modal('我的作品库','<div class="shelfToolbar"><input id="workQuery" type="search" placeholder="搜索作品、机型或画风" aria-label="搜索作品" maxlength="60" value="'+E(query)+'">'+
        B('shelfFilter',I('star')+'收藏','outline','','id="starFilter"')+
        '<select id="workSort" aria-label="排序"><option value="recent">最近保存</option><option value="title">按名称</option></select><small id="workCount"></small></div>'+
        '<div id="workGrid"><p>正在打开本机作品…</p></div>',
        '<span class="workNote">只存本机，含参考图。请另存 .keye 备份。</span><span class="spacer"></span>'+
        B('shelfRescue','切换前的草稿','subtle','','id="shelfRescue" hidden')+
        B('shelfCopy','另存副本','outline')+B('shelfSave',I('save')+'保存当前设计','primary'),900);
      const [rows,rescue]=await Promise.all([read('index'),read('recovery','previous')]);
      if(n!==token||!$('workGrid')||!$('dialog').open)return;
      items=rows;$('shelfRescue').hidden=!rescue;
      $('workQuery').oninput=e=>{query=e.target.value;draw();};
      $('workSort').value=sort;$('workSort').onchange=e=>{sort=e.target.value;draw();};
      draw();
    }
    const back=()=>B('shelf','返回作品库','plain');
    function askName(a,id,initial,caption){
      modal(caption,'<input id="workName" maxlength="32" aria-label="作品名称" value="'+E(initial)+'">'+
        '<p>'+(a==='shelfRenameOK'?'修改作品库中的名称。':'会保存两款方案、参考图和耗电记录。每件作品最多保留最近 5 个历史版本。')+'</p>',
        back()+B(a,'确定','primary',id));
      $('workName').select();
      $('workName').onkeydown=e=>{if(!e.isComposing&&e.key==='Enter')document.querySelector('[data-a="'+a+'"]').click();};
    }
    async function switchTo(record){
      if(!record)throw Error('找不到这个版本，请重新打开作品库');
      const next=K.fromFile(record),before=K.fromFile(current());
      if(JSON.stringify(next)!==JSON.stringify(before)){
        await tx(['recovery'],true,store=>store('recovery').put(before,'previous'));
        await openProject(next);
      }
      close();toast('已打开「'+next.title+'」 · Ctrl+Z 可回到切换前的设计');
    }
    async function action(a,v){
      if(lock)return;lock=true;
      try{
        const m=items.find(row=>row.id===v);
        if(a==='shelf'){await show();return;}
        if(a==='shelfFilter'){stars=!stars;draw();return;}
        if(a==='shelfStar'){await favorite(v);m.star=!m.star;draw();return;}
        if(a==='shelfSave'||a==='shelfCopy'){
          const p=current(),copy=a==='shelfCopy';
          const existing=await read('index',p.id);
          askName('shelfConfirm',copy?'fork':'save',copy?p.title.slice(0,27)+' · 副本':p.title,copy?'另存为新作品':existing?'保存为新版本':'保存到作品库');return;
        }
        if(a==='shelfConfirm'){
          const name=title($('workName').value);if(!name)throw Error('请填写作品名称');
          const p=K.fromFile(current());p.title=name;
          if(v==='fork')p.id=K.uuid();
          const canvas=K.surface(280);
          K.paint(canvas,p.faces[p.active],{d:K.device(p.device),ref:image(),w:280});
          await put(p,canvas.toDataURL('image/png'));
          if(p.id!==current().id||p.title!==current().title)await openProject(p);
          query='';stars=false;sort='recent';close();toast('已存入本机作品库 · '+name);return;
        }
        if(a==='shelfOpen'){await switchTo(await read('design',m.key));return;}
        if(a==='shelfRescue'){await switchTo(await read('recovery','previous'));return;}
        if(a==='shelfHistory'){
          modal('版本记录 · '+m.title,'<p>打开旧版本后可继续编辑。再次保存才会添加新版本。</p>'+
            [m,...m.history].map((h,i)=>K.list('shelfVersion',(i?'历史版本 '+i:'最新版本')+' · '+h.title,date(h.modified)+' · '+K.device(h.device).name,'clock',h.key)).join(''),back(),540);return;
        }
        if(a==='shelfVersion'){await switchTo(await read('design',v));return;}
        if(a==='shelfMore'){
          modal(m.title,K.list('shelfRename','重命名','修改库中的作品名称','edit',v)+
            K.list('shelfExport','导出 .keye','保存最新入库版本及两个方案','download',v)+
            K.list('shelfDelete','删除作品','将同时删除这件作品的历史版本','close',v),back());return;
        }
        if(a==='shelfRename'){askName('shelfRenameOK',v,m.title,'重命名作品');return;}
        if(a==='shelfRenameOK'){
          const name=title($('workName').value);if(!name)throw Error('请填写作品名称');
          await rename(v,name);if(current().id===v)await openProject({...current(),title:name});
          query='';await show();return;
        }
        if(a==='shelfExport'){const p=K.fromFile(await read('design',m.key));await saveFile('keye',JSON.stringify(p,null,2),p.title);return;}
        if(a==='shelfDelete'){
          modal('确认删除「'+m.title+'」？','<p>这件作品及其 '+m.history.length+' 个历史版本会从本机作品库永久删除。当前编辑草稿和已导出的文件不受影响。</p>',back()+B('shelfErase','确认删除','orange',v));return;
        }
        if(a==='shelfErase'){await erase(v);await show();}
      }catch(e){
        if(e instanceof DOMException)throw Error('本机作品库暂不可写，请检查磁盘空间。可先用 Ctrl+S 另存 .keye 文件。');
        throw e;
      }finally{lock=false;}
    }
    return {action};
  }
  Object.assign(K,{portfolio,putDraft,readDraft,removeDraft});
})(window.K);
