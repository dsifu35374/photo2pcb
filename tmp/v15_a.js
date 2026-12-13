const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),800,r));
// 1) 清掉旧走线/过孔/覆铜/丝印文字
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
if (la.length) await eda.pcb_PrimitiveLine.delete(la.map(l=>l.getState_PrimitiveId()));
const vias = await eda.pcb_PrimitiveVia.getAll();
const va = Array.isArray(vias)?vias:[];
if (va.length) await eda.pcb_PrimitiveVia.delete(va.map(v=>v.getState_PrimitiveId()));
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
try { const ss = await eda.pcb_PrimitiveString.getAll(); const sa=(Array.isArray(ss)?ss:[]).map(s=>s.getState_PrimitiveId()); if(sa.length) await eda.pcb_PrimitiveString.delete(sa); } catch(e) {}
out.cleared = { tracks: la.length, vias: va.length, pours: pa.length };
// 2) Type-C 贴边：插口朝下(y-)，母座下沿距板底约 0.5mm；左侧留 1mm
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const byRef = {};
for (const c of (Array.isArray(comps)?comps:[])) byRef[c.getState_Designator()] = c;
const layout = {
  J1: { x: 3024, y: -850, rotation: 0 },
  R4: { x: 2960, y: -455, rotation: 0 },
  R5: { x: 3092, y: -455, rotation: 0 },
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
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),1000,r));
// 校验 J1 实际边界
const j1 = byRef['J1'];
const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(j1.getState_PrimitiveId());
const parr = Array.isArray(pads)?pads:[];
let minx=1e9,maxx=-1e9,miny=1e9,maxy=-1e9;
for (const p of parr) { const x=p.getState_X(), y=p.getState_Y(); minx=Math.min(minx,x); maxx=Math.max(maxx,x); miny=Math.min(miny,y); maxy=Math.max(maxy,y); }
out.j1PadRange = { minx:Math.round(minx), maxx:Math.round(maxx), miny:Math.round(miny), maxy:Math.round(maxy) };
out.clearToEdge = { left: Math.round(minx-2792), bottom: Math.round(miny-(-1002)), right: Math.round(4392-maxx), top: Math.round(-2-maxy) };
const job = await eda.pcb_Document.startAutoRouting({ cornerStyle: EPCB_AutoRoutingCornerStyle.DEGREE_45, optimization: EPCB_AutoRoutingOptimization.COMPLETION });
out.jobId = job?.jobId;
return out;
