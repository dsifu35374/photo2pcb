const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
out.tabId=tabId;
try { const r = await eda.dmt_EditorControl.activateDocument(tabId); out.act=r; } catch(e){ out.actErr=e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),3000,r));
try { const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId(); out.count = ids? ids.length : 'null'; } catch(e){ out.err=e.message; }
try { out.cur = await eda.dmt_EditorControl.getCurrentDocument?.(); } catch(e){}
try { out.curTab = await eda.dmt_EditorControl.getCurrentTabId?.(); } catch(e){}
return out;
