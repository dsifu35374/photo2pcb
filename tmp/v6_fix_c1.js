const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids || []);
const list = Array.isArray(comps) ? comps : [];
const c1 = list.find(c => c.getState_Designator() === 'C1');
if (c1) await eda.pcb_PrimitiveComponent.modify(c1.getState_PrimitiveId(), { x: 3600, y: 1400 });
const after = await eda.pcb_PrimitiveComponent.get(ids || []);
const c = (Array.isArray(after) ? after : []).find(x => x.getState_Designator() === 'C1');
const drc = await eda.pcb_Drc.check(true, false, true);
return { c1: c ? {x: Math.round(c.getState_X()), y: Math.round(c.getState_Y())} : null, drcCategories: Array.isArray(drc)?drc.length:drc, drcSample: JSON.stringify(drc).slice(0,600) };
