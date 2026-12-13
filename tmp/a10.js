const out={};
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
out.schRaw = JSON.stringify(sch).slice(0,600);
let tabId=null;
try { tabId = await eda.dmt_EditorControl.openDocument(sch.uuid || sch.documentUuid); out.tabId = tabId; } catch(e){ out.openErr=e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),1200,r));
try { const ws = await eda.sch_PrimitiveWire.getAll(); const arr=Array.isArray(ws)?ws:[]; out.wireCount=arr.length;
  if (arr[0]) { const ms=[]; let o=arr[0]; for(let i=0;i<3&&o;i++){ ms.push(...Object.getOwnPropertyNames(o).filter(k=>/^get/.test(k))); o=Object.getPrototypeOf(o);} out.wireMethods=[...new Set(ms)]; }
  out.sample = arr.slice(0,3).map(w=>{ try { return {net:w.getState_Net?.(), line:w.getState_Line?.()}; } catch(e){ return String(e.message); } });
} catch(e){ out.wireErr=e.message; }
return out;
