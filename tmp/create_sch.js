const schUuid = await eda.dmt_Schematic.createSchematic();
if (!schUuid) throw new Error('createSchematic 返回 undefined');
if (!(await eda.dmt_Project.waitForReady())) throw new Error('工程树未就绪');
const info = await eda.dmt_Schematic.getSchematicInfo(schUuid);
return { schUuid, name: info?.name, pages: (info?.page || []).map(p => p.name), parentBoardName: info?.parentBoardName };
