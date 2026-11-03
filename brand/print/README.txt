一起踢 / 通用矢量母版 V2
日期：2026-11-02

这套文件根据仓库的黑底标志图重建。保留原有中文造型、倾斜感和蓝绿识别，手工修整曲线、圆环、星角及笔画边缘，底部 FOOTBALL CAMP 统一重绘为轮廓字。它是重建后的新母版，不是找回的原设计源文件。

一、选用文件

print-svg/yqt-logo-color.svg：完整双色标志，透明背景。
print-svg/yqt-logo-black.svg：黑色镂空标志。
print-svg/yqt-logo-white.svg：白色镂空标志，透明背景；在白色画布上看不见属于正常现象。
print-svg/yqt-logo-symbol.svg：简化星徽，适合小尺寸尝试。
print-svg/yqt-logo-symbol-black.svg：单色星徽。
print-svg/yqt-plate-blue.svg：蓝色油墨的黑色阳图片。
print-svg/yqt-plate-lime.svg：绿色油墨的黑色阳图片。
两张分色 SVG 的画板相同，叠合时保持同一位置与比例。

pdf/yqt-logo-master-v2.pdf：四页纯矢量母版。没有背景矩形、字体依赖或嵌入位图。
  第 1 页：完整标志 / RGB 颜色参考。
  第 2 页：完整标志 / YQT_BLUE 与 YQT_LIME 双专色通道。
  第 3 页：完整标志 / 100% K 单色。
  第 4 页：简化星徽 / RGB 颜色参考。
PDF 的第 2 页屏幕预览可能比 RGB 页暗淡，这是专色替代 CMYK 的预览差异，不是实际油墨效果。提供给印厂时应明确指定页面，不要把四页全部作为成品印刷。

pdf/yqt-logo-proof-v2.pdf：两页对照与使用说明，含原图、V1 与 V2、局部放大、实际尺寸观察样。只作审稿，不是生产图稿。
preview/：审稿 PDF 的图片预览。
web-svg/：网页使用的分组彩色、单色、白色及简化星徽，彩色分组可继续用于动画。
source/：精修几何源数据、展平分色路径及文件检查报告，供后续维护。

二、尺寸与颜色

SVG 与母版 PDF 画板宽度为 100 mm。此数值是画板尺寸，不是图案外缘精确宽度，也不是推荐成品尺寸；可等比例缩放，不要拉伸。
审稿页中的 50 / 30 / 15 / 10 mm 是观察样，不是各种工艺都适用的最小尺寸承诺。
完整标志包含小字和细小镂空。小尺寸、刻绣或粗纹理材料优先考虑简化星徽，最终须按实际尺寸检查实物。

屏幕色：BLUE #1D4C9E，LIME #BBFF3A。
专色通道名：YQT_BLUE、YQT_LIME。名字不代表已指定潘通号或油墨配方。
第二页专色通道的替代 CMYK 数值只服务于预览，不是生产配色处方。
荧光效果需要与印厂选用对应专色油墨或材料；普通四色印刷不能保证屏幕亮绿的效果。

三、交付印厂前，按最终用途确认

提供所需页面、最终尺寸、承印材料与底色。与印厂通过实物色样或打样确认油墨颜色及荧光表现。
当前蓝绿色块已展平且不重叠，采用挖空关系；未添加工艺相关的陷印补偿、白墨底层、出血或定位标记，也未启用叠印。
本套 PDF 未指定印刷 ICC 输出条件，未宣称 PDF/X 认证。印厂如有 PDF/X、专色、陷印等交付要求，应在确定工艺后另行制作生产文件。
白色 SVG 表示白色图形；它并不自动等于已配置好的白墨专色版。

四、验证与维护

路径检查：封闭填充路径；坐标有效；两种墨色的重叠面积与缺口面积均为 0。
PDF 检查：母版 4 页，无嵌入位图、无活动文字；第 2 页含两条 Separation 专色通道，第 3 页使用 100% K。
母版及审稿 PDF 全部页面已渲染核对。
网站与 favicon 已采用相同精修几何，保留原有入场、重播与星星反馈。

仓库维护入口：site/brand/master/geometry.json。
生成 SVG：site/scripts/build-brand-master.py（Python、fontTools、skia-pathops 0.9.2）。
生成 PDF：site/scripts/export-brand-pdf.py（Python、ReportLab、pypdf，字体路径见脚本）。
网站日常构建不需要运行制图脚本。

颜色依据：Adobe Spot vs Process Colors
https://helpx.adobe.com/creative-cloud/apps/colors/spot-and-process-colors.html
