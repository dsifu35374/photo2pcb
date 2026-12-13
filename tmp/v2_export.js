const out = {};
// BOM
try {
  const bom = await eda.sch_ManufactureData.getBomFile('Photo2PCB_BOM', 'csv');
  out.bom = bom ? { name: bom.name, size: bom.size, text: await bom.text() } : null;
} catch (e) { out.bomError = e.message; }
// 网表（先用 JLCEDA_PRO 格式）
try {
  await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 60000 });
  const net = await eda.sch_ManufactureData.getNetlistFile('Photo2PCB_Netlist', 'JLCEDA');
  out.netlist = net ? { name: net.name, size: net.size, text: await net.text() } : null;
} catch (e) { out.netlistError = e.message; }
return out;
