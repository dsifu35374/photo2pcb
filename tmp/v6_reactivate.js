const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r => eda.sys_Timer.setTimeoutTimer('act-'+Math.random(), 500, r));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const list = Array.isArray(comps) ? comps : [];
let jid = null;
for (const c of list) if (c.getState_Designator() === 'J1') jid = c.getState_PrimitiveId();
if (jid) await eda.pcb_PrimitiveComponent.modify(jid, { x: 2350 });
const after = await eda.pcb_PrimitiveComponent.get(ids || []);
const j = (Array.isArray(after) ? after : []).find(c => c.getState_Designator() === 'J1');
const drc = await eda.pcb_Drc.check(true, false, true);
return { jid, jx: j ? Math.round(j.getState_X()) : null, drcCategories: Array.isArray(drc) ? drc.length : drc, drcSample: JSON.stringify(drc).slice(0, 500) };
