const out = { wires: [] };
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
async function w(net, pts, note) {
  try { const r = await eda.sch_SourcePrimitiveWire.add({...identity, line: pts, net}); out.wires.push({note, ok: r.ok}); }
  catch(e) { out.wires.push({note, err: e.message}); }
}
// 1. U1-4 RESET -> VCC
await w('VCC', [[540,395],[520,395]], 'RESET->VCC');
// 2. R1-2 -> DIS ；3. R2-1 -> DIS
await w('NET_DIS', [[490,280],[510,280]], 'R1-2->DIS');
await w('NET_DIS', [[450,540],[430,540]], 'R2-1->DIS');
// 4. U1-5 CV -> CV(C3)
await w('CV', [[630,395],[650,395]], 'U1-5->CV');
// 5. TRIG(U1-2) 与 THR(U1-6) 短接：连 R2-2 与 C1-1
await w('NET_RC2', [[490,540],[680,540]], 'R2-2<->C1-1 (TRIG=THR)');
// 6. C2-1(VCC2) 并入 VCC：折线到 U1-8
await w('VCC', [[685,280],[685,470],[630,470],[630,425]], 'C2-1->U1-8(VCC)');
// 7. C2-2 并入 GND：折线到 C1-2
await w('GND', [[715,280],[715,540],[720,540]], 'C2-2->C1-2(GND)');
// 8. D1-2 -> R6-1 (LED 串限流)
await w('LED_K', [[850,410],[870,410],[870,680],[700,680],[700,700]], 'D1-2->R6-1');
await eda.sch_SourceDocument.waitForPersistReady({projectId});
// 同步到 PCB
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
try { out.importOk = await eda.pcb_Document.importChanges(undefined, true); } catch(e) { out.importErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),2500,r));
// 复核 U1 各脚
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const u1 = (Array.isArray(comps)?comps:[]).find(c=>c.getState_Designator()==='U1');
if (u1) {
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(u1.getState_PrimitiveId());
  out.u1 = (Array.isArray(pads)?pads:[]).map(p=>String(p.getState_PadNumber?.())+'='+(p.getState_Net?.()||'(空)')).sort();
}
return out;
