const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
if (!pcbs.length) throw new Error('未找到 PCB');
const pcb = pcbs[0];
const tabId = await eda.dmt_EditorControl.openDocument(pcb.uuid);
if (!tabId || !(await eda.dmt_EditorControl.waitForDocumentReady(tabId))) throw new Error('PCB 未就绪');
if (!(await eda.dmt_EditorControl.activateDocument(tabId))) throw new Error('无法激活 PCB');
const ok = await eda.pcb_Document.importChanges(undefined, true);
if (!ok) throw new Error('importChanges 返回 false');
await new Promise(r => eda.sys_Timer.setTimeoutTimer('sync-'+Math.random(), 2500, r));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const refs = (Array.isArray(comps) ? comps : []).map(c => c.getState_Designator?.()).filter(Boolean);
let nets = [];
try { nets = Object.keys(JSON.parse(await eda.pcb_Net.getNetlist()).nets || {}); } catch(e) { nets = ['ERR:'+e.message]; }
return { pcbName: pcb.name, importOk: ok, componentCount: refs.length, refs, nets };
