const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const list = Array.isArray(comps)?comps:[];
const j1 = list.find(c=>c.getState_Designator()==='J1');
const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(j1.getState_PrimitiveId());
out.j1 = (Array.isArray(pads)?pads:[]).map(p=>({
  n:String(p.getState_PadNumber?.()),
  net:p.getState_Net?.(),
  layer:p.getState_Layer?.(),
  pad:p.getState_Pad?.(),
  hole:p.getState_Hole?.(),
  metal:p.getState_Metallization?.(),
  x:Math.round(p.getState_X()), y:Math.round(p.getState_Y())
}));
const u1 = list.find(c=>c.getState_Designator()==='U1');
const up = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(u1.getState_PrimitiveId());
out.u1 = (Array.isArray(up)?up:[]).slice(0,3).map(p=>({n:String(p.getState_PadNumber?.()), net:p.getState_Net?.(), layer:p.getState_Layer?.(), pad:p.getState_Pad?.(), hole:p.getState_Hole?.()}));
return out;
