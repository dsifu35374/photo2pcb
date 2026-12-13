const out = {};
const s = await eda.pcb_Document.getAutoJobStatus('autoroute-5');
out.state = s.state;
if (s.state !== 'completed') { out.p = s.progress; return out; }
// 覆铜：板框 x2792..4157 y-827..-2，内缩40 → 左上(2832,-42) 宽1305 高745
const pours = await eda.pcb_PrimitivePour.getAll();
const pids = (Array.isArray(pours)?pours:[]).map(p=>p.getState_PrimitiveId());
if (pids.length) await eda.pcb_PrimitivePour.delete(pids);
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2832, -42, 1305, 745, 0, 0]);
const pour = await eda.pcb_PrimitivePour.create('GND', 1, poly, 'solid', true, 'TOP_GND', 5, 10, false);
try { pour.setState_Net('GND'); pour.setState_PreserveSilos(false); await pour.done(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),900,r));
try { const r1 = await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); out.rb1 = Array.isArray(r1)?r1.length:String(r1); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w2-'+Math.random(),1800,r));
try { const r2 = await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); out.rb2 = Array.isArray(r2)?r2.length:String(r2); } catch(e) {}
// 丝印（1.5mm）
try { const ss = await eda.pcb_PrimitiveString.getAll(); const ids=(Array.isArray(ss)?ss:[]).map(s=>s.getState_PrimitiveId()); if(ids.length) await eda.pcb_PrimitiveString.delete(ids); } catch(e) {}
const texts = [
  { x: 2840, y: -70, t: 'Photo2PCB 555' },
  { x: 3760, y: -70, t: 'USB-C 5V' }
];
for (const o of texts) { try { await eda.pcb_PrimitiveString.create(3, o.x, o.y, o.t, 'default', 1.5, 0.2, 1, 0, false, 0, false, false); } catch(e) {} }
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const rats = await eda.pcb_Document.getRatlines();
const poured = await eda.pcb_PrimitivePoured.getAll();
out.tracks = Array.isArray(lines)?lines.length:-1;
out.vias = Array.isArray(vias)?vias.length:-1;
out.ratlines = rats?.total ?? -1;
out.fills = Array.isArray(poured)?poured.length:-1;
try { const d = await eda.pcb_Drc.check(true,false,true); out.drc = Array.isArray(d)?d.length:String(d); out.drcSample = JSON.stringify(d).slice(0,300); } catch(e) {}
try { await eda.pcb_Document.save(); out.saved = true; } catch(e) {}
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w3-'+Math.random(),2500,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage();
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin); }
return out;
