/*!
 * ============================================================================
 * JettHero · 无畏契约「捷风」像素特工互动展示插件
 * ============================================================================
 * 纯前端 / 零依赖 / HTML5 Canvas / 像素完美渲染 / 可一键嵌入任意网页
 *
 * ── 参考与致谢（本插件在设计上借鉴了以下优秀开源项目的思路）────────────────
 *  · Piskel (github.com/Gandi-IDE/piskel)
 *      → 帧动画的「帧序列 + 每帧时长」管理模型、精灵图切片的数据结构。
 *  · web_game_components (github.com/triptych/web_game_components)
 *      → Game Sprite 组件的逐帧播放、nearest-neighbor 像素完美渲染、
 *        水平翻转（scale(-1,1)）以及框架无关的嵌入式 API 设计。
 *  · Sprite-Animation (github.com/Harsh-1807/Sprite-Animation)
 *      → 使用 requestAnimationFrame + 时间增量(deltaTime)驱动动画，
 *        保证不同刷新率下速度一致；HTML/CSS/JS 分离的模块化结构。
 *  · twopoint5d (github.com/spearwolf/twopoint5d)
 *      → 基于帧的动画与纹理图集（texture atlas）切片思路。
 *  · Cre8bitJS (github.com/daveknights/cre8bit)
 *      → 角色配置项（大小 / 翻转 / 动画）的选项式设计模式。
 *  · Theatre.js (github.com/theatrejs/theatrejs)
 *      → 资源预加载后再启动渲染循环的机制。
 *  · SpriteBrew (github.com/GAlbanese09/spritebrew)
 *      → 多方向移动控制与动画预览的交互设计。
 *
 * ── 针对本素材的说明（重要假设）─────────────────────────────────────────
 *  本仓库提供的 jett.png 实为「480×480 单张静态像素头像（青绿纯色背景 +
 *  四角水印）」，并非多帧精灵图。因此本插件采用两套并行的动画策略：
 *    A) 运行时图像处理：色度键(chroma-key)去除纯色背景 + 最大连通域裁剪，
 *       自动得到一个干净透明的捷风精灵（同时去掉边缘水印文字）。
 *    B) 单帧程序化动画：待机呼吸 / 行走颠簸 / 跳跃抛物线+压扁拉伸 / 朝向翻转，
 *       全部通过对该单个精灵做整数倍像素变换实现，无需多张帧图。
 *  若你换用一张真正的「水平多帧精灵图」，只需通过 options.frameConfig 指定
 *  帧数/每帧宽高，插件会自动切换为逐帧播放（见 README「自定义精灵图」）。
 * ============================================================================
 */
