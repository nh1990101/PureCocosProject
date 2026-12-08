'use strict';

exports.configs = {
    '*': {
        hooks: './hooks',
        options: {
            enabled: {
                label: '自动应用 Res 纹理压缩预设',
                description: '构建前自动为 assets/remote/Res 下的 PNG/JPG 图片挂上 UI-alpha / UI-JPG 压缩预设',
                default: true,
                render: {
                    ui: 'ui-checkbox',
                },
            },
        },
    },
};
