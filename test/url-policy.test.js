const test = require("node:test");
const assert = require("node:assert/strict");

const {
  canonicalizeSupportedPostUrl,
  getPlatformId,
  isAllowedMediaUrl,
  isAllowedMetadataUrl,
  isSupportedPostUrl,
  resolveSupportedRedirect,
} = require("../js/url-policy");

test("accepts and canonicalizes supported public post URLs", () => {
  assert.equal(
    canonicalizeSupportedPostUrl("https://m.instagram.com/p/ABC_123-/?img_index=2#media"),
    "https://www.instagram.com/p/ABC_123-/",
  );
  assert.equal(
    canonicalizeSupportedPostUrl("https://twitter.com/example/status/123456/photo/2?ref_src=test"),
    "https://x.com/example/status/123456",
  );
  assert.equal(
    canonicalizeSupportedPostUrl("https://www.pinterest.com/pin/example-title--93379392274455247/?utm_source=test"),
    "https://www.pinterest.com/pin/93379392274455247/",
  );
  assert.equal(
    canonicalizeSupportedPostUrl("https://www.threads.com/share/E2S-3GPJl/?utm_source=test"),
    "https://www.threads.com/share/E2S-3GPJl/",
  );
  assert.equal(
    canonicalizeSupportedPostUrl("https://www.threads.net/@example/post/ABC_123?xmt=test"),
    "https://www.threads.com/@example/post/ABC_123",
  );
  assert.equal(
    canonicalizeSupportedPostUrl("https://www.xiaohongshu.com/explore/6a8714fa000000003a022e6e?utm_source=test&xsec_token=ABC_123&xsec_source=pc_feed"),
    "https://www.xiaohongshu.com/explore/6a8714fa000000003a022e6e?xsec_token=ABC_123&xsec_source=pc_feed",
  );

  assert.equal(getPlatformId("https://x.com/example/status/123456"), "twitter");
  assert.equal(getPlatformId("https://pinterest.com/pin/93379392274455247/"), "pinterest");
  assert.equal(getPlatformId("https://threads.com/t/ABC123"), "threads");
  assert.equal(getPlatformId("https://xiaohongshu.com/explore/6a8714fa000000003a022e6e"), "xiaohongshu");
});

test("rejects unsupported, local, and ambiguous source URLs", () => {
  const rejected = [
    "http://www.instagram.com/p/ABC123/",
    "https://www.instagram.com/reel/ABC123/",
    "https://www.instagram.com/p/ABC123/comments/",
    "https://x.com/example",
    "https://x.com/example/status/not-a-number",
    "https://pinterest.com/search/pins/?q=test",
    "https://threads.com/@example",
    "https://threads.com/share/",
    "https://xiaohongshu.com/explore/not-a-note",
    "https://xiaohongshu.com/discovery/item/6a8714fa000000003a022e6e",
    "https://xiaohongshu.com/explore/6a8714fa000000003a022e6e?xsec_token=%2Fetc%2Fpasswd",
    "https://example.com/pin/93379392274455247/",
    "https://instagram.com.evil.test/p/ABC123/",
    "https://127.0.0.1/p/ABC123/",
    "https://localhost/p/ABC123/",
    "https://user@x.com/example/status/123456",
    "https://pinterest.com:8443/pin/93379392274455247/",
  ];

  rejected.forEach((url) => assert.equal(isSupportedPostUrl(url), false, url));
});

test("allows redirects only within the same supported platform", () => {
  assert.equal(
    resolveSupportedRedirect(
      "https://twitter.com/example/status/123456",
      "https://x.com/example/status/123456?ref_src=twsrc",
    ),
    "https://x.com/example/status/123456?ref_src=twsrc",
  );
  assert.throws(() => resolveSupportedRedirect(
    "https://x.com/example/status/123456",
    "https://www.instagram.com/p/ABC123/",
  ));
  assert.throws(() => resolveSupportedRedirect(
    "https://www.pinterest.com/pin/93379392274455247/",
    "https://localhost/private",
  ));
});

test("restricts media and metadata URLs to the source platform", () => {
  assert.equal(isAllowedMediaUrl("https://scontent.cdninstagram.com/image.jpg", "instagram"), true);
  assert.equal(isAllowedMediaUrl("https://pbs.twimg.com/media/example.jpg", "twitter"), true);
  assert.equal(isAllowedMediaUrl("https://v1.pinimg.com/videos/example.mp4", "pinterest"), true);
  assert.equal(isAllowedMediaUrl("https://scontent.cdninstagram.com/thread.jpg", "threads"), true);
  assert.equal(isAllowedMediaUrl("https://sns-video-v3.xhscdn.com/video.mp4", "xiaohongshu"), true);

  assert.equal(isAllowedMediaUrl("https://pbs.twimg.com/media/example.jpg", "instagram"), false);
  assert.equal(isAllowedMediaUrl("https://127.0.0.1/private.jpg", "twitter"), false);
  assert.equal(isAllowedMediaUrl("http://i.pinimg.com/image.jpg", "pinterest"), false);
  assert.equal(isAllowedMediaUrl("https://xhscdn.com.evil.test/video.mp4", "xiaohongshu"), false);

  assert.equal(
    isAllowedMetadataUrl("https://cdn.syndication.twimg.com/tweet-result?id=123", "twitter"),
    true,
  );
  assert.equal(
    isAllowedMetadataUrl("https://www.pinterest.com/resource/PinResource/get/", "pinterest"),
    true,
  );
  assert.equal(isAllowedMetadataUrl("https://example.com/api", "pinterest"), false);
});
