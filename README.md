<div align="center">

# ⚡ PixelHero 像素特工互动插件

**用最纯净的 Canvas 渲染，把无畏契约像素特工放进你的任意网页**

一个 **纯前端 · 零依赖 · 开箱即用** 的像素特工互动展示插件。内置 24 位无畏契约特工，支持一键切换、待机 / 行走 / 跳跃动画、键盘鼠标交互、自动游走、主题色粒子特效，透明背景可叠加到任何网站。

```
npm 无所谓 · 构建 无所谓 · 框架 无所谓
<script src="jett-plugin.js"></script>  ← 就这一行
```

### 🚀 在线演示

**https://winkiey.github.io/pixel-hero-plugin/** —— 点击即可体验 24 位特工展示（无需安装，浏览器直接打开）。

</div>

---

## ✨ 功能特性

| 类别 | 能力 |
|------|------|
| 🎨 **渲染** | HTML5 Canvas · 像素完美（nearest-neighbor）缩放 · 整数倍无模糊 · 透明背景可叠加任意网页 |
| 🧍 **动画** | 待机呼吸 / 行走颠簸 / 跳跃抛物线 + 压扁拉伸 / 朝向翻转 · `requestAnimationFrame` + `deltaTime` 驱动，60fps 流畅 |
| 🕹 **交互** | WASD / 方向键移动 · 空格 / 点击跳跃 · 鼠标拖拽 · Q / E 或顶部 ◀ ▶ 切换特工 |
| 🎭 **多特工** | 内置 24 位无畏契约特工 · 一键切换（旧角色旋转收缩淡出 → 新角色回弹登场 + 粒子迸发） |
| 🎯 **主题色** | 每张素材的背景色自动提取为主题色，**粒子 + 呼吸光晕**跟随特工（捷风青色、不死鸟橙色、霓虹蓝色……） |
| 🤖 **自动游走** | 嵌入后角色自己随机走动、停留、偶尔跳跃；用户操作时立即让位，松手后自动恢复 |
| 🪄 **特效** | 柔和阴影 · 地面椭圆投影 · 呼吸光晕 · 冲刺拖尾残影 · 跳跃风效粒子 |
| 🎨 **主题** | 暗色 / 亮色自适应（CSS 变量） |
| 🔌 **嵌入** | 全局 `JettHero` API · 单个 JS 文件 · 无任何依赖 · 无构建 |

---

## 🚀 快速开始

### 方式一：引入 CDN / 本地文件

```html
<div id="stage" style="width:680px;height:420px"></div>

<script src="jett-plugin.js"></script>
<script>
  var hero = JettHero.init('#stage', { hero: 'jett' });
</script>
```

### 方式二：作为网页右下角「吉祥物」嵌入

```html
<div id="mascot" style="position:fixed;right:24px;bottom:24px;width:220px;height:220px;z-index:9999"></div>
<script src="jett-plugin.js"></script>
<script>
  JettHero.init('#mascot', {
    hero: 'jett',
    fitRatio: 0.7,
    autopilot: { enabled: true, speed: 120, jumpChance: 0.3 }
  });
</script>
```

### 方式三：直接在本地跑起来

```bash
# 无需安装任何依赖，起一个静态服务器即可
npx serve .
# 或 VS Code 的 Live Server
```

打开 `index.html` 即可体验完整演示页（含 24 位特工选择网格）。

> **提示**：建议通过本地服务器打开。直接用 `file://` 双击 `index.html` 也能正常工作（本插件已做 file:// 兼容），但个别浏览器安全策略可能限制 Canvas 读取本地图片像素，影响部分高级特性。

---

## 📚 API 文档

### `JettHero.init(containerSelector, options)`

初始化一个特工实例。

| 参数 | 类型 | 说明 |
|------|------|------|
| `containerSelector` | `string \| HTMLElement` | 挂载点 CSS 选择器或元素。插件会占满容器，**请为容器设置宽高** |
| `options` | `Object` | 配置项（见下表） |
| **返回值** | `JettInstance` | 实例句柄，可调用 `setHero` / `jump` / `destroy` 等 |

### 配置项 `options`

#### 基本

