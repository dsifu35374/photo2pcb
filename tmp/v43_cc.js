const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const list = Array.isArray(comps)?comps:[];
for (const c of list) {
  const ref = c.getState_Designator();
  if (!['R4','R5','J1','R1','R6'].includes(ref)) continue;
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  out[ref] = {
    name: c.getState_Name?.(),
    mfr: c.getState_ManufacturerId?.(),
    sup: c.getState_SupplierId?.(),
    pads: (Array.isArray(pads)?pads:[]).filter(p=>['1','2','A5','B5','A4B9','B4A9','A1B12','B1A12'].includes(String(p.getState_PadNumber?.()))).map(p=>({n:String(p.getState_PadNumber?.()), net:p.getState_Net?.()}))
  };
}
return out;
