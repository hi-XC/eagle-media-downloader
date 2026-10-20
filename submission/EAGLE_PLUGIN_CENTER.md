# Eagle 插件中心上架资料

本文档用于准备 Eagle 插件中心更新审核。`v0.4.0` 新增 Threads 与小红书公开内容支持；自动化测试和真实公开链接的解析、视频直连下载测试已通过，Eagle 内完整导入和 Windows 实机回归尚待完成。商店截图仍需更新。

## 当前状态

| 项目 | 状态 |
| --- | --- |
| 插件功能 | 支持 Instagram、X、Pinterest、Threads 和小红书公开帖子 |
| macOS 测试 | `v0.4.0` 自动化测试、五个真实公开链接解析和两个真实视频下载通过；Eagle 内导入待测 |
| Windows 测试 | `v0.3.0` 已通过；`v0.4.0` 五平台回归待测 |
| 最终上架包 | `media-downloader-v0.4.0.eagleplugin`，压缩包完整性检查已通过 |
| 图标 | 512 x 512 PNG，已准备 |
| 功能截图 | 旧版中英文截图已准备；`v0.4.0` 五平台文案截图待更新 |
| 封面图 | 中英文各 1 张，1560 × 1040 px；是否更新多平台文案待确认 |
| FFmpeg | 已改用 Eagle 官方依赖插件 |
| yt-dlp | 固定版本、官方地址、SHA-256 校验 |
| 隐私政策 | 已准备中英文版本 |
| 支持渠道 | GitHub Issues |
| 插件名称 | `Media Downloader` / `素材下载助手` |
| 审核测试方式 | 审核人员可使用无需登录的五个平台公开帖子；测试链接见下文 |

## 审核测试链接

- Instagram 混合轮播：`https://www.instagram.com/p/DbsVrzNDHP-/`
- X 图片帖：`https://x.com/MeganeJon/status/2082897639864201491`
- Pinterest 视频 Pin：`https://www.pinterest.com/pin/701717185729509468/`
- Threads 混合帖子：`https://www.threads.com/share/E2S-3GPJl/`
- 小红书图片笔记：`https://www.xiaohongshu.com/explore/6a8714fa000000003a022e6e`

这些链接仅用于复现公开内容导入流程。若平台删除内容或调整公开访问策略，请改用同类型、无需登录即可访问的公开帖子。

## 插件名称

`Media Downloader` / `素材下载助手`

注意：英文名称与插件中心已有的视频下载类插件较接近。提交时需要准确说明图片、视频和 Carousel 导入能力，以降低被要求修改名称的可能性。

## 商店简短描述

### 简体中文

将 Instagram、X、Pinterest、Threads 和小红书公开帖子中的图片与视频导入 Eagle。

### English

Import images and videos from public Instagram, X, Pinterest, Threads, and Xiaohongshu posts into Eagle.

## 商店详细描述

### 简体中文

<p>素材下载助手可将无需登录即可访问的 Instagram、X、Pinterest、Threads 和小红书公开帖子中的图片与视频导入当前 Eagle 素材库。每张可访问的图片和每个视频会分别导入。</p><p>首次使用时，插件会在设置页检查 yt-dlp 和 FFmpeg。若缺少 yt-dlp，请点击“安装”，插件会从 yt-dlp 官方 GitHub Release 下载固定版本并校验 SHA-256；若缺少 FFmpeg，请安装 Eagle 官方 FFmpeg 依赖。两项依赖均准备就绪后，插件才会开放主界面。</p><p>使用方法：</p><ol><li>复制支持平台的公开帖子链接。</li><li>打开插件，粘贴链接并开始下载。</li><li>等待解析、下载和导入完成。</li></ol><p>插件会显示解析状态、总体进度和当前素材进度。单个素材失败时，其他已成功导入的素材会保留。</p><p>插件只接受五个平台已明确支持的 HTTPS 帖子路径，并直接连接对应平台允许的公开信息和素材分发域名。插件不读取浏览器 Cookie、浏览历史或账号凭据，也不处理私密或需要登录的内容。访问小红书公开页面时，插件可能使用该网站在本次请求中下发的临时匿名会话 Cookie；这些 Cookie 只保存在内存中。来源链接、素材标题及最多 500 个字符的公开帖子描述会保存到导入项目中。</p>

### English

