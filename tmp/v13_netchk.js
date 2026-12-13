const out = {};
const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const tabId = await eda.dmt_EditorControl.openDocument(sch.page[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),1500,r));
try { await eda.sch_Document.waitForAllDocsConsistent({timeoutMs:60000}); } catch(e) {}
try {
  const f = await eda.sch_ManufactureData.getNetlistFile('chk','JLCEDA');
  const raw = await f.text();
  const data = JSON.parse(raw);
  const out2 = {};
  for (const [id,c] of Object.entries(data.components||{})) {
    const ref = c.props?.Designator;
    if (!['U1','R1','R2','C1','C2','C3','D1','R6'].includes(ref)) continue;
    const nets = {};
    for (const [pin, info] of Object.entries(c.pinInfoMap||{})) nets[pin] = info.net || '(空)';
    out2[ref] = nets;
  }
  out.nets = out2;
} catch(e) { out.err = e.message; }
return out;
