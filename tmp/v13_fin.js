const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),900,r));
const s = await eda.pcb_Document.getAutoJobStatus('autoroute-10');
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
// 丝印
const texts = [
  { x: 2840, y: -40, t: 'Photo2PCB 555 ASTABLE', size: 40 },
  { x: 2840, y: -110, t: 'U1 R1 R2 R3 R4 R5 R6 C1 C2 C3 D1 D2 J1', size: 20 }
];
for (const o of texts) { try { await eda.pcb_PrimitiveString.create(3, o.x, o.y, o.t, 'default', o.size, 0.16, 1, 0, false, 0, false, false); } catch(e) {} }
// 核验
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const list = Array.isArray(comps)?comps:[];
const padsByComp = {};
for (const c of list) {
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  padsByComp[c.getState_Designator()] = (Array.isArray(pads)?pads:[]).map(p=>({n:String(p.getState_PadNumber?.()??''),x:p.getState_X?.(),y:p.getState_Y?.()}));
}
const j1pads = padsByComp['J1']||[];
const gaps = [];
for (const [ref,pads] of Object.entries(padsByComp)) {
  if (ref==='J1') continue;
  let min=9999;
  for (const a of j1pads) for (const b of pads) { if(a.x==null||b.x==null) continue; const d=Math.hypot(a.x-b.x,a.y-b.y); if(d<min) min=d; }
  gaps.push({ref, gap:Math.round(min)});
}
gaps.sort((a,b)=>a.gap-b.gap);
out.j1Gaps = gaps.slice(0,3);
let edge=9999, item=null;
for (const [ref,pads] of Object.entries(padsByComp)) for (const p of pads) { if(p.x==null) continue;
  const d=Math.min(p.x-2792, 4392-p.x, p.y+1002, -2-p.y); if(d<edge){edge=d;item=ref+'-'+p.n;} }
out.minPadToEdge={mil:Math.round(edge),item};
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
