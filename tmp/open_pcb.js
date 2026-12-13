const boards = await eda.dmt_Board.getAllBoardsInfo();
const infos = Array.isArray(boards) ? boards : (boards.ok ? boards.value : []);
const info = infos[0];
const out = { boards: infos.map(b => ({ name: b.name, uuid: b.uuid, pcbUuid: b.pcbUuid, schUuid: b.schUuid })) };
if (info) {
  const pcbUuid = info.pcbUuid || (info.pcb && info.pcb.uuid);
  if (pcbUuid) {
    const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
    out.tabId = tabId;
    out.ready = tabId ? await eda.dmt_EditorControl.waitForDocumentReady(tabId) : false;
  }
}
return out;
