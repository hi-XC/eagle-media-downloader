# Roadmap

`v0.4.0` adds Threads and Xiaohongshu to the existing Instagram, X, and Pinterest adapters. The following items remain deferred until all five platforms pass macOS and Windows regression testing.

## Next Iterations

- Add a post-content selection panel inspired by [FastDL](https://fastdl.app/) and [SnapInsta](https://snapinsta.to/). After parsing a carousel, show every image and video, select all by default, and download only the items the user keeps checked.
- Improve media-type detection when Instagram and yt-dlp disagree about whether a carousel item is an image or a video.
- Refine progress feedback for Eagle `addFromURL` image imports, which currently expose item completion but not byte-level transfer progress.
- Complete macOS and Windows runtime and packaging tests for Threads and Xiaohongshu.
- Finalize the public plugin name, store description, screenshots, privacy statement, and submission package.
