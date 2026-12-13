const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const lines = await eda.pcb_PrimitiveLine.getAll();
for (const l of (Array.isArray(lines)?lines:[])) {
  const id=l.getState_PrimitiveId();
  if (id.endsWith('e1049')||id.endsWith('e1185')||id.endsWith('e1111'))
    out[id]=[l.getState_Net?.(), 'L'+l.getState_Layer?.(), Math.round(l.getState_LineWidth?.()), [Math.round(l.getState_StartX()),Math.round(l.getState_StartY())], [Math.round(l.getState_EndX()),Math.round(l.getState_EndY())]];
}
return out;
