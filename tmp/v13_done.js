const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),1000,r));
const s = await eda.pcb_Document.getAutoJobStatus('autoroute-11');
out.state = s.state;
if (s.state !== 'completed') { out.p = s.progress; return out; }
// 覆铜
const pours = await eda.pcb_PrimitivePour.getAll();
const pids=(Array.isArray(pours)?pours:[]).map(p=>p.getState_PrimitiveId());
if (pids.length) await eda.pcb_PrimitivePour.delete(pids);
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2832, -42, 1520, 920, 0, 0]);
const pour = await eda.pcb_PrimitivePour.create('GND', 1, poly, 'solid', true, 'TOP_GND', 5, 10, false);
try { pour.setState_Net('GND'); pour.setState_PreserveSilos(false); await pour.done(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),900,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c-'+Math.random(),1800,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e) {}
// 隐藏位号 + 丝印
const attrs = await eda.pcb_PrimitiveAttribute.getAll();
let hidden=0;
for (const a of (Array.isArray(attrs)?attrs:[])) {
  try { if (a.getState_Key?.()==='Designator' && a.getState_ValueVisible?.()) { a.setState_ValueVisible(false); if(a.done) await a.done(); hidden++; } } catch(e) {}
}
out.hidden = hidden;
try { const ss = await eda.pcb_PrimitiveString.getAll(); const sids=(Array.isArray(ss)?ss:[]).map(s=>s.getState_PrimitiveId()); if(sids.length) await eda.pcb_PrimitiveString.delete(sids); } catch(e) {}
for (const o of [{x:2840,y:-40,t:'Photo2PCB 555 ASTABLE',size:40},{x:2840,y:-110,t:'U1 R1 R2 R3 R4 R5 R6 C1 C2 C3 D1 D2 J1',size:20}]) {
  try { await eda.pcb_PrimitiveString.create(3, o.x, o.y, o.t, 'default', o.size, 0.16, 1, 0, false, 0, false, false); } catch(e) {}
}
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const rats = await eda.pcb_Document.getRatlines();
const poured = await eda.pcb_PrimitivePoured.getAll();
out.tracks = Array.isArray(lines)?lines.length:-1;
out.vias = Array.isArray(vias)?vias.length:-1;
out.ratlines = rats?.total ?? -1;
out.fills = Array.isArray(poured)?poured.length:-1;
try { const d = await eda.pcb_Drc.check(true,false,true); out.drc=Array.isArray(d)?d.length:String(d); out.drcSample=JSON.stringify(d).slice(0,300); } catch(e) {}
try { await eda.pcb_Document.save(); } catch(e) {}
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d-'+Math.random(),2500,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin); }
return out;
