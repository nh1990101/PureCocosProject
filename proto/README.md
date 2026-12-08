# Protobuf 协议编译工具（自包含版）

本目录同时提供协议源码目录 `proto/protocol/` 与一键编译脚本 `proto/auto-compile.js`，编译产物自动输出到 `assets/script/WebSocket/`。

## 目录结构

- `proto/protocol/` — `.proto` 协议源码与 `routes.json` 路由映射（默认内置心跳、重连、通用错误 3 组基础协议）
- `proto/tools/` — 协议解析、命名空间展平、代码生成与单元测试
- `proto/auto-compile.js` — 命令行编译 / 监听 / 检查入口

## 常用命令

```powershell
# 编译协议并生成 TS / d.ts / 枚举 / 路由
npm.cmd run proto

# 监听协议和 routes.json 变更并自动编译
npm.cmd run proto:watch

# 校验生成产物是否为最新（不改写文件）
npm.cmd run proto:check

# 运行网络层与协议生成器单元测试
npm.cmd run proto:test
```

## 生成产物

- `assets/script/WebSocket/proto/ProtoDefined.ts`
- `assets/script/WebSocket/proto/ProtoTypes.d.ts`
- `assets/script/WebSocket/ProtoMessageType.ts`
- `assets/script/WebSocket/ProtoRoutes.ts`

在 Cocos Creator 中也可以直接通过菜单 **扩展 → protobufjs → 构建** 调用同一生成器（由项目根目录 `.protobufjs.js` 驱动）。
