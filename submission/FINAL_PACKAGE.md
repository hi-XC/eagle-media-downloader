# 最终上架包

生成日期：2026 年 10 月 20 日

| 项目 | 内容 |
| --- | --- |
| 文件 | `media-downloader-v0.4.0.eagleplugin` |
| 插件版本 | `0.4.0` |
| 清单平台 | macOS、Windows |
| 验证状态 | 44 项自动化测试通过；五个真实公开链接解析和 Threads、小红书视频直连下载通过；Eagle 内导入和 Windows 实机回归待测 |
| 文件大小 | 233,729 bytes |
| SHA-256 | `2f859ec8cfd2a2e13f70f86685e0d186e20ce18f03101866811c3509cd7334ad` |

## 已检查

- 压缩包结构完整，无损坏文件。
- `manifest.json` 版本为 `0.4.0`，平台为 `all`。
- 仅声明 Eagle 官方 `ffmpeg` 依赖。
- 不包含运行时下载的 `yt-dlp`、`node_modules` 或系统隐藏文件。
- 包内包含 README、隐私政策、许可证和第三方组件说明。
- 所有来源入口均限制为 Instagram、X、Pinterest、Threads 或小红书公开帖子的明确 HTTPS 路径。
- 公开信息接口和素材地址按来源平台分别限制域名。
- yt-dlp 启动前会检查 HTTP 重定向目的地，并要求目标仍属于同一支持平台。
- 重定向检查优先使用 Eagle 的网络会话；在 macOS 上也可沿用已启用的系统 HTTP(S) 代理。
- 已使用问题 Pin 完成 macOS 定向回归：嵌套在 Pinterest Story/Idea Pin 数据中的视频会以 MP4 导入，不再误存为封面 JPG。
- 瞬时 TLS、超时和连接重置错误会在短暂等待后以较低并发自动重试。
- 小红书公开页面使用本次请求内的临时匿名会话，不读取浏览器 Cookie；导入 Eagle 的来源链接不保存 `xsec_token`。

`.eagleplugin` 文件属于本地发布产物，不提交到 Git 仓库。`v0.4.0` 在正式公开前需要完成 Eagle 内五平台导入测试和 Windows 实机回归。上传前可使用本页的 SHA-256 校验值确认文件未发生变化。
