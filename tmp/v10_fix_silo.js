const out = {};
const pours = await eda.pcb_PrimitivePour.getAll();
const arr = Array.isArray(pours) ? pours : [];
// 关闭孤岛保留（孤岛铜会被自动去掉，避免 free copper 告警）
for (const p of arr) {
  try { p.setState_PreserveSilos(false); } catch(e) { out['err'+p.getState_Layer()] = e.message; }
}
// 同时把网络显式重设为 GND（确保绑定到真实网络而非自由网络）
for (const p of arr) {
  try { p.setState_Net('GND'); } catch(e) {}
}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),400,r));
try {
  const poured = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  out.rebuilt = Array.isArray(poured) ? poured.length : String(poured);
} catch(e) { out.rebuildErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w2-'+Math.random(),800,r));
try { const d = await eda.pcb_Drc.check(true, false, true); out.drc = Array.isArray(d) ? d.length : String(d); out.drcSample = JSON.stringify(d).slice(0,500); } catch(e) { out.drcErr = e.message; }
try { await eda.pcb_Document.save(); out.saved = true; } catch(e) { out.saveErr = e.message; }
return out;
