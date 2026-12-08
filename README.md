# Pure — Cocos Creator 3.8.8 纯净客户端框架工程

基于现有客户端架构提取的零业务耦合框架模板，包含公共 UI 组件、网络层 Proto/HTTP、ZIP 配置表解析与多语言、资源受管加载与对象池、UI 窗口管理、图集原图目录以及 7 个编辑器扩展插件。

## 目录结构

```text
Pure/
├── AtlasSource/                    # 图集原图目录（合图源图存放处，输出至 assets/remote/Res/Atlas）
├── extensions/                     # 7 个编辑器扩展插件
│   ├── auto-texture-compress/      # Res 目录纹理压缩预设自动同步（UI-alpha / UI-JPG）
│   ├── base-component-menu/        # 层级菜单快速创建 BaseComp 基础组件
│   ├── config-tools/               # 导出配置表 / 收集多语言菜单入口
│   ├── copy-node-variable/         # 快捷键复制 @child/@comp 装饰器代码
│   ├── game-font-tools/            # 替换、统一与裁剪游戏字体菜单
│   ├── protobufjs自动化/           # 编辑器一键构建 Proto 协议
│   └── 右键菜单-绑定脚本属性/      # 右键快速生成脚本并绑定节点/组件属性
├── proto/                          # 自包含协议模板与编译器
│   ├── protocol/                   # .proto 源码与 routes.json（内置心跳、重连、通用错误）
│   ├── tools/                      # 生成器、命名空间展平、单元测试
│   └── auto-compile.js             # CLI 编译 / --watch / --check
├── tools/font_subset/              # game-font-tools 依赖的字体裁剪脚本与母版
├── settings/v2/packages/           # Cocos 3.8.8 工程设置与压缩纹理预设
└── assets/
    ├── libs/                       # JSZip 全局插件脚本（配置解压依赖）
    ├── remote/                     # remote Asset Bundle（isBundle: true）
    │   ├── Common/                 # 公共 UI 预制体目录
    │   ├── Windows/                # 弹窗/界面预制体目录（按类名加载 Windows/<WinName>）
    │   └── Res/                    # Atlas / SingleImage / Sound / font
    ├── resources/                  # resources Bundle（含占位 ConfigForClient.zip）
    ├── scenes/Main.scene           # 精简可运行启动场景（Canvas + Loading + UIManager）
    └── script/
        ├── Common/                 # AssetMgr, DelayedAssetCache, EventManager, BaseMgr, LangMgr, SoundMgr, TimerMgr, RedPointMgr, Tools, CheckBox...
        ├── Component/              # UIMananger, BaseWin, BaseComp, BasePage, PageController, FlyNotice/FlyNoticeMgr, BaseComp/*...
        ├── Config/                 # ConfigMgr + 5 个基础表 Typings
        ├── Loading/                # Loading 框架启动器
        └── WebSocket/              # GameWebSocket, ProtoNetworkMgr, ProtoConfig, WsPacket, Http/*, proto/*
```

## 快速开始

1. 安装依赖（Node.js 22+）：
   ```powershell
   npm.cmd install
   ```
2. 使用 **Cocos Creator 3.8.8** 打开 `D:\Project\Pure`，打开场景 `assets/scenes/Main.scene` 即可直接预览运行。
3. 编译与测试 Proto 协议：
   ```powershell
   npm.cmd run proto
   npm.cmd run proto:check
   npm.cmd run proto:test
   ```

## 业务扩展指引

- **新增业务协议**：在 `proto/protocol/` 下新增 `.proto` 并在 `proto/protocol/routes.json` 登记 `messageId`，运行 `npm.cmd run proto` 或在编辑器点击 **扩展 → protobufjs → 构建**。
- **新增配置表**：在 `assets/script/Config/Typings/` 添加接口，在 `ConfigMgr.ts` 声明对应 `Map` 属性与 `TABLE_PRIMARY_KEYS`（若主键非首列），打包进 `assets/resources/ConfigForClient.zip` 即可自动解压并完成 `$Lang$` 多语言替换。
- **新增窗口**：在 `assets/remote/Windows/` 创建与窗口类同名的预制体，脚本继承 `BaseWin` 并添加 `@ccclass('MyWin')`，通过 `UIMananger.instance.showWin(MyWin, data)` 打开。
- **注册业务管理器**：在 `Loading.ts` 的 `onBootstrapReady()` 或 `GlobalData.initData([...])` 中传入自定义 `BaseMgr` 子类，或调用 `GlobalData.registerMgr(MyMgr)`。
- **自定义空窗口栈行为**：为 `UIMananger.instance.onEmptyWindowStack` 赋值回调（例如切回主界面）。