| 字段 | 类型 | 默认 | 说明 |
|------|------|------|------|
| `hero` | `string` | `'jett'` | 初始特工（id 或中文名，如 `'neon'` / `'霓虹'`） |
| `heroes` | `array` | 内置清单 | 自定义特工清单 `[{id,name,src,color?}]`，整体替换内置清单 |
| `image` | `string` | `null` | 自定义单图地址（显式传入则走**单图模式**，关闭特工清单与切换器） |
| `showSwitcher` | `boolean` | `true` | 是否显示内置「◀ 名字 ▶」切换器 |
| `switchAnim` | `boolean` | `true` | 切换特工时播放过渡动画 |
| `onHeroChange` | `function` | `null` | 切换成功回调 `function({id,name})`，可同步宿主页 UI |

#### 尺寸与位置

| 字段 | 类型 | 默认 | 说明 |
|------|------|------|------|
| `autoFit` | `boolean` | `true` | **自适应**：按容器高度自动计算显示尺寸（推荐，避免高分辨率图放大超出画布） |
| `fitRatio` | `number` | `0.62` | autoFit 时角色高度占容器高度的比例（0~1） |
| `scale` | `number` | `3` | 整数缩放倍数（仅当 `autoFit:false` 时生效） |
| `startX` / `startY` | `number` | `0.5 / 0.6` | 初始位置（0~1，相对容器宽/高比例） |
| `background` | `string` | `'transparent'` | 画布背景（透明可叠加任意网页） |

#### 动画与移动

| 字段 | 类型 | 默认 | 说明 |
|------|------|------|------|
| `fps` | `number` | `8` | 帧动画帧率（多帧精灵图时生效） |
| `moveSpeed` | `number` | `170` | 行走速度（像素/秒） |
| `interactive` | `boolean` | `true` | 是否响应键盘 / 鼠标 |
| `theme` | `string` | `'dark'` | `'dark'` / `'light'`，CSS 变量适配 |

#### 抠图（素材处理）

| 字段 | 类型 | 默认 | 说明 |
|------|------|------|------|
| `chromaKey.enabled` | `boolean` | `true` | 是否对纯色背景自动抠图 |
| `chromaKey.tolerance` | `number` | `46` | 抠图色差阈值（越大抠得越狠） |
| `autoCrop` | `boolean` | `true` | 抠图后裁剪到角色包围盒 |
| `preKeyed` | `boolean` | `false` | 素材是否已是「透明裁剪 PNG」（本插件 `preprocess.py` 生成），跳过运行时抠图 |
| `themeColor` | `array` | `null` | `preKeyed` 时的主题色 `[r,g,b]` |

#### 多帧精灵图

| 字段 | 类型 | 默认 | 说明 |
|------|------|------|------|
| `frameConfig` | `object` | `null` | 多帧精灵图配置 `{framesPerRow, frameCount, frameWidth, frameHeight, animations}` |

#### 视觉特效

| 字段 | 类型 | 默认 | 说明 |
|------|------|------|------|
| `shadow.enabled` | `boolean` | `true` | 角色柔和阴影开关 |
| `shadow.offsetX / offsetY` | `number` | `3 / 5` | 阴影偏移 |
| `shadow.color` | `string` | `rgba(0,0,0,.35)` | 阴影颜色 |
| `groundShadow.enabled` | `boolean` | `true` | 地面椭圆投影开关 |
| `glow.enabled` | `boolean` | `true` | 呼吸光晕开关（颜色跟随特工主题色） |
| `trail.enabled` | `boolean` | `true` | 冲刺拖尾残影开关 |
| `trail.max` | `number` | `3` | 最大残影数量 |
| `trail.fade` | `number` | `0.26` | 残影淡出时长（秒，越小拖影越短） |
| `trail.alpha` | `number` | `0.28` | 残影不透明度（0~1） |
| `particles.enabled` | `boolean` | `true` | 跳跃风效粒子开关 |
| `particles.count` | `number` | `14` | 粒子数量 |

#### 自动游走

| 字段 | 类型 | 默认 | 说明 |
|------|------|------|------|
| `autopilot.enabled` | `boolean` | `true` | 自动随机游走（嵌入后角色自行活动） |
| `autopilot.speed` | `number` | `130` | 自动移动速度（像素/秒） |
| `autopilot.idleMin` / `idleMax` | `number` | `0.8 / 2.6` | 到达目的地后停留的秒数区间 |
| `autopilot.jumpChance` | `number` | `0.25` | 出发 / 到达时随机跳跃的概率（0~1） |
| `autopilot.resumeDelay` | `number` | `2.5` | 用户停止操作后恢复自动运动的延迟（秒） |

