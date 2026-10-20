# Changelog

Versions before 0.1.0 are inherited from the upstream projects and retained for historical attribution.

## 0.4.0

- 新增 Threads 公开图片帖、视频帖和混合内容支持
- 新增小红书公开图片笔记和视频笔记支持
- 对两个新平台应用明确的 HTTPS 来源路径、跳转和素材域名规则
- 小红书使用临时匿名会话获取公开页面，不读取或保存浏览器 Cookie
- 导入 Eagle 时移除小红书来源链接中的临时访问参数

---

- Added public Threads image, video, and mixed-media post support
- Added public Xiaohongshu image and video note support
- Applied explicit HTTPS source-path, redirect, and media-domain rules to both platforms
- Uses a temporary anonymous session for public Xiaohongshu pages without reading or storing browser cookies
- Removes temporary Xiaohongshu access parameters from source URLs stored in Eagle

## 0.3.2

- 图片导入遇到瞬时 TLS、超时或连接重置时自动等待并重试
- 重试时逐步降低并发，减少代理或网络波动造成的连续失败
- 权限、地址和内容错误不会进入额外的网络重试

---

- Added automatic backoff retries for transient TLS, timeout, and connection-reset failures during image imports
- Reduced concurrency on each recovery pass to avoid repeated failures during proxy or network instability
- Kept permission, URL, and content errors out of the additional network retry

## 0.3.1

- 修复 Pinterest Story/Idea Pin 中的视频被误识别为封面 JPG 的问题
- 识别 `story_pin_data` 页面区块中的嵌套视频格式和时长

---

- Fixed Pinterest Story/Idea Pin videos being misclassified as cover images
- Added detection for nested video formats and duration in `story_pin_data` page blocks

## 0.3.0

- 新增 X 公开图片帖与视频帖支持
- 新增 Pinterest 公开图片 Pin 与视频 Pin 支持
- 使用统一的平台规则限制来源链接、重定向、公开信息接口和素材域名
- 保留 Instagram 公开帖子和混合轮播帖支持
- 修正 X 音视频合并场景，避免导入 yt-dlp 中间文件

---

- Added support for public X image and video posts
- Added support for public Pinterest image and video Pins
- Added a unified platform policy for source URLs, redirects, metadata endpoints, and media domains
- Retained support for public Instagram posts and mixed-media carousels
- Prevented yt-dlp intermediate files from being imported before X audio and video merging completes

## 0.2.3

- 将所有来源入口限制为 Instagram HTTPS `/p/<shortcode>` 帖子链接
- 对输入、队列、重试和 yt-dlp 子进程应用同一套 URL 校验
- 在 yt-dlp 启动前逐跳检查 HTTP 重定向目的地
- 使用 Eagle 的 Chromium 网络层执行重定向检查，以沿用系统代理配置
- 移除通用站点 fallback 及 Bilibili、Vimeo 处理逻辑
- 修正首次依赖安装流程和素材导入顺序的中英文说明

---

- Restricted every source entry point to Instagram HTTPS `/p/<shortcode>` post URLs
- Applied one URL policy to input, queueing, retries, and yt-dlp execution
- Added hop-by-hop HTTP redirect validation before yt-dlp starts
- Used Eagle's Chromium network stack for redirect checks so system proxy settings are honored
- Removed generic-site fallback and Bilibili/Vimeo handling
- Corrected the English and Chinese dependency setup and import-order descriptions

## 0.1.0 (development fork)

- 新增 Instagram 公开帖子与 Carousel 混合素材下载
- 图片与视频按原帖索引编号，并作为独立素材导入 Eagle
- 单项失败时保留其他成功素材，并显示完成数量
- 获取素材信息时显示动态进度与真实等待时间
- Carousel 下载显示总体进度及当前条目进度
- 图片通过 Eagle 官方接口最多 8 项并发导入，并与视频下载同时进行
- 图片导入失败时自动刷新临时地址，并回退到 yt-dlp 下载
- 新增可记忆状态的窗口置顶按钮
- 导入素材时不再自动添加平台标签
- 使用独立插件 ID，不覆盖原版 Video Downloader
- 不读取浏览器 Cookie，不处理需要登录的内容

---

- Added downloads for public Instagram posts and mixed-media carousels
- Numbered media by its post index and imported every image or video as a separate Eagle item
- Kept successful items when an individual item failed and displayed the completion count
- Added indeterminate parsing feedback with real elapsed time
- Added overall and current-item progress for carousel downloads
- Imported up to eight images concurrently through the Eagle API while videos downloaded
- Refreshed temporary image URLs and fell back to yt-dlp after remote import failures
- Added a persistent always-on-top window toggle
- Stopped automatically adding platform tags on import
- Added a separate plugin ID so the original Video Downloader remains installed
- No browser cookies or login-required content

## 2.3.0

