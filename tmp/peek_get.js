const projectId = (await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity = { projectId, schematicName: sch.name, pageName: sch.page[0].name };
const r = await eda.sch_SourcePrimitiveComponent.get(identity);
return { isOk: r?.ok, type: typeof r, keys: r ? Object.keys(r).slice(0,10) : [], raw: JSON.stringify(r).slice(0, 800) };
