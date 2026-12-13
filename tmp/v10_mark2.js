const out = {};
// 清掉旧标记
try { const ss = await eda.pcb_PrimitiveString.getAll(); const ids=(Array.isArray(ss)?ss:[]).map(s=>s.getState_PrimitiveId()); if(ids.length) await eda.pcb_PrimitiveString.delete(ids); } catch(e) {}
// 在元件包围盒四角放标记：x2350/4100, y600/1550
const marks = [
  { t:'1', x: 2350, y: 600 }, { t:'2', x: 4100, y: 600 },
  { t:'3', x: 2350, y: 1550 }, { t:'4', x: 4100, y: 1550 }
];
for (const m of marks) { try { await eda.pcb_PrimitiveString.create(3, m.x, m.y, m.t, 'default', 150, 12, 3, 0, false, 0, false, false); } catch(e) { out['err'+m.t]=e.message; } }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),1200,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage();
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin); }
return out;
