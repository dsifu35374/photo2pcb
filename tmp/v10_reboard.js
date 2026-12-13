const out = {};
// 1. 删除旧板框与旧覆铜
const pls = await eda.pcb_PrimitivePolyline.getAll();
const l11 = (Array.isArray(pls)?pls:[]).filter(p => p.getState_Layer() === 11).map(p => p.getState_PrimitiveId());
if (l11.length) { try { await eda.pcb_PrimitivePolyline.delete(l11); } catch(e) { out.delOutlineErr = e.message; } }
const pours = await eda.pcb_PrimitivePour.getAll();
const pids = (Array.isArray(pours)?pours:[]).map(p => p.getState_PrimitiveId());
if (pids.length) { try { await eda.pcb_PrimitivePour.delete(pids); } catch(e) { out.delPourErr = e.message; } }
out.deleted = { outline: l11.length, pour: pids.length };

// 2. 元件真实包围盒 x2180..4150 y600..1550 → 中心(3165,1075)，留 150mil 边距 → 2050x1250
const cx = 3165, cy = 1075, w = 2050, h = 1250;
const poly = eda.pcb_MathPolygon.createPolygon(['R', cx, cy, w, h, 0, 0]);
const np = await eda.pcb_PrimitivePolyline.create('', 11, poly, 10, false);
out.outlineCreated = !!np;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),600,r));
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w2-'+Math.random(),1200,r));

// 3. 截图
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage();
if (img) {
  const buf = await img.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let bin = '';
  const CH = 8192;
  for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i+CH));
  out.png = btoa(bin);
}
try { await eda.pcb_Document.save(); out.saved = true; } catch(e) { out.saveErr = e.message; }
return out;
