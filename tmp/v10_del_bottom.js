const out = {};
const pours = await eda.pcb_PrimitivePour.getAll();
const arr = Array.isArray(pours) ? pours : [];
const bottom = arr.filter(p => p.getState_Layer() === 2).map(p => p.getState_PrimitiveId());
out.toDelete = bottom.length;
if (bottom.length) { try { await eda.pcb_PrimitivePour.delete(bottom); } catch(e) { out.delErr = e.message; } }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),500,r));
try { const poured = await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); out.rebuilt = Array.isArray(poured)?poured.length:String(poured); } catch(e) { out.rebuildErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w2-'+Math.random(),700,r));
try { const d = await eda.pcb_Drc.check(true,false,true); out.drc = Array.isArray(d)?d.length:String(d); out.drcSample = JSON.stringify(d).slice(0,400); } catch(e) { out.drcErr = e.message; }
try { await eda.pcb_Document.save(); out.saved = true; } catch(e) { out.saveErr = e.message; }
return out;
