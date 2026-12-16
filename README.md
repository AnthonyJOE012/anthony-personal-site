# anthony-personal-site

Anthony 的个人网站：交互设计作品集，首页是一个可以转的 3D 旋转木马。
设计稿在 Figma 文件 PortfolioWork 的 PersonalSite 页。

## 技术栈

- [Next.js 16](https://nextjs.org)（App Router）静态导出：`npm run build` 把整站生成纯 HTML、CSS、JS，放在 `out/`，不需要服务器
- React 19.3、TypeScript
- three.js 0.187 + React Three Fiber 9 + drei 10：首页 3D 木马
- [Motion](https://motion.dev) 15（原 Framer Motion）：页面里的动效，`import { motion } from 'motion/react'`
- cmdk（⌘F 菜单）和 Pretext（about 页文字绕开照片）：已装好，还没用上
- 原生 CSS 变量 + CSS Modules：`src/styles/tokens.css` 对应 Figma 的 site 变量和文字样式，每个页面一个 `.module.css`

## 常用命令

需要 Node 20.9 以上（`.nvmrc` 写的是 24）。

| 命令 | 作用 |
| --- | --- |
| `npm install` | 安装依赖（第一次和拉到新依赖后运行） |
| `npm run dev` | 本地开发，打开 http://localhost:3000 ，改代码会自动刷新 |
| `npm run build` | 生成要部署的静态网站到 `out/`（`out/index.html` 就是首页） |
| `npx serve out` | 本地预览 build 出来的 `out/` |
| `npm run typecheck` | 只检查 TypeScript 类型 |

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

## 目录

```
src/
  app/                       路由：每个 page.tsx 是一个网址，build 后变成 out/…/index.html
    (en)/                    英文页，网址没有前缀（括号文件夹不算进网址）
      layout.tsx             英文页共用的 <html lang="en">
    (zh)/zh/                 中文页，网址前缀 /zh/
      layout.tsx             中文页共用的 <html lang="zh-CN">
    global-not-found.tsx     404 页
  views/                     每个页面的内容和样式（*.module.css）
  components/                通用部件：< back、中英切换、复制邮箱
    carousel/                首页 3D 木马（场景、转动、卡片、圆点）
  data/                      项目列表、craft 列表、联系方式、木马相机数据
  i18n/ui.ts                 中英界面文字和 /zh 路径工具
  styles/
    tokens.css               颜色、间距、字号（按 1920 宽的 Figma 等比缩放，手机按 402 宽）
    global.css               基础样式、带红块的链接
public/
  models/carousel.glb        3D 木马（Blender 导出后 meshopt 压缩，约 1.7 MB）
tools/model/export_web.py    把 LaRonde-III.blend 转成网页用 glb 的脚本
```

## 3D 模型怎么重新导出

模型源文件是 `LaRonde-III.blend`（不放进仓库）。在装了 `bpy` 的 Python 里：

```
python -I tools/model/export_web.py -- LaRonde-III.blend model-out/
npx @gltf-transform/cli optimize model-out/carousel-raw.glb public/models/carousel.glb \
  --compress meshopt --texture-compress false --simplify false \
  --flatten false --join false --instance false --palette false
```

脚本会去掉影棚灯和地台、关掉 Bore 和细分、按材质合并转动部分、12 只兔子各自分开，并写出 `carousel-meta.json`（放进 `src/data/`）。
