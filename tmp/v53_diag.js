const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),600,r));
const lines = await eda.pcb_PrimitiveLine.getAll();
out.tracks=(Array.isArray(lines)?lines:[]).filter(l=>['NET_DIS','NET_RC2'].includes(l.getState_Net?.()||'')).map(l=>{
  const id=l.getState_PrimitiveId();
  return {id:id, sfx:id.slice(-5), net:l.getState_Net?.(), L:l.getState_Layer?.(), a:[Math.round(l.getState_StartX()),Math.round(l.getState_StartY())], b:[Math.round(l.getState_EndX()),Math.round(l.getState_EndY())]};
});
const vias = await eda.pcb_PrimitiveVia.getAll();
out.vias=(Array.isArray(vias)?vias:[]).map(v=>({id:v.getState_PrimitiveId().slice(-5),net:v.getState_Net?.(),x:Math.round(v.getState_X()),y:Math.round(v.getState_Y())}));
const d = await eda.pcb_Drc.check(true,false,true);
for (const g of (Array.isArray(d)?d:[])) if (/Spacing|Clearance/i.test(g.name)) { out.clrDet=[]; for (const c of (g.list||[])) for (const e of (c.list||[])) out.clrDet.push({cat:c.name,o1:e.obj1,o2:e.obj2,pos:e.pos, objs:e.objs}); }
return out;
