# 图集原图目录（AtlasSource）

本目录用于存放各业务模块与公共 UI 的合图碎图源文件，不直接参与 Cocos Creator 资源导入。

## 目录约定

- `CommonUI/` — 公共 UI 图集原图，合图后输出至 `assets/remote/Res/Atlas/CommonUI.plist` 和 `CommonUI.png`。
- 新增模块图集时，在此目录新建对应模块子目录（例如 `Login/`、`Shop/`），合图后将 `.plist` + `.png` 输出至 `assets/remote/Res/Atlas/`。
- `assets/remote/Res/` 下的图片会自动受 `extensions/auto-texture-compress` 扩展监控并套用 `UI-alpha`（PNG）/ `UI-JPG`（JPG）纹理压缩预设。
