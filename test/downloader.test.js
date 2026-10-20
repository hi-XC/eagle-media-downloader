const test = require("node:test");
const assert = require("node:assert/strict");

global.i18next = {
  t(key) {
    return key === "error.unknown" ? "Unknown" : "Untitled";
  },
};

const {
  retryMetadataRequest,
  buildInstagramCollectionInfo,
  buildPinterestCollectionInfo,
  buildTwitterCollectionInfo,
  getPinterestVideoFormats,
  parseYtDlpProgressLine,
  selectInstagramImageUrl,
  createCollectionProgressHandler,
  createThumbnailProgressOutputHandler,
  parseElectronProxyRules,
  parseMacSystemProxy,
  resolveYtDlpProxy,
  twitterSyndicationToken,
  findFinalDownloadedFile,
} = require("../js/downloader");

test("retries metadata TLS failures with bounded backoff and returns recovered output", async () => {
  let calls = 0;
  const delays = [];
  const result = await retryMetadataRequest(async () => {
    if (++calls < 3) throw new Error("Failed to perform, curl: (35) TLS connect error");
    return "metadata";
  }, async (ms) => delays.push(ms));
  assert.equal(result, "metadata");
  assert.equal(calls, 3);
  assert.deepEqual(delays, [1000, 2500]);
});

test("stops metadata retries after three attempts and preserves the original error", async () => {
  let calls = 0;
  const failure = new Error("curl: (35) TLS connect error");
  await assert.rejects(retryMetadataRequest(async () => {
    calls++;
    throw failure;
  }, async () => {}), (error) => error === failure);
  assert.equal(calls, 3);
});

test("does not retry login, certificate, or ordinary extractor errors", async () => {
  for (const message of ["Login required", "curl: (60) SSL certificate problem", "Unsupported URL"]) {
    let calls = 0;
    await assert.rejects(retryMetadataRequest(async () => {
      calls++;
      throw new Error(message);
    }, async () => assert.fail("unexpected retry")));
    assert.equal(calls, 1);
  }
});

test("treats a single Instagram post as a one-item collection", () => {
  const sourceUrl = "https://www.instagram.com/p/ABC123/";
  const collection = buildInstagramCollectionInfo({
    id: "video-1",
    title: "Post by example",
    formats: [{ url: "https://scontent.cdninstagram.com/video.mp4" }],
  }, sourceUrl);

  assert.equal(collection.type, "collection");
  assert.equal(collection.items.length, 1);
  assert.equal(collection.items[0].type, "video");
  assert.equal(collection.items[0].index, 1);
});

test("keeps carousel order and classifies videos and images", () => {
  const sourceUrl = "https://www.instagram.com/p/ABC123/";
  const info = {
    id: "ABC123",
    title: "Post by example",
    uploader: "Example",
    entries: [
      { id: "video-1", formats: [{ url: "https://example.com/video.mp4" }] },
      {
        id: "image-2",
        formats: [],
        thumbnail: "https://scontent.cdninstagram.com/image-2.jpg",
      },
      { id: "unknown-3", formats: [], thumbnails: [] },
    ],
  };

  const collection = buildInstagramCollectionInfo(info, sourceUrl);

  assert.equal(collection.type, "collection");
  assert.deepEqual(collection.items.map((item) => item.type), ["video", "image", "unsupported"]);
  assert.deepEqual(collection.items.map((item) => item.index), [1, 2, 3]);
  assert.deepEqual(collection.items.map((item) => item.title), [
    "Post by example 01",
    "Post by example 02",
    "Post by example 03",
  ]);
});

test("accepts Instagram CDN images and rejects unrelated hosts", () => {
  assert.equal(
    selectInstagramImageUrl({
      thumbnail: "https://example.com/not-instagram.jpg",
      thumbnails: [
        { url: "https://scontent.cdninstagram.com/full-size.jpg" },
      ],
    }),
    "https://scontent.cdninstagram.com/full-size.jpg",
  );

  assert.equal(
    selectInstagramImageUrl({ thumbnail: "https://127.0.0.1/private.jpg" }),
    null,
  );
});

