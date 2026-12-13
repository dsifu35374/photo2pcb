const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const pcb = pcbs[0];
const tabId = await eda.dmt_EditorControl.openDocument(pcb.uuid);
if (tabId) {
  await eda.dmt_EditorControl.waitForDocumentReady(tabId);
  await eda.dmt_EditorControl.activateDocument(tabId);
}
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e) { return {zoomError: e.message}; }
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
return { zoomed: true, components: Array.isArray(ids) ? ids.length : -1 };
