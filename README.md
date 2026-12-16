# anthony-personal-site

Anthony 的个人网站：交互设计作品集，首页是一个可以转的 3D 旋转木马。
设计稿在 Figma 文件 PortfolioWork 的 PersonalSite 页。

## 技术栈

- [Astro 7](https://astro.build)：整站静态输出（`dist/` 里是纯 HTML），英文在 `/`，中文在 `/zh/`
- React 19：只用在要交互的部分（3D 木马、⌘K 菜单、about 页文字避让照片）
- three.js 0.187 + React Three Fiber 9 + drei 10：首页 3D 木马
- TypeScript
- 原生 CSS 变量：`src/styles/tokens.css` 对应 Figma 的 site 变量和文字样式

## 常用命令

需要 Node 22.23.4 以上（`.nvmrc` 写的是 24）。

| 命令 | 作用 |
| --- | --- |
| `npm install` | 安装依赖（第一次和拉到新依赖后运行） |
| `npm run dev` | 本地开发，打开 http://localhost:4321 |
| `npm run build` | 生成要部署的静态文件到 `dist/` |
| `npm run preview` | 本地预览 `dist/` |
| `npm run check` | 检查 TypeScript 和 Astro 组件的类型 |

## 目录

```
public/
  models/carousel.glb     3D 木马（Blender 导出后减面、meshopt 压缩，约 1.7 MB）
src/
  data/carousel-meta.json 木马的相机、12 个座位的角度和起伏
  layouts/Base.astro      所有页面共用的 <head> 和页面过渡
  pages/                  路由：index.astro 是首页，zh/ 下是中文页
  styles/tokens.css       颜色、间距、字号（按 1920 宽的 Figma 等比缩放）
  styles/global.css       基础样式、带红块的链接
tools/model/export_web.py 把 LaRonde-III.blend 转成网页用 glb 的脚本
```

## 3D 模型怎么重新导出

模型源文件是 `LaRonde-III.blend`（不放进仓库）。在装了 `bpy` 的 Python 里：

```
python -I tools/model/export_web.py -- LaRonde-III.blend out/
npx @gltf-transform/cli optimize out/carousel-raw.glb public/models/carousel.glb \
  --compress meshopt --texture-compress false --simplify false \
  --flatten false --join false --instance false --palette false
```

脚本会去掉影棚灯和地台、关掉 Bore 和细分、按材质合并转动部分、12 只兔子各自分开，并写出 `carousel-meta.json`。
