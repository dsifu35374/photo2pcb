const out = {t0:Date.now()};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('p-'+Math.random(),900,r));
out.t1 = Date.now();
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const arr = Array.isArray(comps)?comps:[];
out.comps = arr.map(c=>({ ref:c.getState_Designator(), x:Math.round(c.getState_X()), y:Math.round(c.getState_Y()), rot:c.getState_Rotation?.(), layer:c.getState_Layer?.() }));
out.t2 = Date.now();
const j1 = arr.find(c=>c.getState_Designator()==='J1');
if (j1) {
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(j1.getState_PrimitiveId());
  const pa = Array.isArray(pads)?pads:[];
  out.j1pads = pa.map(p=>({n:String(p.getState_PadNumber?.()??''), net:p.getState_Net?.(), x:Math.round(p.getState_X?.()), y:Math.round(p.getState_Y?.())}));
}
out.t3 = Date.now();
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
const byNet = {};
for (const l of la) { const n=l.getState_Net?.()??'(none)'; byNet[n]=(byNet[n]||0)+1; }
out.lines = la.length; out.lineNets = byNet; out.t4=Date.now();
const vias = await eda.pcb_PrimitiveVia.getAll();
const va = Array.isArray(vias)?vias:[];
const vNet = {};
for (const v of va) { const n=v.getState_Net?.()??'(none)'; vNet[n]=(vNet[n]||0)+1; }
out.vias = va.length; out.viaNets = vNet; out.t5=Date.now();
const pours = await eda.pcb_PrimitivePour.getAll();
out.pours = (Array.isArray(pours)?pours:[]).map(p=>({id:p.getState_PrimitiveId(), net:p.getState_Net?.(), layer:p.getState_Layer?.()}));
out.t6=Date.now();
return out;
