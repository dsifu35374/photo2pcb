const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),600,r));
let st = null;
for (let i=0;i<30;i++){
  st = await eda.pcb_Document.getAutoJobStatus('autoroute-13');
  if (st && (st.state==='completed'||st.state==='failed')) break;
  await new Promise(r=>eda.sys_Timer.setTimeoutTimer('q'+i+'-'+Math.random(),1000,r));
}
out.autoState = st?.state;
if (st?.state !== 'completed') { out.p = st?.progress; return out; }
// 删 GND 走线（整板 GND 覆铜连通，不需单独地线）
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
const gnd = la.filter(l => (l.getState_Net?.()||'') === 'GND').map(l=>l.getState_PrimitiveId());
if (gnd.length) await eda.pcb_PrimitiveLine.delete(gnd);
const vias = await eda.pcb_PrimitiveVia.getAll();
const va = Array.isArray(vias)?vias:[];
const gv = va.filter(v => (v.getState_Net?.()||'') === 'GND').map(v=>v.getState_PrimitiveId());
if (gv.length) await eda.pcb_PrimitiveVia.delete(gv);
out.gndRemoved = { tracks: gnd.length, vias: gv.length };
// 铺铜
const pours = await eda.pcb_PrimitivePour.getAll();
const pa = Array.isArray(pours)?pours:[];
if (pa.length) await eda.pcb_PrimitivePour.delete(pa.map(p=>p.getState_PrimitiveId()));
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2832, -42, 1520, 920, 0, 0]);
const pour = await eda.pcb_PrimitivePour.create('GND', 1, poly, 'solid', true, 'TOP_GND', 5, 10, false);
try { pour.setState_Net('GND'); pour.setState_PreserveSilos(false); await pour.done(); } catch(e) { out.pourErr = e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),1000,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e) { out.rbErr=e.message; }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c-'+Math.random(),2000,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d-'+Math.random(),1500,r));
const rem = await eda.pcb_PrimitiveLine.getAll();
const ra = Array.isArray(rem)?rem:[];
const byNet = {};
for (const l of ra) { const n=l.getState_Net?.()||'(none)'; byNet[n]=(byNet[n]||0)+1; }
out.tracks = ra.length; out.lineNets = byNet;
const rats = await eda.pcb_Document.getRatlines();
out.rats = rats?.total ?? -1;
out.ratDetail = (rats?.items||[]).map(r=>({net:r.net, s:[Math.round(r.start.x),Math.round(r.start.y)], e:[Math.round(r.end.x),Math.round(r.end.y)]}));
const poured = await eda.pcb_PrimitivePoured.getAll();
out.fills = Array.isArray(poured)?poured.length:-1;
try { const d = await eda.pcb_Drc.check(true,false,true); out.drc = Array.isArray(d)?d.length:String(d); out.drcSample = JSON.stringify(d).slice(0,400); } catch(e) { out.drcErr=e.message; }
try { await eda.pcb_Document.save(); } catch(e) {}
return out;
