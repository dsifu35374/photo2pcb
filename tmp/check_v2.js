const cur = await eda.dmt_Project.getCurrentProjectInfo();
const schs = await eda.dmt_Schematic.getAllSchematicsInfo();
return { projectUuid: cur?.uuid, schs: schs.map(s => ({ uuid: s.uuid, name: s.name, pages: (s.page||[]).map(p=>({name:p.name,uuid:p.uuid})) })) };
