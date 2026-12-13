const out={};
out.create = String(eda.pcb_PrimitiveLine.create).slice(0,400);
out.createVia = String(eda.pcb_PrimitiveVia.create).slice(0,300);
out.pourCreate = String(eda.pcb_PrimitivePour.create).slice(0,400);
return out;
