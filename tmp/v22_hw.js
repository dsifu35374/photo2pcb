const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const list = Array.isArray(comps)?comps:[];
const res=[];
for (const c of list) {
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  for (const p of (Array.isArray(pads)?pads:[])) {
    if ((p.getState_Net?.()||'') !== 'GND') continue;
    res.push({ ref:c.getState_Designator(), pad:String(p.getState_PadNumber?.()), id:(p.getState_PrimitiveId()||'').slice(-6), x:Math.round(p.getState_X()), y:Math.round(p.getState_Y()), hw:p.getState_HeatWelding?.(), type:p.getState_PadType?.(), layer:p.getState_Layer?.() });
  }
}
out.gndPads = res;
return out;
