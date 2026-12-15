# AI 画电路板 · 方式方法手册（嘉立创EDA CLI 实战版）

> **给谁看**：接手本项目的下一个 AI 助手，以及需要复现/扩展"自动画板"能力的人。
> **一句话**：这不是教程，是**操作规程**——每一步写清楚"调什么、参数怎么填、怎么判成功、失败怎么办"。
> **实测环境**：嘉立创EDA专业版 4.1.128（`D:/lceda-pro/lceda-pro.exe`）+ Python 3.13（零第三方依赖）+ Git Bash，2026-12。
>
> 配套文档（都在 `photo2pcb/docs/`）：
> - `实操案例.md` —— 第一次纯 CLI 手画 555 板的完整记录（12 条手画坑）
> - `端到端重建.md` —— 网表 → .eprj3 自动生成首证（7 条生成器坑）
> - `主线能力对照.md` —— 七条赛事标准 ↔ 模块 ↔ 实测数据

---

## 0. 这份文档怎么用（给 AI 的三步指令）

1. **先读第 1–2 节**（硬前提 + 铁律）——不读这两节，90% 的失败会发生在这一步。
2. **画板照第 3 节 SOP 做**；查签名用第 4 节；坐标/单位对照第 5 节。
3. **每次交付前跑第 6 节六项质检**，不合格不许说"完成"。
4. 想直接调现成代码：`src/eda_cli.py`（生成器）、`src/pipeline.py`（主线管道），用法见第 8 节。

> 判断标准只有一条：**有没有拿到真实工程文件的回读证据（元件数/网表/DRC/飞线/截图）**。没有回读 = 没做。

---

## 1. 硬前提与环境（每次开工先探测）

| 项 | 值/命令 | 说明 |
|---|---|---|
| 客户端 | `D:/lceda-pro/lceda-pro.exe`（4.1.128） | 旧版 2.2.x **无 CLI**，`--help` 只出 Node 帮助，必须升级 |
| 运行模式 | `lceda-pro mode query` → `HALF_OFFLINE` | 半离线：本地工程可用，在线搜索/云库不可靠 |
| 桥接状态 | `lceda-pro doctor` → `connected:true, versionMatch:true` | `connected:false` 说明没有编辑器窗口；`versionMatch:false` 让用户重启 |
| 调用壳 | **必须用 bash 调**，PowerShell 抓不到 stdout | 每条输出 `\| grep -v NODE_OPTIONS` 过滤 Electron 噪音 |
| 工程目录 | `C:/Users/86153/Documents/LCEDA-Pro/projects/` | `.eprj3` 是**文件夹工程**，与编辑器双向同步 |
| 返回值 | `{"ok":true,"value":{...}}` | 前面可能粘噪音：用 `raw.find('{"ok"')` 截取再 `json.loads` |
| 异常口径 | `ok:true` 只代表"代码跑完了" | **必须看 `value`**；Source 方法内部还有一层 `res.ok` 要看 |

```bash
# 探测三连（开工必跑）
D:/lceda-pro/lceda-pro.exe mode query 2>/dev/null | grep -v NODE_OPTIONS
D:/lceda-pro/lceda-pro.exe doctor      2>/dev/null | grep -v NODE_OPTIONS
D:/lceda-pro/lceda-pro.exe session list 2>/dev/null | grep -v NODE_OPTIONS
```

---

## 2. 十条铁律（违反任意一条都会翻车，已全部踩过）

