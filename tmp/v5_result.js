const s = await eda.pcb_Document.getAutoJobStatus('autoroute-2');
if (s.state !== 'completed') return { state: s.state, progress: s.progress };
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
let rats = [];
try { rats = await eda.pcb_Document.getRatlines(); } catch(e) {}
return {
  state: s.state,
  lines: Array.isArray(lines) ? lines.length : -1,
  vias: Array.isArray(vias) ? vias.length : -1,
  ratlines: Array.isArray(rats) ? rats.length : (rats ? 'obj' : 0),
  log: JSON.stringify(await eda.pcb_Document.getAutoJobLog('autoroute-2')).slice(0,300)
};
