const out = {};
const pours = await eda.pcb_PrimitivePour.getAll();
const arr = Array.isArray(pours) ? pours : [];
out.count = arr.length;
for (const p of arr) {
  try {
    p.setState_Net('GND');
    p.setState_PreserveSilos(false);
    if (typeof p.done === 'function') await p.done();
  } catch(e) { out.setErr = e.message; }
}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),1200,r));
try { const r = await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); out.rebuilt1 = Array.isArray(r)?r.length:String(r); } catch(e) { out.e1 = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w2-'+Math.random(),2000,r));
try { const r = await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); out.rebuilt2 = Array.isArray(r)?r.length:String(r); } catch(e) { out.e2 = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w3-'+Math.random(),1500,r));
const poured = await eda.pcb_PrimitivePoured.getAll();
out.fillCount = Array.isArray(poured)?poured.length:-1;
try { const d = await eda.pcb_Drc.check(true,false,true); out.drc = Array.isArray(d)?d.length:String(d); } catch(e) { out.drcErr = e.message; }
try { await eda.pcb_Document.save(); out.saved = true; } catch(e) {}
return out;