| # | 铁律 | 违反后果（实测） |
|---|---|---|
| 1 | **headless 不可靠**：新建/生成一律用**可见窗口会话**；偶发文档不加载（`getAllPcbsInfo` 返回 null）就 `session close --destroy` 重开 | 卡死/空结果，以为是 API 坏了 |
| 2 | **会话用了就关**：`session close --session <id> --destroy`；**绝不关用户的窗口**（`origin:user`） | 窗口堆积，渲染进程泄漏 |
| 3 | **工程树异步**：任何"建了/打开了"之后马上要读列表的，先 `dmt_Project.waitForReady()` **重试循环**（10 次×1s 起步）；空列表要重试几次再判定"真没有" | `open --path` 后立刻读必得空数组 → 误建空文档 |
| 4 | **建工程必须 `createBoard()` 一次成对**：`createProject` → `openProject(uuid)` → 等就绪 → `createBoard()`（自动生成配对的原理图+PCB并关联）；**不要**分开 `createSchematic`+`createPcb` 再拼 | 分开拼的工程 `importChanges` **一个元件都导不进** |
| 5 | **`importChanges(undefined, true)` 前必须有 Board 关联**；改完原理图**必须**跑它再去动 PCB | PCB 上只有板框没有元件 |
| 6 | **重跑先清旧铜**：`pcb_PrimitiveLine/Via/Pour.delete(全部 id)` 再同步重布 | 旧 VCC 走线压在 U1.1(GND) 焊盘上 0 mil → DRC 报短路 |
| 7 | **原理图连线只接受横平竖直**，且**拐点和线段都不能压别家引脚**（T 型连接会短路两个网络） | `WIRE_GEOMETRY_INVALID`；实测 U1.1 被并进 VCC、J1.1 被并进 GND |
| 8 | **`replace` 换元件常被拒**（符号尺寸差 17 vs 8 mil）：一律 `remove` + `add` + 按引脚坐标补线；同芯片两脚连线从符号**上方绕行** | 报尺寸不匹配；连线横穿本体压到其它脚 |
| 9 | **单位/坐标系三件套背死**（见第 5 节）：板框 `['R',x,y,w,h]` 的 (x,y) 是**左上角、Y 向上**；丝印字号是**毫米**（1.4~1.5，填 45 = 45mm 盖死焊盘） | 板框整体错开一板高、覆铜铺到板外、丝印糊住焊盘 |
| 10 | **没有回读不算完成**：六项质检 + 截图目检（第 6 节），数值写进报告；不通过项如实标注 | 假"完成"，返工 |

---

## 3. 标准作业流程（SOP）

### 3A. 手画一块板（学习/修板用，10 步）

```
Step 0  探测环境（第 1 节三连）
Step 1  开会话：lceda-pro open --path "<工程>.eprj3"   → 记下 sessionId
Step 2  放件（Source API）：getByLcscIds → add(designator 指定) → getGeometry 读引脚坐标
Step 3  连线：按真实引脚坐标画 H/V 段（斜线拆 L/Z 型），net 参数即网络名
Step 4  等两个 barrier：waitForAllDocsConsistent → waitForPersistReady
Step 5  PCB：openDocument(pcb) → importChanges(undefined,true) → 等 1.5s → modify 归位元件
Step 6  板框：pcb_MathPolygon.createPolygon(['R',x,y,w,h,0,0]) → pcb_PrimitivePolyline.create('',11,poly,10,false)
Step 7  布线：startAutoRouting + getAutoJobStatus 轮询；手工改线用 pcb_PrimitiveLine.create(net,layer,x1,y1,x2,y2,w)
Step 8  覆铜四步法：create → setState_Net → setState_PreserveSilos(false) → done → rebuildAllCopperRegions ×2
Step 9  质检：pcb_Drc.check / getRatlines / 过孔净距脚本 / getCurrentRenderedAreaImage 截图 → 目检
Step 10 关会话：session close --session <id> --destroy
```

### 3B. 程序化生成（正式用法：网表 → 工程，四阶段，已封装）

```bash
# dry-run（离线校验 + 出脚本计划，不碰 EDA）
python src/eda_cli.py --input work/555_rebuild_plan.json --outdir work/plan

# live（真实在 EDA 里建工程跑完四阶段）
python src/eda_cli.py --input work/555_rebuild_plan.json --outdir work/live \
  --live --name photo2pcb-555-rebuild-3
# 续跑半成品（不新建工程，先清原理图再放件）
python src/eda_cli.py ... --live --name x --reuse "<工程>.eprj3" --clear-schematic
```

四阶段（`src/eda_cli.py` 内函数）：

| 阶段 | 函数 | 要点 |
|---|---|---|
| create | `js_phase_create` | createProject→openProject→重试就绪→createBoard→**自动处理重名 Schematic1**（重绑 Board 到带图页那张、删空壳、必要时改名） |
| schematic | `js_phase_schematic` | C 号放件；引脚占用表 + `segBlocked` 线段级避让；同芯片上方绕行；等 barrier |
| pcb | `js_phase_pcb` | 清旧铜 → importChanges → 元件归位 → 板框（createPolygon）→ 自动布线轮询 → 覆铜四步法 |
| audit | `js_audit_script` + `js_phase_screenshot` | 一次读回全部状态（元件/网表/过孔/覆铜/填充/飞线/DRC）+ base64 截图落盘 |

