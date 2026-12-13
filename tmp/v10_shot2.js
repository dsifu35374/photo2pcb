try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a', 2500, r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage();
if (!img) return { png: null };
const buf = await img.arrayBuffer(); const bytes = new Uint8Array(buf);
let bin=''; const CH=8192;
for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
return { png: btoa(bin), size: img.size };
