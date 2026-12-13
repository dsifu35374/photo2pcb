const out = {};
// 清掉标定文字
try { const ss = await eda.pcb_PrimitiveString.getAll(); const ids=(Array.isArray(ss)?ss:[]).map(s=>s.getState_PrimitiveId()); if(ids.length) await eda.pcb_PrimitiveString.delete(ids); out.clearedText = ids.length; } catch(e) {}
// 确保 PCB 激活
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),800,r));
const job = await eda.pcb_Document.startAutoLayout();
out.jobId = job?.jobId;
return out;
