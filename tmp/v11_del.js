const out = {};
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
const targets = { H1:'fcfc4303712f937a', RV1:'8f672eaa4af8c47a', J2:'1b5322117b483699' };
out.removed = {};
for (const [ref,pid] of Object.entries(targets)) {
  try { const r = await eda.sch_SourcePrimitiveComponent.remove({...identity, primitiveId:pid}); out.removed[ref] = r === undefined ? 'ok' : r; }
  catch(e) { out.removed[ref] = 'ERR: ' + e.message; }
}
await eda.sch_SourceDocument.waitForPersistReady({projectId});
// 同步到 PCB
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
try { out.importOk = await eda.pcb_Document.importChanges(undefined, true); } catch(e) { out.importErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),2000,r));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
out.pcbComps = (Array.isArray(comps)?comps:[]).map(c=>c.getState_Designator()).sort();
return out;
