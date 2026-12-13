const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),600,r));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const list = Array.isArray(comps)?comps:[];
const nets={};
out.comps=[];
for (const c of list) {
  const ref=c.getState_Designator();
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  const pa=(Array.isArray(pads)?pads:[]).map(p=>({n:String(p.getState_PadNumber?.()),net:p.getState_Net?.()||'',x:Math.round(p.getState_X()),y:Math.round(p.getState_Y())}));
  for (const p of pa) if (p.net) (nets[p.net]=nets[p.net]||[]).push(ref+'.'+p.n);
  out.comps.push({ref, mfr:c.getState_ManufacturerId?.()||'', lcsc:c.getState_SupplierId?.()||'', x:Math.round(c.getState_X()), y:Math.round(c.getState_Y()), rot:c.getState_Rotation?.(), pads:pa});
}
out.comps.sort((a,b)=>a.ref.localeCompare(b.ref));
out.nets=Object.keys(nets).sort().map(k=>k+': '+nets[k].join(','));
const lines=await eda.pcb_PrimitiveLine.getAll();
const la=Array.isArray(lines)?lines:[];
out.tracks={total:la.length, top:la.filter(l=>l.getState_Layer?.()===1).length, bot:la.filter(l=>l.getState_Layer?.()===2).length};
out.vias=(await eda.pcb_PrimitiveVia.getAll()||[]).map(v=>[Math.round(v.getState_X()),Math.round(v.getState_Y()),v.getState_Net?.()]);
out.pours=(await eda.pcb_PrimitivePour.getAll()||[]).map(p=>[p.getState_Layer?.(),p.getState_Net?.()]);
out.fills=(await eda.pcb_PrimitivePoured.getAll()||[]).length;
out.rats=(await eda.pcb_Document.getRatlines())?.total ?? -1;
const d=await eda.pcb_Drc.check(true,false,true);
out.drc=Array.isArray(d)?d.length:String(d);
out.silk=(await eda.pcb_PrimitiveString.getAll()||[]).map(s=>s.getState_Text?.());
return out;