(function (global) {
  'use strict';

  /* ─────────────────────────── 工具函数 ─────────────────────────── */

  /** 限制数值范围 */
  function clamp(v, min, max) { return v < min ? min : (v > max ? max : v); }

  /** 是否处于 http(s) 环境。file:// 下设置 crossOrigin 会导致图片被当 CORS 请求而加载失败 */
  function httpEnv() { return /^https?:$/.test(location.protocol); }

  /** 判断容器元素 */
  function resolveContainer(selector) {
    if (typeof selector === 'string') return document.querySelector(selector);
    if (selector instanceof HTMLElement) return selector;
    return null;
  }

  /*
   * 内置特工清单（指向 preprocess.py 预生成的「透明裁剪 PNG」）。
   * color 为每张图对应的主题色（取自原图背景色），用于粒子/光晕；
   * 浏览器无法扫描目录，新增特工请用 JettHero.addHero 动态添加。
   */
  var SPRITE_VER = 9;   // 素材版本号：重跑 preprocess.py 后递增，用于破除浏览器图片缓存
  var HEROES = [
    { id: 'jett',      name: '捷风',   src: 'pictures/捷风jett-cut.png',     color: [61, 182, 193] },
    { id: 'phoenix',   name: '不死鸟', src: 'pictures/不死鸟phoenix-cut.png', color: [218, 92, 33] },
    { id: 'iso',       name: '壹决',   src: 'pictures/壹决iso-cut.png',       color: [69, 11, 149] },
    { id: 'yoru',      name: '夜露',   src: 'pictures/夜露yoru-cut.png',      color: [39, 50, 166] },
    { id: 'killjoy',   name: '奇乐',   src: 'pictures/奇乐killjoy-cut.png',   color: [250, 192, 68] },
    { id: 'chamber',   name: '尚博勒', src: 'pictures/尚博勒chamber-cut.png', color: [198, 43, 113] },
    { id: 'omen',      name: '幽影',   src: 'pictures/幽影omen-cut.png',      color: [90, 57, 174] },
    { id: 'sky',       name: '斯凯',   src: 'pictures/斯凯skye-cut.png',      color: [12, 158, 71] },
    { id: 'astra',     name: '星礈',   src: 'pictures/星礈astra-cut.png',     color: [56, 39, 110] },
    { id: 'clove',     name: '暮蝶',   src: 'pictures/暮蝶clove-cut.png',     color: [144, 63, 181] },
    { id: 'harbor',    name: '海神',   src: 'pictures/海神harbor-cut.png',    color: [29, 98, 106] },
    { id: 'brimstone', name: '炼狱',   src: 'pictures/炼狱brimstone-cut.png', color: [178, 52, 12] },
    { id: 'sova',      name: '猎枭',   src: 'pictures/猎枭sova-cut.png',      color: [19, 54, 145] },
    { id: 'gekko',     name: '盖可',   src: 'pictures/盖可gekko-cut.png',     color: [108, 68, 208] },
    { id: 'reyna',     name: '芮娜',   src: 'pictures/芮娜reyna-cut.png',     color: [134, 22, 170] },
    { id: 'viper',     name: '蝰蛇',   src: 'pictures/蝰蛇viper-cut.png',     color: [66, 172, 66] },
    { id: 'sage',      name: '贤者',   src: 'pictures/贤者sage-cut.png',      color: [0, 182, 152] },
    { id: 'deadlock',  name: '钢索',   src: 'pictures/钢索deadlock-cut.png',  color: [23, 126, 140] },
    { id: 'breach',    name: '铁壁',   src: 'pictures/铁壁breach-cut.png',    color: [205, 90, 0] },
    { id: 'cypher',    name: '零',     src: 'pictures/零cypher-cut.png',      color: [64, 68, 68] },
    { id: 'raze',      name: '雷兹',   src: 'pictures/雷兹raze-cut.png',      color: [238, 141, 37] },
    { id: 'neon',      name: '霓虹',   src: 'pictures/霓虹neon-cut.png',      color: [19, 76, 209] },
    { id: 'fade',      name: '黑梦',   src: 'pictures/黑梦fade-cut.png',      color: [37, 20, 30] },
    { id: 'ko',        name: 'KO',     src: 'pictures/KO-cut.png',            color: [21, 60, 99] }
  ];

  /** 在特工清单中按 id 或中文名查找 */
  function findHero(list, idOrName) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === idOrName || list[i].name === idOrName) return list[i];
    }
    return null;
  }

  /** 缓动：加速（退场用） */
  function easeInCubic(t) { return t * t * t; }
  /** 缓动：回弹（登场用，带轻微 overshoot） */
  function easeOutBack(t) { var c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }

  /** 把 {r,g,b} 混合白色得到更亮的颜色（粒子用，避免深色背景色看不见） */
  function lighten(c, amt) {
    return 'rgb(' + Math.round(c.r + (255 - c.r) * amt) + ',' +
                     Math.round(c.g + (255 - c.g) * amt) + ',' +
                     Math.round(c.b + (255 - c.b) * amt) + ')';
  }

  /** 默认配置（所有可被 options 覆盖的字段都集中在这里，参考 Cre8bitJS 的选项式设计） */
  var DEFAULTS = {
    image: null,              // 自定义单图地址（显式传入时走单图模式，关闭特工清单）
    hero: 'jett',             // 初始特工 id 或中文名（配合特工清单）
    heroes: null,             // 特工清单 [{id,name,src}]；null=使用内置 HEROES
    showSwitcher: true,       // 是否显示内置「◀ 名字 ▶」切换器
    switchAnim: true,         // 切换特工时播放过渡动画
    onHeroChange: null,       // 切换成功回调：function({id,name})（可用于同步宿主页 UI）
    scale: 3,                 // 整数缩放倍数（仅当 autoFit=false 时生效）
    autoFit: true,            // 自适应：按容器高度自动计算显示尺寸（推荐开启）
    fitRatio: 0.62,           // autoFit 时角色高度占容器高度的比例（0~1）
    fps: 8,                   // 帧动画播放帧率（多帧精灵图时生效）
    moveSpeed: 170,           // 行走速度（像素/秒，基于缩放后的视觉像素）
    startX: 0.5,              // 初始水平位置（0~1，相对容器宽的比例）
    startY: 0.6,              // 初始垂直位置（0~1，相对容器高的比例）
    background: 'transparent',// 画布背景（透明可叠加任意网页）
    theme: 'dark',            // 'dark' | 'light'，通过 CSS 变量适配
    interactive: true,        // 是否响应键盘/鼠标
    // 色度键抠图（针对纯色背景素材；若你的图已是透明 PNG 可关闭）
    chromaKey: { enabled: true, tolerance: 46 },
    autoCrop: true,           // 抠图后裁剪到角色最大连通域的包围盒
    preKeyed: false,          // 素材是否已是「透明裁剪 PNG」（preprocess.py 生成），跳过运行时抠图
    themeColor: null,         // preKeyed 时的主题色 [r,g,b]（来自原图背景色）
    // 帧配置：用于「真正的多帧精灵图」。本素材为单帧，默认 null 表示自动识别。
    frameConfig: null,        // { framesPerRow, frameCount, frameWidth, frameHeight, animations:{idle:[],walk:[],jump:[]} }
    // 阴影（像素风格柔和阴影）
    shadow: { enabled: true, offsetX: 3, offsetY: 5, color: 'rgba(0,0,0,0.35)', blur: 0 },
    // 地面投影（像素椭圆）
    groundShadow: { enabled: true, color: 'rgba(0,0,0,0.28)' },
    // 呼吸光晕
    glow: { enabled: true, color: 'rgba(80,200,255,0.18)' },
    // 冲刺拖尾残影（默认调得更短更淡，避免夸张）
    trail: { enabled: true, max: 3, interval: 0.07, fade: 0.26, alpha: 0.28 },
    // 跳跃风效粒子
    particles: { enabled: true, count: 14 },
    // 自动随机游走：嵌入其他网页后角色可自行活动；用户操作时自动让位
    autopilot: {
      enabled: true,    // 是否启用自动随机运动
      speed: 130,       // 自动移动速度（像素/秒）
      idleMin: 0.8,     // 到达目的地后原地停留的最短秒数
      idleMax: 2.6,     // 到达目的地后原地停留的最长秒数
      jumpChance: 0.25, // 每次出发/到达时随机跳跃的概率（0~1）
      resumeDelay: 2.5  // 用户停止操作后，多少秒恢复自动运动
    }
  };

  /** 深合并（仅一层嵌套对象，足够覆盖本插件配置） */
  function mergeOptions(base, override) {
    var out = {};
    for (var k in base) {
      if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) {
        out[k] = mergeOptions(base[k], (override && override[k]) || {});
      } else {
        out[k] = (override && k in override) ? override[k] : base[k];
      }
    }
    // override 中 base 没有的键也带上
    if (override) for (var k2 in override) if (!(k2 in out)) out[k2] = override[k2];
    return out;
  }

  /* ───────────────────── 图像处理：抠图 + 裁剪 ───────────────────── */
  /*
   * 思路：把原图画到离屏 canvas → 取四角平均色作为「键色」→ 逐像素计算与键色
   * 的色差，小于阈值则置透明（chroma-key，经典绿幕思路）→ 对剩余不透明像素做
   * 连通域标记，保留最大的一块（角色本体），裁剪到其包围盒。
   * 这样可自动去除纯色背景与角落水印文字，得到干净透明的精灵。
   */
  function processSprite(sourceImg, opt) {
    var w = sourceImg.naturalWidth || sourceImg.width;
    var h = sourceImg.naturalHeight || sourceImg.height;

    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(sourceImg, 0, 0);

    // 预抠图模式：素材已是透明 PNG（preprocess.py 生成），无需运行时抠图/裁剪，
    // 主题色直接取自清单。这样即便 file:// 双击打开也能正常工作。
    if (opt.preKeyed) {
      var tc = opt.themeColor;
      return {
        canvas: cv, frameWidth: w, frameHeight: h, keyed: true,
        keyColor: tc ? { r: tc[0], g: tc[1], b: tc[2] } : null
      };
    }

    var imgData, data;
    try {
      imgData = ctx.getImageData(0, 0, w, h);
      data = imgData.data;
    } catch (e) {
      // 跨域污染：无法读取像素，退化为直接用原图（可能带背景）
      console.warn('[JettHero] 无法读取像素（可能是跨域图片），已跳过抠图。', e);
      return { canvas: cv, frameWidth: w, frameHeight: h, keyed: false, keyColor: null };
    }

    var keyColor = null; // 采到的背景色（特工主题色：粒子/光晕跟随它）
    if (opt.chromaKey.enabled) {
      // 采样四角作为键色
      var corners = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]];
      var kr = 0, kg = 0, kb = 0;
      corners.forEach(function (p) {
        var i = (p[1] * w + p[0]) * 4;
        kr += data[i]; kg += data[i + 1]; kb += data[i + 2];
      });
      kr /= 4; kg /= 4; kb /= 4;
      keyColor = { r: Math.round(kr), g: Math.round(kg), b: Math.round(kb) };

      var tol = opt.chromaKey.tolerance;
      var tol2 = tol * tol * 3; // 平方距离阈值（近似）
      for (var i = 0; i < data.length; i += 4) {
        var dr = data[i] - kr, dg = data[i + 1] - kg, db = data[i + 2] - kb;
        if (dr * dr + dg * dg + db * db < tol2) data[i + 3] = 0; // 置透明
      }
      ctx.putImageData(imgData, 0, 0);
    }

    // 连通域标记：保留「主体」并吸收与主体在投影上重叠的碎片块后裁剪。
    // 原因：个别特工（如幽影）的角色会被相近背景色从中间分割成两个互不连通的
    // 大块（头和躯干），若只保留最大块会丢头、尺寸变矮。因此这里先按大小找最大
    // 连通域作为主体，再反复吸收「包围盒与主体包围盒在 X/Y 两个方向都重叠」的
    // 碎片块（例如被分割的头、脚、飘带），直到不再变化。验证：对全部 24 张特工
    // 图此算法不误伤正常图，且能把幽影拼回完整身体。
    if (opt.autoCrop) {
      var alpha = new Uint8Array(w * h);
      for (var p = 0, pi = 3; p < w * h; p++, pi += 4) alpha[p] = data[pi] > 8 ? 1 : 0;

      var label = new Int32Array(w * h).fill(-1);
      var stack = [];
      var comps = [];
      var curLabel = 0;
      for (var s = 0; s < w * h; s++) {
        if (!alpha[s] || label[s] !== -1) continue;
        // BFS 一个连通域
        var size = 0, minX = w, minY = h, maxX = 0, maxY = 0;
        stack.length = 0; stack.push(s); label[s] = curLabel;
        while (stack.length) {
          var idx = stack.pop();
          var x = idx % w, y = (idx / w) | 0;
          size++;
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          // 4 邻域
          if (x > 0     && alpha[idx - 1] && label[idx - 1] === -1) { label[idx - 1] = curLabel; stack.push(idx - 1); }
          if (x < w - 1 && alpha[idx + 1] && label[idx + 1] === -1) { label[idx + 1] = curLabel; stack.push(idx + 1); }
          if (y > 0     && alpha[idx - w] && label[idx - w] === -1) { label[idx - w] = curLabel; stack.push(idx - w); }
          if (y < h - 1 && alpha[idx + w] && label[idx + w] === -1) { label[idx + w] = curLabel; stack.push(idx + w); }
        }
        comps.push({ size: size, minX: minX, minY: minY, maxX: maxX, maxY: maxY });
        curLabel++;
      }

      if (comps.length) {
        // 主体 = 像素最多的连通域
        var best = comps[0];
        for (var c = 1; c < comps.length; c++) if (comps[c].size > best.size) best = comps[c];
        // 合并主体包围盒
        var ux1 = best.minX, uy1 = best.minY, ux2 = best.maxX, uy2 = best.maxY;
        var rest = [];
        for (var c2 = 0; c2 < comps.length; c2++) {
          if (comps[c2] !== best) rest.push(comps[c2]);
        }
        var merged = true;
        while (merged && rest.length) {
          merged = false;
          var keep = [];
          for (var c3 = 0; c3 < rest.length; c3++) {
            var b = rest[c3];
            // 投影重叠：新块的 bbox 与当前主体 bbox 在 X 和 Y 方向都相交
            if (b.minX <= ux2 && b.maxX >= ux1 && b.minY <= uy2 && b.maxY >= uy1) {
              if (b.minX < ux1) ux1 = b.minX;
              if (b.maxX > ux2) ux2 = b.maxX;
              if (b.minY < uy1) uy1 = b.minY;
              if (b.maxY > uy2) uy2 = b.maxY;
              merged = true;
            } else {
              keep.push(b);
            }
          }
          rest = keep;
        }

        var pad = 4;
        var cx = clamp(ux1 - pad, 0, w), cy = clamp(uy1 - pad, 0, h);
        var cw = clamp(ux2 - ux1 + 1 + pad * 2, 1, w - cx);
        var ch = clamp(uy2 - uy1 + 1 + pad * 2, 1, h - cy);
        var cropped = document.createElement('canvas');
        cropped.width = cw; cropped.height = ch;
        cropped.getContext('2d').drawImage(cv, cx, cy, cw, ch, 0, 0, cw, ch);
        return { canvas: cropped, frameWidth: cw, frameHeight: ch, keyed: true, keyColor: keyColor };
      }
    }

    return { canvas: cv, frameWidth: w, frameHeight: h, keyed: opt.chromaKey.enabled, keyColor: keyColor };
  }

  /* ─────────────────────────── 主类 ─────────────────────────── */

  var _instances = [];

  function JettInstance(container, options) {
    this.opt = mergeOptions(DEFAULTS, options || {});
    this.container = container;
    this.destroyed = false;

    // 运行时状态
    this.state = 'idle';          // idle | walk | jump
    this.facing = 1;              // 1 向右，-1 向左
    this.frameIndex = 0;
    this.frameTimer = 0;
    this.time = 0;                // 累计时间（驱动呼吸/颠簸等程序化动画）
    this.jumpT = -1;              // 跳跃进度（-1 表示未跳跃）
    this.velY = 0; this.yOffset = 0;
    this.keys = {};
    this.trail = [];              // 拖尾残影 [{x,y,frame,life}]
    this.trailTimer = 0;
    this.particles = [];
    this.auto = { mode: 'idle', tx: 0, ty: 0, wait: 1.2, cooldown: 0 }; // 自动随机游走状态

    // ── 特工与切换状态 ──
    this._heroList = (options && options.heroes) || HEROES;
    // 单图模式：显式传了 image 且没传 hero/heroes → 关闭特工清单与切换器
    this._heroesEnabled = !((options && options.image) && !(options.hero || options.heroes));
    this.heroId = null;
    this.heroName = '';
    this.heroColor = null;                 // 当前特工主题色（背景色）{r,g,b}
    this.particleColor = '#cfeee9';        // 粒子颜色（跟随主题色的提亮版）
    this.heroGlow = null;                  // 光晕颜色（跟随主题色）
    this.switchPhase = null;               // null | 'out'(退场) | 'in'(登场)
    this.switchT = 0;
    this.pendingHero = null;
    this._raf = null;
    this._lastTs = 0;
    this._bound = {};

    this._build();
    this._load();
  }

  /* 构建 DOM 与画布 */
  JettInstance.prototype._build = function () {
    var o = this.opt;
    var container = this.container;
    container.classList.add('jett-hero-root');
    container.setAttribute('data-jett-theme', o.theme);

    // 注入一次样式（多实例共享）
    if (!document.getElementById('jett-hero-style')) {
      var style = document.createElement('style');
      style.id = 'jett-hero-style';
      style.textContent = [
        '.jett-hero-root{position:relative;display:block;width:100%;height:100%;min-height:220px;overflow:hidden;',
        '  --jett-ui-bg:rgba(0,0,0,.35);--jett-ui-fg:#e8f6ff;touch-action:none;}',
        '.jett-hero-root[data-jett-theme="light"]{--jett-ui-bg:rgba(255,255,255,.5);--jett-ui-fg:#0b2233;}',
        '.jett-hero-root canvas.jett-canvas{position:absolute;inset:0;width:100%;height:100%;',
        '  image-rendering:pixelated;image-rendering:crisp-edges;}',
        '.jett-hero-hint{position:absolute;left:10px;bottom:8px;font:12px/1.4 monospace;color:var(--jett-ui-fg);',
        '  background:var(--jett-ui-bg);padding:4px 8px;border-radius:6px;pointer-events:none;user-select:none;z-index:2;}',
        '.jett-hero-switch{position:absolute;top:10px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;z-index:3;}',
        '.jett-hero-switch button{cursor:pointer;background:var(--jett-ui-bg);color:var(--jett-ui-fg);',
        '  border:1px solid rgba(140,200,255,.35);border-radius:6px;width:26px;height:26px;font:14px/1 monospace;padding:0;transition:.15s;}',
        '.jett-hero-switch button:hover{background:rgba(120,190,255,.35);transform:translateY(-1px);}',
        '.jett-hero-name{background:var(--jett-ui-bg);color:var(--jett-ui-fg);padding:5px 14px;border-radius:6px;',
        '  font:13px/1 monospace;min-width:56px;text-align:center;user-select:none;letter-spacing:2px;}'
      ].join('\n');
      document.head.appendChild(style);
    }

    var canvas = document.createElement('canvas');
    canvas.className = 'jett-canvas';
    container.appendChild(canvas);
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    if (o.interactive) {
      var hint = document.createElement('div');
      hint.className = 'jett-hero-hint';
      hint.textContent = 'WASD/方向键移动 · 空格/点击跳跃 · Q/E切换特工 · 可拖拽';
      container.appendChild(hint);
      this.hint = hint;
    }

    // 内置特工切换器：◀ 名字 ▶
    if (this._heroesEnabled && o.showSwitcher) {
      var sw = document.createElement('div');
      sw.className = 'jett-hero-switch';
      var prev = document.createElement('button'); prev.textContent = '◀'; prev.title = '上一个特工';
      var name = document.createElement('div'); name.className = 'jett-hero-name'; name.textContent = '…';
      var next = document.createElement('button'); next.textContent = '▶'; next.title = '下一个特工';
      var self = this;
      prev.onclick = function () { self.prevHero(); };
      next.onclick = function () { self.nextHero(); };
      sw.appendChild(prev); sw.appendChild(name); sw.appendChild(next);
      container.appendChild(sw);
      this.nameEl = name;
    }

    this._resize();
    var self = this;
    this._bound.resize = function () { self._resize(); };
    window.addEventListener('resize', this._bound.resize);
  };

  /* 画布尺寸自适应（保持像素宽高比由绘制逻辑负责） */
  JettInstance.prototype._resize = function () {
    var r = this.container.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.round(r.width * dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * dpr));
    this.dpr = dpr;
    // 角色位置（视觉坐标 = CSS 像素）
    var o = this.opt;
    if (this.x === undefined) {
      this.x = r.width * o.startX;
      this.y = r.height * o.startY;
    }
    this.bounds = r;
    // 容器尺寸变化时重算自适应显示精灵（若素材已加载）
    if (this.sprite) this._prepareDisplay();
  };

  /* 加载精灵图（参考 Theatre.js 的「预加载后再启动」机制） */
  JettInstance.prototype._load = function () {
    var self = this, o = this.opt;
    // 解析图片来源：特工清单模式取清单里的 src，单图模式取 options.image
    var src = o.image, heroEntry = null;
    if (this._heroesEnabled) {
      var h = findHero(this._heroList, o.hero) || this._heroList[0];
      this.heroId = h.id; this.heroName = h.name;
      heroEntry = h;
      src = h.src;
      this._updateNameLabel();
    }
    var img = new Image();
    if (httpEnv()) img.crossOrigin = 'anonymous';
    img.onload = function () {
      if (self.destroyed) return;
      try {
        var processed = self._processHeroImg(img, heroEntry, o);
        self.sprite = processed.canvas;
        self._setHeroColor(processed.keyColor);   // 主题色：粒子/光晕跟随背景色

        // 帧切分：优先使用 frameConfig，否则按「宽高比」自动识别
        self._setupFrames(processed);
        self._bindInput();
        self._start();
        console.info('[JettHero] 「' + (self.heroName || '自定义') + '」加载完成：' + self.frames.length + ' 帧，每帧 ' +
          self.frameW + '×' + self.frameH + (processed.keyed ? '（透明素材）' : ''));
      } catch (err) {
        console.error('[JettHero] 精灵处理失败：', err);
      }
    };
    img.onerror = function () {
      console.error('[JettHero] 图片加载失败：' + src + '（请确认路径，或使用本地服务器打开页面）');
    };
    img.src = src + (heroEntry ? ('?v=' + SPRITE_VER) : '');
  };

  /* 统一入口：处理一张特工图。清单里带 color 的透明 PNG 走「预抠图」短路 */
  JettInstance.prototype._processHeroImg = function (img, heroEntry, o) {
    var procOpt = o;
    if (heroEntry && (heroEntry.color || o.preKeyed)) {
      procOpt = mergeOptions(o, { preKeyed: true, themeColor: heroEntry.color || null });
    }
    return processSprite(img, procOpt);
  };

  /* 根据特工背景色设置粒子/光晕颜色（深色背景自动提亮粒子以保证可见） */
  JettInstance.prototype._setHeroColor = function (keyColor) {
    if (keyColor) {
      this.heroColor = keyColor;
      this.particleColor = lighten(keyColor, 0.45);
      this.heroGlow = 'rgba(' + keyColor.r + ',' + keyColor.g + ',' + keyColor.b + ',0.22)';
    } else {
      this.heroColor = null;
      this.particleColor = '#cfeee9';
      this.heroGlow = null;
    }
  };

  /* 更新切换器上的特工名 */
  JettInstance.prototype._updateNameLabel = function () {
    if (this.nameEl) this.nameEl.textContent = this.heroName || '…';
  };

  /* 通知宿主页特工已切换成功（用于同步外部 UI，如演示页的英雄网格高亮） */
  JettInstance.prototype._emitHeroChange = function () {
    var cb = this.opt.onHeroChange;
    if (typeof cb === 'function') {
      try { cb({ id: this.heroId, name: this.heroName }); } catch (e) { console.error('[JettHero] onHeroChange 回调出错：', e); }
    }
  };

  /*
   * 切换特工（核心 API）。保持角色当前位置与状态，播放一段过渡动画：
   * 旧角色旋转收缩淡出 → 新角色从脚部回弹放大登场 + 主题色粒子迸发。
   * 健壮性：heroId 先不提交，等新图「加载并处理成功」后才提交并更新显示名；
   * 失败则自动回滚（显示名/内部 id 保持原状），保证不会卡在切不动的状态。
   */
  JettInstance.prototype.setHero = function (idOrName) {
    if (!this._heroesEnabled) { console.warn('[JettHero] 单图模式下无特工清单，setHero 无效。'); return; }
    var hero = findHero(this._heroList, idOrName);
    if (!hero) { console.warn('[JettHero] 未找到特工：' + idOrName); return; }
    if (hero.id === this.heroId && this.sprite) return;

    this._preloadHero(hero);   // 预加载并处理新图；成功时自动完成换图/回滚
  };

  /* 预加载特工图片并处理（抠图/裁剪/取色）；加载成功才真正切换，失败自动回滚 */
  JettInstance.prototype._preloadHero = function (hero) {
    var self = this, o = this.opt;
    var pending = { hero: hero, ready: false, processed: null };
    var prevId = this.heroId;                     // 用于失败回滚
    this.pendingHero = pending;

    // 取消上一张未完成的加载（切太快时防止旧回调覆盖新图）
    var oldImg = this._preloadImg;
    if (oldImg) { oldImg.onload = oldImg.onerror = null; }

    // 优先使用预加载缓存（_preloadAll 已把图片拉进浏览器缓存）
    var cached = this._imgCache && this._imgCache[hero.id];

    var img = cached || new Image();
    this._preloadImg = img;
    if (httpEnv()) img.crossOrigin = 'anonymous';
    img.onload = function () {
      if (self.destroyed || self.pendingHero !== pending) return;
      self._preloadImg = null;
      var processed = null;
      try { processed = self._processHeroImg(img, hero, o); } catch (e) { console.error('[JettHero] 处理特工图失败：', e); }
      if (!processed) { self._rollbackHero(prevId); return; }
      // 提交：先应用新精灵/颜色/尺寸，再更新显示名与回调（高亮跟随）
      self.sprite = processed.canvas;
      self._setupFrames(processed);
      self._setHeroColor(processed.keyColor);
      self.heroId = hero.id;
      self.heroName = hero.name;
      self._updateNameLabel();
      self.pendingHero = null;
      if (self.opt.switchAnim && self.sprite) {
        self.switchPhase = 'in'; self.switchT = 0;
        self._spawnParticles();
      }
      self._emitHeroChange();
      console.info('[JettHero] 切换特工 →「' + hero.name + '」');
    };
    img.onerror = function () {
      console.error('[JettHero] 特工图片加载失败：' + hero.src);
      if (self.pendingHero === pending) self._rollbackHero(prevId);
    };
    if (!cached) img.src = hero.src + '?v=' + SPRITE_VER;   // 缓存命中时无需重设 src
  };

  /* 切换失败回滚：恢复原特工，清理挂起状态 */
  JettInstance.prototype._rollbackHero = function (prevId) {
    this.pendingHero = null;
    this.switchPhase = null;
    this.switchT = 0;
    this._preloadImg = null;
    // 回滚时若原先有特工，恢复它的显示名（并同步回滚 UI 高亮）
    var prev = findHero(this._heroList, prevId);
    if (prev) {
      this.heroId = prev.id; this.heroName = prev.name;
      this._updateNameLabel();
      this._emitHeroChange();
    }
  };

  /* 切换到下一个 / 上一个特工 */
  JettInstance.prototype._stepHero = function (dir) {
    var list = this._heroList, idx = 0;
    for (var i = 0; i < list.length; i++) if (list[i].id === this.heroId) { idx = i; break; }
    var next = list[(idx + dir + list.length) % list.length];
    this.setHero(next.id);
  };
  JettInstance.prototype.nextHero = function () { this._stepHero(1); };
  JettInstance.prototype.prevHero = function () { this._stepHero(-1); };

  /* 计算帧序列（参考 Piskel 的帧管理与 twopoint5d 的图集切片） */
  JettInstance.prototype._setupFrames = function (processed) {
    var o = this.opt;
    var W = processed.canvas.width, H = processed.canvas.height;
    var fc = o.frameConfig;
    var frameW, frameH, count = 1;

    if (fc && (fc.frameCount || fc.framesPerRow)) {
      // 用户显式指定
      var perRow = fc.framesPerRow || fc.frameCount;
      frameW = fc.frameWidth || Math.floor(W / perRow);
      frameH = fc.frameHeight || H;
      count = fc.frameCount || perRow;
      if (W % frameW !== 0) {
        console.warn('[JettHero] 精灵图宽度(' + W + ')不能被每帧宽度(' + frameW +
          ')整除，请通过 options.frameConfig 手动校正。已按整数部分切片。');
      }
    } else if (W > H && W % H === 0) {
      // 自动识别：宽度是高度的整数倍 → 视为正方形帧横排
      frameH = H; frameW = H; count = W / H;
    } else {
      // 单帧
      frameW = W; frameH = H; count = 1;
    }

    this.frameW = frameW; this.frameH = frameH;
    this.frames = [];
    for (var i = 0; i < count; i++) this.frames.push(i);

    // 动画帧序列（默认都用全部帧；单帧时三个动画都是同一帧，由程序化变换区分动作）
    var def = this.frames.slice();
    this.anims = {
      idle: (fc && fc.animations && fc.animations.idle) || def,
      walk: (fc && fc.animations && fc.animations.walk) || def,
      jump: (fc && fc.animations && fc.animations.jump) || def
    };
    if (count === 1) {
      console.info('[JettHero] 检测到单帧素材，已启用「程序化动作」（呼吸/颠簸/跳跃变换）。');
    }

    // 依据容器尺寸生成显示用精灵（自适应缩放，关键：避免高分辨率素材放大后超出画布）
    this._prepareDisplay();
  };

  /*
   * 自适应显示尺寸（核心修复）：
   * 素材原始分辨率可能很高（如本例角色抠图后约 450×465），若直接按整数 scale
   * 放大数倍会超出画布导致「看不到」。这里把整幅精灵按「容器高度 × fitRatio」
   * 用 nearest-neighbor 预缩放到一个显示分辨率精灵（dispSprite），后续渲染全部
   * 基于该显示精灵，从而与素材原始分辨率解耦——任何图都能完整、清晰地显示。
   * this.px = 显示像素 / 源像素 的换算系数，用于把动作偏移量换算到显示坐标。
   */
  JettInstance.prototype._prepareDisplay = function () {
    if (!this.sprite || !this.bounds) return;
    var o = this.opt;

    // 目标显示高度：autoFit 时按容器比例，否则按整数 scale
    var targetH;
    if (o.autoFit) {
      targetH = Math.max(12, Math.round(this.bounds.height * o.fitRatio));
    } else {
      targetH = Math.max(1, Math.round(o.scale)) * this.frameH;
    }
    var ratio = targetH / this.frameH;   // 显示/源 换算系数（可 <1，即高分辨率源缩小）

    // 整幅精灵等比缩放（nearest-neighbor 保持像素锐利）
    var cols = Math.max(1, Math.round(this.sprite.width / this.frameW));
    var rows = Math.max(1, Math.round(this.sprite.height / this.frameH));
    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(this.sprite.width * ratio));
    cv.height = Math.max(1, Math.round(this.sprite.height * ratio));
    var c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.drawImage(this.sprite, 0, 0, cv.width, cv.height);

    this.dispSprite = cv;
    this.dispCols = cols;
    this.dispFrameW = Math.max(1, Math.round(this.frameW * ratio));
    this.dispFrameH = Math.max(1, Math.round(this.frameH * ratio));
    this.px = ratio;
  };

  /* 键盘 + 鼠标 + 触摸交互（参考 SpriteBrew 的方向控制与 Sprite-Animation 的输入处理） */
  JettInstance.prototype._bindInput = function () {
    if (!this.opt.interactive) return;
    var self = this, b = this._bound;

    b.keydown = function (e) {
      var k = e.key.toLowerCase();
      self.keys[k] = true;
      if (k === ' ' || k === 'spacebar') { e.preventDefault(); self.jump(); }
      if (k === 'q') self.prevHero();
      if (k === 'e') self.nextHero();
      if (['arrowup','arrowdown','arrowleft','arrowright',' '].indexOf(k) > -1) e.preventDefault();
    };
    b.keyup = function (e) { self.keys[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', b.keydown);
    window.addEventListener('keyup', b.keyup);

    // 点击画布跳跃；按住拖拽移动
    b.pointerdown = function (e) {
      self._dragging = true;
      self._dragMoved = false;
      self._dragStart = { x: e.clientX, y: e.clientY, hx: self.x, hy: self.y };
      self.canvas.setPointerCapture && self.canvas.setPointerCapture(e.pointerId);
    };
    b.pointermove = function (e) {
      if (!self._dragging) return;
      var dx = e.clientX - self._dragStart.x, dy = e.clientY - self._dragStart.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) self._dragMoved = true;
      self.x = self._dragStart.hx + dx;
      self.y = self._dragStart.hy + dy;
      if (dx !== 0) self.facing = dx > 0 ? 1 : -1;
      self._clampToBounds();
    };
    b.pointerup = function (e) {
      if (self._dragging && !self._dragMoved) self.jump(); // 单击（未拖动）→ 跳跃
      self._dragging = false;
    };
    this.canvas.addEventListener('pointerdown', b.pointerdown);
    window.addEventListener('pointermove', b.pointermove);
    window.addEventListener('pointerup', b.pointerup);
  };

  /* 触发跳跃 */
  JettInstance.prototype.jump = function () {
    if (this.jumpT >= 0) return; // 空中不重复跳
    this.jumpT = 0;
    this._spawnParticles();
  };

  /* 生成跳跃风效粒子（像素小方块） */
  JettInstance.prototype._spawnParticles = function () {
    if (!this.opt.particles.enabled) return;
    var n = this.opt.particles.count;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = 40 + Math.random() * 120;
      this.particles.push({
        x: this.x, y: this.y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6 - 30,
        life: 0.5 + Math.random() * 0.4, age: 0,
        size: 2 + Math.floor(Math.random() * 3)
      });
    }
  };

  /* 启动渲染循环（requestAnimationFrame + deltaTime，参考 Sprite-Animation） */
  JettInstance.prototype._start = function () {
    var self = this;
    this._lastTs = performance.now();
    function loop(ts) {
      if (self.destroyed) return;
      var dt = Math.min((ts - self._lastTs) / 1000, 0.05); // 上限防卡顿穿模
      self._lastTs = ts;
      self._update(dt);
      self._render();
      self._raf = requestAnimationFrame(loop);
    }
    this._raf = requestAnimationFrame(loop);
    // 初始特工加载完成后，空闲时预加载其余所有特工图，切换即秒开
    this._preloadAll();
  };

  /*
   * 全量预加载：把清单里尚未加载的特工图用 new Image() 提前拉进浏览器缓存。
   * 之后 setHero 切换时，图片已在 HTTP 缓存/内存中，省去每次 0.4~0.7s 的网络
   * 延迟（GitHub Pages 上尤其明显）。分批串行加载，避免一次性并发占满带宽。
   */
  JettInstance.prototype._preloadAll = function () {
    var self = this, o = this.opt;
    if (!this._heroesEnabled || !this._heroList.length) return;
    var queue = [];
    for (var i = 0; i < this._heroList.length; i++) {
      var h = this._heroList[i];
      if (h.id !== this.heroId && !self._imgCache[h.id]) queue.push(h);
    }
    this._imgCache = this._imgCache || {};
    var idx = 0;
    function next() {
      if (self.destroyed) return;
      if (idx >= queue.length) return;
      var hero = queue[idx++];
      var img = new Image();
      img.crossOrigin = httpEnv() ? 'anonymous' : undefined;
      img.onload = function () {
        self._imgCache[hero.id] = img;   // 缓存已完成加载的图片
        next();
      };
      img.onerror = function () { next(); };   // 加载失败不阻塞后续
      img.src = hero.src + '?v=' + SPRITE_VER;
    }
    // 空闲时启动，避免与首屏渲染抢资源
    var start = function () { next(); };
    if (window.requestIdleCallback) {
      var id = window.requestIdleCallback(start, { timeout: 2000 });
      this._idleCb = id;
    } else {
      setTimeout(start, 300);
    }
  };

  JettInstance.prototype._clampToBounds = function () {
    var r = this.bounds, m = (this.dispFrameW || 32) / 2;
    this.x = clamp(this.x, m * 0.3, r.width - m * 0.3);
    this.y = clamp(this.y, m, r.height - 10);
  };

  /*
   * 自动随机游走决策（每帧调用一次，返回本帧移动方向 {dx,dy}）。
   * 状态机：idle（原地停留 wait 秒）→ 随机选目标点 → walk（朝目标走）→ 到达回 idle。
   * 出发/到达时按 jumpChance 概率随机跳一下，让角色更生动。
   */
  JettInstance.prototype._autopilotStep = function (dt) {
    var ap = this.opt.autopilot, a = this.auto, r = this.bounds;

    if (a.mode === 'idle') {
      a.wait -= dt;
      if (a.wait <= 0) {
        // 在容器中下部随机选一个新目标点
        var m = (this.dispFrameW || 32) / 2;
        a.tx = m + Math.random() * Math.max(1, r.width - 2 * m);
        a.ty = r.height * 0.55 + Math.random() * (r.height * 0.4);
        a.mode = 'walk';
        if (Math.random() < ap.jumpChance) this.jump();
      }
      return { dx: 0, dy: 0 };
    }

    // walk：朝目标移动
    var dx = a.tx - this.x, dy = a.ty - this.y;
    var dist = Math.hypot(dx, dy);
    if (dist < 6) {  // 到达
      a.mode = 'idle';
      a.wait = ap.idleMin + Math.random() * (ap.idleMax - ap.idleMin);
      if (Math.random() < ap.jumpChance) this.jump();
      return { dx: 0, dy: 0 };
    }
    return { dx: dx / dist, dy: dy / dist };
  };

  /* 每帧逻辑更新 */
  JettInstance.prototype._update = function (dt) {
    this.time += dt;
    var o = this.opt, k = this.keys;

    // ── 移动输入（键盘）──
    var dx = 0, dy = 0;
    if (k['a'] || k['arrowleft']) dx -= 1;
    if (k['d'] || k['arrowright']) dx += 1;
    if (k['w'] || k['arrowup']) dy -= 1;
    if (k['s'] || k['arrowdown']) dy += 1;
    var userActive = (dx !== 0 || dy !== 0) || this._dragging;
    var speed = o.moveSpeed;

    // ── 自动随机游走：无用户输入时接管移动，用户一操作立即让位 ──
    var ap = o.autopilot;
    if (ap.enabled) {
      if (userActive) {
        this.auto.cooldown = ap.resumeDelay;   // 记录冷却，用户松手后延迟恢复自动
        this.auto.mode = 'idle';
      } else if (this.auto.cooldown > 0) {
        this.auto.cooldown -= dt;              // 冷却中，保持原地
      } else {
        var mv = this._autopilotStep(dt);      // 自动决策返回方向
        dx = mv.dx; dy = mv.dy;
        speed = ap.speed || o.moveSpeed;
      }
    }

    var moving = (dx !== 0 || dy !== 0);

    if (moving) {
      var len = Math.hypot(dx, dy) || 1;
      this.x += (dx / len) * speed * dt;
      this.y += (dy / len) * speed * dt;
      if (dx !== 0) this.facing = dx > 0 ? 1 : -1;
      this._clampToBounds();
      if (this.state !== 'jump') this.state = 'walk';
      // 记录冲刺拖尾
      if (o.trail.enabled) {
        this.trailTimer += dt;
        if (this.trailTimer >= o.trail.interval) {
          this.trailTimer = 0;
          this.trail.push({ x: this.x, y: this.y, frame: this._currentFrame(), facing: this.facing, life: o.trail.fade });
          if (this.trail.length > o.trail.max) this.trail.shift();
        }
      }
    } else if (this.state !== 'jump') {
      this.state = 'idle';
    }

    // 拖尾衰减
    for (var t = this.trail.length - 1; t >= 0; t--) {
      this.trail[t].life -= dt;
      if (this.trail[t].life <= 0) this.trail.splice(t, 1);
    }

    // ── 跳跃（抛物线 + 压扁拉伸）──
    if (this.jumpT >= 0) {
      this.state = 'jump';
      this.jumpT += dt / 0.55;          // 0.55s 完成一次跳跃
      if (this.jumpT >= 1) {
        this.jumpT = -1; this.yOffset = 0; this.state = moving ? 'walk' : 'idle';
      } else {
        // 平滑抛物线：4t(1-t) 在 t=0.5 处为最高点
        var p = this.jumpT;
        this.yOffset = -Math.sin(p * Math.PI) * (this.dispFrameH * 0.5);
      }
    }

    // ── 特工切换登场动画推进（新图加载成功后置 switchPhase='in'）──
    if (this.switchPhase) {
      var dur = this.switchPhase === 'out' ? 0.2 : 0.34;
      this.switchT += dt / dur;
      if (this.switchT >= 1) {
        this.switchPhase = null;
        this.switchT = 0;
      }
    }

    // ── 帧动画推进（多帧精灵图时生效）──
    var seq = this.anims[this.state] || this.anims.idle;
    this.frameTimer += dt;
    var frameDur = 1 / o.fps;
    if (this.frameTimer >= frameDur) {
      this.frameTimer = 0;
      this.frameIndex = (this.frameIndex + 1) % seq.length;
    }
    this.activeSeq = seq;

    // ── 粒子更新 ──
    for (var i = this.particles.length - 1; i >= 0; i--) {
      var pt = this.particles[i];
      pt.age += dt;
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      pt.vy += 200 * dt; // 微重力
      if (pt.age >= pt.life) this.particles.splice(i, 1);
    }
  };

  JettInstance.prototype._currentFrame = function () {
    var seq = this.activeSeq || this.anims.idle;
    return seq[this.frameIndex % seq.length];
  };

  /* 每帧渲染 */
  JettInstance.prototype._render = function () {
    var ctx = this.ctx, o = this.opt;
    var W = this.canvas.width, H = this.canvas.height;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (o.background !== 'transparent') { ctx.fillStyle = o.background; ctx.fillRect(0, 0, W, H); }
    ctx.restore();

    // 统一按 DPR 缩放，之后用 CSS 像素坐标系
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = false; // 像素完美：关闭平滑（nearest-neighbor）

    // 显示精灵尺寸（已在 _prepareDisplay 中按容器自适应缩放，保证完整可见）
    var u = this.px;                 // 显示像素/源像素 换算系数（用于动作偏移）
    var dw = this.dispFrameW, dh = this.dispFrameH;
    if (!dw || !dh) { return; }      // 素材尚未就绪

    // ── 程序化动作：呼吸 / 颠簸 / 压扁拉伸 ──
    var bob = 0, squashX = 1, squashY = 1, tilt = 0;
    if (this.state === 'idle') {
      bob = Math.sin(this.time * 2.2) * u * 0.8;                     // 呼吸起伏
      squashY = 1 + Math.sin(this.time * 2.2) * 0.02;                // 呼吸微缩放
    } else if (this.state === 'walk') {
      bob = -Math.abs(Math.sin(this.time * 10)) * u * 1.6;           // 行走颠簸
      tilt = Math.sin(this.time * 10) * 0.06 * this.facing;          // 轻微前倾
    } else if (this.state === 'jump' && this.jumpT >= 0) {
      var p = this.jumpT;
      // 起跳压扁 → 空中拉伸 → 落地压扁
      var stretch = Math.sin(p * Math.PI);
      squashY = 1 + stretch * 0.18;
      squashX = 1 - stretch * 0.12;
    }

    // ── 特工切换动画变换：退场=旋转收缩淡出，登场=从脚部回弹放大淡入 ──
    var sScale = 1, sAlpha = 1, sRot = 0;
    if (this.switchPhase === 'out') {
      var to = clamp(this.switchT, 0, 1);
      sScale = Math.max(0.001, 1 - easeInCubic(to));
      sAlpha = 1 - to;
      sRot = 0.35 * to * this.facing;
    } else if (this.switchPhase === 'in') {
      var ti = clamp(this.switchT, 0, 1);
      sScale = Math.max(0.001, easeOutBack(ti));
      sAlpha = ti;
      sRot = -0.12 * (1 - ti) * this.facing;
    }

    var drawX = Math.round(this.x - dw / 2);
    var drawY = Math.round(this.y - dh + this.yOffset + bob);

    // ── 地面投影（在角色脚下，不随跳跃升高；切换时随角色缩放淡出）──
    if (o.groundShadow.enabled) {
      var gw = dw * (this.state === 'jump' ? 0.55 : 0.7) * sScale;
      var gh = Math.max(3, u * 2);
      ctx.save();
      ctx.globalAlpha = sAlpha;
      ctx.fillStyle = o.groundShadow.color;
      ctx.beginPath();
      ctx.ellipse(Math.round(this.x), Math.round(this.y + u), gw / 2, gh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // ── 呼吸光晕（颜色跟随特工背景色）──
    if (o.glow.enabled) {
      var ga = (0.6 + Math.sin(this.time * 2.2) * 0.4) * sAlpha;
      ctx.save();
      ctx.globalAlpha = ga;
      ctx.fillStyle = this.heroGlow || o.glow.color;
      ctx.beginPath();
      ctx.ellipse(Math.round(this.x), Math.round(this.y - dh / 2), dw * 0.7, dh * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // ── 拖尾残影（像素半透明残留；切换动画期间暂停，避免残影错乱）──
    if (o.trail.enabled && !this.switchPhase) {
      for (var i = 0; i < this.trail.length; i++) {
        var tr = this.trail[i];
        var a = clamp(tr.life / o.trail.fade, 0, 1) * (o.trail.alpha || 0.28);
        this._drawFrame(tr.frame, Math.round(tr.x - dw / 2), Math.round(tr.y - dh), dw, dh, tr.facing, a, 1, 1, 0);
      }
    }

    // ── 角色阴影（柔和投影，可配置；随切换一起变换/淡出）──
    if (o.shadow.enabled) {
      ctx.save();
      ctx.filter = o.shadow.blur ? ('blur(' + o.shadow.blur + 'px)') : 'none';
      this._drawFrame(this._currentFrame(), drawX + o.shadow.offsetX, drawY + o.shadow.offsetY,
        dw, dh, this.facing, sAlpha, squashX * sScale, squashY * sScale, tilt + sRot, o.shadow.color);
      ctx.restore();
    }

    // ── 角色本体（应用动作压扁拉伸 + 切换动画变换）──
    this._drawFrame(this._currentFrame(), drawX, drawY, dw, dh, this.facing,
      sAlpha, squashX * sScale, squashY * sScale, tilt + sRot);

    // ── 粒子（像素小方块，颜色跟随特工背景色）──
    if (this.particles.length) {
      for (var j = 0; j < this.particles.length; j++) {
        var pt = this.particles[j];
        ctx.globalAlpha = clamp(1 - pt.age / pt.life, 0, 1);
        ctx.fillStyle = this.particleColor;
        var s = Math.max(1, pt.size * (u / 2));
        ctx.fillRect(Math.round(pt.x - s / 2), Math.round(pt.y - s / 2), s, s);
      }
      ctx.globalAlpha = 1;
    }
  };

  /*
   * 绘制单个帧：负责切片取帧、水平翻转、压扁拉伸、倾斜与透明度。
   * tintColor 提供时用角色轮廓做纯色投影（阴影实现）。
   */
  JettInstance.prototype._drawFrame = function (frameIdx, dx, dy, dw, dh, facing, alpha, sx, sy, tilt, tintColor) {
    var ctx = this.ctx;
    if (!this.dispSprite) return;
    var fw = this.dispFrameW, fh = this.dispFrameH;
    var cols = this.dispCols || 1;
    var fx = (frameIdx % cols) * fw;
    var fy = Math.floor(frameIdx / cols) * fh;

    ctx.save();
    ctx.globalAlpha = alpha;
    // 以角色中心为变换原点
    var cx = dx + dw / 2, cy = dy + dh;
    ctx.translate(cx, cy);
    if (tilt) ctx.rotate(tilt);
    ctx.scale((facing || 1) * (sx || 1), (sy || 1));
    if (tintColor) {
      // 先把帧画到临时画布，再填色做剪影阴影
      var tmp = this._shadowTmp || (this._shadowTmp = document.createElement('canvas'));
      tmp.width = fw; tmp.height = fh;
      var tctx = tmp.getContext('2d');
      tctx.clearRect(0, 0, tmp.width, tmp.height);
      tctx.drawImage(this.dispSprite, fx, fy, fw, fh, 0, 0, fw, fh);
      tctx.globalCompositeOperation = 'source-in';
      tctx.fillStyle = tintColor;
      tctx.fillRect(0, 0, tmp.width, tmp.height);
      tctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(tmp, -dw / 2, -dh, dw, dh);
    } else {
      ctx.drawImage(this.dispSprite, fx, fy, fw, fh, -dw / 2, -dh, dw, dh);
    }
    ctx.restore();
  };

  /* 销毁：清理监听与循环，释放 DOM */
  JettInstance.prototype.destroy = function () {
    this.destroyed = true;
    if (this._raf) cancelAnimationFrame(this._raf);
    if (this._idleCb !== undefined && window.cancelIdleCallback) window.cancelIdleCallback(this._idleCb);
    var b = this._bound;
    window.removeEventListener('resize', b.resize);
    window.removeEventListener('keydown', b.keydown);
    window.removeEventListener('keyup', b.keyup);
    window.removeEventListener('pointermove', b.pointermove);
    window.removeEventListener('pointerup', b.pointerup);
    if (this.canvas) this.canvas.removeEventListener('pointerdown', b.pointerdown);
    this.container.classList.remove('jett-hero-root');
    this.container.innerHTML = '';
    var i = _instances.indexOf(this);
    if (i > -1) _instances.splice(i, 1);
  };

  /* ─────────────────────────── 全局 API ─────────────────────────── */
  var JettHero = {
    /**
     * 初始化一个捷风特工实例
     * @param {string|HTMLElement} containerSelector 挂载点 CSS 选择器或元素
     * @param {Object} [options] 配置项（见文件顶部 DEFAULTS / README）
     * @returns {JettInstance|null} 实例句柄（可用于单独 destroy）
     */
    init: function (containerSelector, options) {
      var container = resolveContainer(containerSelector);
      if (!container) {
        console.error('[JettHero] 找不到挂载容器：' + containerSelector);
        return null;
      }
      var inst = new JettInstance(container, options);
      _instances.push(inst);
      return inst;
    },

    /**
     * 销毁实例。不传参则销毁全部实例。
     * @param {JettInstance} [instance]
     */
    destroy: function (instance) {
      if (instance && typeof instance.destroy === 'function') { instance.destroy(); return; }
      _instances.slice().forEach(function (i) { i.destroy(); });
    },

    /**
     * 动态注册一个特工（影响之后创建的实例；已运行的实例请用 options.heroes 传入）
     * @param {{id:string, name:string, src:string, color?:number[]}} hero
     *        color 为主题色 [r,g,b]（取自原图背景色）；透明 PNG 素材建议带上
     */
    addHero: function (hero) {
      if (hero && hero.id && hero.src) {
        HEROES.push({ id: hero.id, name: hero.name || hero.id, src: hero.src, color: hero.color || null });
      }
    },

    /** 返回内置特工清单的副本 */
    listHeroes: function () { return HEROES.slice(); },

    /** 当前存活实例数（调试用） */
    _count: function () { return _instances.length; }
  };

  global.JettHero = JettHero;
})(window);
