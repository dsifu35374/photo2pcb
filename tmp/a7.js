const out={};
out.replace = String(eda.sch_SourcePrimitiveComponent.replace);
out.update = String(eda.sch_SourcePrimitiveComponent.update).slice(0,400);
out.updateAttr = String(eda.sch_SourcePrimitiveComponent.updateAttribute).slice(0,400);
return out;
