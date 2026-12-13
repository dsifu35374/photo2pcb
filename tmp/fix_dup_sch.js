const out = { steps: [] };
let ready = false;
for (let i = 0; i < 20 && !ready; i++) {
  try { ready = await eda.dmt_Project.waitForReady(); } catch (e) {}
  if (!ready) await new Promise(r => eda.sys_Timer.setTimeoutTimer('q' + Math.random(), 1000, r));
}
out.ready = ready;
const boards = await eda.dmt_Board.getAllBoardsInfo() || [];
const board = boards[0];
out.boardLinkedSch = board?.schematic?.uuid;
out.boardLinkedPcb = board?.pcb?.uuid;
const schs = await eda.dmt_Schematic.getAllSchematicsInfo() || [];
out.before = schs.map(s => ({ name: s.name, uuid: s.uuid, pages: (s.page || []).length }));

// 1) 检查非 board 关联的那个原理图是否为空页
for (const s of schs) {
  if (s.uuid === board?.schematic?.uuid) continue;
  let comps = -1, wires = -1;
  try {
    const pages = await eda.dmt_Schematic.getAllSchematicPagesInfo() || [];
    const pg = pages.find(p => p.parentSchematicUuid === s.uuid);
    if (pg) {
      const tab = await eda.dmt_EditorControl.openDocument(pg.uuid);
      try { await eda.dmt_EditorControl.waitForDocumentReady(tab, 20000); } catch (e) {}
      const cs = await eda.sch_PrimitiveComponent.getAll();
      comps = Array.isArray(cs) ? cs.length : -1;
      const ws = await eda.sch_PrimitiveWire.getAll();
      wires = Array.isArray(ws) ? ws.length : -1;
    }
  } catch (e) { out['err_' + s.name] = e.message; }
  out.steps.push({ stray: s.name, uuid: s.uuid, comps, wires });
  // 空页才删（有内容绝不删）
  if (comps === 0 && wires === 0) {
    try { await eda.dmt_Schematic.deleteSchematic(s.uuid); out.steps.push({ deleted: s.uuid }); }
    catch (e) { out.steps.push({ delErr: e.message }); }
  }
}

// 2) 确保 board 关联的原理图有图页
if (board?.schematic?.uuid) {
  for (let i = 0; i < 8 && !(await eda.dmt_Project.waitForReady()); i++) {
    await new Promise(r => eda.sys_Timer.setTimeoutTimer('w' + Math.random(), 800, r));
  }
  const cur = (await eda.dmt_Schematic.getAllSchematicsInfo() || [])
    .find(s => s.uuid === board.schematic.uuid);
  if (cur && (!cur.page || !cur.page.length)) {
    try {
      const pageUuid = await eda.dmt_Schematic.createSchematicPage(board.schematic.uuid);
      out.steps.push({ createdPage: pageUuid });
    } catch (e) { out.steps.push({ pageErr: e.message }); }
  } else {
    out.steps.push({ pageExists: (cur?.page || []).map(p => p.name) });
  }
}
for (let i = 0; i < 8 && !(await eda.dmt_Project.waitForReady()); i++) {
  await new Promise(r => eda.sys_Timer.setTimeoutTimer('w2' + Math.random(), 800, r));
}
const after = await eda.dmt_Schematic.getAllSchematicsInfo() || [];
out.after = after.map(s => ({ name: s.name, uuid: s.uuid, pages: (s.page || []).map(p => p.name) }));
return out;
