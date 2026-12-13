const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
out.segs = la.map(l=>({ id:l.getState_PrimitiveId().slice(-6), net:l.getState_Net?.(), y:l.getState_Layer?.(), x1:Math.round(l.getState_StartX()), y1:Math.round(l.getState_StartY()), x2:Math.round(l.getState_EndX()), y2:Math.round(l.getState_EndY()) }));
return out;
