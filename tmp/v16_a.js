const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),800,r));
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
if (la.length) await eda.pcb_PrimitiveLine.delete(la.map(l=>l.getState_PrimitiveId()));
const vias = await eda.pcb_PrimitiveVia.getAll();
const va = Array.isArray(vias)?vias:[];
if (va.length) await eda.pcb_PrimitiveVia.delete(va.map(v=>v.getState_PrimitiveId()));
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
out.cleared = { tracks: la.length, vias: va.length, pours: pa.length };
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const byRef = {};
for (const c of (Array.isArray(comps)?comps:[])) byRef[c.getState_Designator()] = c;
const layout = {
  J1: { x: 3024, y: -810, rotation: 0 },
  R4: { x: 2975, y: -500, rotation: 90 },
  R5: { x: 3093, y: -500, rotation: 90 },
  U1: { x: 3620, y: -620, rotation: 0 },
  C2: { x: 3620, y: -330, rotation: 0 },
  C3: { x: 3900, y: -760, rotation: 0 },
  R1: { x: 3900, y: -620, rotation: 0 },
  R2: { x: 4050, y: -620, rotation: 0 },
  C1: { x: 4200, y: -620, rotation: 0 },
  R6: { x: 4050, y: -760, rotation: 0 },
  D1: { x: 4200, y: -760, rotation: 0 },
  D2: { x: 3500, y: -200, rotation: 0 },
  R3: { x: 3380, y: -200, rotation: 0 }
};
const moved = [];
for (const [ref, p] of Object.entries(layout)) {
  const c = byRef[ref];
  if (!c) { moved.push(ref + ':missing'); continue; }
  try { await eda.pcb_PrimitiveComponent.modify(c.getState_PrimitiveId(), { x: p.x, y: p.y, rotation: p.rotation, layer: 1 }); moved.push(ref); }
  catch(e) { moved.push(ref + ':ERR ' + e.message); }
}
out.moved = moved;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),1200,r));
// R4/R5 焊盘落位（确认 GND 端在上方）
for (const ref of ['R4','R5']) {
  const c = byRef[ref];
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  out[ref] = (Array.isArray(pads)?pads:[]).map(p=>({n:String(p.getState_PadNumber?.()??''), net:p.getState_Net?.(), x:Math.round(p.getState_X()), y:Math.round(p.getState_Y())}));
}
const job = await eda.pcb_Document.startAutoRouting({ cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45, optimization: EPCB_AutoRoutingOptimization.COMPLETION });
out.jobId = job?.jobId;
return out;
