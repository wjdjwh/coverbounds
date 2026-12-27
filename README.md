# CoverBounds · 响应式封面裁切核对

[**在线试用 · Live demo →**](https://wjdjwh.github.io/coverbounds/) · [English guide](#english-guide)

页面从 GitHub Pages 加载。选中的图片只在浏览器内处理。使用未发布的素材时，可先下载 HTML，断网后再打开。

**同一张灯塔封面，一张卡片把标题放左边，另一张放右边。两张都能用居中裁切吗？**

示例中各留 150 px，灯塔能完整露出。各留 300 px，两张卡片就得分别定位。用 CoverBounds 在原图上框出主体，预览 2 至 4 种布局，就能找出共用的 `object-position`，或看清哪些要求相互冲突。

**立即试用**　在 GitHub 打开 [index.html](index.html)，点击文件右上角的下载图标 **Download raw file**，双击保存的 HTML。无需安装或上传图片。点「冲突示例」，看两张卡片各自需要怎样移动灯塔。

[English guide](#english-guide) · One CSS crop for several layouts · [MIT](LICENSE) · v0.1.0

![灯塔示例中，左右文案预留不同，主体在两个容器里均完整可见](docs/preview.png)

## 从共用位置到无解

默认插画为 1200 × 600，灯塔选框横跨 x = 500 至 700。左右两个容器均为 600 × 600。

| 情况 | 容器 1 | 容器 2 | 结果 |
| --- | --- | --- | --- |
| 可行示例 | 左留 150 px | 右留 150 px | 横向约 41.67% 至 58.33% 可共用，默认取 50% |
| 冲突示例 | 左留 300 px | 右留 300 px | 前者最多 33⅓%，后者至少 66⅔%，只能分别设置 |

「可行示例」会给出下面两行 CSS，应用到已有明确宽高的图片元素即可。

```css
object-fit: cover;
object-position: 50% 50%;
```

再试一步。在「冲突示例」里将容器 1 的左预留改成 401。它只剩 199 像素，放不下 200 像素宽的主体。此时单独调位置也无法解决问题，得减小预留或改变容器尺寸。

## 换成自己的图

1. 可以只填原图尺寸与选框坐标，用插画代替真实图源。也可以点「选本地图片」。选图后先调整默认居中框，确认它包住要保护的区域。
2. 从选框外拖动重画，拖动内部平移，拖角缩放。也可输入左上角 X、Y 和宽高，单位为原图像素。
3. 填容器内容区宽高及左、右、上、下预留，单位为 CSS 像素。斜纹区代表文案占用的整条边带。可把所需的额外留白一并计入。
4. 点击「复制 CSS」，把两行样式用于指定宽高的图片元素。出现冲突时，各容器会独立预览，可以分别复制后用于不同断点。单框也无解时只显示居中示意。
5. 到真实页面检查。离散尺寸间的其他宽高、圆角、变换、文字换行与额外裁切不在计算内。页面允许主体恰好贴边，建议给浏览器取整和实际布局留余量。

**输入限制**　宽高按整数填写，范围 1–16,384。位置和预留可为 0。可选静态 PNG、常见 JPEG，每份不超过 4 MiB、单边不超过 4096 像素、总像素不超过 1200 万。以浏览器解码后的宽高和方向为准。示例按钮会替换当前图片、选框与容器配置。

**本地处理**　不联网，不持久化，也不读取剪贴板。只在手动点击复制时尝试写入两行 CSS。浏览器拒绝时会选中文本供手动复制。内置灯塔插画是单文件内的原创矢量图形。

## 计算方式

使用 `object-fit: cover`，等比缩放系数为 `max(容器宽 / 原图宽, 容器高 / 原图高)`。对每个方向分别计算。设缩放后的主体区间为 `[a,b]`，容器扣掉预留后的区间为 `[L,R]`，图片超出容器的长度为 `E`。

取 `object-position` 的百分比为 `p`，0% 对应 0，100% 对应 1。需要同时满足 `L ≤ a − pE` 和 `b − pE ≤ R`。当 `E = 0` 时，该方向不能平移。所有容器在两个方向上都有共同取值，才允许共用。

范围交集按整数分数判断。输出的端点向内取至六位小数，复制值逐步增加精度并保持在区间内。若连六位小数都无法表示可行值，页面展示精确分数并停用相应复制。例如要求恰好三分之一时，四舍五入写成 33.333333% 仍越界。

## English guide

Can two cards use the same crop when one places its title on the left and the other on the right? CoverBounds checks whether a single CSS `object-position` keeps the whole subject visible and clear of text in two to four layouts.

On GitHub, open [index.html](index.html), choose **Download raw file** and open the saved HTML in a modern browser. The Chinese interface works offline. The built-in lighthouse illustration is ready to try.

1. Try **可行示例** (shared position) and **冲突示例** (conflict). For a 1200 × 600 image with a subject spanning x = 500–700, two 600 × 600 crops can share 50% with opposing 150 px insets. At 300 px the first requires at most 33⅓% and the second at least 66⅔%.
2. Enter source dimensions or use **选本地图片** to select a small local image. Draw outside the selection to replace it, drag inside to move, or drag a corner to resize. Numeric fields use top-left coordinates and source pixels.
3. Set each box’s content width, height and left, right, top and bottom insets in CSS pixels. Stripes mark reserved areas. Use **添加容器** to add another box.
4. Click **复制 CSS** for the shared declaration. If the boxes conflict, copy each feasible box’s CSS separately. Infeasible boxes show a centred illustration only. Clipboard access is write-only and triggered by the copy buttons.
5. Verify actual breakpoints, rounding and overlays in the final layout. Only the specified boxes and rectangular insets are checked. Add spare pixels where edge contact would be a problem.

The solver uses exact rational bounds on each axis under `object-fit: cover` and restricts positions to 0–100%. Decimal output stays within the valid interval. If six decimal places cannot express a valid position, copying that result is disabled.

Input dimensions are integers from 1 to 16,384. Optional files are static PNG or common JPEG images up to 4 MiB, 4096 pixels per edge and 12 million pixels total. Browser-decoded dimensions and orientation apply. The app does not send or persist images. Loading a demo replaces the current configuration.

## Tests · 测试

Run `node --test` with Node.js 22+ from this folder. No dependencies or build step are required. Tests exercise the embedded scripts, compare small layouts against independent containment checks, verify generated CSS with seeded cases, inspect synthetic file headers, and simulate UI interactions.

测试通过模拟控件验证交互，图片头测试使用合成数据。真实页面的渲染、图片解码和系统剪贴板权限仍需按所用浏览器核对。
