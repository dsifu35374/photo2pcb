const out = {};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const tabId = await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
if (tabId) { await eda.dmt_EditorControl.waitForDocumentReady(tabId); await eda.dmt_EditorControl.activateDocument(tabId); }
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('a-'+Math.random(),900,r));
const s = await eda.pcb_Document.getAutoJobStatus('autoroute-9');
out.state = s.state;
if (s.state !== 'completed') { out.p = s.progress; return out; }
// 重铺铜
const pours = await eda.pcb_PrimitivePour.getAll();
const pids = (Array.isArray(pours)?pours:[]).map(p=>p.getState_PrimitiveId());
if (pids.length) await eda.pcb_PrimitivePour.delete(pids);
const poly = eda.pcb_MathPolygon.createPolygon(['R', 2832, -42, 1305, 745, 0, 0]);
const pour = await eda.pcb_PrimitivePour.create('GND', 1, poly, 'solid', true, 'TOP_GND', 5, 10, false);
try { pour.setState_Net('GND'); pour.setState_PreserveSilos(false); await pour.done(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('b-'+Math.random(),900,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('c-'+Math.random(),1800,r));
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); } catch(e) {}
// 间距核验
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const list = Array.isArray(comps)?comps:[];
const padsByComp = {};
for (const c of list) {
  const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  padsByComp[c.getState_Designator()] = (Array.isArray(pads)?pads:[]).map(p=>({n:p.getState_PadNumber?.(),x:p.getState_X?.(),y:p.getState_Y?.()}));
}
const j1pads = padsByComp['J1']||[];
const gaps = [];
for (const [ref, pads] of Object.entries(padsByComp)) {
  if (ref==='J1') continue;
  let min=9999;
  for (const a of j1pads) for (const b of pads) { if(a.x==null||b.x==null) continue; const d=Math.hypot(a.x-b.x,a.y-b.y); if(d<min) min=d; }
  gaps.push({ref, gap: Math.round(min)});
}
gaps.sort((a,b)=>a.gap-b.gap);
out.j1Gaps = gaps.slice(0,3);
let edge=9999, item=null;
for (const [ref,pads] of Object.entries(padsByComp)) for (const p of pads) { if(p.x==null) continue;
  const d=Math.min(p.x-2792, 4157-p.x, p.y+827, -2-p.y); if(d<edge){edge=d; item=ref+'-'+p.n;} }
out.minPadToEdge = { mil: Math.round(edge), item };
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const rats = await eda.pcb_Document.getRatlines();
const poured = await eda.pcb_PrimitivePoured.getAll();
out.tracks = Array.isArray(lines)?lines.length:-1;
out.vias = Array.isArray(vias)?vias.length:-1;
out.ratlines = rats?.total ?? -1;
out.fills = Array.isArray(poured)?poured.length:-1;
try { const d = await eda.pcb_Drc.check(true,false,true); out.drc = Array.isArray(d)?d.length:String(d); out.drcSample = JSON.stringify(d).slice(0,300); } catch(e) {}
try { await eda.pcb_Document.save(); } catch(e) {}
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('d-'+Math.random(),2400,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin); }
return out;
