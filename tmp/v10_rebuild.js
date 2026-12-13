const out = {};
// 确保 PCB 文档激活
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),300,r));

// 正式的重建全部覆铜
try {
  const poured = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  out.rebuilt = Array.isArray(poured) ? poured.length : String(poured);
} catch(e) { out.rebuildErr = e.message; }

// 再查每个覆铜的铜皮
const pours = await eda.pcb_PrimitivePour.getAll();
const arr = Array.isArray(pours) ? pours : [];
out.pours = [];
for (const p of arr) {
  const rec = { layer: p.getState_Layer(), net: p.getState_Net() };
  try {
    const region = await p.getCopperRegion();
    if (Array.isArray(region)) { rec.fillPrims = region.length; }
    else if (region && region.getSource) { const s = region.getSource(); rec.fillPrims = Array.isArray(s)?s.length:1; rec.sample = JSON.stringify(s).slice(0,80); }
    else rec.fillPrims = String(region);
  } catch(e) { rec.err = e.message; }
  out.pours.push(rec);
}
return out;
