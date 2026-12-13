const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids);
const list = Array.isArray(comps) ? comps : [];
let jid = null;
for (const c of list) if (c.getState_Designator() === 'J1') jid = c.getState_PrimitiveId();
if (jid) await eda.pcb_PrimitiveComponent.modify(jid, { x: 2350 });
const after = await eda.pcb_PrimitiveComponent.get(ids);
const j = (Array.isArray(after) ? after : []).find(c => c.getState_Designator() === 'J1');
return { jid, jx: j ? Math.round(j.getState_X()) : null };
