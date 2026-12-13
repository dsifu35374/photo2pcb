const out = {};
// 清丝印文字
try { const ss = await eda.pcb_PrimitiveString.getAll(); const ids=(Array.isArray(ss)?ss:[]).map(s=>s.getState_PrimitiveId()); if(ids.length){ await eda.pcb_PrimitiveString.delete(ids); out.delText=ids.length; } } catch(e) {}
// 清线/过孔
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const lids=(Array.isArray(lines)?lines:[]).map(l=>l.getState_PrimitiveId());
const vids=(Array.isArray(vias)?vias:[]).map(v=>v.getState_PrimitiveId());
if (lids.length) await eda.pcb_PrimitiveLine.delete(lids);
if (vids.length) await eda.pcb_PrimitiveVia.delete(vids);
out.cleared={lines:lids.length, vias:vids.length};
const job = await eda.pcb_Document.startAutoLayout();
out.layoutJob = job?.jobId;
return out;
