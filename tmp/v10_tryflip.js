const out = {};
// 删旧板框
const pls = await eda.pcb_PrimitivePolyline.getAll();
const l11 = (Array.isArray(pls)?pls:[]).filter(p => p.getState_Layer() === 11).map(p => p.getState_PrimitiveId());
if (l11.length) { try { await eda.pcb_PrimitivePolyline.delete(l11); } catch(e) {} }
// 试验：y 取负值
const poly = eda.pcb_MathPolygon.createPolygon(['R', 3165, -1075, 2500, 1400, 0, 0]);
const np = await eda.pcb_PrimitivePolyline.create('', 11, poly, 10, false);
out.created = !!np;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),600,r));
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w2-'+Math.random(),1200,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage();
if (img) {
  const buf = await img.arrayBuffer(); const bytes = new Uint8Array(buf);
  let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin);
}
return out;
