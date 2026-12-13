const out = {};
const pours = await eda.pcb_PrimitivePour.getAll();
const arr = Array.isArray(pours) ? pours : [];
out.before = arr.map(p => ({ silos: p.getState_PreserveSilos?.(), net: p.getState_Net?.() }));
for (const p of arr) {
  try {
    p.setState_PreserveSilos(false);
    p.setState_Net('GND');
    if (typeof p.done === 'function') await p.done();   // 关键：提交异步图元状态
  } catch(e) { out.commitErr = e.message; }
}
out.after = (await eda.pcb_PrimitivePour.getAll() || []).map?.(p => ({ silos: p.getState_PreserveSilos?.(), net: p.getState_Net?.() }));
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),600,r));
try { const poured = await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); out.rebuilt = Array.isArray(poured)?poured.length:String(poured); } catch(e) { out.rebuildErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w2-'+Math.random(),900,r));
try { const d = await eda.pcb_Drc.check(true,false,true); out.drc = Array.isArray(d)?d.length:String(d); } catch(e) { out.drcErr = e.message; }
try { await eda.pcb_Document.save(); out.saved = true; } catch(e) { out.saveErr = e.message; }
return out;