### 实例方法

| 方法 | 说明 |
|------|------|
| `inst.setHero(idOrName)` | 切换特工（id 或中文名），保持当前位置，带过渡动画 |
| `inst.nextHero()` / `inst.prevHero()` | 切换到下一个 / 上一个特工 |
| `inst.jump()` | 主动触发一次跳跃 |
| `inst.destroy()` | 销毁该实例，清理所有事件监听与动画循环 |

### 静态方法

| 方法 | 说明 |
|------|------|
| `JettHero.init(selector, options)` | 初始化实例 |
| `JettHero.destroy([instance])` | 销毁实例（不传参销毁全部） |
| `JettHero.listHeroes()` | 返回内置特工清单副本 `[{id,name,src,color}]` |
| `JettHero.addHero({id,name,src,color?})` | 动态注册特工（影响之后创建的实例） |

### 实例属性

| 属性 | 说明 |
|------|------|
| `inst.heroId` / `inst.heroName` | 当前特工 id / 中文名 |
| `inst.heroColor` | 当前特工主题色 `{r,g,b}`（取自图片背景色） |
| `inst.opt` | 合并后的完整配置（可运行时修改，如 `inst.opt.fitRatio`） |

---

## 🧩 接入场景示例

### 1. 个人主页 / 博客 —— 右下角吉祥物

```html
<script src="https://cdn.example.com/jett-plugin.js"></script>
<script>
  JettHero.init('#mascot', {
    hero: 'jett',
    fitRatio: 0.6,
    autopilot: { enabled: true, speed: 100, jumpChance: 0.2 }
  });
</script>
```

### 2. 公司官网 —— 英雄切换展示墙

```html
<div id="hero-wall" style="width:100%;max-width:1200px;height:520px;margin:0 auto"></div>
<script>
  var wall = JettHero.init('#hero-wall', {
    hero: 'jett',
    fitRatio: 0.8,
    autopilot: { enabled: false },
    onHeroChange: function (info) {
      // 切换时同步页面其他区域（如角色名标题）
      document.getElementById('hero-name').textContent = info.name;
    }
  });
</script>
```

### 3. 只放一个自定义角色

```html
<script>
  JettHero.init('#box', {
    image: '我的角色.png',            // 单图模式：关闭特工清单与切换器
    chromaKey: { enabled: false },    // 若已是透明 PNG
    autopilot: { enabled: true }
  });
</script>
```

---

## 🛠 自定义精灵图 / 特工

### 情况 A：透明背景单张图

```js
JettHero.init('#box', { image: 'hero.png', chromaKey: { enabled: false } });
```

### 情况 B：水平多帧精灵图（如 4 帧待机横排）

```js
JettHero.init('#box', {
  image: 'hero-sheet.png',
  chromaKey: { enabled: false },
  frameConfig: {
    frameCount: 4,           // 总帧数（或用 framesPerRow）
    // frameWidth: 64,       // 可选，不填自动 = 总宽 / 帧数
    // frameHeight: 64,      // 可选，不填自动 = 图高
    animations: {            // 可选，指定每个动作用哪些帧
      idle: [0, 1],
      walk: [0, 1, 2, 3],
      jump: [2]
    }
  }
});
```

### 情况 C：新增一个特工到清单

```js
JettHero.addHero({
  id: 'myhero',
  name: '我的特工',
  src: 'pictures/我的特工.png',
  color: [120, 80, 200]      // 可选：主题色，用于粒子 / 光晕
});
```

### 情况 D：纯色背景 JPG → 自动抠图（`preprocess.py`）

素材若是纯色背景 JPG，可直接用仓库自带的预处理器转成透明裁剪 PNG：

```bash
# 需要 Python 3 + Pillow
pip install pillow
python preprocess.py
```

它会：
1. 识别纯色背景并透明化
2. **利用白色描边作围栏**，精准剥离背景、保护角色（不怕角色颜色接近背景）
3. 填充内部孔洞
4. 自动裁剪到角色包围盒
5. 输出透明 PNG + 主题色清单（可直接替换 `jett-plugin.js` 里的 `HEROES`）

