# Media Downloader for Eagle

English | [中文](./README.md)

Import images and videos from publicly accessible Instagram, X, Pinterest, Threads, and Xiaohongshu posts into [Eagle](https://eagle.cool/). The plugin accepts only explicitly supported HTTPS post paths on these five platforms and does not process arbitrary website URLs.

**Current version: v0.4.0 (five-platform candidate)**

> `v0.3.0` was tested with Eagle 4.0 on macOS and Windows. `v0.4.0` has passed automated and targeted macOS tests; five-platform Windows regression testing remains pending.

## Supported Content

| Content | Status |
| --- | --- |
| Public Instagram image or video posts | Supported |
| Public Instagram carousel posts | Image-only, video-only, and mixed-media carousels supported |
| Public X image or video posts | Supported |
| Public Pinterest image or video Pins | Supported |
| Public Threads image, video, or mixed-media posts | Supported |
| Public Xiaohongshu image or video notes | Supported |
| Instagram Reels, Stories, X Spaces, or Pinterest Boards | Not supported |
| Other websites or unlisted content paths | Not supported |
| Private, login-required, or access-restricted content | Not supported |
| Browser cookies | Not accessed |

## Features

- Imports each accessible image and video as a separate item
- Shows post parsing status, overall progress, and current-item progress
- Keeps other successful downloads when an individual item fails
- Imports completed media into Eagle and records source information
- Supports always-on-top mode, Chinese and English interfaces, and light and dark themes
- Does not add platform tags automatically during import
- Uses an enabled macOS system proxy when accessing source platforms

## Interface

| Paste a Link | Downloading |
| --- | --- |
| ![Waiting for a post link](./docs/screenshots/idle.png?v=0.4.0) | ![Current item and overall download progress](./docs/screenshots/downloading.png?v=0.4.0) |

| Completed | Settings |
| --- | --- |
| ![Completed downloads](./docs/screenshots/completed.png?v=0.4.0) | ![Download engine settings](./docs/screenshots/settings.png?v=0.4.0) |

## Installation

Requirements: Eagle 4.0 or higher and an internet connection.

`v0.3.0` passed macOS and Windows regression testing. `v0.4.0` adds public Threads and Xiaohongshu support; Windows regression testing for this version is still pending.

Developers can clone this repository, run `npm run package`, and open the generated `.eagleplugin` file to install it through Eagle.

The package does not include `yt-dlp` or `ffmpeg`. On first use, the settings page checks both dependencies. If `yt-dlp` is missing, select Install to download a pinned release from the official yt-dlp GitHub repository and verify its SHA-256 checksum. If FFmpeg is missing, install Eagle's official FFmpeg dependency. The main view becomes available after both components are ready.

## Usage

1. Copy a publicly accessible Instagram, X, Pinterest, Threads, or Xiaohongshu post link.
2. Paste the link into the plugin input field.
3. Click the download button.
4. Wait for the plugin to import the media into Eagle.

## Development

```bash
npm install
npm test
npm run build
npm run package
```

Source files are in `js/`, and the built Eagle plugin is in `Plugin/`. The project uses esbuild, i18next, and yt-dlp. See [ROADMAP.md](./ROADMAP.md) for planned work.

## Support

Open an issue through [GitHub Issues](https://github.com/hi-XC/eagle-media-downloader/issues). Include the operating system, Eagle version, plugin version, and error message. Only provide the original post link when the link and its content may be shared publicly.

## License and Usage

This project is licensed under the MIT License. See [LICENSE](./LICENSE) for the complete copyright notices.

The MIT License applies only to this project's code. It does not grant copyright or usage rights for third-party media. Only download public media that you are authorized to save and use, and comply with applicable platform terms and laws.

## Acknowledgements

Maintained by XC and based on [fansanqiu/eagle-video-downloader](https://github.com/fansanqiu/eagle-video-downloader). That upstream project was derived from [OlivierEstevez/eagle-twitter-video-downloader](https://github.com/OlivierEstevez/eagle-twitter-video-downloader). Thanks to the upstream maintainers and contributors.

See [PRIVACY.md](./PRIVACY.md) for data handling details and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) for third-party components and runtime dependencies.
