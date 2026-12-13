const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const d0 = await eda.pcb_Drc.check(true,false,true);
for (const g of (Array.isArray(d0)?d0:[])) if (g.name==='Connection Error') for (const net of (g.list||[])) {
  out.detail = (net.list||[]).map(e=>({t:e.errorObjType, o1:e.obj1, pos:e.pos, objs:e.objs}));
}
// 列出所有 GND 线端点，方便对照
const lines = await eda.pcb_PrimitiveLine.getAll();
out.gnd = (Array.isArray(lines)?lines:[]).filter(l=>(l.getState_Net?.()||'')==='GND').map(l=>({id:l.getState_PrimitiveId().slice(-6), x1:Math.round(l.getState_StartX()), y1:Math.round(l.getState_StartY()), x2:Math.round(l.getState_EndX()), y2:Math.round(l.getState_EndY())}));
return out;