- 新增依赖管理页面：可查看 yt-dlp 与 ffmpeg 的安装状态和版本，支持一键安装、更新、重装、卸载
- 首次使用时若 yt-dlp 或 ffmpeg 未就绪，自动锁定在依赖管理页（门槛模式），装齐后自动进入主界面
- 新增 ffmpeg 自动安装：macOS 从 eagle-plugin-ffmpeg 官方仓库下载，Windows 从 BtbN 静态构建下载，无需手动操作
- 新增下载源选择：自动（直连优先、失败切镜像）、镜像加速（国内网络推荐）、GitHub 直连（已配置代理/VPN）
- 新增 yt-dlp 启动版本检查，发现新版本时在主界面顶部显示更新横幅，一键更新
- 新增依赖安装/更新失败时的错误提示与重试按钮
- 修复 yt-dlp 因拷贝/恢复等操作丢失执行权限后无法运行的问题（EACCES）
- 修复 yt-dlp 二进制文件损坏（Mach-O 格式错误等）导致无法执行的问题，自动删除并重新下载
- 修复更新或重装 yt-dlp/ffmpeg 时，若下载失败会误删当前可用旧版本的问题
- 修复 Bilibili 视频下载失败的问题（HTTP 412），自动补充必要请求头并在失败时重试
- 优化依赖页加载体验：进入页面瞬间即显示安装状态与操作按钮，版本号和更新状态由后台异步补充
- 优化安装/更新完成后的状态显示，避免出现多余的"检查更新中"提示

---

- Added dependency management page: view installation status and version of yt-dlp and ffmpeg, with one-click install, update, reinstall, and uninstall
- On first use, if yt-dlp or ffmpeg is missing, the app locks onto the dependency page (gated mode) until both are installed, then opens the main view automatically
- Added ffmpeg auto-install: downloads from eagle-plugin-ffmpeg (macOS) or BtbN static builds (Windows) automatically
- Added download source selection: Automatic (direct first, falls back to mirrors), Mirror (recommended for Mainland China), or GitHub Direct (if using a proxy/VPN)
- Added yt-dlp version check on startup; shows an update banner in the main UI when a newer version is available
- Added error message and retry button when a dependency install/update fails
- Fixed yt-dlp losing execute permission after file copy or restore operations (EACCES)
- Fixed yt-dlp failing to run when its binary was corrupted (e.g. Mach-O format error); now automatically re-downloads it
- Fixed updating/reinstalling yt-dlp or ffmpeg deleting the existing working binary if the new download failed
- Fixed Bilibili download failures (HTTP 412) by adding required request headers and auto-retrying on failure
- Improved dependency page load experience: installation status and action buttons appear instantly; version number and update status are filled in asynchronously
- Improved post-install/update status display, removing a redundant "checking for updates" flash

## 2.2.0

- 修复 macOS 下 yt-dlp 因系统隔离属性（quarantine）导致无法执行的问题
- 新增 yt-dlp 自动版本检查，启动时后台静默更新至最新版
- 下载出错时新增"复制错误"按钮，方便用户复制完整错误信息反馈问题
- 优化错误提示，区分文件不存在（ENOENT）与权限不足（EACCES）两种情况
- 修复下载 Twitter / X 视频时因 SSL 握手异常（UNEXPECTED_EOF）导致的失败，遇到 SSL 错误时自动重试
- 修复 yt-dlp 下载与版本检查中的 SSL 兼容性问题，并补全 307 / 308 重定向支持

---

- Fixed yt-dlp execution failure on macOS caused by system quarantine attribute
- Added automatic yt-dlp version check; silently updates to the latest version on startup
- Added "Copy Error" button on failed download items for easier bug reporting
- Improved error messages to distinguish between missing binary (ENOENT) and permission denied (EACCES)
- Fixed SSL handshake failure (UNEXPECTED_EOF) when downloading Twitter / X videos; now automatically retries with SSL verification relaxed
- Fixed SSL compatibility in yt-dlp download and version check requests; added support for 307 / 308 redirects

## 2.1.0

- 移除运行时下载 ffmpeg 的逻辑，改为直接使用 Eagle 内置 ffmpeg
- 修复 Windows 平台因 ffmpeg 资源不存在导致初始化失败的问题
- 修复插件内容无法显示的问题（补全缺失的 i18next 依赖）
- 项目更名为 eagle-video-downloader，反映其全平台视频下载能力

---

- Removed runtime ffmpeg download; now uses Eagle's built-in ffmpeg directly
- Fixed initialization failure on Windows caused by missing ffmpeg asset
- Fixed blank plugin UI caused by missing i18next dependency
- Renamed project to eagle-video-downloader to reflect support for 1000+ sites

## 2.0.0

- 重构为通用视频下载器，底层由 yt-dlp 驱动，支持 1000+ 视频网站
- 重构项目结构，源码迁移至 Plugin/ 目录，引入 esbuild 构建流程
- 重构下载逻辑，支持多视频批量下载（autonumber 模板）
- 重构 UI，引入下载队列模式，显示实时下载进度
- 重构国际化系统，引入 i18next，支持中英文切换
- 新增初始化流程，首次运行自动下载 yt-dlp

---

- Rebuilt as a universal video downloader powered by yt-dlp, supporting 1000+ sites
- Restructured project layout; source moved to Plugin/ with esbuild bundling
- Added multi-video batch download support
- Redesigned UI with download queue and real-time progress display
- Introduced i18next for Chinese/English internationalization
- Added first-run initialization flow to auto-download yt-dlp

## 1.0.0

- 初始版本，支持从 Twitter / X 下载视频并导入 Eagle

---

- Initial release with Twitter / X video download and Eagle import support
