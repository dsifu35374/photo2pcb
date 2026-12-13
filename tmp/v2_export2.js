const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const tabId = await eda.dmt_EditorControl.openDocument(sch.page[0].uuid);
if (!tabId || !(await eda.dmt_EditorControl.waitForDocumentReady(tabId))) throw new Error('原理图未就绪');
await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 60000 });
const out = {};
try {
  const bom = await eda.sch_ManufactureData.getBomFile('Photo2PCB_BOM', 'csv');
  out.bom = bom ? { name: bom.name, size: bom.size, text: await bom.text() } : null;
} catch (e) { out.bomError = e.message; }
try {
  const net = await eda.sch_ManufactureData.getNetlistFile('Photo2PCB_Netlist', 'JLCEDA');
  out.netlist = net ? { name: net.name, size: net.size, text: await net.text() } : null;
} catch (e) { out.netlistError = e.message; }
return out;
