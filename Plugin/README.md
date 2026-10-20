# Reviewer Notes / 审核说明

## Purpose

This plugin imports images and videos from user-submitted public Instagram, X, Pinterest, Threads, and Xiaohongshu posts into the current Eagle library. It accepts only the explicitly supported HTTPS post paths for those platforms and does not access private or login-required content.

本插件将用户主动提交的 Instagram、X、Pinterest、Threads 和小红书公开帖子中的图片与视频导入当前 Eagle 素材库。插件只接受五个平台已明确支持的 HTTPS 帖子路径，不访问私密或需要登录的内容。

## Runtime Dependencies

- The package does not bundle executable binaries.
- FFmpeg is declared as an Eagle dependency in `manifest.json` and is resolved through `eagle.extraModule.ffmpeg`.
- yt-dlp `2026.07.04` is downloaded only from the official yt-dlp GitHub Release. The executable is verified with a platform-specific SHA-256 hash before use.
- The plugin does not use download mirrors or disable TLS certificate verification.

## Data and Network Use

- Source URLs are restricted before queueing, retrying, and invoking yt-dlp. HTTP redirects are checked one hop at a time and must remain within the same supported platform policy.
- Metadata and media URLs are restricted to each source platform's explicit HTTPS domain allowlist before processing or import.
- The plugin has no author-controlled server, analytics, advertising, or telemetry.
- Browser cookies, browsing history, account credentials, and private posts are not accessed.
- The source URL, media title, and up to 500 characters of the public description are stored with imported Eagle items.

| Platform | Accepted source path | Additional public hosts |
| --- | --- | --- |
| Instagram | `instagram.com/p/<shortcode>` | `cdninstagram.com`, `fbcdn.net` |
| X | `x.com/<user>/status/<id>` or `twitter.com/<user>/status/<id>` | `cdn.syndication.twimg.com`, `pbs.twimg.com`, `video.twimg.com` |
| Pinterest | `pinterest.com/pin/<id>` | `pinimg.com` |
| Threads | `threads.com/@<user>/post/<code>`, `/t/<code>`, or `/share/<code>`; equivalent `threads.net` paths | `cdninstagram.com`, `fbcdn.net` |
| Xiaohongshu | `xiaohongshu.com/explore/<24-character note id>` | `xhscdn.com`, `xhscdn.net` |

There is no generic website fallback. Public Xiaohongshu requests may use temporary anonymous cookies issued by Xiaohongshu during the request; they are kept in memory only and are not read from a browser or stored by the plugin.

See `PRIVACY.md` and `THIRD_PARTY_NOTICES.md` for details.

## Review Steps

1. Install the plugin in Eagle 4.0 or later.
2. Accept Eagle's prompt to install the official FFmpeg dependency if it is not already installed.
3. Open the plugin. Install yt-dlp from the settings view when prompted.
4. Paste a publicly accessible Instagram, X, Pinterest, Threads, or Xiaohongshu post URL.
5. Start the download and confirm that each accessible image or video is imported as a separate Eagle item.
6. Confirm that imported items include the public source URL and do not receive automatic platform tags.

Support: https://github.com/hi-XC/eagle-media-downloader/issues

Privacy: https://github.com/hi-XC/eagle-media-downloader/blob/main/PRIVACY.md
