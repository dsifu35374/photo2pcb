const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),600,r));

const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const rats = await eda.pcb_Document.getRatlines();
const pours = await eda.pcb_PrimitivePour.getAll();
out.tracks = Array.isArray(lines) ? lines.length : -1;
out.vias = Array.isArray(vias) ? vias.length : -1;
out.ratlines = rats?.total ?? -1;
out.pours = Array.isArray(pours) ? pours.length : -1;
try { const d = await eda.pcb_Drc.check(true, false, true); out.drc = Array.isArray(d) ? d.length : String(d); out.drcSample = JSON.stringify(d).slice(0,400); } catch(e) { out.drcErr = e.message; }

// 保存 + 强制重绘：定位到板框区域，触发画布刷新
try { await eda.pcb_Document.save(); out.saved = true; } catch(e) { out.saveErr = e.message; }
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e) {}
try { await eda.pcb_Document.navigateToRegion({ x: 2000, y: 200, width: 2500, height: 1800 }); out.navigated = true; } catch(e) { out.navErr = e.message; }
return out;
