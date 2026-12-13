const out = {};
// 清线清铜，重新布局
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const lids=(Array.isArray(lines)?lines:[]).map(l=>l.getState_PrimitiveId());
const vids=(Array.isArray(vias)?vias:[]).map(v=>v.getState_PrimitiveId());
if (lids.length) await eda.pcb_PrimitiveLine.delete(lids);
if (vids.length) await eda.pcb_PrimitiveVia.delete(vids);
// 板框 x2792..4157, y-827..-2
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const byRef = {};
for (const c of (Array.isArray(comps)?comps:[])) byRef[c.getState_Designator()] = c;
const layout = {
  J1:  { x: 2920, y: -560, r: 0 },   // Type-C 左缘
  D2:  { x: 3150, y: -300, r: 0 },   // 电源LED 上
  R3:  { x: 3150, y: -400, r: 0 },
  U1:  { x: 3500, y: -480, r: 0 },   // 555 中央
  C2:  { x: 3500, y: -700, r: 0 },   // 去耦 下
  R1:  { x: 3850, y: -360, r: 0 },   // 定时
  R2:  { x: 3850, y: -470, r: 0 },
  C1:  { x: 3850, y: -580, r: 0 },
  D1:  { x: 4080, y: -480, r: 0 }    // 呼吸LED 右缘
};
const res = [];
for (const [ref, p] of Object.entries(layout)) {
  const c = byRef[ref];
  if (!c) { res.push({ref, err:'not found'}); continue; }
  try { await eda.pcb_PrimitiveComponent.modify(c.getState_PrimitiveId(), { x: p.x, y: p.y, rotation: p.r, layer: 1 }); res.push({ref, x:p.x, y:p.y}); }
  catch(e) { res.push({ref, err:e.message}); }
}
out.placed = res;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),800,r));
const job = await eda.pcb_Document.startAutoRouting({ cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45, optimization: EPCB_AutoRoutingOptimization.COMPLETION });
out.jobId = job?.jobId;
return out;
