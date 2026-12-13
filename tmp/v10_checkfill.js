const out = {};
let poured = await eda.pcb_PrimitivePoured.getAll();
out.fillBefore = Array.isArray(poured) ? poured.length : -1;
// 再次重建（silos 已关闭，重建应产生干净铜皮）
try { const r = await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); out.rebuilt = Array.isArray(r)?r.length:String(r); } catch(e) { out.rebuildErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),1500,r));
poured = await eda.pcb_PrimitivePoured.getAll();
out.fillAfter = Array.isArray(poured) ? poured.length : -1;
const pours = await eda.pcb_PrimitivePour.getAll();
out.pourBorders = Array.isArray(pours) ? pours.length : -1;
try { const d = await eda.pcb_Drc.check(true,false,true); out.drc = Array.isArray(d)?d.length:String(d); out.drcSample = JSON.stringify(d).slice(0,300); } catch(e) { out.drcErr = e.message; }
try { await eda.pcb_Document.save(); out.saved = true; } catch(e) {}
return out;
