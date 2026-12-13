const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),700,r));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const u1 = (Array.isArray(comps)?comps:[]).find(c=>c.getState_Designator()==='U1');
await eda.pcb_PrimitiveComponent.modify(u1.getState_PrimitiveId(), { x:3620, y:-620, rotation:0, layer:1 });
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),700,r));
const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(u1.getState_PrimitiveId());
out.pads = (Array.isArray(pads)?pads:[]).map(p=>({n:String(p.getState_PadNumber?.()), net:p.getState_Net?.(), x:Math.round(p.getState_X()), y:Math.round(p.getState_Y())})).sort((a,b)=>a.n.localeCompare(b.n));
// 清空全部走线与过孔，准备重布
for (let i=0;i<3;i++){ const cur=await eda.pcb_PrimitiveLine.getAll(); const k=(Array.isArray(cur)?cur:[]).map(l=>l.getState_PrimitiveId()); if(!k.length) break; await eda.pcb_PrimitiveLine.delete(k); }
for (let i=0;i<3;i++){ const cur=await eda.pcb_PrimitiveVia.getAll(); const k=(Array.isArray(cur)?cur:[]).map(v=>v.getState_PrimitiveId()); if(!k.length) break; await eda.pcb_PrimitiveVia.delete(k); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c'+Math.random(),500,r));
const job = await eda.pcb_Document.startAutoRouting({ cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45, optimization: EPCB_AutoRoutingOptimization.COMPLETION });
out.jobId = job?.jobId;
return out;