---

## 4. API 速查表（实测可用签名，4.1.128）

### 会话
```bash
lceda-pro open [--path "<工程>.eprj3"] [--headless true|false]   # 返回 value.sessionId
lceda-pro invoke --session <id> --code-file tmp/x.js [--timeout 毫秒]   # 代码是 async 函数体，可 await/return
lceda-pro session close --session <id> --destroy
```

### 工程与文档
```js
await eda.dmt_Project.createProject(friendlyName, projectName /*仅[a-zA-Z0-9-]*/, undefined, undefined, 描述, undefined, 'eprj3') // → uuid
await eda.dmt_Project.openProject(uuid)          // 必须！createProject 只写盘不加载工程树
await eda.dmt_Project.waitForReady()             // 重试循环用；返回 bool
await eda.dmt_Project.getCurrentProjectInfo()    // .uuid / .friendlyName / .teamUuid(=项目根目录)
const board = await eda.dmt_Board.createBoard()  // 无参=自动配对原理图+PCB并关联；也可 createBoard(schUuid, pcbUuid)
await eda.dmt_Board.createBoard(schUuid, pcbUuid) // 重绑（换关联）
await eda.dmt_Board.deleteBoard(name)
await eda.dmt_Schematic.getAllSchematicsInfo()   // [{name, uuid, page:[{name,...}], parentBoardName}]
await eda.dmt_Schematic.getAllSchematicPagesInfo()
await eda.dmt_Pcb.getAllPcbsInfo()
await eda.dmt_Schematic.deleteSchematic(uuid) / modifySchematicName(uuid, name)
```
> ⚠️ 半离线实测：`getAllProjectsUuid()` 经常返回 `[]`（列表 API 不可靠）——枚举工程要读磁盘 `Documents/LCEDA-Pro/projects/`。

### 原理图（Source API，快）
```js
const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const identity={projectId, schematicName:sch.name, pageName:sch.page[0].name};
const dev = await eda.lib_Device.getByLcscIds('C504549');         // 搜索接口半离线有 bug，只能用已知 C 号
const r = await eda.sch_SourcePrimitiveComponent.add({...identity, libraryUuid:dev.libraryUuid, name:dev.name, x, y, designator:'U1'});
if(!r.ok) throw ...;                                               // 内层 ok 必须看
const g = await eda.sch_SourcePin.getGeometry({...identity, primitiveId:r.value.primitiveId}); // 真实引脚坐标 → 连线依据
await eda.sch_SourcePrimitiveWire.add({...identity, line:[[x1,y1],[x2,y2]], net:'VCC'});       // 仅 H/V；net 名即网络名
await eda.sch_Document.waitForAllDocsConsistent({timeoutMs:60000});
await eda.sch_SourceDocument.waitForPersistReady({projectId, timeoutMs:60000});
```
删件/删线（画布 API）：`sch_PrimitiveComponent.getAllPrimitiveId()` → `sch_PrimitiveComponent.delete(ids)`；`sch_PrimitiveWire.getAll()`→取 `getState_PrimitiveId()` → `sch_PrimitiveWire.delete(ids)`。

### PCB（画布 API）
```js
await eda.dmt_EditorControl.openDocument(pcbUuid); await eda.dmt_EditorControl.waitForDocumentReady(tabId, 30000);
await eda.pcb_Document.importChanges(undefined, true);            // ⚠️ 必须有 Board 关联[铁律5]
await eda.pcb_PrimitiveComponent.modify(id, {x, y, rotation, layer});
await eda.pcb_PrimitiveLine.create(net, layer, x1,y1,x2,y2, width);      // net 在前
await eda.pcb_PrimitiveVia.create(net, x, y, holeDiameter, outerDiameter); // ⚠️ 孔径在前
const poly = await eda.pcb_MathPolygon.createPolygon(['R', x, y, w, h, 0, 0]); // (x,y)=左上角、Y向上
await eda.pcb_PrimitivePolyline.create('', 11, poly, 10, false);         // 板框；直接传数组会报 polygon.getSource
const job = await eda.pcb_Document.startAutoRouting({cornerStyle:EPCB_AutoRoutingCornerStyle.DEGREE_45, optimization:EPCB_AutoRoutingOptimization.COMPLETION});
await eda.pcb_Document.getAutoJobStatus(jobId);                   // 2s 轮询，state 含 finish/done 即完成
```

