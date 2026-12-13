const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids||[]);
const arr = Array.isArray(comps)?comps:[];
out.comps = arr.map(c=>c.getState_Designator()+'@'+Math.round(c.getState_X())+','+Math.round(c.getState_Y())).sort();
const j1 = arr.find(c=>c.getState_Designator()==='J1');
const pads = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(j1.getState_PrimitiveId());
const pa = Array.isArray(pads)?pads:[];
let miny=1e9,maxy=-1e9,minx=1e9,maxx=-1e9;
for (const p of pa){ miny=Math.min(miny,p.getState_Y()); maxy=Math.max(maxy,p.getState_Y()); minx=Math.min(minx,p.getState_X()); maxx=Math.max(maxx,p.getState_X()); }
out.j1 = { padsRange:[Math.round(minx),Math.round(maxx),Math.round(miny),Math.round(maxy)], toLeft:Math.round(minx-2792), toBottom:Math.round(miny+1002) };
const lines = await eda.pcb_PrimitiveLine.getAll();
const la = Array.isArray(lines)?lines:[];
out.tracks = la.length;
out.gndSegs = la.filter(l=>(l.getState_Net?.()||'')==='GND').length;
const gndLen = la.filter(l=>(l.getState_Net?.()||'')==='GND').map(l=>Math.round(Math.hypot(l.getState_EndX()-l.getState_StartX(), l.getState_EndY()-l.getState_StartY())));
out.gndLenMax = Math.max(...gndLen);
out.gndLenSum = gndLen.reduce((a,b)=>a+b,0);
out.vias = (await eda.pcb_PrimitiveVia.getAll()||[]).length;
out.rats = (await eda.pcb_Document.getRatlines())?.total ?? -1;
const d = await eda.pcb_Drc.check(true,false,true);
out.drc = Array.isArray(d)?d.length:String(d);
out.pours = (await eda.pcb_PrimitivePour.getAll()||[]).length;
out.fills = (await eda.pcb_PrimitivePoured.getAll()||[]).length;
try { await eda.pcb_Document.save(); } catch(e){}
return out;
