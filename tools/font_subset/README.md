# 替换和生成游戏字体

在 Cocos Creator 顶部打开 **扩展 → 游戏字体**：

- **替换游戏字体…** 打开字体选择框，选择 TTF 或 OTF 后裁剪字体并统一文字组件。遇到缺字时可查看缺字列表，选择保留当前字体或继续替换。
- **统一场景和预制体字体** 将文字组件指向当前游戏字体，适用于导入新界面后。
- **重新生成当前字体** 根据最新文案和翻译表，用当前母版重新裁剪。

有未保存的场景或预制体时，扩展会询问是否先保存。操作完成后会刷新实际改动的资源；已打开的界面如仍显示旧字形，可重新打开。若菜单尚未出现，在 **扩展 → 扩展管理器 → 项目** 中启用或重载 `game-font-tools`。

双击 Client 根目录的 **一键替换游戏字体.bat**，按数字后回车：

1. **选择新的 TTF / OTF**。选择完整母版后，工具按项目文案裁剪字体，并将场景和预制体（包括富文本、输入框子标签及文字组件的实例覆盖）指向游戏字体。如果新字体缺字，会列出数量和部分字符，按 `Y` 可接受缺字继续，按回车可返回菜单另选字体。
2. **统一为当前字体**。修复已有场景和预制体中的字体引用，适合导入新界面之后运行。若所有文字已统一，工具会报告更新 0 个资源。

请先在 Cocos 编辑器中保存正在编辑的场景和预制体。成功换字体后，项目继续使用原来的 `songti-game.ttf` 资源路径和 UUID，登录预加载、BaseLabel 和 BaseRichText 的编辑器默认字体都会使用新的字形。

只更新文字或翻译表时，双击 **一键生成游戏字体.bat**，用最近一次选定的母版重新裁剪。也可以在 Client 目录运行：

```powershell
npm run font:build
```

需要 Python 3.11+、Node.js 和项目开发依赖（新检出项目可先运行 `npm ci --include=dev`）。首次运行会在 `local/font-subset-venv` 安装 FontTools 和 Excel 读取依赖。也可直接运行同目录的 `generate.cmd`。

工具从以下来源提取文字：

- `assets` 下的场景、预制体、继承 Label 的组件、RichText、输入框和预制体实例覆盖的文案。
- 项目脚本直接写入 `.string` 或传给 `.setText()` 的文字与模板静态片段。为覆盖经变量和辅助方法间接传递的文字，也收集其他非 ASCII 字符串候选，并补齐可打印 ASCII（空格、数字、英文和标点）。
- 相邻 `../Config/sharedata/excel` 中实际声明为 `GameLangData`、`CommonLangData` 的工作表。读取所有字符串数据列，包括原文、简中、繁中、英文以及后来增加的语言列。公式使用 Excel 保存的计算结果。

默认母版是 `tools/font_subset/source/SourceHanSerifSC-VF.ttf`。替换时，外部母版会复制到 `tools/font_subset/source/selected/`，并由 `source/active.json` 记录选择；可重新选择默认母版来切回思源宋体。多人协作时，将选中的母版、配置和生成的字体一起提交。

游戏字体输出到 `assets/remote/Res/font/songti-game.ttf`。静态字体保留原有字重，可变字体的字重取其支持范围内最接近 500 的值，其他轴取默认值；带 CFF/CFF2 轮廓的 OTF 会转换为静态 TrueType 轮廓。

`local/font-subset/texts.json` 记录去重后的文本候选，`report.json` 记录扫描数量、各翻译列、字符覆盖和缺字。生成器重新打开输出 TTF 检查字符映射和字重，再替换已有文件，已有的 Cocos 资源 UUID 可以继续使用。

玩家输入或未出现在本地项目中的服务器文案无法提前枚举。可以通过 UTF-8 文本文件补字，也可指定其他翻译目录。`--strict` 在母版缺字时返回失败并保留之前的字体。默认模式会生成母版支持的字符，并列出所缺字符。

```powershell
npm run font:build -- --extra-text "D:\game-text\event.txt" --strict
npm run font:build -- --excel-dir "D:\Project\trunk\Config\sharedata\excel"
npm run font:build -- --replace-source "D:\game-fonts\新字体.otf"
python -B tools/font_subset/apply_game_font.py
```

本工具使用 [FontTools 字体裁剪](https://fonttools.readthedocs.io/en/latest/subset/index.html)和[固定字重](https://fonttools.readthedocs.io/en/latest/varLib/instancer.html)。派生字体使用新字体族名并保留来源的版权和许可字段。内置思源宋体使用 [Adobe 思源宋体的 OFL 许可](https://github.com/adobe-fonts/source-han-serif/blob/release/LICENSE.txt)。
