const out = { added: [] };
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
// D2-2 的接地线被我误删，补回
try { const r = await eda.sch_SourcePrimitiveWire.add({...identity, line: [[920,300],[935,300]], net: 'GND'}); out.added.push({note:'D2-2->GND', ok:r.ok}); }
catch(e) { out.added.push({err:e.message}); }
await eda.sch_SourceDocument.waitForPersistReady({projectId});
// 读网表复核
const tabId = await eda.dmt_EditorControl.openDocument(sch.page[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),1800,r));
try { await eda.sch_Document.waitForAllDocsConsistent({timeoutMs:60000}); } catch(e) {}
const f = await eda.sch_ManufactureData.getNetlistFile('chk2','JLCEDA');
const data = JSON.parse(await f.text());
const nets = {};
for (const [id,c] of Object.entries(data.components||{})) {
  const ref = c.props?.Designator;
  const m = {};
  for (const [pin, info] of Object.entries(c.pinInfoMap||{})) m[pin] = info.net || '(空)';
  nets[ref] = m;
}
out.nets = nets;
return out;
