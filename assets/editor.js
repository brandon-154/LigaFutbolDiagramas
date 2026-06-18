// editor.js — UML Editor Final (sin Firebase, localStorage local)

let classes   = JSON.parse(JSON.stringify(INITIAL_CLASSES));
let relations = JSON.parse(JSON.stringify(INITIAL_RELATIONS));
let idCounter = 400;
let mode = 'select', relType = 'herencia', relSource = null;
let bwMode = false, selectedId = null, editingId = null;
let hasChanges = false;
let drag     = { active:false, id:null, ox:0, oy:0, bx:0, by:0, moved:false };
let panState = { active:false, sx:0, sy:0 };
let pinch    = { active:false, dist:0 };
let vpX=0, vpY=0, vpScale=0.5;

const PAL = { abstract:'#60a5fa', interface:'#22c55e', concrete:'#a855f7', teal:'#14b8a6', red:'#ef4444', orange:'#f97316' };
const REL = {
  herencia:    { stroke:'#5b9bff', dash:'',    open:true,  dia:false },
  implementa:  { stroke:'#22c55e', dash:'8,4', open:true,  dia:false },
  composicion: { stroke:'#a855f7', dash:'',    open:false, dia:true  },
  asociacion:  { stroke:'#94a3b8', dash:'5,3', open:false, dia:false },
};
const SQL_T = { String:'VARCHAR(100)', int:'INT', Integer:'INT', double:'DOUBLE', Double:'DOUBLE', float:'FLOAT', Float:'FLOAT', boolean:'TINYINT(1)', long:'BIGINT', char:'CHAR(1)', Date:'DATE' };
const JAVA_T = { String:'String', int:'int', double:'double', float:'float', boolean:'boolean', long:'long', char:'char', Integer:'int', Double:'double' };

// ── STORAGE ──
function saveNow() {
  if (!hasChanges) { flashBtn('btn-save','✓ Sin cambios',1200); return; }
  const payload = { classes, relations, savedAt: Date.now() };
  try { localStorage.setItem('uml-liga-local', JSON.stringify(payload)); } catch(e) {}
  hasChanges = false;
  const btn = document.getElementById('btn-save');
  btn.textContent = '✓ Guardado'; btn.classList.add('saved');
  setSyncUI('ok','💾 Guardado en este dispositivo');
  setTimeout(() => { btn.textContent='💾 Guardar'; btn.classList.remove('saved'); markSaveBtn(false); }, 2000);
}
function markChanged() { hasChanges=true; markSaveBtn(true); }
function markSaveBtn(on) {
  const btn=document.getElementById('btn-save'); if(!btn) return;
  if (on) { btn.classList.add('save-btn'); btn.classList.remove('saved'); btn.textContent='💾 Guardar'; }
  else btn.classList.remove('save-btn');
}
function flashBtn(id,txt,ms) {
  const btn=document.getElementById(id); if(!btn) return;
  btn.textContent=txt; btn.disabled=true;
  setTimeout(()=>{ btn.textContent='💾 Guardar'; btn.disabled=false; markSaveBtn(hasChanges); },ms);
}
function setSyncUI(state,msg) {
  const dot=document.getElementById('sync-dot'), txt=document.getElementById('sync-txt');
  if(dot) dot.className = state==='ok'?'':state==='offline'?'offline':'syncing';
  if(txt) txt.textContent=msg;
}
function resetData() {
  if (!confirm('¿Resetear al diagrama original?')) return;
  classes=JSON.parse(JSON.stringify(INITIAL_CLASSES));
  relations=JSON.parse(JSON.stringify(INITIAL_RELATIONS));
  doRender(); markChanged();
}

// ── MODE ──
function setMode(m) {
  mode=m; relSource=null;
  document.querySelectorAll('.uml-box.rel-source').forEach(el=>el.classList.remove('rel-source'));
  ['move','select','pan','rel'].forEach(id=>document.getElementById('btn-'+id)?.classList.remove('active'));
  document.getElementById('btn-'+m)?.classList.add('active');
  document.body.className='mode-'+m+(bwMode?' bw':'');
  document.getElementById('rel-bar').style.display=m==='relation'?'flex':'none';
  const n={select:'↖ Seleccionar',move:'✋ Mover cajas',pan:'🖐 Canvas',relation:'🔗 Conectar'};
  const b=document.getElementById('mode-badge'); if(b) b.textContent=n[m]||m;
}
function setRelType(t) {
  relType=t;
  ['herencia','implementa','composicion','asociacion'].forEach(k=>document.getElementById('rt-'+k)?.classList.toggle('active',k===t));
}
function toggleBW() {
  bwMode=!bwMode;
  const btn=document.getElementById('btn-bw');
  btn.textContent=bwMode?'🎨 Color':'⬛ B&N';
  btn.classList.toggle('bw-on',bwMode);
  document.body.className='mode-'+mode+(bwMode?' bw':'');
  drawRelations(); classes.forEach(c=>renderBox(c));
}

// ── RENDER ──
function gEl(id){return document.getElementById('box-'+id)}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function vc(v){return v==='-'?'vpr':v==='#'?'vpro':'vpu'}

