const out={};
const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
await eda.dmt_EditorControl.openDocument(pcbs[0].uuid);
const p=[]; let o=eda.pcb_Document;
for(let i=0;i<3&&o;i++){ p.push(...Object.getOwnPropertyNames(o).filter(k=>/zoom|Zoom|view|View|region|Region|copper|Copper|pour|Pour/i.test(k))); o=Object.getPrototypeOf(o); }
out.doc=[...new Set(p)];
const q=[]; o=eda.pcb_PrimitivePoured;
for(let i=0;i<3&&o;i++){ q.push(...Object.getOwnPropertyNames(o).filter(k=>!/^_/.test(k))); o=Object.getPrototypeOf(o); }
out.poured=[...new Set(q)];
return out;
