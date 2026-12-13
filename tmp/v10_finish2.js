const out = {};
const s = await eda.pcb_Document.getAutoJobStatus('autoroute-2');
out.state = s.state;
if (s.state !== 'completed') { out.progress = s.progress; return out; }
// 覆铜：板框 x2030..4330, y-850..450 → 内缩 40：x2070..4290(w2220)，上边 y410，高1220 → y -810..410
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2070, 410, 2220, 1220, 0, 0]);
const pour = await eda.pcb_PrimitivePour.create('GND', 1, poly, 'solid', true, 'TOP_GND', 5, 10, false);
out.pour = !!pour;
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),600,r));
try { const r = await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); out.rebuilt = Array.isArray(r)?r.length:String(r); } catch(e) { out.rebuildErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w2-'+Math.random(),1500,r));
const poured = await eda.pcb_PrimitivePoured.getAll();
out.fillCount = Array.isArray(poured)?poured.length:-1;
// 丝印
const texts = [
  { x: 2400, y: 300, t: 'Photo2PCB 555 MULTI' },
  { x: 2400, y: 200, t: 'V1.0 AI Reconstructed' },
  { x: 2200, y: -100, t: 'USB-C 5V' },
  { x: 3550, y: -100, t: 'NE555 ASTABLE' },
  { x: 3900, y: -650, t: 'BREATH LED' }
];
const made = [];
for (const o of texts) { try { const r = await eda.pcb_PrimitiveString.create(3, o.x, o.y, o.t, 'default', 45, 6, 3, 0, false, 0, false, false); made.push(!!r); } catch(e) { made.push(false); } }
out.silk = made.filter(Boolean).length;
// 线/飞线/DRC
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const rats = await eda.pcb_Document.getRatlines();
out.tracks = Array.isArray(lines)?lines.length:-1;
out.vias = Array.isArray(vias)?vias.length:-1;
out.ratlines = rats?.total ?? -1;
try { const d = await eda.pcb_Drc.check(true,false,true); out.drc = Array.isArray(d)?d.length:String(d); out.drcSample = JSON.stringify(d).slice(0,350); } catch(e) { out.drcErr = e.message; }
try { await eda.pcb_Document.save(); out.saved = true; } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w3-'+Math.random(),1200,r));
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w4-'+Math.random(),1200,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage();
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin); }
return out;
