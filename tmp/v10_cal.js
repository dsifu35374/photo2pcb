const out = {};
// 删覆铜，露出元件
const pours = await eda.pcb_PrimitivePour.getAll();
const pids = (Array.isArray(pours)?pours:[]).map(p => p.getState_PrimitiveId());
if (pids.length) { try { await eda.pcb_PrimitivePour.delete(pids); } catch(e) {} }
// 删旧丝印文字
try { const ss = await eda.pcb_PrimitiveString.getAll(); const ids=(Array.isArray(ss)?ss:[]).map(s=>s.getState_PrimitiveId()); if(ids.length) await eda.pcb_PrimitiveString.delete(ids); } catch(e) {}
// 在板框四角放标定文字（板框按 left2030 top450 w2300 h1300）
const marks = [
  { t:'A', x: 2030, y: 450 },
  { t:'B', x: 4330, y: 450 },
  { t:'C', x: 2030, y: 1750 },
  { t:'D', x: 4330, y: 1750 }
];
const res = [];
for (const m of marks) {
  try { const r = await eda.pcb_PrimitiveString.create(3, m.x, m.y, m.t, 'default', 120, 10, 3, 0, false, 0, false, false); res.push({t:m.t, ok:!!r}); }
  catch(e) { res.push({t:m.t, err:e.message}); }
}
out.marks = res;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),800,r));
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w2-'+Math.random(),1200,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage();
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin); }
return out;
