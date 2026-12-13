const all = await eda.pcb_PrimitiveLine.getAll();
const arr = Array.isArray(all) ? all : [];
const byLayer = {};
for (const l of arr) {
  const layer = l.getState_Layer?.();
  byLayer[layer] = (byLayer[layer] || 0) + 1;
}
const log = await eda.pcb_Document.getAutoJobLog('autoroute-1');
let logText = '';
try { logText = JSON.stringify(log).slice(0, 800); } catch(e) { logText = String(log).slice(0,800); }
return { totalLines: arr.length, byLayer, logText };
