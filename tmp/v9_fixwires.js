const projectId=(await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId,schematicName:sch.name,pageName:sch.page[0].name};
// 删掉刚才命名错误的导线（DIS/OUT/RESET 那几条），用坐标定位
// 新导出元件区坐标：x=600~1100, y=300~715
// 需删除的：(800,500)-(880,500)=DIS, (800,695)-(880,695)=OUT, (1000,705)-(1080,705)=RESET, (800,685)-(880,685)=RESET(测试座)
const toRemove=[
  {line:[[800,500],[880,500]]},
  {line:[[800,695],[880,695]]},
  {line:[[1000,705],[1080,705]]},
  {line:[[800,685],[880,685]]}
];
// Source Wire 的 remove 需要 primitiveId，我们没有记录；改用重画同位置覆盖不现实
// 更稳妥：重新读取画布导线 — 用 SCH_PrimitiveWire (canvas API) 查询
return {note:'need canvas wire ids', identity};
