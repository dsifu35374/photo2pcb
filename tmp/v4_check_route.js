const lines = await eda.pcb_PrimitiveLine.getAll('', 1);
const vias = await eda.pcb_PrimitiveVia.getAll();
return {
  topCopperLines: Array.isArray(lines) ? lines.length : -1,
  vias: Array.isArray(vias) ? vias.length : -1,
  log: (await eda.pcb_Document.getAutoJobLog('autoroute-1')).toString().slice(0, 600)
};