> **提示**：每次重跑 `preprocess.py` 后，记得把 `jett-plugin.js` 顶部的 `SPRITE_VER` 递增，以破除浏览器图片缓存。

---

## 🖥 浏览器兼容性

| 浏览器 | 支持 | 备注 |
|--------|------|------|
| Chrome / Edge | ✅ 完整 | 建议最新版 |
| Firefox | ✅ 完整 | 建议最新版 |
| Safari | ✅ 基本完整 | `ctx.filter`（阴影模糊）可能不生效，不影响主流程 |

依赖 `requestAnimationFrame`、`Canvas 2D`、`Pointer Events`、`image-rendering: pixelated`，均为现代浏览器标配。本插件**无任何第三方依赖**，不挑构建工具。

---

## ❓ 常见问题

**Q：看不到角色 / 角色跑出画布？**
素材原始分辨率高（如角色抠图后约 450×465px），若按整数 `scale` 直接放大会超出画布。请保持 `autoFit:true`（默认），或手动调小 `fitRatio`。

**Q：图片加载失败 / 控制台报 "图片加载失败"？**
确认 `image` / `heroes` 路径正确；文件需随页面一起部署。`file://` 双击打开一般正常，若异常请改用本地服务器（`npx serve`）。

**Q：角色有白边 / 抠图不干净？**
用仓库的 `preprocess.py` 预生成透明 PNG（它会利用白描边围栏精准抠图）。或手动把 `chromaKey.tolerance` 调大。

**Q：动画卡顿 / 掉帧？**
关闭不需要的特效（`trail` / `particles` / `glow`）；避免同一页面初始化过多实例；确保 `autoFit:true`。

**Q：角色模糊？**
插件已设置 `image-rendering: pixelated` 与 `imageSmoothingEnabled=false`，正常为锐利像素边缘。请避免非整数缩放。

**Q：切换特工后图片没更新？**
浏览器缓存了旧图。把 `jett-plugin.js` 的 `SPRITE_VER` 递增即可强制刷新。

---

## 📁 项目结构

```
├─ index.html        演示页面（24 位特工选择网格 + 控制按钮）
├─ jett-plugin.js    核心插件（含详细中文注释，注明参考的开源项目）
├─ preprocess.py     素材预处理脚本（纯色背景 JPG → 透明裁剪 PNG）
├─ pictures/         特工素材目录（24 张「中文名+英文名.jpg」+ 生成 -cut.png）
└─ README.md         本说明文档
```

---

## 🙏 致谢 / 参考

本插件在开发过程中学习并借鉴了以下优秀开源项目的设计思路：

| 项目 | 借鉴的设计 |
|------|-----------|
| **[Piskel](https://github.com/Gandi-IDE/piskel)** | 帧动画的「帧序列 + 每帧时长」管理模型、精灵图切片数据结构 |
| **[web_game_components](https://github.com/triptych/web_game_components)** | 逐帧播放、nearest-neighbor 像素完美渲染、水平翻转、框架无关的嵌入式 API |
| **[Sprite-Animation](https://github.com/Harsh-1807/Sprite-Animation)** | `requestAnimationFrame` + `deltaTime` 驱动动画，保证不同刷新率下速度一致 |
| **[twopoint5d](https://github.com/spearwolf/twopoint5d)** | 基于帧的动画与纹理图集（texture atlas）切片思路 |
| **[Cre8bitJS](https://github.com/daveknights/cre8bit)** | 角色配置项（大小 / 翻转 / 动画）的选项式设计模式 |
| **[Theatre.js](https://github.com/theatrejs/theatrejs)** | 资源预加载后再启动渲染循环的机制 |
| **[SpriteBrew](https://github.com/GAlbanese09/spritebrew)** | 多方向移动控制与动画预览的交互设计 |

---

## 📝 版权说明

本项目为**前端技术演示**，代码采用 MIT 协议（见下方声明）。内置的 24 位特工像素素材为《无畏契约》（VALORANT）角色，**版权归 Riot Games 所有**，仅供个人学习与技术演示，请勿用于商业用途。

---

## 🧑‍💻 Roadmap（规划）

- [ ] 更多待机动作（坐下 / 挥手）
- [ ] 点击地面移动（寻路）
- [ ] 帧级动画状态机（attack / ability）
- [ ] TypeScript 类型声明
- [ ] npm 包发布
