const s = await eda.pcb_Document.getAutoJobStatus('autoroute-3');
if (s.state !== 'completed') return { state: s.state, progress: s.progress };
// 重建覆铜
try {
  const pours = await eda.pcb_PrimitivePour.getAll();
  for (const p of (Array.isArray(pours) ? pours : [])) { try { await p.rebuildCopperRegion(); } catch(e){} }
} catch(e) {}
await new Promise(r => eda.sys_Timer.setTimeoutTimer('rebuild-'+Math.random(), 1200, r));
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const rats = await eda.pcb_Document.getRatlines();
const drc = await eda.pcb_Drc.check(true, false, true);
return {
  lines: Array.isArray(lines)?lines.length:-1,
  vias: Array.isArray(vias)?vias.length:-1,
  ratlines: rats?.total ?? -1,
  drcCategories: Array.isArray(drc)?drc.length:drc,
  drcSample: JSON.stringify(drc).slice(0,700)
};
