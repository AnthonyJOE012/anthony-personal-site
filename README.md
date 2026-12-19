# anthony-personal-site

Anthony 的个人网站：交互设计作品集，首页是一个可以转的 3D 旋转木马。
设计稿在 Figma 文件 PortfolioWork 的 PersonalSite 页。

## 技术栈

- [Next.js 16](https://nextjs.org)（App Router）静态导出：`npm run build` 把整站生成纯 HTML、CSS、JS，放在 `out/`，不需要服务器
- React 19.3、TypeScript
- three.js 0.187 + React Three Fiber 9：首页 3D 木马
- 首页先显示与当前项目匹配的静态首帧；模型和影棚图的原始文件与 gzip 版本并行下载，3D 第一帧就绪后淡入。无 WebGL、reduced motion、Save-Data 或资源加载失败时继续显示静态图
- [Motion](https://motion.dev) 15（原 Framer Motion）：页面里的动效，`import { motion } from 'motion/react'`
- cmdk（⌘F 菜单）和 Pretext（about 页文字绕开照片）：已经用在页面里
- 首页 hydration 后空闲时预取 about / work / craft / contact 和已有项目页；reduced-motion、Save-Data 或没有 WebGL 时回退到静态首帧也照样预取。GA4 用一个有效的 measurement ID，`lazyOnload` 加载，不参与首屏和 hydration
- 全站交互：黑点光标；鼠标靠近时按钮跟随；悬停、按下或键盘聚焦一个按钮时，同一页其它可交互控件变灰；`.link` 的 hover / focus-visible / pressed / selected / current 状态从指针进入点以 radial-gradient 在字形内扩散深红（`--accent-deep` #5c0000，`linkInkReveal` 0.5s），不再有文字背后的红色块；首页左上的 “hello, I’m anthony!” 也是 `.link`，点击会整页重新加载首页；work / craft 侧栏锚点平滑滚动
- about：照片固定在原位。桌面端鼠标靠近时和首页文字一样被指针轻轻吸引（只做视觉位移、不重排正文）；桌面和触屏都能拖动照片，松开后由阻尼弹簧送回原位，拖动时正文实时绕排（中英文同一套交互）。可抓取框和文字避让框都从照片四边内缩 4.5%；自我介绍按句拆分（“motion, prototyping,” 与 “and implementing…” 是两个独立句，中文对应“动效、原型，/以及用代码实现设计…”），悬停一句时其余句子用 `--muted`
- 首页手机端：长按约 180ms，显示离镜头最近的 6 只兔子的项目卡；抬起收起，普通轻点仍打开单张卡片用于进入项目。12 个小黑点移到轮播下方，轮播和圆点整体上移；桌面端圆点仍在轮播上方
- 首页转盘顺时针转：01→…→12 每步 30°，12→01 同样回到 30°，十二个座位铺满一圈；08–12 沿用 Coming soon 文案。手机横向滑动时转盘跟手：中速/慢速一次走一项（左滑下一项、右滑上一项）；快速甩动（≥2.4px/ms）可一次最多跳过 4 项，例如 01 直接到 05，超过 4 项也封顶 4 步。快滑时黑色圆点的当前态会按转动依次经过中间项目（01→05 时依次为 2、3、4、最后停在 5），每个圆点的宽高按原有 0.12s 过渡，形成逐级放大的圆圈动画。松手吸附到目标项，短滑回原位
- 首页 loading：3D 场景处于 pending 或尚未 ready 时，12 个小圆点临时变成 loading wave——同一个 `ease-in-out` 的 `transform: scale()` 从 1 放大到 2.6 再缩回，周期 1.2s、按点的 index 每点错开 0.1s，波峰从左到右依次经过全部 12 点并循环；`data-loading` 同时带 `aria-busy="true"`、暂时禁用圆点按钮，但保留原来的 `aria-current`。ready 或静态回退后移除 loading 并恢复原圆点状态；`prefers-reduced-motion` 下不做循环缩放
- 首页项目小卡片：转到当前项目时，显示 Figma “Group 31” 样式的小卡片（197×93，左侧三行标题、右上角编号）；它从兔子右上角略压住兔子包围盒的位置，先沿 45° 向左下移动约半张卡片宽度，再以电脑端为基准向右 99px、向上 80px，随后向左 60px、向下 20px（净位移右 39px、上 60px；手机按卡片宽度等比例缩放），并会被鼠标轻轻吸引。小卡片和大卡片都带透明度减半的浅阴影。黑点光标与小卡片融合后（或手机端点小卡片），大卡片的白色底层从它此刻的 197×93 矩形（左下角对齐）开始向右上延展到 363×225，用时 112ms，是文字/灰块动画时长的 0.4 倍；它与标题、编号、灰色展位图同时开始。标题与编号从小卡片里的位置位移到最终位置，灰色展位图在左侧由一条竖线展开成 190×190 方块，它们保持 280ms 的时长（原用时×0.5×0.4）。这些动效与开场木马旋转/文字入场共用 `cubic-bezier(.23,.88,.26,.92)` 的 `--ease-swift`；展开的大卡片不再显示灰色说明小字。展开后卡片随鼠标（保持抓取偏移）；只要鼠标还在当前兔子的不可见判定范围内（圆形判定圈，或小卡片周边）就保持，出圈则大卡收回小卡片、光标恢复黑色。手机端小卡片只响应点击，从它的左下角展开大卡片；轻点兔子和长按预览仍保留
- 每次刷新首页：问候、菜单、语言开关和当前项目名一起从下往上做遮罩入场，3D 就绪后木马再顺时针完整转一圈。文字和木马在同一时刻开始，时长都是 1400ms，都用参考录屏拟合出的先快后慢曲线 `cubic-bezier(.23,.88,.26,.92)`（没有逐条错开）；文字先停在遮罩起始帧，和木马共用一个启动信号。每次刷新都会重新播放，用客户端路由回到首页也会播；没有 3D 时文字仍会播放；`prefers-reduced-motion` 会跳过
- 原生 CSS 变量 + CSS Modules：`src/styles/tokens.css` 对应 Figma 的 site 变量和文字样式，每个页面一个 `.module.css`
- Vitest 单元测试（`rig.ts` 的角度、吸附和弹簧数学）与 Playwright 关键交互测试（首页开场、轮播、About 照片、命令菜单、路由 smoke）

## 常用命令

需要 Node 20.9 以上（`.nvmrc` 写的是 24）。

| 命令 | 作用 |
| --- | --- |
| `npm install` | 安装依赖（第一次和拉到新依赖后运行） |
| `npm run dev` | 本地开发，打开 http://localhost:3000 ，改代码会自动刷新 |
| `npm run build` | 生成要部署的静态网站到 `out/`（`out/index.html` 就是首页） |
| `npx serve out` | 本地预览 build 出来的 `out/` |
| `npm run typecheck` | 只检查 TypeScript 类型 |
| `npm run test:unit` | Vitest 单元测试 |
| `npm run test:e2e` | 先 build，再用系统 Google Chrome 跑 Playwright 交互测试 |
| `npm run test` | 先跑单元测试，再跑 e2e |

运行 `npm run test:e2e` 前请先停掉本地 `npm run dev`：Next 16 的 dev 和 build 会在 `.next` 里生成同名类型文件，同时运行可能让类型检查报 `Duplicate identifier 'LayoutProps'`。遇到时停掉 dev、删掉 `.next` 再运行即可。Playwright 用 `channel: 'chrome'`，不下载浏览器，需要本机装有 Google Chrome。

`npm run dev` 和 `npm run build` 会通过 `predev` / `prebuild` 自动调用 `npm run assets:prepare`：清空 `public/scene-cache/`，重新生成两份带 hash 的 gzip 和 `manifest.json`。所以旧版本的 hash 文件不会堆积；`next.config.ts` 只读取这个 manifest。

## 页面

| 网址 | 文件 | 内容在 |
| --- | --- | --- |
| `/` | `src/app/(en)/page.tsx` | `src/views/HomeView.tsx` |
| `/about/` | `src/app/(en)/about/page.tsx` | `src/views/AboutView.tsx` |
| `/work/` | `src/app/(en)/work/page.tsx` | `src/views/WorkView.tsx` |
| `/work/<项目>/` | `src/app/(en)/work/[slug]/page.tsx` | `src/views/ProjectView.tsx` |
| `/craft/` | `src/app/(en)/craft/page.tsx` | `src/views/CraftView.tsx` |
| `/contact/` | `src/app/(en)/contact/page.tsx` | `src/views/ContactView.tsx` |
| 不存在的网址 | `src/app/global-not-found.tsx` | 同一个文件 |

中文页在 `/zh/` 下，文件在 `src/app/(zh)/zh/`，和英文一一对应。中英两个网址共用 `src/views/` 里同一份内容，按语言换文字，改一处两边都变。

中文页有几处字比英文小：侧栏、首页的问候和菜单、项目页的信息栏都是英文字号的 0.8 倍（Figma 中文画板的做法，汉字这样和英文大写字母差不多高）。这些规则写在各页 `.module.css` 里带 `:lang(zh)` 的地方，电脑端和手机端都适用。

work / craft 的手机端顶栏在中文页显示「目录」（`ui.index`），字号是正文的 0.8 倍；行高和左侧的 `< 返回` 一致，右边缘仍对齐页面的右内边距。英文页仍显示 `index`。

项目页开头的信息（类型、角色、周期、工具、工作范围）写在 `src/data/projects.ts` 每个项目的 `facts` 里，中英各一份，一行一个字符串。没写 `facts` 的项目只显示大标题和编号。

### work 的封面和项目正文怎么填

- 在 `src/data/projects.ts` 给项目加 `cover`：`{ type: 'image', src: '/work/<slug>/cover.webp' }`，或 `{ type: 'video', src: '/work/<slug>/cover.mp4', poster: '/work/<slug>/cover.webp' }`。图片会 lazy load，视频会自动静音循环。没有 `cover` 时 work 页继续显示 Coming soon 占位。
- 在同一个项目的 `content` 里按 `en` / `zh` 各写一组 `ProjectBlock[]`，项目页会把它自动渲染在 facts 之下，不用改 `ProjectView.tsx`。`content` 不写就不显示正文。
- block 有四种：`text`（`heading?`, `paragraphs`）、`image`（`src`, `alt`, `caption?`, `width?`, `height?`）、`video`（`src`, `alt`, `poster?`, `caption?`, `autoplay?`, `loop?`, `controls?`）、`gallery`（`images`, `columns?: 2 | 3`）。`autoplay: true` 的视频一定静音，想自动循环还要同时写 `loop: true`；`controls` 默认显示。图片和视频都放到 `public/work/<slug>/`，`src` 从 `/work/<slug>/...` 开始写。

```ts
// src/data/projects.ts 里某个项目的一部分
cover: { type: 'image', src: '/work/meeting-follow-up-agent/cover.webp' },
content: {
  en: [
    { type: 'text', heading: 'Overview', paragraphs: ['...'] },
    { type: 'image', src: '/work/meeting-follow-up-agent/flow.webp', alt: '...', caption: '...' },
  ],
  zh: [
    { type: 'text', heading: '项目概览', paragraphs: ['...'] },
  ],
},
```

### craft 的演示组件怎么接

`src/data/craft.ts` 的 `ready` 只控制这一项现在是否先显示区块和灰色占位。做好交互组件后，把它放到 `src/components/craft/<名字>.tsx`（用到 state 或浏览器 API 就在文件顶部写 `'use client'`），再到 `src/components/craft/registry.ts` 的 `craftDemos` 里按 `craft.ts` 的 item key 注册一行，例如 `'undo-send-button': UndoSendButtonDemo`。注册后 `CraftView` 会自动用组件替换占位、让侧栏锚点可点，不需要再改视图代码。

## 目录

```
src/
  app/                       路由：每个 page.tsx 是一个网址，build 后变成 out/…/index.html
    (en)/                    英文页，网址没有前缀（括号文件夹不算进网址）
      layout.tsx             英文页共用的 <html lang="en">
    (zh)/zh/                 中文页，网址前缀 /zh/
      layout.tsx             中文页共用的 <html lang="zh-CN">
    global-not-found.tsx     404 页
  views/                     每个页面的内容和样式（*.module.css）；FlowingBio.tsx 用 Pretext
                             逐行绕开可拖动的照片
  components/                通用部件：< back、中英切换、复制邮箱
    craft/registry.ts        craft item key → 对应实时演示组件的映射
    CommandMenu.tsx          ⌘F 菜单：搜索页面和项目、复制邮箱、切换语言
    PointerEffects.tsx       黑点光标、按钮跟随鼠标、按下时的状态
    pointerMagnet.ts         PointerEffects 与可拖动控件的明确契约（selector、暂停 helper、offset 读写）
    SectionLink.tsx          侧栏锚点的滚动动画（不新增一条浏览器历史）
    carousel/                首页 3D 木马（场景、转动、卡片、圆点）；HomeCarousel 只做组装，
                             CarouselScene 是场景，useCarouselTurns / useCarouselCards / useCarouselPointer
                             分别管键盘滚轮转向、卡片状态、指针与悬停；useCarouselBeacon + beacon.ts 管
                             当前兔子的小卡片、磁吸融合、跟随卡片的判定圈；CarouselDots / CarouselCard 是展示层；
                             studio.ts 是 blend 里的影棚光，
                             materials.ts 是兔子（透光硅胶）和红丝绸的材质；木马会跟着鼠标轻轻转，
                             幅度是 CarouselScene.tsx 里的 FOLLOW_YAW（左右）和 FOLLOW_PITCH（上下）
    rabbit/                  contact 页的兔子：ContactPicture 是 Blender 渲染图
  data/                      项目列表、craft 列表、联系方式、木马相机数据
  i18n/ui.ts                 中英界面文字和 /zh 路径工具
  motion.ts                  开场时长、清理延时和 cubic-bezier 的唯一来源（文字、转盘、CSS 变量共用）
  styles/
    tokens.css               颜色、间距、字号（按 1920 宽的 Figma 等比缩放，手机按 402 宽）
    global.css               基础样式（所有文字 −4% 字距）、指针原点径向深红填色的链接
public/
  models/carousel.glb        3D 木马（Blender 导出后 meshopt 压缩，约 3.7 MB）
  images/grandsaut-*.webp    contact 页的兔子：Blender 渲染的 GrandSaut，3200 宽和 1600 宽各一张
  images/anthony.webp        about 页的头像（548 × 731，来自 Downloads 里的原始 PNG）
  images/carousel/p*.webp    电脑端静态首帧，每个项目一张
  images/carousel/m*.webp    手机端静态首帧，每个项目一张
  fonts/OPTIBank-Script.otf   about 照片签名的 OPTIBank Script 字体
  env/studio.hdr             从 blend 烘焙的影棚环境光（不含 01 主灯，主灯在代码里）
  scene-cache/               `predev` / `prebuild` 生成的版本化 gzip 与 manifest（不入库；原始文件作为回退）
scripts/prepare-assets.mjs   清空并重建 scene-cache，供 next.config.ts 读取当前 asset URL
tests/                       Vitest 单元测试、Playwright 交互测试、测试用静态服务器
tools/model/export_web.py    把 LaRonde-III.blend 转成网页用 glb 的脚本
tools/model/attrs8.mjs       把烘焙的 _AO、_THIN 存成 1 字节
tools/contact/picture.py     把 GrandSaut 渲染图做成 contact 页用的 WebP，并给眼睛的红色加高斯模糊
```

## contact 页的兔子图怎么重新生成

图是 Blender 渲染的 GrandSaut（3200 × 2400、透明底的 PNG，不放进仓库）。在装了 Pillow 和 numpy 的 Python 里：

```
python tools/contact/picture.py GrandSaut-Alpha.png public/images
```

会写出 `grandsaut-3200.webp` 和 `grandsaut-1600.webp`。渲染图只动眼睛：把眼睛的红色抠出来做高斯模糊再叠回去，一层糊得少（眼睛本身变柔），一层糊得多（红色晕到周围皮肤上），都不会超出兔子的轮廓。命令后面可以再跟三个数调强弱，默认是 `14 40 0.6`：眼睛的模糊半径、光晕的模糊半径（都按 3200 宽的图算像素）、光晕的浓度（0 到 1）。写 `0 0 0` 就是原图不动。

## 3D 模型怎么重新导出

模型源文件是 `LaRonde-III.blend`（不放进仓库）。在装了 `bpy` 的 Python 里：

```
npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
OPT="--compress meshopt --texture-compress false --simplify false --flatten false --join false --instance false --palette false"

# 木马
python -I tools/model/export_web.py -- LaRonde-III.blend model-out/
node tools/model/attrs8.mjs model-out/carousel-raw.glb model-out/carousel-8.glb
npx @gltf-transform/cli optimize model-out/carousel-8.glb public/models/carousel.glb $OPT

```

脚本会去掉影棚灯和地台、关掉 Bore 和细分、按材质合并转动部分、12 只兔子各自分开，并写出 `carousel-meta.json`（放进 `src/data/`）。导出前会用 Cycles 给每个顶点烘焙两样东西：`_AO`（环境光遮蔽，1 m 范围，柱子和地台的大平面先加密再烘焙）和兔子的 `_THIN`（往身体里面打 AO 量出来的薄厚，耳朵和腿接近 1），网页里用它们压暗缝隙、让薄的地方透出杏色光。