### 覆铜（四步法，少一步不成网）
```js
const pour = await eda.pcb_PrimitivePour.create('GND', layer, poly, 'solid', true, 'TOP_GND', 5, 10, false);
await pour.setState_Net('GND'); await pour.setState_PreserveSilos(false); await pour.done();
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();  // 调两次更稳
```

### 读回 / 质检 / 截图
```js
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids);
// 焊盘网络回读：pcb_PrimitiveComponent.getAllPinsByPrimitiveId(primitiveId) → p.getState_Net()
const rats = (await eda.pcb_Document.getRatlines())?.total;      // 必须 0
const drc  = await eda.pcb_Drc.check(true, false, true);         // 必须 0（明细用 checkDetailed）
const blob = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId); // FileReader→base64→落盘目检
```
现成审计脚本：`tmp/verify_final.js`（一次输出全部状态）；生成器里是 `js_audit_script()`。

---

## 5. 坐标系与单位速查（三件套，背死）

| 对象 | 规则 | 记忆法 |
|---|---|---|
| 板框 `['R',x,y,w,h,0,0]` | (x,y)=**左上角**、**Y 向上** → 实际范围 `x..x+w`、`y-h..y` | 当左下角用会整体上移一板高（覆铜全跑到板外） |
| 丝印字号 | 单位是**毫米**，正常 1.4~1.5 | 填 45 = 45 毫米，焊盘全被盖住 |
| 线宽 / 坐标 / 孔径 | mil（千分之一英寸） | 线宽≥6，常规 10/20；过孔 12/24（孔/外径） |
| 原理图连线 | 仅水平/垂直段；拐点/线段不得压别家引脚 | 斜线必报错；T 型连接=短路 |
| 覆铜 polygon | 同样左上角坐标系，与板框同规则 | 与板框同源 |

---

## 6. 交付前六项质检（一次不过不许说完成）

| # | 检查项 | 通过标准 | 数据来源 |
|---|---|---|---|
| 1 | 元件数一致 | 期望 == 实测 | `componentCount` |
| 2 | 网表回读比对 | 目标网表逐引脚一致（零缺零多） | 逐焊盘 `getState_Net` |
| 3 | 过孔-焊盘净距 | ≥20 mil（自设严线；EDA 官方规则 6 mil） | 过孔坐标 vs 焊盘坐标（按封装尺寸估） |
| 4 | 覆铜已填充 | 块数 == 计划数且 fills>0 | `pcb_PrimitivePoured.getAll().length` |
| 5 | 飞线为 0 | `ratlines === 0` | `getRatlines().total` |
| 6 | DRC 违规为 0 | `drc === 0` | `pcb_Drc.check(true,false,true)` |

**外加两条硬动作**：① `getCurrentRenderedAreaImage` 截图落盘并**人工目检**（有无空白/压焊盘/丝印重叠）；② 关键数值写进报告（`work/*_live_report.json`），不通过项如实标 ⚠️。
质检实现位置：`src/eda_cli.py` → `audit_checks()`（六项全在，直接复用）。

---

## 7. 故障 → 处置对照表（症状速查）

