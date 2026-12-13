const out = {};
// 清旧板框/覆铜
const pls = await eda.pcb_PrimitivePolyline.getAll();
const l11 = (Array.isArray(pls)?pls:[]).filter(p => p.getState_Layer() === 11).map(p => p.getState_PrimitiveId());
if (l11.length) { try { await eda.pcb_PrimitivePolyline.delete(l11); } catch(e) {} }
const pours = await eda.pcb_PrimitivePour.getAll();
const pids = (Array.isArray(pours)?pours:[]).map(p => p.getState_PrimitiveId());
if (pids.length) { try { await eda.pcb_PrimitivePour.delete(pids); } catch(e) {} }

// 板框：元件 bbox x2180..4150, y600..1550 → 左2030 上450 宽2300 高1300
const outlinePoly = eda.pcb_MathPolygon.createPolygon(['R', 2030, 450, 2300, 1300, 0, 0]);
const outline = await eda.pcb_PrimitivePolyline.create('', 11, outlinePoly, 10, false);
out.outline = !!outline;

// 覆铜：板框内缩 40mil → 左2070 上490 宽2220 高1220
const pourPoly = eda.pcb_MathPolygon.createPolygon(['R', 2070, 490, 2220, 1220, 0, 0]);
const pour = await eda.pcb_PrimitivePour.create('GND', 1, pourPoly, 'solid', true, 'TOP_GND', 5, 10, false);
out.pour = !!pour;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),500,r));
try { const r = await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); out.rebuilt = Array.isArray(r)?r.length:String(r); } catch(e) { out.rebuildErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w2-'+Math.random(),1500,r));
const poured = await eda.pcb_PrimitivePoured.getAll();
out.fillCount = Array.isArray(poured)?poured.length:-1;

// DRC
try { const d = await eda.pcb_Drc.check(true,false,true); out.drc = Array.isArray(d)?d.length:String(d); out.drcSample = JSON.stringify(d).slice(0,300); } catch(e) { out.drcErr = e.message; }
// 截图
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w3-'+Math.random(),1200,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage();
if (img) { const buf = await img.arrayBuffer(); const bytes = new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin); }
try { await eda.pcb_Document.save(); out.saved = true; } catch(e) {}
return out;
