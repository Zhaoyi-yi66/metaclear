# 净图 MetaClear

2026-12-04 更新：新增“保尺寸压缩 · 保持原格式”模式。PNG 可使用 256 色、128 色或无损重新编码，并可开关抖动；JPG / WebP 按编码质量压缩。该模式保持像素尺寸与文件格式，半透明 PNG 自动使用无损路径，输出后仍会清除并复查元数据。原来的 200 KB、500 KB、1 MB 和仅清除不压缩四档保持不变，默认仍为每张不超过 500,000 字节。图片导入后自动清理，失败项可单独或批量重试；支持连续编号、重复检测、覆盖模式、中文名称 ZIP 和移动端分享。

清除支持的 AI 提示词、生成软件、工作流等元数据，不写入伪造的软件记录；不保证移除像素级水印或被平台判定为非 AI。

浏览器本地图片元数据查看、清除与压缩工具。支持 JPEG、PNG、WebP；拖放、粘贴、自动批量处理、失败重试、元数据查看、敏感字段提示、重复文件跳过、自动编号、覆盖模式、无损清除、保尺寸原格式压缩、PNG/JPG/WebP 重新编码、单张下载、PC 端按顺序全部下载及中文名 ZIP 下载。电脑版 Chrome / Edge 可选择或拖入一个已授权的文件夹，确认后直接覆盖保存回原目录；格式变化时先安全写入正确扩展名的新文件，再移除旧文件，遇到同名文件会停止以避免误覆盖。导出设置仅保存在当前浏览器，下次打开自动恢复；图片不会被上传。无需服务端和数据库，无遥测。

在线使用：https://metaclear-image-tools.sitemap-huoqu.workers.dev/

本项目采用 MIT 许可证。第三方依赖许可证见 public/THIRD-PARTY-NOTICES.txt。

## 开发和部署

需要 Node.js 20.19+ 或 22.12+。

```sh
npm ci
npm run dev
npm test
npm run build
npm run deploy
```

部署使用已登录的 Cloudflare Wrangler，发布为静态 Worker。名称在 wrangler.jsonc 中设置。发布前请先构建。

## 实现与范围

- 参考功能：https://xtechtools.com/image-meta-strip/
- GitHub 调研：https://github.com/LeonardoDaviti/Exif-Metadata-Eraser 、https://github.com/AIFelixAI/metadata-remover 、https://github.com/ytmknd/MetaClean
- 使用 metadata-remover 的容器级清除引擎，不复制上述项目 UI；exifr 解析字段，fflate 打包 ZIP。依赖许可随 npm 包保留。
- 无损清除保留压缩像素及 ICC；存在 EXIF 旋转/镜像时要求选择重新编码。重新编码自动使用浏览器显示方向，JPEG 透明背景填白，动画仅导出静态帧。
- 输出再次扫描引擎支持的元数据块，不代表清除所有未知块、像素级水印或画面中的个人信息。最多 50 张，每张 50 MB；重新编码限制 4000 万像素。
- 文件留在内存中，不上传，不持久化；设置变化后需重新处理。页面关闭后会释放当前图片。

## 验证

测试覆盖 PNG 文本/XMP、JPEG EXIF/注释、WebP EXIF/XMP、像素数据保持、RIFF 长度及特征标记更新、重复清除和损坏输入拒绝。