| 症状/报错 | 真因 | 处置 |
|---|---|---|
| `open --path` 后列表全空 | 工程树未加载 | `waitForReady()` 重试循环后再读[铁律3] |
| `createProject` 后 `waitForReady` 恒 false | 没 openProject | 先 `openProject(uuid)` 再重试 |
| "原理图名称不唯一: Schematic1" | createProject 自带同名图 + createBoard 空壳 | 重绑 Board 到带图页那张、删空壳（`js_phase_create` 已自动化） |
| `importChanges` 后 0 元件 | 文档没绑定同一个 Board / 旧铜残留 / 原理图没内容 | 查 `board.schematic.uuid`；先清旧铜再同步 |
| `WIRE_GEOMETRY_INVALID` | 斜线 / 零长度 | 拆 L/Z 型；去重端点 |
| 网表多出奇怪引脚（如 U1.1 进 VCC） | 连线拐点或线段压到别家引脚 | 引脚占用表 + `segBlocked` + 多通道候选（`js_phase_schematic` 已内置） |
| `this.polygon.getSource is not a function` | 把数组直接传给 Polyline.create | 先 `pcb_MathPolygon.createPolygon` |
| `replace` 报尺寸不匹配 | 新旧符号尺寸差 | `remove`+`add`+补线；或干脆**重新生成**（`revise.py` 路线） |
| DRC 报 0 mil / 短路 | 重跑残留旧铜 / autoroute 贴焊盘 | 清旧铜重布；过孔净距脚本复核 |
| 过孔报"外径必须大于孔径" | 参数顺序反了 | `create(net,x,y,hole,outer)` 孔径在前 |
| `getAllProjectsUuid` 返回空数组 | 半离线列表 API 坏 | 读磁盘 `projects/` 目录枚举 |
| 库搜索查不到器件 | 半离线搜索接口 bug | 只用已知 C 号 + `getByLcscIds` |
| PowerShell 抓不到输出 | 本程序 stdout 只能 bash 捕获 | 一律 bash 调用 + `\| grep -v NODE_OPTIONS` |

---

## 8. 自动生成架构（GenPlan：一份 JSON 决定一块板）

```
GenPlan JSON ──► eda_cli.js_phase_*（四段可执行 JS）──► 六项质检 ──► 报告 + 截图
   │
   ├─ components[{ref,lcsc,value,package,sch_x,sch_y,pcb_x,pcb_y,rotation,layer}]
   ├─ nets{ "VCC": [["U1","8"],["R1","1"], ...] }
   ├─ outline{x,y,w,h}   (左上角锚点,Y向上)
   ├─ pours[{net,layer,polygon,name}]     autoroute: true
   └─ traces/vias（可选；auto 布线时留空）
```

**最小可复现样例**：`work/555_rebuild_plan.json`（已提交在仓库 `tests/fixtures/` 同构，13 元件/10 网络）→ `python src/eda_cli.py --input ... --live --name xxx`。
**代码入口**：`src/eda_cli.py`（`GenPlan.from_json` / `ProjectGenerator.generate_live` / `audit_checks`）。
**改版闭环**：`src/revise.py`——对 GenPlan 打补丁（replace/remove/add/nets）→ 重新生成 → 六项质检 → BOM 差异表（见 `docs/samples/改版报告示例.md`）。

---

## 9. 七条标准 ↔ 模块地图（这个仓库是干什么的）

| 标准 | 负责模块 | 现状 |
|---|---|---|
| ① 照片→可编辑工程全流程 | `pipeline.py`（识别→`lcsc.py`→`topology.py`→GenPlan）+ `eda_cli.py` | 流程通；真实视觉模型待 API Key |
| ② 量化验证（≥85%/≥92%/≤10min） | `pipeline.staged_evaluation` + `netlist_diff.py` | TC1：器件 100%、连通准确率 100%、闭环召回 99.1% |
| ③ 每条线附证据、无证据降级 | `confidence.py`（6 级权重）+ `topology.py`（冲突作废） | 证据覆盖 100%，纯推断 0 条进工程 |
| ④ 最小测量工单 ≤10 次 → ≥95% | `measure_planner.plan_budgeted` + `apply_measurements` | 工单 10 次；回填后 99.1% |
| ⑤ 维修复活包 | `repair_pack.py` | 症状→候选坏件→替代料→手册（成品示例见 docs/samples） |
| ⑥ ≥5 家模型横评+基准榜 | `recognize.VLProvider`（OpenAI 兼容）+`VENDORS`+`benchmark.py` | 5 家已接入；0/5 实测（缺 Key，不填假数） |
| ⑦ 增量改版+复验 | `revise.py` | live 4/6（2 项为 autoroute 布线质量） |

---

## 10. 新电脑 30 分钟交接检查单

