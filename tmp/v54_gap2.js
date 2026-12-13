const out={gap:[]};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),600,r));
const vias = await eda.pcb_PrimitiveVia.getAll();
const va = Array.isArray(vias)?vias:[];
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const pads=[];
for (const c of (Array.isArray(comps)?comps:[])) {
  const ps = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  for (const p of (Array.isArray(ps)?ps:[])) {
    const g=p.getState_Pad?.(); if(!g||!Array.isArray(g)) continue;
    if (p.getState_Hole?.()!=null) continue;
    pads.push({k:c.getState_Designator()+'.'+String(p.getState_PadNumber?.()), x:p.getState_X(), y:p.getState_Y(), w:g[1], h:g[2]});
  }
}
out.padCount=pads.length;
for (const v of va) {
  const vx=v.getState_X(), vy=v.getState_Y(), vr=(v.getState_Diameter?.()||24)/2;
  let best=null;
  for (const p of pads) {
    const dx=Math.max(Math.abs(vx-p.x)-p.w/2,0), dy=Math.max(Math.abs(vy-p.y)-p.h/2,0);
    const gap=Math.hypot(dx,dy)-vr;
    if(!best||gap<best.gap) best={gap:+gap.toFixed(1), k:p.k};
  }
  // 到最近过孔
  let nearV=null;
  for (const o of va) { if (o===v) continue;
    const d=Math.hypot(vx-o.getState_X(), vy-o.getState_Y())-12-12;
    if(!nearV||d<nearV.d) nearV={d:+d.toFixed(1), net:o.getState_Net?.()}; }
  out.gap.push({net:v.getState_Net?.(), x:Math.round(vx), y:Math.round(vy), gap:best.gap, to:best.k, nearVia:nearV.d, nearViaNet:nearV.net});
}
return out;
