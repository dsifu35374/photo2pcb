const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),600,r));
const lines = await eda.pcb_PrimitiveLine.getAll();
out.tracks=(Array.isArray(lines)?lines:[]).map(l=>({net:l.getState_Net?.()||'', L:l.getState_Layer?.(), w:Math.round(l.getState_LineWidth?.()), a:[Math.round(l.getState_StartX()),Math.round(l.getState_StartY())], b:[Math.round(l.getState_EndX()),Math.round(l.getState_EndY())]}));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
out.pads=[];
for (const c of (Array.isArray(comps)?comps:[])) {
  const ps = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  for (const p of (Array.isArray(ps)?ps:[])) { const g=p.getState_Pad?.(); if(!g) continue;
    out.pads.push({k:c.getState_Designator()+'.'+String(p.getState_PadNumber?.()), x:Math.round(p.getState_X()), y:Math.round(p.getState_Y()), w:g[1], h:g[2], net:p.getState_Net?.()||'', hole:p.getState_Hole?.()}); }
}
return out;
