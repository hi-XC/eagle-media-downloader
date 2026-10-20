# 素材下载助手发布说明

本文档用于准备 GitHub Release 和 Eagle 插件中心提交。

## 插件名称

中文：素材下载助手

英文：Media Downloader

## 简短描述

中文：将 Instagram、X、Pinterest、Threads 和小红书公开帖子中的图片与视频导入 Eagle。

英文：Import images and videos from public Instagram, X, Pinterest, Threads, and Xiaohongshu posts into Eagle.

## 详细说明（中文）

素材下载助手可将无需登录即可访问的 Instagram、X、Pinterest、Threads 和小红书公开帖子中的图片与视频导入当前 Eagle 素材库。每张可访问的图片和每个视频会分别导入。

首次使用时，插件会在设置页检查 yt-dlp 和 FFmpeg。若缺少 yt-dlp，请点击「安装」；插件会从 yt-dlp 官方 GitHub Release 下载固定版本并校验 SHA-256。若缺少 FFmpeg，请安装 Eagle 官方 FFmpeg 依赖。两项依赖均准备就绪后，插件才会开放主界面。

每张可访问的图片和每个视频都会作为独立项目导入当前素材库。插件会显示解析状态、总体进度和当前素材进度；单个素材失败时，其他已成功导入的素材会保留。

插件只接受五个平台已明确支持的 HTTPS 帖子路径，并直接连接对应平台允许的公开信息和素材分发域名。插件不读取浏览器 Cookie、浏览历史或账号凭据，也不处理私密或需要登录的内容。访问小红书公开页面时，插件可能使用该网站在本次请求中下发的临时匿名会话 Cookie；这些 Cookie 只保存在内存中。来源链接、素材标题及最多 500 个字符的公开帖子描述会保存到导入项目中。

软件许可证不授予任何第三方素材的使用权。请仅下载你有权保存和使用的公开素材，并遵守相关平台条款和适用法律。

项目基于 fansanqiu/eagle-video-downloader 开发，该项目源自 OlivierEstevez/eagle-twitter-video-downloader。完整来源与许可证信息见项目仓库。

## Detailed Description (English)

Media Downloader imports images and videos from publicly accessible Instagram, X, Pinterest, Threads, and Xiaohongshu posts into the current Eagle library. Each accessible image and video is imported separately.

On first use, the settings page checks for yt-dlp and FFmpeg. If yt-dlp is missing, select Install to download a pinned release from the official yt-dlp GitHub repository and verify its SHA-256 checksum. If FFmpeg is missing, install Eagle's official FFmpeg dependency. The main view becomes available after both components are ready.

Each accessible image and video is imported as a separate item into the current library. The plugin shows parsing status, overall progress, and current-item progress. If an individual item fails, other successfully imported items are retained.

The plugin accepts only explicitly supported HTTPS post paths on these five platforms and connects directly to each platform's approved metadata and media delivery domains. It does not access browser cookies, browsing history, account credentials, private posts, or login-required content. Public Xiaohongshu requests may use temporary anonymous session cookies issued during that request; they remain in memory only. The source URL, media title, and up to 500 characters of the public post description are saved with imported items.

The software license does not grant rights to third-party media. Only download public media that you are authorized to save and use, and comply with applicable platform terms and laws.

The project is based on fansanqiu/eagle-video-downloader, which was derived from OlivierEstevez/eagle-twitter-video-downloader. See the project repository for complete attribution and license information.

## 建议标签 / Suggested Tags

中文：媒体下载、Instagram、X、Pinterest、Threads、小红书

English: media downloader, Instagram, X, Pinterest, Threads, Xiaohongshu

## v0.4.0 更新内容

- 新增 Threads 公开图片帖、视频帖和混合内容导入
- 新增小红书公开图片笔记和视频笔记导入
- 对两个新平台应用明确的来源路径、跳转和素材域名规则
- 小红书公开页面仅使用临时匿名会话，不读取浏览器 Cookie

## v0.3.0 更新内容

- 新增 X 公开图片帖和视频帖导入
- 新增 Pinterest 公开图片 Pin 和视频 Pin 导入
- 保留 Instagram 公开帖子和混合 Carousel 导入
- 将每张可访问的图片和每个视频作为独立项目导入
- 显示解析、总体和当前项目进度
- 单项失败时保留其他成功素材
- 支持窗口置顶
- 支持中英文界面以及浅色和深色主题
- 设置页显示当前插件版本
- 使用 Eagle 官方 FFmpeg 依赖
- 不读取浏览器 Cookie 或处理登录内容
- 仅接受三个平台已明确支持的 HTTPS 帖子路径，并验证同平台重定向、公开信息接口和素材域名

## v0.3.1 更新内容

- 修复部分 Pinterest Story/Idea Pin 的视频被误判并导入为封面 JPG 的问题
- 支持读取嵌套 Story/Idea Pin 数据中的视频格式、缩略图和时长

## v0.3.2 更新内容

- 图片导入遇到瞬时 TLS、超时或连接重置时自动等待并重试
- 重试时逐步降低并发，减少代理或网络波动造成的连续失败
