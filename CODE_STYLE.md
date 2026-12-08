# RPGCore Client 代码规范速查

适用于 Cocos Creator 3.8.8 + TypeScript 客户端。完整项目约定见 [AGENTS.md](./AGENTS.md)。

## TypeScript 写法

- **命名**。变量、参数、属性和方法使用清晰的 `camelCase`，类和接口使用 `PascalCase`。避免生僻缩写和随意混用下划线。
- **参数排版**。函数声明的参数和调用的实参保持在同一行。对象参数或其赋值的字段数不超过 6 个时写在一行，超过 6 个时分行。箭头回调采用下述格式。
- **控制流**。`if`、`else`、`for`、`while` 一律使用带花括号的多行块。复杂条件拆成 `if / else` 或具名布尔变量，禁止嵌套三元表达式，避免滥用 `??=` 和过长的 `??` 链。
- **类型和辅助逻辑**。单一业务使用 `pbType.*` 等具体类型，避免多层泛型和逐层传递守卫闭包。辅助逻辑优先归属业务或组件类的成员方法，公共计算和校验可放入职责单一的静态工具类。既有纯函数模块和 `lang(...)` 等少数基础入口可沿用顶层函数。
- **注释**。公开方法、核心私有方法和关键状态流转用简短中文说明业务意图与原因。一行代码只做一件事。
- **回调**。`forEach`、`map`、`filter` 等调用传入箭头函数时，`=>` 后换行缩进写回调体，外层闭合括号另起一行对齐。
- **装饰器**。`@comp(...)`、`@property(...)`、`@node(...)`、`@ccclass(...)` 独占一行，写在被修饰的声明上方。
- **事件绑定**。`addNodeEvent`、`addEvent`、`node.on` 等使用 `this.方法名, this` 绑定无参具名成员方法或标准事件回调。禁止用内联箭头函数，包括用箭头函数包裹传参调用。
- **枚举和数组**。禁止对数组字面量直接加下标。按枚举选资源用 `switch` 或以枚举成员为键的具名映射。遍历可选数组前，先处理空值并赋给有业务含义的局部常量，例如 `const stages = data.stages ?? []`，再用 `for...of` 遍历。

```ts
this.dealingCards.forEach((cell, index) =>
    cell.playDealAnimation(origin, index * 0.06)
);
```

## 判断与状态

- 同步流程中，前置条件已保证某个结论，且中间没有可能影响该结论的操作时，省去重复判空或校验。被调方法已统一处理无效输入时，调用方也省去紧邻调用的同一判断。
- 跨 `await`、延迟回调或可能同步改变状态的事件后，重新检查期间可能变化且后续依赖的条件。例如异步资源返回后，写入可能已销毁的节点前检查 `isValid`。
- 池化窗口回池后，节点仍可能通过 `isValid(this.node, true)`。用会话对象或请求版本确认回调是否属于本次开窗。业务确实要求界面处于激活状态时，再检查 `activeInHierarchy` 或 `enabledInHierarchy`。

## Cocos UI 与资源

- 新做界面、换肤或拼装预制体时，先查 `D:\Project\ThroneOfAshes_Art\u-ui规范\UI规范文档.docx`，再到 `assets/remote/Common/` 查公共款式。按设计稿的尺寸和状态核对候选预制体与图集，复用匹配的款式。任务指定图集时使用指定图集。
- 缺少匹配款式时，说明具体控件、现有款式的差异和拟新增款式，得到确认后再创建和接入。切图、图集或状态图有歧义时，列出待定点和候选资源，确认后再实施对应改动。
- 文字、图片和按钮分别用 `BaseLabel`、`BaseSprite` 和 `BaseBtn`。按钮内部的文字和图片同样使用对应组件。
- 预制体固定文案在 `BaseLabel` 文本字段中写成 `$Lang$原文`。含动态值时保留占位符，例如 `$Lang$队列{teamId}`，运行时填入编号。
- 禁止手工伪造或修改已有 `.meta` 的 `uuid`。新增 `.ts` 或改动 Prefab / Scene 引用时，在方案的 `Changed Files` 中明确标注，并提醒人工打开 Creator 刷新导入和检查挂点。

## 改动边界与验证

- 禁止用 `git` 或 `svn` 提交、回退、切分支、清理或修改仓库元数据。除方案明确允许外，禁止改动 `library/`、`temp/`、`local/`、`profiles/`、`node_modules/`、`tools/` 和 `docs/reviews/`。仅处理属于本次任务范围的 TypeScript 报错。
- 协议改动从 `proto/*.proto` 入手，按方案运行编译脚本。`assets/script/WebSocket/proto/` 下的生成文件禁止手改。
- 按 `.plans/` 任务单执行时，先读完整方案和 `Read-Only References`，确认实现与调用链。仅改动 `Allowed Files` 中列出的文件。必须越界时，先在 `Surprises & Discoveries` 说明原因并暂停确认。
- 在 `Execution Log → Changed Files` 逐项记录新增、修改或删除的文件和改动说明。按步骤勾选 `Progress`，有取舍时写入 `Decision Log`。逐条执行 `Verification`，在 `Verification Results` 记录实际命令和输出，如实记录失败或未运行的检查。
- Windows PowerShell 中用 `node` 或 `npm.cmd` 执行脚本。TypeScript 校验仅传本次改动的 `.ts` 文件，单元测试只运行任务相关用例，Proto 校验仅在修改 `proto/` 时运行。

```powershell
node .agents/skills/codex-handoff/scripts/ts-check-files.cjs <修改的文件1.ts> <修改的文件2.ts>
node --test <测试文件路径>
node proto/auto-compile.js --check
```
