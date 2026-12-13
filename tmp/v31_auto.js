const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),600,r));
// 清掉全部走线，重新自动布线（这次不删 GND，而是之后按长度筛）
for (let i=0;i<3;i++){
  const cur = await eda.pcb_PrimitiveLine.getAll();
  const k = (Array.isArray(cur)?cur:[]).map(l=>l.getState_PrimitiveId());
  if (!k.length) break;
  await eda.pcb_PrimitiveLine.delete(k);
}
const v = await eda.pcb_PrimitiveVia.getAll();
if (Array.isArray(v) && v.length) await eda.pcb_PrimitiveVia.delete(v.map(x=>x.getState_PrimitiveId()));
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),600,r));
const job = await eda.pcb_Document.startAutoRouting({ cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45, optimization: EPCB_AutoRoutingOptimization.COMPLETION });
out.jobId = job?.jobId;
return out;
