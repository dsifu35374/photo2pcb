const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),700,r));
const vias = await eda.pcb_PrimitiveVia.getAll();
out.vias = (Array.isArray(vias)?vias:[]).map(v=>({id:v.getState_PrimitiveId(), x:+v.getState_X().toFixed(2), y:+v.getState_Y().toFixed(2), net:v.getState_Net?.(), dia:v.getState_ViaDiameter?.(), hole:v.getState_HoleSize?.()}));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const list = Array.isArray(comps)?comps:[];
out.pads=[];
for (const c of list) {
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  for (const p of (Array.isArray(pads)?pads:[])) {
    const hole = p.getState_Hole?.();
    out.pads.push({
      ref:c.getState_Designator(), n:String(p.getState_PadNumber?.()), net:p.getState_Net?.()||'',
      x:+p.getState_X().toFixed(2), y:+p.getState_Y().toFixed(2),
      w: p.getState_Width?.(), h: p.getState_Height?.(),
      hole: hole, layer:p.getState_Layer?.()
    });
  }
}
// 测一个焊盘的可用方法名
if (list[0]) { const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(list[0].getState_PrimitiveId());
  const p0=(Array.isArray(pads)?pads:[])[0];
  if(p0){ const ms=[]; let o=p0; for(let i=0;i<3&&o;i++){ ms.push(...Object.getOwnPropertyNames(o).filter(k=>/^get/.test(k))); o=Object.getPrototypeOf(o);} out.padMethods=[...new Set(ms)]; }
}
return out;
