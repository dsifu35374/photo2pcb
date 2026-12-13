const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),900,r));
// 清线/过孔
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const lids=(Array.isArray(lines)?lines:[]).map(l=>l.getState_PrimitiveId());
const vids=(Array.isArray(vias)?vias:[]).map(v=>v.getState_PrimitiveId());
if (lids.length) await eda.pcb_PrimitiveLine.delete(lids);
if (vids.length) await eda.pcb_PrimitiveVia.delete(vids);
// 布局（板 x2792..4157, y-827..-2）
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const byRef = {};
for (const c of (Array.isArray(comps)?comps:[])) byRef[c.getState_Designator()] = c;
const layout = {
  J1: { x: 3060, y: -560 },   // Type-C 左缘，垂直居中
  R4: { x: 2960, y: -300 },   // CC1 下拉，与J1留够间距
  R5: { x: 2960, y: -380 },   // CC2 下拉
  U1: { x: 3560, y: -480 },   // 555 中央
  C2: { x: 3560, y: -250 },   // 去耦，贴U1上侧
  R1: { x: 3870, y: -350 },   // 定时
  R2: { x: 3870, y: -460 },
  C1: { x: 3870, y: -570 },
  D1: { x: 4060, y: -560 },   // 呼吸LED
  D2: { x: 3820, y: -170 },   // 电源LED
  R3: { x: 3680, y: -170 }    // 电源LED限流
};
const res = [];
for (const [ref, p] of Object.entries(layout)) {
  const c = byRef[ref];
  if (!c) { res.push({ref, err:'not found'}); continue; }
  try { await eda.pcb_PrimitiveComponent.modify(c.getState_PrimitiveId(), { x:p.x, y:p.y, rotation:0, layer:1 }); res.push({ref, ok:true}); }
  catch(e) { res.push({ref, err:e.message}); }
}
out.moved = res;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),900,r));
const job = await eda.pcb_Document.startAutoRouting({ cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45, optimization: EPCB_AutoRoutingOptimization.COMPLETION });
out.jobId = job?.jobId;
return out;
