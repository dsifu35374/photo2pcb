const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const B = { x1: 2792, x2: 4392, y1: -1002, y2: -2 };
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const list = Array.isArray(comps)?comps:[];
const allPads = [];
const slotInfo = [];
for (const c of list) {
  const ref = c.getState_Designator();
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  for (const p of (Array.isArray(pads)?pads:[])) {
    const pad = p.getState_Pad?.() || [];
    const hole = p.getState_Hole?.();
    let w = 0, h = 0;
    if (pad[0] === 'RECT' || pad[0] === 'OVAL') { w = pad[1]; h = pad[2]; }
    else if (pad[0] === 'ELLIPSE' || pad[0] === 'CIRCLE') { w = pad[1]; h = pad[1]; }
    else if (pad[0] === 'POLYGON') {
      const pts = pad[1] || [];
      let xs=[], ys=[];
      for (let i=0;i<pts.length;i++){ if(typeof pts[i]==='number' && typeof pts[i+1]==='number'){ xs.push(pts[i]); ys.push(pts[i+1]); i++; } }
      if (xs.length) { w = Math.max(...xs)-Math.min(...xs); h = Math.max(...ys)-Math.min(...ys); }
    }
    const px = p.getState_X(), py = p.getState_Y();
    const d = Math.min(px - w/2 - B.x1, B.x2 - (px + w/2), py - h/2 - B.y1, B.y2 - (py + h/2));
    allPads.push({ ref, n:String(p.getState_PadNumber?.()||''), x:Math.round(px), y:Math.round(py), w:Math.round(w*10)/10, h:Math.round(h*10)/10, edge:Math.round(d*10)/10, net:p.getState_Net?.()||'' });
    if (hole && hole[0] === 'SLOT') {
      slotInfo.push({ ref, n:String(p.getState_PadNumber?.()||''), holeW:hole[1], holeH:hole[2], padW:w, padH:h, edge:Math.round(d*10)/10, annularX:Math.round((w-hole[1])/2*10)/10, annularY:Math.round((h-hole[2])/2*10)/10 });
    }
  }
}
out.padCount = allPads.length;
out.nearestEdge = allPads.slice().sort((a,b)=>a.edge-b.edge).slice(0,6);
out.slots = slotInfo;
// 元件间最小焊盘间距
const byRef = {};
for (const p of allPads) (byRef[p.ref]=byRef[p.ref]||[]).push(p);
const pairs = [];
const refs = Object.keys(byRef);
for (let i=0;i<refs.length;i++) for (let j=i+1;j<refs.length;j++) {
  let min = 1e9, at='';
  for (const a of byRef[refs[i]]) for (const b of byRef[refs[j]]) {
    const gap = Math.hypot(a.x-b.x, a.y-b.y) - (Math.max(a.w,b.w)/2 + Math.max(a.h,b.h)/2)/2;
    if (gap < min) { min = gap; at = a.ref+'.'+a.n+' / '+b.ref+'.'+b.n; }
  }
  pairs.push({ pair: refs[i]+'-'+refs[j], gap: Math.round(min), at });
}
out.closestComps = pairs.sort((a,b)=>a.gap-b.gap).slice(0,8);
// 走线宽度分布
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
const widths = {};
for (const l of la) { const w = Math.round((l.getState_LineWidth?.()||0)*10)/10; widths[w]=(widths[w]||0)+1; }
out.lineWidths = widths;
const vias = await eda.pcb_PrimitiveVia.getAll();
out.vias = (Array.isArray(vias)?vias:[]).map(v=>({x:Math.round(v.getState_X()),y:Math.round(v.getState_Y()),net:v.getState_Net?.(),d:v.getState_ViaDiameter?.(),hole:v.getState_HoleSize?.()}));
// 丝印
try { const ss = await eda.pcb_PrimitiveString.getAll(); out.silk = (Array.isArray(ss)?ss:[]).map(s=>({t:s.getState_Text?.(), x:Math.round(s.getState_X?.()), y:Math.round(s.getState_Y?.()), size:s.getState_FontSize?.()})); } catch(e){ out.silkErr=e.message; }
return out;
