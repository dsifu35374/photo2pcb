const out = { log: [] };
let ready = false;
for (let i = 0; i < 20 && !ready; i++) {
  try { ready = await eda.dmt_Project.waitForReady(); } catch (e) {}
  if (!ready) await new Promise(r => eda.sys_Timer.setTimeoutTimer('q' + Math.random(), 1000, r));
}
const boards0 = await eda.dmt_Board.getAllBoardsInfo() || [];
const oldBoard = boards0[0];
const schs = await eda.dmt_Schematic.getAllSchematicsInfo() || [];
const p1Sch = schs.find(s => (s.page || []).length > 0);
const emptySch = schs.find(s => !(s.page || []).length);
out.oldBoard = oldBoard ? { name: oldBoard.name, sch: oldBoard.schematic?.uuid, pcb: oldBoard.pcb?.uuid } : null;
out.p1Sch = p1Sch ? { name: p1Sch.name, uuid: p1Sch.uuid } : null;
out.emptySch = emptySch ? { name: emptySch.name, uuid: emptySch.uuid } : null;
if (!p1Sch || !oldBoard) throw new Error('结构不符合预期，停止');

// 1) 清空 P1 页面的残留元件与线
const pages = await eda.dmt_Schematic.getAllSchematicPagesInfo() || [];
const pg = pages.find(p => p.parentSchematicUuid === p1Sch.uuid);
if (pg) {
  const tab = await eda.dmt_EditorControl.openDocument(pg.uuid);
  try { await eda.dmt_EditorControl.waitForDocumentReady(tab, 20000); } catch (e) {}
  try {
    const ids = await eda.sch_PrimitiveComponent.getAllPrimitiveId();
    if (Array.isArray(ids) && ids.length) {
      await eda.sch_PrimitiveComponent.delete(ids);
      out.log.push('cleared comps: ' + ids.length);
    }
  } catch (e) { out.log.push('clearComps err: ' + e.message); }
  try {
    const wids = (await eda.sch_PrimitiveWire.getAll() || []).map(w => w.getState_PrimitiveId());
    if (wids.length) await eda.sch_PrimitiveWire.delete(wids);
    out.log.push('cleared wires: ' + wids.length);
  } catch (e) { out.log.push('clearWires err: ' + e.message); }
}

// 2) 重建 Board 绑定：P1 原理图 + 现有 PCB
const pcbUuid = oldBoard.pcb?.uuid;
const newBoardName = await eda.dmt_Board.createBoard(p1Sch.uuid, pcbUuid);
out.log.push('createBoard => ' + newBoardName);
for (let i = 0; i < 8 && !(await eda.dmt_Project.waitForReady()); i++) {
  await new Promise(r => eda.sys_Timer.setTimeoutTimer('b' + Math.random(), 800, r));
}
const boards1 = await eda.dmt_Board.getAllBoardsInfo() || [];
out.boards1 = boards1.map(b => ({ name: b.name, sch: b.schematic?.name, schUuid: b.schematic?.uuid, pcb: b.pcb?.name }));
const newBoard = boards1.find(b => b.schematic?.uuid === p1Sch.uuid);
// 3) 新绑定成功后，删旧 Board（若其原理图就是空壳）与空壳原理图
if (newBoard && oldBoard.name !== newBoard.name) {
  try { const r = await eda.dmt_Board.deleteBoard(oldBoard.name); out.log.push('deleteBoard ' + oldBoard.name + ' => ' + r); }
  catch (e) { out.log.push('delBoard err: ' + e.message); }
  for (let i = 0; i < 8 && !(await eda.dmt_Project.waitForReady()); i++) {
    await new Promise(r => eda.sys_Timer.setTimeoutTimer('b2' + Math.random(), 800, r));
  }
}
if (emptySch) {
  try { const r = await eda.dmt_Schematic.deleteSchematic(emptySch.uuid); out.log.push('deleteEmptySch => ' + r); }
  catch (e) { out.log.push('delEmptySch err: ' + e.message); }
}
for (let i = 0; i < 8 && !(await eda.dmt_Project.waitForReady()); i++) {
  await new Promise(r => eda.sys_Timer.setTimeoutTimer('b3' + Math.random(), 800, r));
}
// 4) 终态校验
out.finalSchs = (await eda.dmt_Schematic.getAllSchematicsInfo() || []).map(s => ({ name: s.name, pages: (s.page || []).map(p => p.name), parent: s.parentBoardName }));
out.finalBoards = (await eda.dmt_Board.getAllBoardsInfo() || []).map(b => ({ name: b.name, sch: b.schematic?.name, pcb: b.pcb?.name }));
out.finalPcbs = (await eda.dmt_Pcb.getAllPcbsInfo() || []).map(p => ({ name: p.name, parent: p.parentBoardName }));
return out;
