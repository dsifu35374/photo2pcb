const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const list = Array.isArray(comps)?comps:[];
out.comps = list.map(c=>[c.getState_Designator(), c.getState_ManufacturerId?.(), c.getState_SupplierId?.(), Math.round(c.getState_X()), Math.round(c.getState_Y())].join('|')).sort();
const nets={};
for (const c of list) {
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  for (const p of (Array.isArray(pads)?pads:[])) { const n=p.getState_Net?.()||''; if(!n) continue; (nets[n]=nets[n]||[]).push(c.getState_Designator()+'.'+String(p.getState_PadNumber?.())); }
}
out.nets = Object.keys(nets).sort().map(k=>k+': '+nets[k].join(', '));
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
out.tracks = { total: la.length, top: la.filter(l=>l.getState_Layer?.()===1).length, bottom: la.filter(l=>l.getState_Layer?.()===2).length };
out.vias = (await eda.pcb_PrimitiveVia.getAll()||[]).length;
out.pours = (await eda.pcb_PrimitivePour.getAll()||[]).map(p=>({layer:p.getState_Layer?.(),net:p.getState_Net?.()}));
out.fills = (await eda.pcb_PrimitivePoured.getAll()||[]).length;
out.rats = (await eda.pcb_Document.getRatlines())?.total ?? -1;
const d = await eda.pcb_Drc.check(true,false,true);
out.drc = Array.isArray(d)?d.length:String(d);
try { out.silk = (await eda.pcb_PrimitiveString.getAll()||[]).map(s=>s.getState_Text?.()); } catch(e){}
return out;
