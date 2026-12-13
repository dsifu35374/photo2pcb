const out = { wires: [] };
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
async function wire(net, pts) {
  try { const r = await eda.sch_SourcePrimitiveWire.add({...identity, line: pts, net});
    out.wires.push({net, ok: r.ok}); } catch(e) { out.wires.push({net, err:e.message}); }
}
// C3：CV ↔ GND
await wire('CV',  [[585,700],[570,700]]);
await wire('GND', [[615,700],[630,700]]);
// R6：LED_K ↔ GND（串在 D1 阴极与地之间）
await wire('LED_K', [[700,700],[685,700]]);
await wire('GND',   [[740,700],[755,700]]);
await eda.sch_SourceDocument.waitForPersistReady({projectId});
// 同步到 PCB
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
try { out.importOk = await eda.pcb_Document.importChanges(undefined, true); } catch(e) { out.importErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),2200,r));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
out.refs = (Array.isArray(comps)?comps:[]).map(c=>c.getState_Designator()).sort();
return out;