test("builds an X image collection in source order", () => {
  const collection = buildTwitterCollectionInfo({
    id_str: "2082897639864201491",
    text: "Image post https://t.co/example",
    user: { name: "Example", screen_name: "example" },
    mediaDetails: [
      { type: "photo", media_url_https: "https://pbs.twimg.com/media/one.jpg" },
      { type: "photo", media_url_https: "https://pbs.twimg.com/media/two.jpg" },
    ],
  }, "https://x.com/example/status/2082897639864201491");

  assert.equal(collection.platform, "twitter");
  assert.deepEqual(collection.items.map((item) => item.type), ["image", "image"]);
  assert.deepEqual(collection.items.map((item) => item.index), [1, 2]);
  assert.match(collection.items[0].imageUrl, /one\.jpg\?name=orig$/);
});

test("identifies the downloadable video entry in an X post", () => {
  const collection = buildTwitterCollectionInfo({
    id_str: "2087581308402680158",
    text: "Video post",
    user: { name: "Example" },
    mediaDetails: [{
      type: "video",
      media_url_https: "https://pbs.twimg.com/amplify_video_thumb/2087581034288181248/img/example.jpg",
      video_info: {
        duration_millis: 12500,
        variants: [{
          url: "https://video.twimg.com/amplify_video/2087581034288181248/vid/avc1/example.mp4",
        }],
      },
    }],
  }, "https://x.com/example/status/2087581308402680158");

  assert.equal(collection.items[0].type, "video");
  assert.equal(collection.items[0].entryId, "2087581034288181248");
  assert.equal(collection.items[0].duration, 12.5);
  assert.equal(collection.items[0].videoIndex, 1);
});

test("builds Pinterest image and video collections", () => {
  const imageCollection = buildPinterestCollectionInfo({
    id: "93379392274455247",
    title: "Image Pin",
    images: {
      small: { url: "https://i.pinimg.com/236x/example.jpg", width: 236, height: 295 },
      orig: { url: "https://i.pinimg.com/originals/example.jpg", width: 1080, height: 1350 },
    },
  }, "https://www.pinterest.com/pin/93379392274455247/");
  assert.equal(imageCollection.items[0].type, "image");
  assert.equal(imageCollection.items[0].imageUrl, "https://i.pinimg.com/originals/example.jpg");

  const videoCollection = buildPinterestCollectionInfo({
    id: "664281013778109217",
    title: "Video Pin",
    images: {
      orig: { url: "https://i.pinimg.com/originals/thumb.jpg", width: 720, height: 1280 },
    },
    videos: {
      video_list: {
        V_EXP7: {
          url: "https://v1.pinimg.com/videos/example.mp4",
          duration: 57700,
        },
      },
    },
  }, "https://www.pinterest.com/pin/664281013778109217/");
  assert.equal(videoCollection.items[0].type, "video");
  assert.equal(videoCollection.items[0].duration, 57.7);
});

test("detects video formats nested inside a Pinterest Story Pin", () => {
  const data = {
    id: "701717185729509468",
    title: "Story Pin",
    is_video: false,
    videos: null,
    images: {
      orig: { url: "https://i.pinimg.com/originals/cover.jpg", width: 1440, height: 1440 },
    },
    story_pin_data: {
      pages: [{
        blocks: [{
          type: "story_pin_video_block",
          video: {
            video_list: {
              V_HLSV3_MOBILE: {
                url: "https://v1.pinimg.com/videos/story.m3u8",
                thumbnail: "https://i.pinimg.com/videos/thumbnails/story.jpg",
                duration: 30000,
              },
            },
          },
        }],
      }],
    },
  };

  assert.equal(getPinterestVideoFormats(data).length, 1);
  const collection = buildPinterestCollectionInfo(
    data,
    "https://www.pinterest.com/pin/701717185729509468/",
  );
  assert.equal(collection.items[0].type, "video");
  assert.equal(collection.items[0].imageUrl, null);
  assert.equal(collection.items[0].duration, 30);
  assert.equal(
    collection.items[0].thumbnail,
    "https://i.pinimg.com/videos/thumbnails/story.jpg",
  );
});

