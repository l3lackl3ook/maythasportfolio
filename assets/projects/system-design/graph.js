/* Draw only relationships present in the selected project. */
window.PortfolioGraph = (() => {
  const html = (tag, cls, text) => {
    const item = document.createElement(tag);
    if (cls) item.className = cls;
    if (text !== undefined) item.textContent = text;
    return item;
  };
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs) => {
    const item = document.createElementNS(svgNS, tag);
    for (const [key, value] of Object.entries(attrs || {})) item.setAttribute(key, value);
    return item;
  };
  function components(edges) {
    const neighbors = new Map();
    for (const [from, , to] of edges) {
      if (!neighbors.has(from)) neighbors.set(from, []);
      if (!neighbors.has(to)) neighbors.set(to, []);
      neighbors.get(from).push(to);
      neighbors.get(to).push(from);
    }
    const seen = new Set(), groups = [];
    for (const name of neighbors.keys()) {
      if (seen.has(name)) continue;
      const queue = [name], group = new Set([name]);
      seen.add(name);
      for (let i = 0; i < queue.length; i++) {
        for (const next of neighbors.get(queue[i])) if (!seen.has(next)) {
          seen.add(next); group.add(next); queue.push(next);
        }
      }
      groups.push(edges.filter(([source]) => group.has(source)));
    }
    return groups;
  }
  function pair([from, relation, to]) {
    const row = html('div', 'pair');
    const line = html('div', 'edge'); line.append(html('span', '', relation));
    row.append(html('div', 'node', from), line, html('div', 'node target', to));
    return row;
  }
  function network(edges, id) {
    const root = html('div', 'network');
    root.tabIndex = 0; root.setAttribute('aria-label', 'เลื่อนดูแผนภาพที่เชื่อมกัน');
    const names = [...new Set(edges.flatMap(([a, , b]) => [a, b]))];
    const incoming = new Map(names.map(name => [name, 0]));
    const outgoing = new Map(names.map(name => [name, []]));
    for (const [a, , b] of edges) { incoming.set(b, incoming.get(b) + 1); outgoing.get(a).push(b); }
    const queue = names.filter(n => !incoming.get(n)), rank = new Map(queue.map(n => [n, 0]));
    for (let i = 0; i < queue.length; i++) {
      const a = queue[i];
      for (const b of outgoing.get(a)) {
        if (a === b) continue;
        rank.set(b, Math.max(rank.get(b) || 0, rank.get(a) + 1));
        incoming.set(b, incoming.get(b) - 1);
        if (!incoming.get(b)) queue.push(b);
      }
    }
    // Cyclic components keep their original source order and route returning arrows above the nodes.
    let lastRank = Math.max(-1, ...rank.values());
    for (const name of names) if (!rank.has(name)) rank.set(name, ++lastRank);
    const levels = new Map();
    for (const name of names) {
      const group = rank.get(name);
      if (!levels.has(group)) levels.set(group, []);
      levels.get(group).push(name);
    }
    const pos = new Map(), nodeW = 188, nodeH = 75, gapX = 208, lane = 150;
    const backwards = edges.filter(([a, , b]) => rank.get(a) >= rank.get(b)).length;
    const top = backwards ? 53 + backwards * 48 : 40;
    const rows = Math.max(...[...levels.values()].map(group => group.length));
    const width = 36 + (Math.max(...levels.keys()) + 1) * nodeW + Math.max(...levels.keys()) * gapX;
    const height = top + 40 + nodeH + (rows - 1) * lane;
    for (const [column, group] of levels) group.forEach((name, i) => pos.set(name, {
      x: 18 + column * (nodeW + gapX), y: top + (i + (rows - group.length) / 2) * lane
    }));
    const graph = svg('svg', {width, height, viewBox: '0 0 '+width+' '+height, role: 'img', 'aria-label': edges.map(e => e.join(' → ')).join(' · ')});
    const defs = svg('defs'), marker = svg('marker', {id, markerWidth:8, markerHeight:8, refX:7, refY:4, orient:'auto', markerUnits:'userSpaceOnUse'});
    marker.append(svg('path',{d:'M0 0L8 4L0 8',fill:'#0B6B78'})); defs.append(marker); graph.append(defs);
    const labels = svg('g'); let returnLane = 0;
    const usedLabels = [];
    for (const [a, relation, b] of edges) {
      const start = pos.get(a), end = pos.get(b), y1 = start.y + nodeH/2, y2 = end.y + nodeH/2;
      let path, lx, ly;
      if (rank.get(a) < rank.get(b)) {
        const x1 = start.x + nodeW, x2 = end.x - 1, mid = (x1+x2)/2;
        path = 'M'+x1+' '+y1+' C'+mid+' '+y1+' '+mid+' '+y2+' '+x2+' '+y2;
        lx = mid; ly = (y1+y2)/2 - 17;
      } else {
        const x1 = start.x + nodeW*.72, x2 = end.x + nodeW*.28, y = 14 + returnLane++ * 48;
        path = 'M'+x1+' '+start.y+' V'+y+' H'+x2+' V'+(end.y-1);
        lx = (x1+x2)/2; ly = y;
      }
      graph.append(svg('path',{d:path,fill:'none',stroke:'#5C8D94','stroke-width':1.8,'marker-end':'url(#'+id+')'}));
      while (usedLabels.some(p => Math.abs(p.x-lx)<146 && Math.abs(p.y-ly)<29)) ly+=30;
      usedLabels.push({x:lx,y:ly});
      const box = svg('foreignObject',{x:Math.max(1,lx-89),y:Math.max(0,ly-11),width:178,height:48});
      box.append(html('div','edge-label',relation)); labels.append(box);
    }
    graph.append(labels);
    for (const [name,{x,y}] of pos) {
      graph.append(svg('rect',{x,y,width:nodeW,height:nodeH,rx:10,fill:'#FFFFFF',stroke:'#D4E6E8'}));
      graph.append(svg('rect',{x:x+1,y:y+8,width:3.5,height:nodeH-16,rx:1.5,fill:'#85CED1'}));
      const box = svg('foreignObject',{x:x+5,y:y+1,width:nodeW-10,height:nodeH-2});
      box.append(html('div','graph-node',name)); graph.append(box);
    }
    root.append(graph);
    const box=html('div','network-view'), controls=html('div','network-controls');
    const hint=html('span','','เลื่อนเพื่อดูแผนภาพส่วนที่เหลือ');
    const toggle=html('button');toggle.type='button';
    let fit= !window.matchMedia('(max-width: 640px)').matches;
    function adjust() {
      if(!root.clientWidth)return;
      const overflow=width>root.clientWidth;
      controls.hidden=!overflow;
      const scale=fit ? Math.min(1,root.clientWidth/width) : 1;
      graph.style.width=(width*scale)+'px';graph.style.height=(height*scale)+'px';
      hint.hidden=fit;toggle.textContent=fit?'ขยายเพื่ออ่าน':'ดูทั้งแผนภาพ';
      toggle.setAttribute('aria-pressed',String(fit));
    }
    toggle.addEventListener('click',()=>{fit=!fit;adjust();});
    controls.append(hint,toggle);box.append(controls,root);
    const observer=new ResizeObserver(adjust);
    observer.observe(root);box.stopObserving=()=>observer.disconnect();
    requestAnimationFrame(adjust);
    return box;
  }
  function draw(parent, rows) {
    const edges = [], notes = [];
    for (const row of rows || []) {
      if (Array.isArray(row) && row.length === 3 && row.every(v => typeof v === 'string' && v.trim())) edges.push(row);
      else if (typeof row === 'string' && row.trim()) notes.push(row);
    }
    if (edges.length) {
      const board = html('div','graph-board');
      for (const [i, group] of components(edges).entries()) {
        const piece = html('div','graph-piece');
        piece.append(group.length === 1 && group[0][0] !== group[0][2] ? pair(group[0]) : network(group,'relation-arrow-'+i));
        board.append(piece);
      }
      parent.append(board);
      const list = html('details','edge-list'), ol = html('ol');
      list.append(html('summary','', 'รายการความเชื่อมโยง ('+edges.length+')'));
      for (const row of edges) ol.append(html('li','',row.join(' → ')));
      list.append(ol);parent.append(list);
    }
    if (notes.length) {
      const list = html('ul','note-list'); for (const note of notes) list.append(html('li','',note)); parent.append(list);
    }
    if (!edges.length && !notes.length) parent.append(html('p','empty','ยังไม่มีรายละเอียดส่วนนี้ในเอกสารต้นทาง'));
    return edges.length;
  }
  return {draw};
})();
