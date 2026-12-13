const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),600,r));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const list = Array.isArray(comps)?comps:[];
const rows = [];
const padAll = {};
for (const c of list) {
  const ref = c.getState_Designator();
  let other = null;
  try { other = c.getState_OtherProperty?.(); } catch(e){}
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  const pa = Array.isArray(pads)?pads:[];
  padAll[ref] = pa.map(p=>({n:String(p.getState_PadNumber?.()||''), net:p.getState_Net?.()||'', layer:p.getState_Layer?.(), x:Math.round(p.getState_X()), y:Math.round(p.getState_Y())}));
  rows.push({
    ref,
    mfr: c.getState_ManufacturerId?.(),
    lcsc: c.getState_SupplierId?.(),
    x: Math.round(c.getState_X()),
    y: Math.round(c.getState_Y()),
    rot: c.getState_Rotation?.(),
    layer: c.getState_Layer?.(),
    other: other ? JSON.stringify(other).slice(0,120) : null
  });
}
out.comps = rows.sort((a,b)=>a.ref.localeCompare(b.ref));
out.pads = padAll;
// 网络清单
const nets = {};
for (const [ref, pa] of Object.entries(padAll)) for (const p of pa) { if(!p.net) continue; (nets[p.net] = nets[p.net]||[]).push(ref+'.'+p.n); }
out.nets = nets;
return out;
