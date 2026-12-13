const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const info = await eda.dmt_Schematic.getSchematicPageInfo(sch.page[0].uuid);
return { uuid: sch.page[0].uuid, info };