function rAttr(line) {
  if (line.startsWith('//')) return `<div class="frow"><span class="comment">${esc(line)}</span></div>`;
  const m=line.match(/^([-#+])\s*(.+?):\s*(.+)$/);
  if (!m) return `<div class="frow"><span class="fn">${esc(line)}</span></div>`;
  return `<div class="frow"><span class="vis ${vc(m[1])}">${m[1]}</span><span class="fn"> ${esc(m[2])}</span><span class="col"> :</span><span class="ft"> ${esc(m[3])}</span></div>`;
}
function rMethod(line) {
  if (line.startsWith('//')) return `<div class="mrow"><span class="comment">${esc(line)}</span></div>`;
  const isAbs=line.includes('{abstract}'), clean=line.replace('{abstract}','').trim();
  const m=clean.match(/^([-#+])\s*(.+?\(.*?\))\s*(?::\s*(.+))?$/);
  if (!m) return `<div class="mrow"><span class="mn">${esc(line)}</span></div>`;
  const ret=m[3]?`<span class="col"> :</span><span class="mret"> ${esc(m[3])}</span>`:'';
  const badge=isAbs?` <span class="mabg">{abstract}</span>`:'';
  return `<div class="mrow"><span class="vis ${vc(m[1])}">${m[1]}</span><span class="mn${isAbs?' ab':''}"> ${esc(m[2])}</span>${ret}${badge}</div>`;
}

function renderBox(cls) {
  let el=gEl(cls.id);
  if (!el){el=document.createElement('div');el.id='box-'+cls.id;document.getElementById('canvas').appendChild(el);}
  el.className=`uml-box pal-${cls.palette}${cls.id===selectedId?' selected':''}`;
  el.style.left=cls.x+'px'; el.style.top=cls.y+'px';
  let h=`<div class="bh">`;
  if (cls.stereotype) h+=`<span class="bst">${esc(cls.stereotype)}</span>`;
  h+=`<span class="bn">${esc(cls.name)}</span></div>`;
  if (cls.attrs.length){h+=`<div class="bs"><div class="slbl">atributos</div>`;cls.attrs.forEach(a=>h+=rAttr(a));h+=`</div>`;}
  if (cls.methods.length){h+=`<div class="bs"><div class="slbl">métodos</div>`;cls.methods.forEach(m=>h+=rMethod(m));h+=`</div>`;}
  el.innerHTML=h;
  el.addEventListener('mousedown',e=>onBD(e,cls.id),true);
  el.addEventListener('touchstart',e=>onBT(e,cls.id),{passive:false});
  el.addEventListener('dblclick',e=>{e.stopPropagation();openModal(cls.id);},true);
}

function doRender() {
  document.querySelectorAll('.uml-box').forEach(el=>{
    const id=parseInt(el.id.replace('box-',''));
    if(!classes.find(c=>c.id===id)) el.remove();
  });
  classes.forEach(c=>renderBox(c));
  void document.getElementById('canvas').offsetHeight;
  drawRelations(); renderPanel(selectedId);
}

// ── SVG ──
function svE(tag){return document.createElementNS('http://www.w3.org/2000/svg',tag)}
function edgePt(bx,by,bw,bh,tx,ty){
  const cx=bx+bw/2,cy=by+bh/2,dx=tx-cx,dy=ty-cy;
  if(Math.abs(dx)<1&&Math.abs(dy)<1)return{x:cx,y:cy};
  const hw=bw/2+4,hh=bh/2+4;
  if(Math.abs(dy)*hw<=Math.abs(dx)*hh){const sx=dx>0?1:-1;return{x:cx+sx*hw,y:cy+(dy/Math.abs(dx))*hw};}
  else{const sy=dy>0?1:-1;return{x:cx+(dx/Math.abs(dy))*hh,y:cy+sy*hh};}
}
function drawRelations() {
  const svg=document.getElementById('svg-layer'); svg.innerHTML='';
  const defs=svE('defs');
  Object.entries(REL).forEach(([type,cfg])=>{
    const st=bwMode?'#444':cfg.stroke;
    const mk=svE('marker');
    mk.setAttribute('id','mk-'+type);mk.setAttribute('markerWidth','11');mk.setAttribute('markerHeight','9');
    mk.setAttribute('refX','10');mk.setAttribute('refY','4.5');mk.setAttribute('orient','auto');
    const poly=svE('polygon');poly.setAttribute('points','0,0 10,4.5 0,9');
    if(cfg.open){poly.setAttribute('fill','none');poly.setAttribute('stroke',st);poly.setAttribute('stroke-width','1.5');}
    else poly.setAttribute('fill',st);
    mk.appendChild(poly);defs.appendChild(mk);
    if(cfg.dia){
      const dm=svE('marker');dm.setAttribute('id','dk-'+type);dm.setAttribute('markerWidth','14');dm.setAttribute('markerHeight','9');
      dm.setAttribute('refX','0');dm.setAttribute('refY','4.5');dm.setAttribute('orient','auto');
      const dp=svE('polygon');dp.setAttribute('points','0,4.5 6,0 12,4.5 6,9');dp.setAttribute('fill',st);
      dm.appendChild(dp);defs.appendChild(dm);
    }
  });
  svg.appendChild(defs);
  const pc={},ps={};
  relations.forEach(r=>{const k=pk(r);pc[k]=(pc[k]||0)+1;});
  relations.forEach(rel=>{
    const from=classes.find(c=>c.id===rel.from),to=classes.find(c=>c.id===rel.to);
    if(!from||!to)return;
    const fE=gEl(from.id),tE=gEl(to.id);if(!fE||!tE)return;
    const fW=fE.offsetWidth||210,fH=fE.offsetHeight||160,tW=tE.offsetWidth||210,tH=tE.offsetHeight||160;
    const fCx=from.x+fW/2,fCy=from.y+fH/2,tCx=to.x+tW/2,tCy=to.y+tH/2;
    const p1=edgePt(from.x,from.y,fW,fH,tCx,tCy),p2=edgePt(to.x,to.y,tW,tH,fCx,fCy);
    const k=pk(rel);if(!ps[k])ps[k]=0;
    const tot=pc[k]||1,idx=ps[k]++;
    const off=tot>1?(idx-(tot-1)/2)*22:0;
    const dx=p2.x-p1.x,dy=p2.y-p1.y,len=Math.sqrt(dx*dx+dy*dy)||1;
    const nx=-dy/len,ny=dx/len;
    const x1=p1.x+nx*off,y1=p1.y+ny*off,x2=p2.x+nx*off,y2=p2.y+ny*off;
    const cfg=REL[rel.type],st=bwMode?'#444':cfg.stroke;
    const path=svE('path');
    path.setAttribute('fill','none');path.setAttribute('stroke',st);path.setAttribute('stroke-width','1.8');
    if(cfg.dash)path.setAttribute('stroke-dasharray',cfg.dash);
    path.setAttribute('marker-end',`url(#mk-${rel.type})`);
    if(cfg.dia)path.setAttribute('marker-start',`url(#dk-${rel.type})`);
    path.setAttribute('d',`M${x1},${y1} L${x2},${y2}`);
    svg.appendChild(path);
    if(rel.label){
      const lx=(x1+x2)/2+nx*16,ly=(y1+y2)/2+ny*16;
      const t=svE('text');t.setAttribute('x',lx);t.setAttribute('y',ly);
      t.setAttribute('fill',bwMode?'#444':st);t.setAttribute('font-size','11');
      t.setAttribute('font-family',"'JetBrains Mono',monospace");
      t.setAttribute('text-anchor','middle');t.setAttribute('dominant-baseline','middle');
      t.textContent=rel.label;svg.appendChild(t);
    }
  });
}
function pk(r){return[Math.min(r.from,r.to),Math.max(r.from,r.to)].join('-')}

// ── MOUSE & TOUCH ──
function onBD(e,id){
  e.stopPropagation();
  if(mode==='relation'){hrClick(id);return;}
  selectClass(id);
  if(mode==='move'){
    const cls=classes.find(c=>c.id===id);
    drag={active:true,id,ox:e.clientX,oy:e.clientY,bx:cls.x,by:cls.y,moved:false};
    gEl(id).classList.add('dragging');e.preventDefault();
  }
}
function onCD(e){
  if(drag.active)return;
  if(mode==='pan'){panState={active:true,sx:e.clientX-vpX,sy:e.clientY-vpY};document.body.classList.add('panning');e.preventDefault();}
  else{const t=e.target;if(t===document.getElementById('canvas-wrap')||t===document.getElementById('canvas')||t===document.getElementById('svg-layer'))selectClass(null);}
}
function onCM(e){
  if(drag.active){
    const dx=e.clientX-drag.ox,dy=e.clientY-drag.oy;
    if(!drag.moved&&Math.abs(dx)<4&&Math.abs(dy)<4)return;
    drag.moved=true;
    const cls=classes.find(c=>c.id===drag.id);
    cls.x=Math.max(0,Math.round((drag.bx+dx/vpScale)/10)*10);
    cls.y=Math.max(0,Math.round((drag.by+dy/vpScale)/10)*10);
    gEl(drag.id).style.left=cls.x+'px';gEl(drag.id).style.top=cls.y+'px';
    drawRelations();return;
  }
  if(panState.active){vpX=e.clientX-panState.sx;vpY=e.clientY-panState.sy;applyVP();}
}
function onCU(){
  if(drag.active){gEl(drag.id)?.classList.remove('dragging');if(drag.moved)markChanged();drag.active=false;}
  if(panState.active){panState.active=false;document.body.classList.remove('panning');}
}
function onWhl(e){
  e.preventDefault();
  const w=document.getElementById('canvas-wrap'),r=w.getBoundingClientRect();
  const mx=e.clientX-r.left,my=e.clientY-r.top;
  if(e.ctrlKey||e.metaKey){const f=e.deltaY>0?0.92:1.08;vpX=mx-(mx-vpX)*f;vpY=my-(my-vpY)*f;vpScale=Math.min(3,Math.max(0.1,vpScale*f));}
  else{if(Math.abs(e.deltaX)<1.5&&Math.abs(e.deltaY)<1.5)return;vpX-=e.deltaX*0.8;vpY-=e.deltaY*0.8;}
  applyVP();
}
function onBT(e,id){
  e.stopPropagation();if(e.touches.length!==1)return;
  if(mode==='relation'){hrClick(id);return;}
  selectClass(id);
  if(mode==='move'){const cls=classes.find(c=>c.id===id),t=e.touches[0];drag={active:true,id,ox:t.clientX,oy:t.clientY,bx:cls.x,by:cls.y,moved:false};gEl(id).classList.add('dragging');e.preventDefault();}
}
function onCT(e){
  if(e.touches.length===1){if(drag.active)return;const t=e.touches[0];panState={active:true,sx:t.clientX-vpX,sy:t.clientY-vpY};e.preventDefault();}
  else if(e.touches.length===2){const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);pinch={active:true,dist:d};e.preventDefault();}
}
function onCTM(e){
  if(e.touches.length===1){
    const t=e.touches[0];
    if(drag.active){const dx=t.clientX-drag.ox,dy=t.clientY-drag.oy;if(!drag.moved&&Math.abs(dx)<6&&Math.abs(dy)<6)return;drag.moved=true;const cls=classes.find(c=>c.id===drag.id);cls.x=Math.max(0,Math.round((drag.bx+dx/vpScale)/10)*10);cls.y=Math.max(0,Math.round((drag.by+dy/vpScale)/10)*10);gEl(drag.id).style.left=cls.x+'px';gEl(drag.id).style.top=cls.y+'px';drawRelations();e.preventDefault();return;}
    if(panState.active){vpX=t.clientX-panState.sx;vpY=t.clientY-panState.sy;applyVP();e.preventDefault();}
  }else if(e.touches.length===2&&pinch.active){
    const w=document.getElementById('canvas-wrap'),r=w.getBoundingClientRect();
    const mx=(e.touches[0].clientX+e.touches[1].clientX)/2-r.left,my=(e.touches[0].clientY+e.touches[1].clientY)/2-r.top;
    const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
    const f=d/pinch.dist;vpX=mx-(mx-vpX)*f;vpY=my-(my-vpY)*f;vpScale=Math.min(3,Math.max(0.1,vpScale*f));pinch.dist=d;applyVP();e.preventDefault();
  }
}
function onCTE(e){
  if(drag.active){gEl(drag.id)?.classList.remove('dragging');if(drag.moved)markChanged();drag.active=false;}
  if(e.touches.length<1)panState.active=false;if(e.touches.length<2)pinch.active=false;
}
function applyVP(){
  const t=`translate(${vpX}px,${vpY}px) scale(${vpScale})`;
  document.getElementById('canvas').style.transform=t;
  document.getElementById('svg-layer').style.transform=t;
  document.getElementById('zoom-badge').textContent=Math.round(vpScale*100)+'%';
}
function centerView(){
  const tryC=()=>{
    let minX=Infinity,minY=Infinity,maxX=0,maxY=0,found=false;
    classes.forEach(c=>{const el=gEl(c.id);if(!el)return;const w=el.offsetWidth||el.getBoundingClientRect().width,h=el.offsetHeight||el.getBoundingClientRect().height;if(w===0||h===0)return;found=true;minX=Math.min(minX,c.x);minY=Math.min(minY,c.y);maxX=Math.max(maxX,c.x+w);maxY=Math.max(maxY,c.y+h);});
    if(!found||!isFinite(minX))return false;
    const wrap=document.getElementById('canvas-wrap'),ww=wrap.clientWidth||window.innerWidth,wh=wrap.clientHeight||window.innerHeight,pad=60;
    vpScale=Math.min(0.85,Math.min(ww/(maxX-minX+pad*2),wh/(maxY-minY+pad*2)));
    vpX=(ww-(maxX-minX)*vpScale)/2-minX*vpScale;vpY=(wh-(maxY-minY)*vpScale)/2-minY*vpScale;
    applyVP();return true;
  };
  if(!tryC()){setTimeout(()=>{if(!tryC())setTimeout(tryC,500);},200);}
}

// ── SELECT & PANEL ──
function selectClass(id){selectedId=id;classes.forEach(c=>gEl(c.id)?.classList.toggle('selected',c.id===id));renderPanel(id);}
function renderPanel(id){
  const pb=document.getElementById('panel-body');
  if(!id){pb.innerHTML='<p class="p-empty">Selecciona una clase<br>para editarla aquí</p>';return;}
  const cls=classes.find(c=>c.id===id);if(!cls){pb.innerHTML='';return;}
  const dots=Object.entries(PAL).map(([k,v])=>`<div class="cdot${cls.palette===k?' on':''}" style="background:${v}" onclick="chgPal(${id},'${k}')" title="${k}"></div>`).join('');
  const rels=relations.filter(r=>r.from===id||r.to===id).map(r=>{
    const oid=r.from===id?r.to:r.from,oc=classes.find(c=>c.id===oid);
    const col=bwMode?'#666':REL[r.type]?.stroke||'#64748b';
    return `<div class="rel-row"><span style="color:${col}">${r.type}</span><span>${r.from===id?'→':'←'} ${oc?.name||'?'}</span><span class="rel-del" onclick="delRel('${r.id}')">×</span></div>`;
  }).join('')||'<span class="none-lbl">Sin relaciones</span>';
  pb.innerHTML=`
    <div class="ps"><label class="pl">Color/Tipo</label><div class="cpal">${dots}</div></div>
    <div class="ps"><label class="pl">Nombre</label><input class="pi" value="${esc(cls.name)}" oninput="lF(${id},'name',this.value)"></div>
    <div class="ps"><label class="pl">Estereotipo</label><input class="pi" value="${esc(cls.stereotype)}" oninput="lF(${id},'stereotype',this.value)"></div>
    <div class="ps"><label class="pl">Atributos</label><textarea class="pt" oninput="lL(${id},'attrs',this.value)">${cls.attrs.join('\n')}</textarea></div>
    <div class="ps"><label class="pl">Métodos</label><textarea class="pt" oninput="lL(${id},'methods',this.value)">${cls.methods.join('\n')}</textarea></div>
    <div class="ps"><label class="pl">Relaciones</label>${rels}</div>
    <button class="pb" onclick="openModal(${id})">✏ Editar ventana completa</button>
    <button class="pb danger" onclick="delSelected()">🗑 Eliminar clase</button>`;
}
function lF(id,f,v){const c=classes.find(x=>x.id===id);if(!c)return;c[f]=v;renderBox(c);drawRelations();markChanged();}
function lL(id,f,v){const c=classes.find(x=>x.id===id);if(!c)return;c[f]=v.split('\n');renderBox(c);drawRelations();markChanged();}
function chgPal(id,p){const c=classes.find(x=>x.id===id);if(!c)return;c.palette=p;renderBox(c);renderPanel(id);markChanged();}

// ── MODAL ──
function openModal(id){
  editingId=id;const cls=classes.find(c=>c.id===id);
  document.getElementById('modal-title').textContent='Editar: '+cls.name;
  document.getElementById('m-name').value=cls.name;
  document.getElementById('m-stereo').value=cls.stereotype;
  document.getElementById('m-attrs').value=cls.attrs.join('\n');
  document.getElementById('m-methods').value=cls.methods.join('\n');
  document.getElementById('overlay').classList.add('open');
}
function overlayClick(e){if(e.target===document.getElementById('overlay'))closeModal();}
function closeModal(){document.getElementById('overlay').classList.remove('open');editingId=null;}
function saveModal(){
  if(!editingId)return;
  const cls=classes.find(c=>c.id===editingId);
  cls.name=document.getElementById('m-name').value.trim();
  cls.stereotype=document.getElementById('m-stereo').value.trim();
  cls.attrs=document.getElementById('m-attrs').value.split('\n').filter(l=>l.trim());
  cls.methods=document.getElementById('m-methods').value.split('\n').filter(l=>l.trim());
  renderBox(cls);drawRelations();renderPanel(editingId);markChanged();closeModal();
}

// ── ADD / DELETE ──
function addClass(palette){
  const id=++idCounter;
  const cls={id,palette,x:Math.round(Math.max(0,(-vpX/vpScale)+80)/10)*10,y:Math.round(Math.max(0,(-vpY/vpScale)+80)/10)*10,name:'NuevaClase',stereotype:palette==='abstract'?'<<abstract>>':palette==='interface'?'<<interface>>':'',attrs:['- nombre: String'],methods:['+ registrarDatos(): void','+ mostrarDatos(): void','// getters y setters']};
  classes.push(cls);renderBox(cls);drawRelations();selectClass(id);openModal(id);markChanged();
}
function delSelected(){if(!selectedId)return;gEl(selectedId)?.remove();classes=classes.filter(c=>c.id!==selectedId);relations=relations.filter(r=>r.from!==selectedId&&r.to!==selectedId);selectedId=null;drawRelations();renderPanel(null);markChanged();}
function delRel(rid){relations=relations.filter(r=>r.id!==rid);drawRelations();renderPanel(selectedId);markChanged();}

// ── RELATION ──
function hrClick(id){
  if(!relSource){relSource=id;document.querySelectorAll('.uml-box').forEach(el=>el.classList.remove('rel-source'));gEl(id)?.classList.add('rel-source');return;}
  if(relSource===id){relSource=null;gEl(id)?.classList.remove('rel-source');return;}
  relations.push({id:'r'+(++idCounter),from:relSource,to:id,type:relType});
  gEl(relSource)?.classList.remove('rel-source');relSource=null;drawRelations();renderPanel(selectedId);markChanged();
}

// ── PANELS ──
function togglePanel(pid){
  const p=document.getElementById(pid),was=p.classList.contains('open');
  document.querySelectorAll('.overlay-panel').forEach(x=>x.classList.remove('open'));
  if(!was){p.classList.add('open');if(pid==='sql-panel')renderSQL();if(pid==='java-panel')renderJava();}
}
function toggleGuide(){togglePanel('guide-panel')}
function toggleExplain(){togglePanel('explain-panel')}
function toggleSQL(){togglePanel('sql-panel')}
function toggleJava(){togglePanel('java-panel')}

// ── SQL ──
function sqlType(t){if(!t)return'VARCHAR(100)';const tr=t.trim();if(tr.startsWith('ArrayList'))return null;return SQL_T[tr]||'VARCHAR(100)';}
function genSQL(cls){
  if(cls.stereotype==='<<interface>>')return null;
  const tbl=cls.name.toUpperCase();
  const cols=[`  id_${cls.name.toLowerCase()} INT AUTO_INCREMENT PRIMARY KEY`];
  cls.attrs.forEach(line=>{if(line.startsWith('//'))return;const m=line.match(/^([-#+])\s*(.+?):\s*(.+)$/);if(!m)return;const col=m[2].trim().replace(/[^a-zA-Z0-9_]/g,'_');const sqlT=sqlType(m[3].trim());if(!sqlT)return;cols.push(`  ${col} ${sqlT}${m[1]==='-'?' NOT NULL':''}`)});
  relations.forEach(r=>{if(r.from===cls.id&&(r.type==='composicion'||r.type==='asociacion')){const tgt=classes.find(c=>c.id===r.to);if(tgt&&tgt.stereotype!=='<<interface>>'&&tgt.stereotype!=='<<abstract>>')cols.push(`  id_${tgt.name.toLowerCase()} INT`);}});
  return`CREATE TABLE ${tbl} (\n${cols.join(',\n')}\n);`;
}
function renderSQL(){
  const body=document.getElementById('sql-body');let html='';
  classes.forEach(cls=>{const sql=genSQL(cls);if(!sql)return;
    const col={abstract:'#60a5fa',interface:'#22c55e',concrete:'#a855f7',teal:'#14b8a6',red:'#ef4444',orange:'#f97316'}[cls.palette]||'#64748b';
    const hi=sql.replace(/(CREATE TABLE|INT|VARCHAR|DOUBLE|FLOAT|BIGINT|CHAR|DATE|TINYINT|AUTO_INCREMENT|PRIMARY KEY|NOT NULL)/g,'<span class="sql-kw">$1</span>');
    html+=`<div class="sql-block"><div class="sql-block-head"><span class="sql-block-name" style="color:${col}">${cls.name}</span><button class="sql-copy-btn" onclick="cpSQL(${cls.id})">📋</button></div><div class="sql-code">${hi}</div></div>`;
  });
  document.getElementById('sql-body').innerHTML=html||'<p style="color:#4a6080;padding:16px;font-size:12px">Sin clases.</p>';
}
function cpSQL(id){const cls=classes.find(c=>c.id===id);const sql=genSQL(cls);if(!sql)return;navigator.clipboard.writeText(sql).then(()=>{const b=event.target;b.textContent='✓';setTimeout(()=>b.textContent='📋',1400);});}
function cpAllSQL(){navigator.clipboard.writeText(classes.map(c=>genSQL(c)).filter(Boolean).join('\n\n')).then(()=>{const b=event.target;b.textContent='✓';setTimeout(()=>b.textContent='📋 Todo',1500);});}

// ── JAVA GENERATOR (estilo del estudiante) ──
function jType(t){if(!t)return'String';const tr=t.trim();if(tr.startsWith('ArrayList'))return tr;return JAVA_T[tr]||tr;}
function getParent(cls){const r=relations.find(x=>x.from===cls.id&&x.type==='herencia');return r?classes.find(c=>c.id===r.to):null;}
function getIfaces(cls){return relations.filter(r=>r.from===cls.id&&r.type==='implementa').map(r=>classes.find(c=>c.id===r.to)).filter(Boolean);}

function genJavaPlain(cls) {
  const isIface=cls.stereotype==='<<interface>>';
  const isAbs=cls.stereotype==='<<abstract>>';
  const parent=getParent(cls);
  const ifaces=getIfaces(cls);
  const L=[];

  L.push(`package ligafutbol.modelo;`);
  L.push(`import java.util.ArrayList;`);
  L.push(`import java.util.Scanner;`);
  L.push('');

  let decl=`public${isAbs&&!isIface?' abstract':''} ${isIface?'interface':'class'} ${cls.name}`;
  if(!isIface&&parent) decl+=` extends ${parent.name}`;
  if(!isIface&&ifaces.length) decl+=` implements ${ifaces.map(i=>i.name).join(', ')}`;
  L.push(decl+' {');
  L.push('');

  const attrs=[];
  cls.attrs.forEach(line=>{
    if(line.startsWith('//'))return;
    const m=line.match(/^([-#+])\s*(.+?):\s*(.+)$/);
    if(!m)return;
    const vis=m[1]==='-'?'private':m[1]==='#'?'protected':'public';
    const name=m[2].trim(), type=jType(m[3].trim());
    attrs.push({vis,name,type});
    if(!isIface) L.push(`    ${vis} ${type} ${name};`);
  });

  if(!isIface){
    if(attrs.length) L.push('');
    // Scanner solo si tiene registrar
    const hasReg=cls.methods.some(m=>m.includes('registrar'));
    if(hasReg){L.push(`    Scanner leer = new Scanner(System.in);`);L.push('');}

    // Constructor
    L.push(`    public ${cls.name}() {`);
    attrs.filter(a=>a.type.startsWith('ArrayList')).forEach(a=>L.push(`        ${a.name} = new ${a.type}();`));
    L.push(`    }`);
    L.push('');

    // registrarDatos
    if(cls.methods.some(m=>m.includes('registrarDatos'))) {
      if(isAbs){ L.push(`    public abstract void registrarDatos();`); L.push(''); }
      else {
        L.push(`    public void registrarDatos() {`);
        attrs.filter(a=>!a.type.startsWith('ArrayList')).forEach(a=>{
          L.push(`        System.out.println("Digite ${a.name}:");`);
          if(['int','double','float','long'].includes(a.type)) L.push(`        this.${a.name} = leer.nextInt();`);
          else L.push(`        this.${a.name} = leer.nextLine();`);
        });
        L.push(`    }`);L.push('');
      }
    }
    // registrarEstadistica
    if(cls.methods.some(m=>m.includes('registrarEstadistica'))) {
      if(isAbs){ L.push(`    public abstract void registrarEstadistica();`); L.push(''); }
      else {
        L.push(`    public void registrarEstadistica() {`);
        L.push(`        System.out.println("Digite goles:");`);
        L.push(`        this.goles = leer.nextInt();`);
        L.push(`        System.out.println("Digite asistencias:");`);
        L.push(`        this.asistencias = leer.nextInt();`);
        L.push(`        System.out.println("Digite tarjetas amarillas:");`);
        L.push(`        this.tarjetasAmarillas = leer.nextInt();`);
        L.push(`    }`);L.push('');
      }
    }
    // mostrarDatos
    if(cls.methods.some(m=>m.includes('mostrarDatos'))) {
      if(isAbs){ L.push(`    public abstract void mostrarDatos();`); L.push(''); }
      else {
        L.push(`    public void mostrarDatos() {`);
        attrs.filter(a=>!a.type.startsWith('ArrayList')).forEach(a=>{
          const cap=a.name.charAt(0).toUpperCase()+a.name.slice(1);
          L.push(`        System.out.println("${cap}: " + this.${a.name});`);
        });
        L.push(`    }`);L.push('');
      }
    }
    // mostrarEstadistica
    if(cls.methods.some(m=>m.includes('mostrarEstadistica'))) {
      if(isAbs){ L.push(`    public abstract void mostrarEstadistica();`); L.push(''); }
      else {
        L.push(`    public void mostrarEstadistica() {`);
        L.push(`        System.out.println("Goles: " + this.goles);`);
        L.push(`        System.out.println("Asistencias: " + this.asistencias);`);
        L.push(`        System.out.println("Tarjetas Amarillas: " + this.tarjetasAmarillas);`);
        L.push(`        System.out.println("Tarjetas Rojas: " + this.tarjetasRojas);`);
        L.push(`        System.out.println("Partidos Jugados: " + this.partidosJugados);`);
        L.push(`    }`);L.push('');
      }
    }

    // Otros métodos
    cls.methods.filter(m=>{
      if(m.startsWith('//'))return false;
      if(m.includes('registrarDatos')||m.includes('mostrarDatos')||
         m.includes('registrarEstadistica')||m.includes('mostrarEstadistica'))return false;
      return true;
    }).forEach(line=>{
      const isAbsM=line.includes('{abstract}'),clean=line.replace('{abstract}','').trim();
      const mm=clean.match(/^([-#+])\s*(.+?\(.*?\))\s*(?::\s*(.+))?$/);
      if(!mm)return;
      const sig=mm[2].trim(),ret=mm[3]?jType(mm[3].trim()):'void';
      const needsOv=ifaces.some(i=>i.methods.some(im=>{const x=im.match(/\+\s*(.+?\()/);return x&&sig.startsWith(x[1].trim());}));
      if(isAbsM){if(needsOv)L.push(`    @Override`);L.push(`    public abstract ${ret} ${sig};`);}
      else{
        if(needsOv)L.push(`    @Override`);
        L.push(`    public ${ret} ${sig} {`);
        // Métodos de búsqueda con patrón del estudiante
        if(sig.includes('buscarPor')||sig.includes('buscar')){
          const campo=sig.includes('Posicion')?'posicion':sig.includes('Dorsal')?'dorsal':sig.includes('Formacion')?'formacion':sig.includes('Categoria')?'categoria':sig.includes('Goles')?'goles':'nombre';
          L.push(`        int sw = 0;`);
          L.push(`        System.out.println("Ingrese ${campo}:");`);
          L.push(`        String buscar = leer.nextLine();`);
          L.push(`        for (${cls.name} obj : lista${cls.name}s) {`);
          L.push(`            if (obj.get${campo.charAt(0).toUpperCase()+campo.slice(1)}().equalsIgnoreCase(buscar)) {`);
          L.push(`                sw = 1;`);
          L.push(`                obj.mostrarDatos();`);
          L.push(`            }`);
          L.push(`        }`);
          L.push(`        if (sw == 0) {`);
          L.push(`            System.out.println("No se encontro resultado");`);
          L.push(`        }`);
        } else if(sig.includes('contratar')){
          L.push(`        System.out.println("Digite salario:");`);
          L.push(`        this.salario = leer.nextDouble();`);
          L.push(`        System.out.println("Contratacion realizada con exito");`);
        } else if(sig.includes('renovar')||sig.includes('Renovar')){
          L.push(`        System.out.println("Contrato renovado con exito");`);
        } else if(sig.includes('sumarVictoria')){
          L.push(`        this.ganados++;`);L.push(`        this.puntos += 3;`);
        } else if(sig.includes('sumarEmpate')){
          L.push(`        this.empatados++;`);L.push(`        this.puntos += 1;`);
        } else if(sig.includes('sumarDerrota')){
          L.push(`        this.perdidos++;`);
        } else if(sig.includes('programar')){
          L.push(`        this.estado = "Programado";`);
          L.push(`        System.out.println("Partido programado con exito");`);
        } else if(sig.includes('cancelar')){
          L.push(`        this.estado = "Cancelado";`);
          L.push(`        System.out.println("Partido cancelado");`);
        } else if(sig.includes('getEstado')){
          L.push(`        return this.estado;`);
        } else if(sig.includes('registrarResultado')){
          L.push(`        System.out.println("Digite goles del equipo local:");`);
          L.push(`        this.golesLocal = leer.nextInt();`);
          L.push(`        System.out.println("Digite goles del equipo visitante:");`);
          L.push(`        this.golesVisitante = leer.nextInt();`);
          L.push(`        this.estado = "Finalizado";`);
        } else if(sig.includes('agregarJugador')){
          L.push(`        Jugador j = new Jugador();`);
          L.push(`        j.registrarDatos();`);
          L.push(`        jugadores.add(j);`);
          L.push(`        System.out.println("Jugador agregado al club");`);
        } else if(sig.includes('eliminarJugador')){
          L.push(`        int sw = 0;`);
          L.push(`        System.out.println("Ingrese dorsal del jugador a eliminar:");`);
          L.push(`        int d = leer.nextInt();`);
          L.push(`        for (int i = 0; i < jugadores.size(); i++) {`);
          L.push(`            if (jugadores.get(i).getDorsal() == d) {`);
          L.push(`                jugadores.remove(i);`);
          L.push(`                sw = 1;`);
          L.push(`                System.out.println("Jugador eliminado");`);
          L.push(`                break;`);
          L.push(`            }`);
          L.push(`        }`);
          L.push(`        if (sw == 0) System.out.println("No se encontro el jugador");`);
        } else if(sig.includes('calcularRendimiento')){
          L.push(`        double rendimiento = 0;`);
          L.push(`        if (this.partidosJugados > 0) {`);
          L.push(`            rendimiento = ((double) this.goles / this.partidosJugados) * 100;`);
          L.push(`        }`);
          L.push(`        return rendimiento;`);
        } else if(sig.includes('getResumen')){
          L.push(`        return "Goles: " + goles + " | Asistencias: " + asistencias + " | Rendimiento: " + calcularRendimiento();`);
        } else if(ret!=='void'){
          if(ret==='String')L.push(`        return "";`);
          else if(ret==='boolean')L.push(`        return false;`);
          else if(['int','double','float','long'].includes(ret))L.push(`        return 0;`);
          else if(ret.startsWith('ArrayList'))L.push(`        return new ${ret}();`);
          else L.push(`        return null;`);
        } else {
          L.push(`        // TODO: implementar`);
        }
        L.push(`    }`);
      }
      L.push('');
    });

    // Getters y Setters — estilo del estudiante con salto de línea entre cada par
    if(attrs.length){
      L.push('');
      L.push(`    // Getters y Setters`);
      attrs.forEach(a=>{
        const cap=a.name.charAt(0).toUpperCase()+a.name.slice(1);
        L.push('');
        L.push(`    public ${a.type} get${cap}() {`);
        L.push(`        return ${a.name};`);
        L.push(`    }`);
        L.push('');
        L.push(`    public void set${cap}(${a.type} ${a.name}) {`);
        L.push(`        this.${a.name} = ${a.name};`);
        L.push(`    }`);
      });
    }
  } else {
    cls.methods.filter(m=>!m.startsWith('//')).forEach(line=>{
      const m=line.match(/^([-#+])\s*(.+?\(.*?\))\s*(?::\s*(.+))?$/);
      if(!m)return;
      L.push(`    public ${m[3]?jType(m[3].trim()):'void'} ${m[2].trim()};`);
    });
    L.push('');
  }

  L.push('}');
  return L.join('\n');
}

function genJavaHL(cls){
  return genJavaPlain(cls)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/\b(public|private|protected|abstract|class|interface|extends|implements|return|new|this|super|void|import|package|for|if|else|null|int|double|float|boolean|long|break)\b/g,'<span class="jkw">$1</span>')
    .replace(/\b(String|ArrayList|Scanner)\b/g,'<span class="jtype">$1</span>')
    .replace(/(\/\/[^\n]*)/g,'<span class="jcmt">$1</span>')
    .replace(/(@\w+)/g,'<span class="jann">$1</span>');
}

function renderJava(){
  const body=document.getElementById('java-body');let html='';
  classes.forEach(cls=>{
    const hl=genJavaHL(cls),plain=genJavaPlain(cls);
    const col={abstract:'#60a5fa',interface:'#22c55e',concrete:'#a855f7',teal:'#14b8a6',red:'#ef4444',orange:'#f97316'}[cls.palette]||'#64748b';
    html+=`<div class="java-block"><div class="java-block-head"><span class="java-block-name" style="color:${col}">${cls.name}.java</span><button class="java-copy-btn" onclick="cpJava(${cls.id})">📋 Copiar</button></div><div class="java-code" id="jc-${cls.id}" data-plain="${encodeURIComponent(plain)}">${hl}</div></div>`;
  });
  document.getElementById('java-body').innerHTML=html||'<p style="color:#4a6080;padding:16px;font-size:12px">Sin clases.</p>';
}
function cpJava(id){const el=document.getElementById('jc-'+id);if(!el)return;navigator.clipboard.writeText(decodeURIComponent(el.dataset.plain||'')).then(()=>{const b=event.target;b.textContent='✓';setTimeout(()=>b.textContent='📋 Copiar',1400);});}
function cpAllJava(){navigator.clipboard.writeText(classes.map(c=>genJavaPlain(c)).join('\n\n// ─────────────────────\n\n')).then(()=>{const b=event.target;b.textContent='✓';setTimeout(()=>b.textContent='📋 Todo',1500);});}

function downloadJavaProject(){
  const files=classes.map(c=>({name:c.name+'.java',content:genJavaPlain(c)}));
  let html=`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Liga de Fútbol – Java</title>
<style>body{font-family:'Segoe UI',sans-serif;background:#0f1117;color:#e2e8f0;padding:20px}h1{margin-bottom:4px;color:#fff}p{color:#64748b;margin-bottom:20px;font-size:13px}.file{background:#151e2d;border:1px solid #1a2640;border-radius:10px;margin-bottom:16px;overflow:hidden}.fh{display:flex;justify-content:space-between;align-items:center;padding:10px 16px;background:#0a0e18;border-bottom:1px solid #1a2640}.fn{color:#fde68a;font-family:'Courier New',monospace;font-weight:700;font-size:14px}.cb{padding:4px 12px;background:#1e293b;border:1px solid #2d3f55;border-radius:6px;color:#94a3b8;font-size:12px;cursor:pointer}pre{padding:16px;font-family:'Courier New',monospace;font-size:12px;line-height:1.8;color:#e2e8f0;overflow-x:auto;margin:0}.kw{color:#c084fc}.tp{color:#34d399}.cm{color:#475569;font-style:italic}.an{color:#fbbf24}</style></head><body>
<h1>⚽ Liga de Fútbol – Proyecto Java</h1>
<p>Paquete: <code style="color:#7dd3fc">ligafutbol.modelo</code> — Copia cada archivo en NetBeans</p>`;
  files.forEach((f,i)=>{
    const hi=f.content.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
      .replace(/\b(public|private|protected|abstract|class|interface|extends|implements|return|new|this|super|void|import|package|for|if|else|null|int|double|float|boolean|long|break)\b/g,'<span class="kw">$1</span>')
      .replace(/\b(String|ArrayList|Scanner)\b/g,'<span class="tp">$1</span>')
      .replace(/(\/\/[^\n]*)/g,'<span class="cm">$1</span>')
      .replace(/(@\w+)/g,'<span class="an">$1</span>');
    html+=`<div class="file"><div class="fh"><span class="fn">${f.name}</span><button class="cb" onclick="cp(${i})">📋 Copiar</button></div><pre id="f${i}" data-p="${encodeURIComponent(f.content)}">${hi}</pre></div>`;
  });
  html+=`<script>function cp(i){const el=document.getElementById('f'+i);navigator.clipboard.writeText(decodeURIComponent(el.dataset.p)).then(()=>{const b=event.target;b.textContent='✓';setTimeout(()=>b.textContent='📋 Copiar',1500)});}<\/script></body></html>`;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));a.download='LigaFutbol-Java.html';a.click();URL.revokeObjectURL(a.href);
}

// ── DOWNLOAD JPG ──
function downloadJPG(){
  const btn=document.querySelector('[onclick="downloadJPG()"]');btn.textContent='⏳';btn.disabled=true;
  let minX=Infinity,minY=Infinity,maxX=0,maxY=0;
  classes.forEach(c=>{const el=gEl(c.id);if(!el)return;minX=Math.min(minX,c.x);minY=Math.min(minY,c.y);maxX=Math.max(maxX,c.x+el.offsetWidth);maxY=Math.max(maxY,c.y+el.offsetHeight);});
  const pad=80,wrap=document.getElementById('canvas-wrap'),ww=wrap.clientWidth,wh=wrap.clientHeight;
  const sX=vpX,sY=vpY,sS=vpScale;
  const fitScale=Math.min(1.4,Math.min(ww/(maxX-minX+pad*2),wh/(maxY-minY+pad*2)));
  vpScale=fitScale;vpX=pad*fitScale-minX*fitScale;vpY=pad*fitScale-minY*fitScale;applyVP();
  document.querySelectorAll('.overlay-panel').forEach(p=>p.classList.remove('open'));
  setTimeout(()=>{
    html2canvas(wrap,{backgroundColor:bwMode?'#f8f8f8':'#080c14',scale:2,useCORS:true,logging:false,width:ww,height:wh}).then(canvas=>{
      const a=document.createElement('a');a.download=`uml-liga${bwMode?'-bn':''}.jpg`;a.href=canvas.toDataURL('image/jpeg',0.95);a.click();
    }).finally(()=>{vpX=sX;vpY=sY;vpScale=sS;applyVP();btn.textContent='⬇ JPG';btn.disabled=false;});
  },400);
}

// ── INIT ──
(function init(){
  const wrap=document.getElementById('canvas-wrap');
  wrap.addEventListener('mousedown',onCD);wrap.addEventListener('mousemove',onCM);
  wrap.addEventListener('mouseup',onCU);wrap.addEventListener('mouseleave',onCU);
  wrap.addEventListener('wheel',onWhl,{passive:false});
  wrap.addEventListener('touchstart',onCT,{passive:false});
  wrap.addEventListener('touchmove',onCTM,{passive:false});
  wrap.addEventListener('touchend',onCTE,{passive:false});

  try{const s=localStorage.getItem('uml-liga-local');if(s){const p=JSON.parse(s);if(p.classes&&p.classes.length>0){classes=p.classes;relations=p.relations||[];}}}catch(e){}

  doRender();
  setTimeout(centerView,150);setTimeout(centerView,500);setTimeout(centerView,1000);
  setMode('select');
  setSyncUI('ok','💾 Guardado local');
})();
