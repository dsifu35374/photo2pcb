const out = {};
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const list = Array.isArray(comps) ? comps : [];
let xMin=1e9,xMax=-1e9,yMin=1e9,yMax=-1e9;
out.items = list.map(c => {
  const x=c.getState_X(), y=c.getState_Y();
  xMin=Math.min(xMin,x); xMax=Math.max(xMax,x); yMin=Math.min(yMin,y); yMax=Math.max(yMax,y);
  return { ref:c.getState_Designator(), x:Math.round(x), y:Math.round(y) };
});
out.bbox = { xMin:Math.round(xMin), xMax:Math.round(xMax), yMin:Math.round(yMin), yMax:Math.round(yMax) };
try { await eda.pcb_Document.zoomToBoardOutline(); } catch(e) {}
await new Promise(r=>eda.sys_Timer.setTimeoutTimer('w-'+Math.random(),2000,r));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage();
if (img) { const buf=await img.arrayBuffer(); const bytes=new Uint8Array(buf); let bin=''; const CH=8192;
  for (let i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  out.png = btoa(bin); }
return out;
