const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const tabId = await eda.dmt_EditorControl.openDocument(sch.page[0].uuid);
if (!tabId) throw new Error('openDocument 失败');
if (!(await eda.dmt_EditorControl.waitForDocumentReady(tabId))) throw new Error('文档未就绪');
await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 60000 });
const violations = await eda.sch_Drc.check(true, false, true);
return {
  count: violations.length,
  items: violations.slice(0, 12).map(v => typeof v === 'string' ? v : JSON.stringify(v).slice(0, 200))
};
