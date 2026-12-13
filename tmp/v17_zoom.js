const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a'+Math.random(),800,r));
let ok=false;
try { await eda.pcb_Document.navigateToRegion({x:2832,y:-962,width:460,height:420}); ok=true; } catch(e){ out.e1=e.message; }
if(!ok) { try { await eda.pcb_Document.navigateToRegion(2832,-962,460,420); ok=true; } catch(e){ out.e2=e.message; } }
out.ok=ok;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b'+Math.random(),2000,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin); }
return out;
