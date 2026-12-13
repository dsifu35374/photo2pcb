const out = {};
let ready = false;
for (let i = 0; i < 15 && !ready; i++) {
  try { ready = await eda.dmt_Project.waitForReady(); } catch (e) {}
  if (!ready) await new Promise(r => eda.sys_Timer.setTimeoutTimer('d' + Math.random(), 1000, r));
}
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tab = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
try { await eda.dmt_EditorControl.waitForDocumentReady(tab, 30000); } catch (e) {}
// DRC 明细
try {
  const d = await eda.pcb_Drc.checkDetailed(true, false, true);
  const list = Array.isArray(d) ? d : (d?.value || []);
  out.drc = (Array.isArray(list) ? list : []).slice(0, 5).map(v => JSON.parse(JSON.stringify(v)));
} catch (e) { out.drcErr = e.message; }
// 真实焊盘尺寸
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const pads = [];
for (const c of (Array.isArray(comps) ? comps : [])) {
  const ps = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  for (const p of (Array.isArray(ps) ? ps : [])) {
    pads.push({ ref: c.getState_Designator(), pin: String(p.getState_PadNumber?.()),
      x: p.getState_X(), y: p.getState_Y(), w: p.getState_Width?.(), h: p.getState_Height?.() });
  }
}
out.padCount = pads.length;
out.vias = (await eda.pcb_PrimitiveVia.getAll() || []).map(v => ({
  x: v.getState_X(), y: v.getState_Y(), net: v.getState_Net?.(), outer: v.getState_ViaDiameter?.() }));
// 用真实焊盘算最小净距
let best = { c: 1e9 };
for (const v of out.vias) {
  for (const p of pads) {
    const hw = (p.w || 0) / 2, hh = (p.h || 0) / 2;
    const dx = Math.max(Math.abs(v.x - p.x) - hw, 0);
    const dy = Math.max(Math.abs(v.y - p.y) - hh, 0);
    const c = Math.hypot(dx, dy) - (v.outer || 24) / 2;
    if (c < best.c) best = { c, via: v.net + '@(' + Math.round(v.x) + ',' + Math.round(v.y) + ')', pad: p.ref + '.' + p.pin, padWH: p.w + 'x' + p.h };
  }
}
out.minRealClearance = best;
return out;