```bash
# 1) 克隆仓库（凭据：GitHub 账号 dsifu35374，浏览器授权一次即可）
git clone https://github.com/dsifu35374/photo2pcb.git
cd photo2pcb

# 2) 环境自检
python --version                                  # ≥3.11 即可（本项目零第三方依赖）
D:/lceda-pro/lceda-pro.exe mode query | grep -v NODE_OPTIONS   # 须 HALF_OFFLINE/ONLINE 且 4.1.70+
D:/lceda-pro/lceda-pro.exe doctor      | grep -v NODE_OPTIONS   # connected:true

# 3) 测试安全网（必须全绿，当前 95 个）
python -m unittest discover -s tests

# 4) 离线全流程冒烟（不碰 EDA，30 秒）
python src/pipeline.py --parts tests/fixtures/parts_555v2.json \
  --photo-links tests/fixtures/photo_links_555v2.json \
  --truth tests/fixtures/555v2_truth.json --simulate --genplan --outdir work/smoke

# 5) 真实生成冒烟（可见窗口，约 40 秒，务必先存好手头工程）
python src/eda_cli.py --input tests/fixtures/555_rebuild_plan.json --outdir work/smoke_live \
  --live --name smoke-test-1
# 判据：报告 checks 六项中 ≥5 项 ✅，且 work/smoke_live/*_pcb.png 非空
```

**交接时还要带走的文件**（都在旧工作区 `C:/Users/86153/WorkBuddy/2026-12-12-18-27-03/`）：
- `上下文压缩稿.md` —— **权威状态文件**（最新进展、待办、路径）
- `拍板建立项书.md` —— 立项书 + 冲奖作战计划
- `photo2pcb/` —— 全部代码与文档（GitHub 同步）
- 工作记忆流水：`.workbuddy/memory/2026-12-13.md`（每轮改动与踩坑记录）

---

## 11. 给下一个 AI 的开场提示词（可直接复制）

> 你在接手「拍板建 Photo2PCB」（嘉立创 AI Agent 赛道，照片→可编辑 .eprj3 工程）。
> 项目在 `C:/Users/86153/WorkBuddy/2026-12-12-18-27-03/photo2pcb/`。
> 先按顺序读：`docs/AI画板手册.md`（操作规程）→ `上下文压缩稿.md`（当前状态）→ `docs/主线能力对照.md`（七条标准进度）。
> 画板/改板一律按手册第 3、6 节执行：**先探测、再生成、后质检、留证据**；六项质检不过不许说"完成"。
> 用户是初中生，给能直接照做的单步指令，别堆术语；交付前自己先跑自查。
> 当前唯一硬缺口：真实视觉模型 API Key（拿到后跑 `benchmark.py` 出五家横评）。

---

## 12. 已知遗留 & 红线（给继任者的备忘录）

**遗留（如实）**
1. 第⑥条五家横评 0/5：代码就绪，等 API Key（DeepSeek/Qwen/GLM/MiniMax/Kimi 任一）。
2. TC1 的"照片观察"目前是按板面距离模拟的（≤200mil 清晰、200–320 弱）；真实照片与 PRISM 数据集接入后重跑同一套指标。
3. 改版 live 复验 6 项里有 2 项未过（过孔距 D1.2 焊盘 0.4mil、DRC 2）——属 autoroute 布线质量，下一步给布线前注入更严间距规则 + 线段避让扩到焊盘外框级。
4. 第⑦条改版路线是"计划驱动重新生成"（不直接改旧工程），原因是 replace 被拒/删件删线坑多——除非必要别改回旧路线。
5. `Documents/LCEDA-Pro/projects/` 里有若干调试期空壳工程（拍板建探针 / rebuild-1,2 / revise-1..9），清理前先问用户、先备份。

**红线（比赛合规 + 用户明确要求）**
- **别宣称"全场唯一"**：国外已有 PCB ReTrace / PRISM / AI Flow 等，正确说法是"唯一面向立创生态（.eprj3+C号+打样直通）、全自动 Agent Skill、带证据链与测量闭环"。
- 项目定位只写**维修/教学/无图纸存档/停产替代**，不做抄板仿制。
- 用户明确说过：**不要导出 Gerber/BOM 来"交差"**，画完告诉他结论即可；不接受挤牙膏，一次做完并自检。
- 每次交付前跑 `python -m unittest discover -s tests`（当前 95 个），安全网不能破。
