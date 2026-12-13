const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),900,r));
// 清线/过孔/覆铜/丝印
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const lids=(Array.isArray(lines)?lines:[]).map(l=>l.getState_PrimitiveId());
const vids=(Array.isArray(vias)?vias:[]).map(v=>v.getState_PrimitiveId());
if (lids.length) await eda.pcb_PrimitiveLine.delete(lids);
if (vids.length) await eda.pcb_PrimitiveVia.delete(vids);
const pours = await eda.pcb_PrimitivePour.getAll();
const pids=(Array.isArray(pours)?pours:[]).map(p=>p.getState_PrimitiveId());
if (pids.length) await eda.pcb_PrimitivePour.delete(pids);
try { const ss = await eda.pcb_PrimitiveString.getAll(); const sids=(Array.isArray(ss)?ss:[]).map(s=>s.getState_PrimitiveId()); if(sids.length) await eda.pcb_PrimitiveString.delete(sids); } catch(e) {}
// 新板框 1600x1000：x2792..4392, y-1002..-2
const pls = await eda.pcb_PrimitivePolyline.getAll();
const l11=(Array.isArray(pls)?pls:[]).filter(p=>p.getState_Layer()===11).map(p=>p.getState_PrimitiveId());
if (l11.length) await eda.pcb_PrimitivePolyline.delete(l11);
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2792, -2, 1600, 1000, 0, 0]);
await eda.pcb_PrimitivePolyline.create('', 11, poly, 10, false);
// 布局
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const byRef = {};
for (const c of (Array.isArray(comps)?comps:[])) byRef[c.getState_Designator()] = c;
const layout = {
  J1:  { x: 3080, y: -700 },
  R4:  { x: 2920, y: -400 }, R5: { x: 3050, y: -400 },
  U1:  { x: 3620, y: -620 },
  C2:  { x: 3620, y: -330 },
  C3:  { x: 3900, y: -760 },
  R1:  { x: 3900, y: -620 }, R2: { x: 4050, y: -620 }, C1: { x: 4200, y: -620 },
  R6:  { x: 4050, y: -760 }, D1: { x: 4200, y: -760 },
  D2:  { x: 3500, y: -200 }, R3: { x: 3380, y: -200 }
};
const moved = [];
for (const [ref,p] of Object.entries(layout)) {
  const c = byRef[ref];
  if (!c) { moved.push({ref, err:'not found'}); continue; }
  try { await eda.pcb_PrimitiveComponent.modify(c.getState_PrimitiveId(), { x:p.x, y:p.y, rotation:0, layer:1 }); moved.push(ref); }
  catch(e) { moved.push({ref, err:e.message}); }
}
out.moved = moved;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),900,r));
const job = await eda.pcb_Document.startAutoRouting({ cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45, optimization: EPCB_AutoRoutingOptimization.COMPLETION });
out.jobId = job?.jobId;
return out;
