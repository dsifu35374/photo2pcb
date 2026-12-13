const out = {};
try { out.filter = await eda.pcb_Document.getCurrentFilterConfiguration(); } catch(e) { out.filterErr = e.message; }
// 图层可见性
try { out.layerVisible = await eda.pcb_Layer?.getAllLayersVisible?.(); } catch(e) { out.layerErr = e.message; }
// 组件可见性
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const one = (Array.isArray(comps)?comps:[])[0];
if (one) {
  const vis = {};
  for (const m of ['getState_Visible','getState_Layer','getState_Rotation','getState_Designator']) {
    try { if (typeof one[m] === 'function') vis[m] = one[m](); } catch(e) { vis[m] = 'ERR'; }
  }
  out.sample = vis;
}
return out;
