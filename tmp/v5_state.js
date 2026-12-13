const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
// 清掉现有铜线和过孔，重新布
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const lineIds = Array.isArray(lines) ? lines.map(l => l.getState_PrimitiveId()) : [];
const viaIds = Array.isArray(vias) ? vias.map(v => v.getState_PrimitiveId()) : [];
return { pcb: pcbs[0].name, lines: lineIds.length, vias: viaIds.length, lineSample: lineIds.slice(0,3), viaSample: viaIds.slice(0,3) };
