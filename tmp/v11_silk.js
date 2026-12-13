const out = { hidden: 0 };
const all = await eda.pcb_PrimitiveAttribute.getAll();
const arr = Array.isArray(all) ? all : [];
for (const a of arr) {
  try {
    if (a.getState_Key?.() === 'Designator' && a.getState_ValueVisible?.()) {
      a.setState_ValueVisible(false);
      if (typeof a.done === 'function') await a.done();
      out.hidden++;
    }
  } catch(e) { out.err = e.message; }
}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),600,r));
// 现有丝印文字清掉重排
try { const ss = await eda.pcb_PrimitiveString.getAll(); const ids=(Array.isArray(ss)?ss:[]).map(s=>s.getState_PrimitiveId()); if(ids.length) await eda.pcb_PrimitiveString.delete(ids); } catch(e) {}
// 板框 x2792..4157, y-827..-2；上缘空白带 y -2..-200
const texts = [
  { x: 2840, y: -40, t: 'Photo2PCB 555', size: 1.4 },
  { x: 2840, y: -110, t: 'R1 R2 R3 C1 C2 U1 D1 D2 J1', size: 0.9 }
];
const made = [];
for (const o of texts) {
  try { const r = await eda.pcb_PrimitiveString.create(3, o.x, o.y, o.t, 'default', o.size, 0.16, 1, 0, false, 0, false, false); made.push(!!r); }
  catch(e) { made.push('ERR'); }
}
out.texts = made;
try { await eda.pcb_Document.save(); } catch(e) {}
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w2-'+Math.random(),2200,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage();
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin); }
return out;
