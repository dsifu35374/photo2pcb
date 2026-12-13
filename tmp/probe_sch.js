const out = { schematics: [], boards: [], pages: [] };
const schs = await eda.dmt_Schematic.getAllSchematicsInfo() || [];
for (const s of schs) out.schematics.push({ name: s.name, pages: (s.page || []).map(p => p.name) });
const pages = await eda.dmt_Schematic.getAllSchematicPagesInfo() || [];
for (const p of pages) {
  const rec = { name: p.name, uuid: p.uuid, sch: p.parentSchematicUuid, comps: null, wires: null };
  try {
    const tab = await eda.dmt_EditorControl.openDocument(p.uuid);
    try { await eda.dmt_EditorControl.waitForDocumentReady(tab, 30000); } catch (e) {}
    const comps = await eda.sch_PrimitiveComponent.getAll();
    rec.comps = Array.isArray(comps) ? comps.length : 'notArray';
    try {
      const ws = await eda.sch_PrimitiveWire.getAll();
      rec.wires = Array.isArray(ws) ? ws.length : 'notArray';
    } catch (e) { rec.wires = 'err:' + e.message; }
  } catch (e) { rec.comps = 'err:' + e.message; }
  out.pages.push(rec);
}
const boards = await eda.dmt_Board.getAllBoardsInfo() || [];
for (const b of boards) {
  out.boards.push({ name: b.name, uuid: b.uuid, keys: Object.keys(b).slice(0, 12) });
}
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo() || [];
out.pcbs = pcbs.map(p => ({ name: p.name, uuid: p.uuid, parentBoard: p.parentBoardName }));
return out;
