const out = {};
// DRC + 飞线
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const rats = await eda.pcb_Document.getRatlines();
out.tracks = Array.isArray(lines) ? lines.length : -1;
out.vias = Array.isArray(vias) ? vias.length : -1;
out.ratlines = rats?.total ?? -1;
try { const d = await eda.pcb_Drc.check(true, false, true); out.drc = Array.isArray(d) ? d.length : String(d); } catch(e) { out.drcErr = e.message; }
// 视野对准板框
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e) {}
// 导出渲染图
try {
  await eda.pcb_RayTracerEngine.init();
  await new Promise(r=>eda.sys_Timer.setTimeoutTimer('rt-'+Math.random(), 6000, r));
  const blob = await eda.pcb_RayTracerEngine.exportImage();
  if (blob) {
    const buf = await blob.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    out.png = btoa(bin);
    out.pngSize = blob.size;
  } else out.png = null;
} catch(e) { out.shotErr = e.message; }
return out;
