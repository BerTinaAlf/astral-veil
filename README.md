# 星辰帷幕 · Astral Veil

适用于 Foundry Virtual Tabletop v14 的动态地图加载画面。进入世界首次绘制地图、切换场景时，每位玩家的客户端都会独立随机选择一幅星图，连续两次可能抽到同一幅。

旧地图渐暗，星云、法阵、轨道和粒子由 WebGL 2 实时渲染。下方显示场景的导航名称、加载提示和进度条。本机地图就绪后，星图淡出。后台预载不会触发画面。

## 手动开启和关闭

由 GM 在「合集包」中打开 **星辰帷幕 · 星空宏**，把两个宏拖到空闲的宏快捷栏位置。旧版快捷栏中的两个宏可继续使用。

- **开启星空** 由 GM 随机选出一幅星图，GM 和全体玩家显示同一幅作品。切换地图时星空保持显示，重复开启不会重抽。
- **关闭星空** 让所有人的星图按地图加载完成时的动画渐渐淡出。之后切图恢复各客户端独立的随机加载画面。

只有 GM 能操作全员开关。世界会保存当前开启的星图，刷新页面或中途加入的玩家也能看到它，直到 GM 关闭。每台设备独立渲染，左键爆发只在点击者本机显示。

## 左键互动

在星空上按下鼠标左键，各个法阵会发出扩散光环，主阵会同时放射光线与碎片。每次爆发持续 1.3 秒，连续点击可以叠加。按住不会连发，法阵不旋转。工具栏、聊天和宏快捷栏保持可用，点击这些界面不会触发爆发。模组不监听键盘，也不提供拖动和缩放操作。

## 原作与授权

五套作品的原作者是 [shinakami](https://github.com/shinakami)。本模组已获原作者许可使用其作品。

原项目 GitHub 仓库为 [shinakami/magic-circle-art](https://github.com/shinakami/magic-circle-art)。

| 作品 | 原项目 |
| --- | --- |
| 原始魔法阵 | [Original Reference](https://github.com/shinakami/magic-circle-art/tree/main/projects/original-reference) |
| 星辰银河 | [Sidereal Atlas](https://github.com/shinakami/magic-circle-art/tree/main/projects/sidereal-atlas) |
| 生命树 | [Tree of Life](https://github.com/shinakami/magic-circle-art/tree/main/projects/tree-of-life) |
| 卫星空间站 | [Orbital Station](https://github.com/shinakami/magic-circle-art/tree/main/projects/orbital-station) |
| 八大行星 | [Planetary Grimoire](https://github.com/shinakami/magic-circle-art/tree/main/projects/planetary-grimoire) |

本次移植基于[原项目版本 034f799](https://github.com/shinakami/magic-circle-art/tree/034f799)。`shaders/` 保留三份原始 GLSL 文件，WebGL 2 兼容处理在 `shaders.js` 中完成。`assets/` 使用原项目的 `svg_layers.py` 拆分各自的 SVG，圆心与半径来自各作品的 `animate.py`。`engine.js` 移植了分层渲染与爆发的能量衰减，`impulses.js` 将原作 `console_design.py` 中的 `effects()` 移植到 Canvas 2D。原作相关权利归原作者所有。