test("generates the X syndication token used for the sample status", () => {
  assert.equal(twitterSyndicationToken("2082897639864201491"), "51rm68j3eid");
});

test("selects only a merged final video file", () => {
  const names = [
    "2087581034288181248.fhls-2359.mp4",
    "2087581034288181248.fhls-audio-128000-Audio.mp4",
    "2087581034288181248.mp4",
  ];
  assert.equal(
    findFinalDownloadedFile(names, "2087581034288181248"),
    "2087581034288181248.mp4",
  );
  assert.equal(findFinalDownloadedFile(names.slice(0, 2), "2087581034288181248"), null);
});

test("parses structured yt-dlp progress output", () => {
  assert.deepEqual(
    parseYtDlpProgressLine("__EAGLE_PROGRESS__|5| 50.0%| 1.25MiB/s|00:04"),
    {
      percent: 50,
      playlistIndex: 5,
      totalSize: "",
      currentSpeed: "1.25MiB/s",
      eta: "00:04",
    },
  );
});

test("maps batch progress to a monotonic collection position", () => {
  const updates = [];
  const reportProgress = createCollectionProgressHandler(
    (progress) => updates.push(progress),
    [{ index: 1 }, { index: 2 }, { index: 5 }],
    0,
    12,
  );

  reportProgress({ playlistIndex: 5, percent: 50, currentSpeed: "1MiB/s" });

  assert.equal(updates[0].itemIndex, 3);
  assert.equal(updates[0].itemTotal, 12);
  assert.equal(updates[0].overallPercent, 100 / 4.8);
});

test("reports image entries as they start and finish", () => {
  const updates = [];
  const reportOutput = createThumbnailProgressOutputHandler(
    (progress) => updates.push(progress),
    [{ index: 3 }, { index: 4 }],
    3,
    12,
  );

  reportOutput("[download] Downloading item 1 of 2\n");
  reportOutput("[info] Writing video thumbnail 13 to: /tmp/03_image.jpg\n");

  assert.deepEqual(
    updates.map(({ itemIndex, itemTotal, percent }) => ({ itemIndex, itemTotal, percent })),
    [
      { itemIndex: 4, itemTotal: 12, percent: 0 },
      { itemIndex: 4, itemTotal: 12, percent: 100 },
    ],
  );
});

test("converts Electron proxy rules into yt-dlp proxy URLs", () => {
  assert.equal(parseElectronProxyRules("DIRECT"), null);
  assert.equal(
    parseElectronProxyRules("PROXY 127.0.0.1:7897; DIRECT"),
    "http://127.0.0.1:7897/",
  );
  assert.equal(
    parseElectronProxyRules("SOCKS5 127.0.0.1:7897"),
    "socks5://127.0.0.1:7897",
  );
  assert.equal(
    parseElectronProxyRules("HTTPS proxy.example.com:443"),
    "https://proxy.example.com/",
  );
  assert.equal(parseElectronProxyRules("PROXY user:pass@127.0.0.1:7897"), null);
  assert.equal(parseElectronProxyRules("PROXY 127.0.0.1:7897/path"), null);
});

test("reads the proxy from the active Electron session", async () => {
  const calls = [];
  const proxy = await resolveYtDlpProxy(
    "https://www.instagram.com/p/ABC123/",
    {
      async resolveProxy(url) {
        calls.push(url);
        return "PROXY 127.0.0.1:7897; DIRECT";
      },
    },
  );

  assert.deepEqual(calls, ["https://www.instagram.com/p/ABC123/"]);
  assert.equal(proxy, "http://127.0.0.1:7897/");
});

test("reads an enabled HTTPS proxy from macOS system settings", () => {
  const settings = `<dictionary> {
    HTTPSEnable : 1
    HTTPSPort : 7897
    HTTPSProxy : 127.0.0.1
  }`;

  assert.equal(parseMacSystemProxy(settings), "http://127.0.0.1:7897/");
  assert.equal(parseMacSystemProxy(settings.replace("HTTPSEnable : 1", "HTTPSEnable : 0")), null);
  assert.equal(parseMacSystemProxy(settings.replace("HTTPSPort : 7897", "HTTPSPort : 70000")), null);
});
