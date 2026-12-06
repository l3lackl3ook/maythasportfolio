(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (tag, cls, value) => {
    const item = document.createElement(tag);
    if (cls) item.className = cls;
    if (value !== undefined) item.textContent = value;
    return item;
  };
  const text = value => Array.isArray(value) ? value.join(', ') : value === null || value === undefined ? '' : String(value);
  const array = value => Array.isArray(value) ? value : value ? [value] : [];
  const format = value => text(value).trim() || '—';
  const normalize = value => text(value).toLocaleLowerCase('th').trim();
  const tabs = {
    requirements: 'ข้อกำหนดระบบ',
    flow: 'ขั้นตอนการทำงาน',
    architecture: 'สถาปัตยกรรม',
    design: 'ออกแบบโค้ดและ AI',
    dictionary: 'พจนานุกรมข้อมูล'
  };
  let registry = [], current = null, stores = [], sequence = 0, search = '';
  const documents = new Map();

  function state() {
    const url = new URL(location.href);
    const id = url.searchParams.get('project') || url.searchParams.get('case') || registry[0]?.id;
    const view = url.searchParams.get('view') || url.hash.slice(1) || (url.searchParams.has('table') ? 'dictionary' : 'flow');
    return {id, view: Object.hasOwn(tabs, view) ? view : 'flow', store:url.searchParams.get('store'), table:url.searchParams.get('table')};
  }
  function route(id, view, store, table) {
    const url = new URL(location.href);
    url.hash=''; url.search='';
    url.searchParams.set('project',id); url.searchParams.set('view',view);
    if(store) url.searchParams.set('store',store);
    if(table) url.searchParams.set('table',table);
    return url.pathname+url.search;
  }
  function link(label, href, cls) {
    const a=el('a',cls,label);a.href=href;a.dataset.navigate='true';return a;
  }
  function dataURL(file) {
    const url = new URL(file,new URL('./',document.baseURI));
    const folder = new URL('data/',document.baseURI);
    if(url.origin!==folder.origin || !url.pathname.startsWith(folder.pathname) || !url.pathname.endsWith('.json')) throw Error('พาธข้อมูลไม่ถูกต้อง');
    return url;
  }
  async function json(url) {
    const response=await fetch(url,{credentials:'same-origin'});
    if(!response.ok) throw Error('เปิดไฟล์ข้อมูลไม่ได้ ('+response.status+')');
    return response.json();
  }
  function getDocument(id) {
    if(documents.has(id)) return documents.get(id);
    const entry=registry.find(row=>row.id===id);
    if(!entry) throw Error('ไม่พบโปรเจกต์ที่ระบุในรายการ');
    const promise=json(dataURL(entry.file)).then(doc=>{
      if(doc.id!==id) throw Error('รหัสโปรเจกต์ไม่ตรงกับรายการ');
      return doc;
    }).catch(error=>{documents.delete(id);throw error});
    documents.set(id,promise);return promise;
  }
  function ownerId(value) {
    if(typeof value==='string') return value;
    return value?.id || value?.project || value?.case || null;
  }
  function namedTables(items, names) {
    return names?.length ? items.filter(t=>names.includes(t.name)) : items;
  }
  async function resolveStores(doc, seen=new Set()) {
    if(seen.has(doc.id)) throw Error('ข้อมูลอ้างอิงฐานข้อมูลวนกลับมาที่โปรเจกต์เดิม');
    const ancestry=new Set(seen);ancestry.add(doc.id);
    const result=[];
    const local=array(doc.stores);
    const shared=ownerId(doc.sharedWith);
    for(const entry of local) {
      const id=ownerId(entry.sharedWith);
      let entryTables=array(entry.tables);
      if(array(entry.tableFiles).length) {
        const groups=await Promise.all(array(entry.tableFiles).map(async file=>{
          const url=dataURL(file);
          if(!url.pathname.startsWith(new URL('data/tables/',document.baseURI).pathname)) throw Error('พาธไฟล์ตารางไม่ถูกต้อง');
          const group=await json(url);
          if(!Array.isArray(group))throw Error('ไฟล์รายละเอียดตารางมีรูปแบบไม่ถูกต้อง');
          return group;
        }));
        entryTables=entryTables.concat(...groups);
      }
      if(id && !entryTables.length && registry.some(r=>r.id===id)) {
        const parent=await resolveStores(await getDocument(id),ancestry);
        for(const store of parent) {
          const subset=namedTables(array(store.tables),entry.tableNames || doc.tableNames);
          if(subset.length) result.push({...store,tables:subset,owner:id,note:entry.note || store.note});
        }
      } else {
        result.push({...entry,tables:namedTables(entryTables,entry.tableNames || doc.tableNames),owner:id || shared || entry.owner});
      }
    }
    if(!result.some(s=>s.tables.length) && shared && registry.some(r=>r.id===shared)) {
      const parent=await resolveStores(await getDocument(shared),ancestry);
      const fromParent=parent.map(store=>({...store,owner:shared,tables:namedTables(array(store.tables),doc.tableNames)})).filter(store=>store.tables.length);
      return [...result.filter(s=>s.source || s.note),...fromParent];
    }
    return result;
  }
  function top() {
    const count=stores.reduce((tot,store)=>tot+store.tables.length,0);
    const fields=stores.reduce((n,s)=>n+s.tables.reduce((m,t)=>m+array(t.fields).length,0),0);
    $('title').textContent=current.title;$('project').value=current.id;
    document.title=current.title+' · เอกสารระบบ';
    $('back').href='../../../index.html#'+encodeURIComponent(current.portfolioAnchor || current.id);
    $('stats').replaceChildren();
    for(const [label,n] of [['แหล่งจัดเก็บ',stores.length],['ตาราง / โครงสร้าง',count],['ฟิลด์',fields]]) {
      const item=el('div');item.append(el('dt','',label),el('dd','',n.toLocaleString('th-TH')));$('stats').append(item);
    }
  }
  function evidence() {
    const info=$('evidence');info.replaceChildren();
    const details=el('details');details.append(el('summary','','แหล่งข้อมูลและขอบเขต'));
    for(const store of stores) {
      details.append(el('h3','',store.name || store.engine || 'ฐานข้อมูล'));
      if(store.engine) details.append(el('p','','ระบบจัดเก็บ · '+text(store.engine)));
      if(store.source) details.append(el('p','','ที่มา · '+text(store.source)));
      if(store.note) details.append(el('p','',text(store.note)));
    }
    const sources=array(current.sources);
    if(sources.length){
      details.append(el('h3','','ซอร์สที่ใช้อ้างอิง'));
      const list=el('ul');
      for(const source of sources)list.append(el('li','',text(source)));
      details.append(list);
    }
    const limits=array(current.limits);
    if(limits.length){details.append(el('h3','','ขอบเขตข้อมูล'));const list=el('ul');for(const limit of limits)list.append(el('li','',text(limit)));details.append(list);}
    if(stores.length || limits.length || sources.length)info.append(details);
  }
  function drawRequirements(view, head) {
    const req = current.requirements;
    if (!req) {
      view.append(el('p', 'empty', 'กำลังรวบรวมเอกสารข้อกำหนดระบบของโปรเจกต์นี้'));
      return;
    }
    const funcList = array(req.functional);
    const nfrList = array(req.nonFunctional);
    const secList = array(req.securityAndConstraints);
    const total = funcList.length + nfrList.length + secList.length;
    if (total) head.append(el('span', 'count', total + ' ข้อกำหนด'));

    const wrap = el('div', 'spec-stack');
    if (req.objective || req.problem) {
      const summary = el('section', 'spec-card spec-lead');
      if (req.problem) {
        summary.append(el('h3', '', 'ปัญหาและโจทย์ทางธุรกิจ (Problem Statement)'));
        summary.append(el('p', '', req.problem));
      }
      if (req.objective) {
        summary.append(el('h3', '', 'เป้าหมายระบบ (System Objective)'));
        summary.append(el('p', '', req.objective));
      }
      if (array(req.users).length) {
        const pills = el('div', 'pill-row');
        for (const u of array(req.users)) pills.append(el('span', 'spec-pill', u));
        summary.append(el('h3', '', 'กลุ่มผู้ใช้งาน (Target Users)'));
        summary.append(pills);
      }
      wrap.append(summary);
    }

    if (funcList.length) {
      const sec = el('section', 'spec-card');
      sec.append(el('h3', '', 'ข้อกำหนดเชิงฟังก์ชันทุกโมดูล (Functional Requirements)'));
      const list = el('ol', 'spec-list');
      for (const item of funcList) {
        const li = el('li');
        if (typeof item === 'string') {
          li.textContent = item;
        } else {
          if (item.id || item.module) {
            const meta = el('div', 'spec-item-head');
            if (item.id) meta.append(el('code', 'req-id', item.id));
            if (item.module) meta.append(el('strong', '', item.module));
            li.append(meta);
          }
          if (item.detail) li.append(el('p', '', item.detail));
          if (item.acceptance) li.append(el('p', 'spec-accept', 'เกณฑ์ผ่าน: ' + item.acceptance));
        }
        list.append(li);
      }
      sec.append(list);
      wrap.append(sec);
    }

    const twoCol = el('div', 'spec-grid');
    if (nfrList.length) {
      const sec = el('section', 'spec-card');
      sec.append(el('h3', '', 'ข้อกำหนดเชิงคุณภาพและประสิทธิภาพ (Non-Functional & SLA)'));
      const ul = el('ul', 'spec-bullets');
      for (const n of nfrList) ul.append(el('li', '', text(n)));
      sec.append(ul);
      twoCol.append(sec);
    }
    if (secList.length) {
      const sec = el('section', 'spec-card');
      sec.append(el('h3', '', 'ความปลอดภัย ขอบเขต และ FinOps (Security & Constraints)'));
      const ul = el('ul', 'spec-bullets');
      for (const s of secList) ul.append(el('li', '', text(s)));
      sec.append(ul);
      twoCol.append(sec);
    }
    if (twoCol.childElementCount) wrap.append(twoCol);
    view.append(wrap);
  }
  function drawFunctionArchitecture(view) {
    const modules = array(current.functionArchitecture);
    if (!modules.length) return;
    const sec = el('section', 'spec-card arch-modules');
    sec.append(el('h3', '', 'สถาปัตยกรรมการทำงานแยกตามฟังก์ชัน (Per-Function Architecture)'));
    const grid = el('div', 'module-grid');
    for (const mod of modules) {
      const card = el('article', 'module-card');
      const topRow = el('div', 'module-head');
      topRow.append(el('h4', '', format(mod.name)));
      if (mod.layer) topRow.append(el('span', 'spec-pill', mod.layer));
      card.append(topRow);
      const dl = el('dl', 'module-meta');
      for (const [label, key] of [
        ['อินพุต / ตัวกระตุ้น', 'trigger'],
        ['ลำดับการทำงาน', 'pipeline'],
        ['API / โมเดลที่ใช้', 'apis'],
        ['การจัดเก็บข้อมูล', 'storage'],
        ['การรับมือข้อผิดพลาด', 'resilience']
      ]) {
        if (mod[key]) {
          dl.append(el('dt', '', label), el('dd', '', text(mod[key])));
        }
      }
      card.append(dl);
      grid.append(card);
    }
    sec.append(grid);
    view.append(sec);
  }
  function drawCodeDesign(view, head) {
    const design = current.codeDesign;
    if (!design) {
      view.append(el('p', 'empty', 'ยังไม่มีเอกสารออกแบบโค้ดสำหรับโปรเจกต์นี้'));
      return;
    }
    const sections = array(design.sections);
    if (sections.length) head.append(el('span', 'count', sections.length + ' รูปแบบการออกแบบ'));
    const wrap = el('div', 'spec-stack');
    if (design.summary || array(design.stack).length) {
      const intro = el('section', 'spec-card spec-lead');
      if (design.summary) {
        intro.append(el('h3', '', 'แนวคิดการออกแบบวิศวกรรมและ AI (Engineering & AI Design Overview)'));
        intro.append(el('p', '', design.summary));
      }
      if (array(design.stack).length) {
        const pills = el('div', 'pill-row');
        for (const tech of array(design.stack)) pills.append(el('span', 'spec-pill', tech));
        intro.append(pills);
      }
      wrap.append(intro);
    }
    for (const block of sections) {
      const card = el('section', 'spec-card code-card');
      const header = el('div', 'module-head');
      header.append(el('h3', '', format(block.title)));
      if (block.language) header.append(el('code', 'lang-badge', block.language));
      card.append(header);
      if (block.explanation) card.append(el('p', 'code-explain', block.explanation));
      if (array(block.steps).length) {
        const ol = el('ol', 'spec-bullets');
        for (const step of array(block.steps)) ol.append(el('li', '', text(step)));
        card.append(ol);
      }
      if (block.code) {
        const pre = el('pre', 'code-block');
        const code = el('code', '', block.code);
        pre.append(code);
        card.append(pre);
      }
      if (block.why) card.append(el('p', 'spec-accept', 'เหตุผลเชิงวิศวกรรม: ' + block.why));
      wrap.append(card);
    }
    view.append(wrap);
  }
  const searchableFields=['name','type','description','key','width'];
  function matchesField(field, term) {return searchableFields.some(key=>normalize(field[key]).includes(term));}
  function drawDictionary(view, requested) {
    const layout=el('div','dictionary'),finder=el('aside','finder'),card=el('article','table-card');
    const label=el('label','','ค้นหาตารางหรือฟิลด์');label.htmlFor='find-table';
    const input=el('input');input.type='search';input.id='find-table';input.value=search;input.placeholder='ชื่อตาราง ฟิลด์ หรือคำอธิบาย';
    const results=el('p','matches');results.setAttribute('aria-live','polite');
    const list=el('nav','table-list');list.setAttribute('aria-label','รายการตาราง');
    finder.append(label,input,results,list);layout.append(finder,card);view.append(layout);
    let active={store:requested.store,table:requested.table};
    function display() {
      const term=normalize(search);list.replaceChildren();card.replaceChildren();
      const options=[];
      for(const [storeIndex, store] of stores.entries()) {
        const inStore=[];
        for(const table of store.tables) {
          const tableMatch=!term || [table.name,table.description,store.name].some(value=>normalize(value).includes(term));
          const fields=tableMatch ? array(table.fields) : array(table.fields).filter(f=>matchesField(f,term));
          if(tableMatch || fields.length) inStore.push({store,storeIndex,table,fields});
        }
        if(inStore.length) {
          list.append(el('p','store-label',store.name || store.engine));
          for(const option of inStore) {
            option.link=link(option.table.name,route(current.id,'dictionary',store.name,option.table.name));
            options.push(option);list.append(option.link);
          }
        }
      }
      results.textContent='พบ '+options.length.toLocaleString('th-TH')+' ตารางหรือโครงสร้าง';
      const selected=options.find(o=>o.table.name===active.table && (!active.store || o.store.name===active.store)) || options[0];
      if(!selected){card.append(el('p','empty',term?'ไม่พบตารางหรือฟิลด์ที่ตรงกับคำค้น':'ยังไม่มีตารางที่ระบุในเอกสารต้นทาง'));return;}
      selected.link.setAttribute('aria-current','true');
      const {store,table,fields}=selected,header=el('header','table-title');
      header.append(el('h3','',table.name));const meta=el('dl','table-meta');
      for(const [key,value] of [['Database Name',store.name],['Table Name',table.name],['Description',table.description],['Primary Key',table.pk]]) meta.append(el('dt','',key),el('dd','',format(value)));
      header.append(meta);
      if(store.owner && registry.some(r=>r.id===store.owner))header.append(link('ดูตารางในระบบต้นทาง',route(store.owner,'dictionary',null,table.name),'shared'));
      card.append(header);
      const scroller=el('div','fields');scroller.tabIndex=0;scroller.setAttribute('aria-label','รายละเอียดฟิลด์ของ '+table.name);
      const grid=el('table'),head=el('thead'),row=el('tr');
      for(const title of ['Field Name','Data Type','Width','Description','Key']) {const cell=el('th','',title);cell.scope='col';row.append(cell);}
      head.append(row);grid.append(head);const body=el('tbody');
      for(const f of fields) {
        const tr=el('tr');
        for(const key of ['name','type','width','description','key']) {
          const cell=el('td');
          if(key==='name' || key==='type')cell.append(el('code','',format(f[key])));else cell.textContent=format(f[key]);
          tr.append(cell);
        }
        body.append(tr);
      }
      grid.append(body);scroller.append(grid);card.append(scroller);
      if(!fields.length)card.append(el('p','empty','ยังไม่มีรายละเอียดฟิลด์ของตารางนี้'));
      card.append(el('p','field-note','— หมายถึงไม่ได้ระบุค่า หรือชนิดข้อมูลนี้ไม่กำหนดความกว้าง'));
    }
    input.addEventListener('input',()=>{search=input.value;display();});
    list.addEventListener('click',event=>{
      const a=event.target.closest('a');if(!a||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault();event.stopPropagation();
      history.pushState(null,'',a.href);
      const next=state();active={store:next.store,table:next.table};display();
      const chosen=list.querySelector('[aria-current="true"]');chosen?.focus({preventScroll:true});
    });
    display();
    const captures=array(current.screenshots);
    if(captures.length){
      const group=el('section','captures');group.append(el('h3','','ภาพจากการใช้งานจริง'));
      const pictures=el('div','capture-grid');
      const folder=new URL('images/',document.baseURI);
      for(const shot of captures) {
        if(typeof shot?.src!=='string')continue;
        const url=new URL(shot.src,document.baseURI);
        if(url.origin!==folder.origin || !url.pathname.startsWith(folder.pathname) || !/\.(jpe?g|png|webp)$/i.test(url.pathname))continue;
        const image=el('img');image.src=url.href;image.alt=format(shot.caption);image.loading='lazy';
        const anchor=el('a');anchor.href=url.href;anchor.append(image);
        const figure=el('figure');figure.append(anchor,el('figcaption','',format(shot.caption)));pictures.append(figure);
      }
      if(pictures.childElementCount){group.append(pictures);view.append(group);}
    }
  }
  async function navigate() {
    const turn=++sequence, target=state(), main=$('content');main.setAttribute('aria-busy','true');
    try {
      if(!current || current.id!==target.id) {
        const selected=await getDocument(target.id),resolved=await resolveStores(selected);
        if(turn!==sequence)return;
        current=selected;stores=resolved;search='';top();
      }
      const nav=$('sections');nav.replaceChildren();
      for(const [key,label] of Object.entries(tabs)) {
        const a=link(label,route(current.id,key));if(key===target.view)a.setAttribute('aria-current','page');nav.append(a);
      }
      const view=$('view');for (const region of view.querySelectorAll('.network-view')) region.stopObserving?.();view.replaceChildren();const head=el('header','view-head'),title=el('h2','',tabs[target.view]);
      head.append(title);view.append(head);
      if(target.view==='dictionary') {
        drawDictionary(view,target);
      } else if(target.view==='requirements') {
        drawRequirements(view,head);
      } else if(target.view==='design') {
        drawCodeDesign(view,head);
      } else {
        const n=window.PortfolioGraph.draw(view,current[target.view]);
        if(n)head.append(el('span','count',n+' ความเชื่อมโยง'));
        if(target.view==='architecture') drawFunctionArchitecture(view);
      }
      evidence();
    } catch(error) {
      if(turn!==sequence)return;
      current=null;stores=[];$('title').textContent='เปิดเอกสารไม่ได้';$('stats').replaceChildren();$('sections').replaceChildren();$('evidence').replaceChildren();
      $('view').replaceChildren(el('p','empty',error.message));
    } finally {if(turn===sequence)main.setAttribute('aria-busy','false');}
  }
  document.addEventListener('click',event=>{
    const a=event.target.closest('a[data-navigate]');if(!a||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    event.preventDefault();history.pushState(null,'',a.href);navigate();
  });
  $('project').addEventListener('change',()=>{history.pushState(null,'',route($('project').value,state().view));navigate();});
  window.addEventListener('popstate',navigate);
  json(new URL('index.json',document.baseURI)).then(rows=>{
    if(!Array.isArray(rows) || !rows.length)throw Error('ยังไม่มีโปรเจกต์ในรายการ');
    registry=rows;
    for(const row of rows){const option=el('option','',row.title);option.value=row.id;$('project').append(option);}
    return navigate();
  }).catch(error=>{$('title').textContent='เปิดรายการโปรเจกต์ไม่ได้';$('view').textContent=error.message;$('content').setAttribute('aria-busy','false');});
})();