<p>Media Downloader imports images and videos from publicly accessible Instagram, X, Pinterest, Threads, and Xiaohongshu posts into the current Eagle library. Each accessible image and video is imported separately.</p><p>On first use, the settings page checks for yt-dlp and FFmpeg. If yt-dlp is missing, select Install to download a pinned release from the official yt-dlp GitHub repository and verify its SHA-256 checksum. If FFmpeg is missing, install Eagle's official FFmpeg dependency. The main view becomes available after both components are ready.</p><p>How to use:</p><ol><li>Copy a public post URL from a supported platform.</li><li>Open the plugin, paste the URL, and start the download.</li><li>Wait for parsing, downloading, and importing to finish.</li></ol><p>The plugin shows parsing status, overall progress, and current-item progress. If an individual item fails, other successfully imported items are retained.</p><p>The plugin accepts only explicitly supported HTTPS post paths on these five platforms and connects directly to each platform's approved metadata and media delivery domains. It does not access browser cookies, browsing history, account credentials, private posts, or login-required content. Public Xiaohongshu requests may use temporary anonymous session cookies issued during that request; they remain in memory only. The source URL, media title, and up to 500 characters of the public post description are saved with imported items.</p>

## 关键词

`media`, `instagram`, `twitter`, `pinterest`, `threads`, `xiaohongshu`

## v0.4.0 更新说明

### 简体中文

- 新增 Threads 公开图片帖、视频帖和混合内容导入。
- 新增小红书公开图片笔记和视频笔记导入。
- 对两个新平台应用明确的来源路径、跳转和素材域名规则。
- 小红书公开页面仅使用临时匿名会话，不读取浏览器 Cookie。

### English

- Adds public Threads image, video, and mixed-media post imports.
- Adds public Xiaohongshu image and video note imports.
- Applies explicit source-path, redirect, and media-domain rules to both platforms.
- Uses only a temporary anonymous session for public Xiaohongshu pages and does not read browser cookies.

## 链接

- 作者：XC
- 项目主页：https://github.com/hi-XC/eagle-media-downloader
- 支持：https://github.com/hi-XC/eagle-media-downloader/issues
- 隐私政策：https://github.com/hi-XC/eagle-media-downloader/blob/main/PRIVACY.md
- 源代码：https://github.com/hi-XC/eagle-media-downloader

## v0.3.0 更新说明

### 简体中文

- 新增 X 公开图片帖和视频帖导入。
- 新增 Pinterest 公开图片 Pin 和视频 Pin 导入。
- 保留 Instagram 公开图片帖、视频帖和混合轮播帖导入。
- 将每张可访问的图片和每个视频作为独立项目导入。
- 增加逐项进度、总体进度和窗口置顶。
- 不自动添加来源平台标签。
- 使用 Eagle 官方 FFmpeg 依赖，并校验运行时下载的 yt-dlp。
- 将网络入口限制为三个平台已明确支持的 HTTPS 帖子路径，并验证同平台重定向、公开信息接口和素材域名。
- 沿用 macOS 已启用的系统代理访问来源平台。

### English

- Adds public X image and video post imports.
- Adds public Pinterest image and video Pin imports.
- Retains public Instagram image, video, and mixed-media carousel imports.
- Imports each accessible image and video as a separate item.
- Adds per-item progress, overall progress, and an always-on-top option.
- Does not add platform tags automatically.
- Uses Eagle's official FFmpeg dependency and verifies the downloaded yt-dlp executable.
- Restricts network entry points to explicit HTTPS post paths on the three supported platforms and validates same-platform redirects, metadata endpoints, and media domains.
- Fixes a macOS timeout that could occur when an enabled system proxy was not inherited by Eagle.

## v0.3.1 更新说明

### 简体中文

- 修复部分 Pinterest Story/Idea Pin 的视频被误判并导入为封面 JPG 的问题。
- 支持读取嵌套 Story/Idea Pin 数据中的视频格式、缩略图和时长。

### English

- Fixes an issue where some Pinterest Story/Idea Pin videos were misidentified and imported as cover JPGs.
- Detects video formats, thumbnails, and duration from nested Story/Idea Pin data.

## v0.3.2 更新说明

### 简体中文

- 图片导入遇到瞬时 TLS、超时或连接重置时自动等待并重试。
- 重试时逐步降低并发，减少代理或网络波动造成的连续失败。

### English

- Automatically retries image imports after transient TLS, timeout, or connection-reset failures.
- Reduces concurrency on recovery passes to avoid repeated failures during proxy or network instability.

## 提交前检查

1. 按 [Windows 实机测试清单](./WINDOWS_TEST.md) 完成测试并记录结果。
2. Windows 测试通过后，保留 `platform: all`；未通过时，首版改为仅支持 macOS。
3. 上传 `submission/assets` 中对应语言的封面图和功能截图。
4. 确认隐私政策和支持链接可以公开访问。
5. 使用 Eagle 的「Pack Plugin」生成最终 `.eagleplugin` 文件。
6. 在干净环境中安装最终包，完成首次依赖安装和完整下载测试。
