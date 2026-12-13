const out={t:[]};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const lines = await eda.pcb_PrimitiveLine.getAll();
for (const l of (Array.isArray(lines)?lines:[])) {
  const n=l.getState_Net?.()||'';
  if (!['CV','NET_OUT'].includes(n)) continue;
  out.t.push({n, L:l.getState_Layer?.(), w:Math.round(l.getState_LineWidth?.()), a:[Math.round(l.getState_StartX()),Math.round(l.getState_StartY())], b:[Math.round(l.getState_EndX()),Math.round(l.getState_EndY())], id:l.getState_PrimitiveId()});
}
return out;
