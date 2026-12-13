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
    const g = p.getState_Pad?.();
    if (!g || !Array.isArray(g)) continue;
    if (p.getState_Hole?.() != null) continue; // 只算贴片焊盘
    pads.push({ref:c.getState_Designator(), n:String(p.getState_PadNumber?.()), x:p.getState_X(), y:p.getState_Y(),
      rot:(p.getState_Rotation?.()||0), w:g[1], h:g[2], shape:g[0]});
  }
}
out.padCount = pads.length;
for (const v of va) {
  const vx=v.getState_X(), vy=v.getState_Y(), vr=(v.getState_Diameter?.()||24)/2;
  let best=null;
  for (const p of pads) {
    const hw=p.w/2, hh=p.h/2;
    const dx=Math.max(Math.abs(vx-p.x)-hw, 0);
    const dy=Math.max(Math.abs(vy-p.y)-hh, 0);
    const dist=Math.sqrt(dx*dx+dy*dy);
    const gap=dist-vr;
    if (!best || gap<best.gap) best={gap:+gap.toFixed(1), ref:p.ref+'.'+p.n, padx:+p.x.toFixed(0), pady:+p.y.toFixed(0), inside:(Math.abs(vx-p.x)<hw&&Math.abs(vy-p.y)<hh)};
  }
  out.gap.push({via:v.getState_PrimitiveId().slice(-8), x:+vx.toFixed(0), y:+vy.toFixed(0), net:v.getState_Net?.(), minGap:best.gap, to:best.ref, inside:best.inside});
}
return out;
