const test = require("node:test");
const assert = require("node:assert/strict");
const { parseThreadsPage, parseXiaohongshuPage } = require("../js/public-page-parser");
const id = "6a7ee64a000000002c004e1b";
function page(note) {
  return `<script>window.__INITIAL_STATE__=${JSON.stringify({ note: { noteDetailMap: { [id]: { note: { noteId: id, ...note } } } } })}</script>`;
}

test("extracts video rather than its cover and upgrades CDN transport", () => {
  const result = parseXiaohongshuPage(page({ type: "video", imageList: [{ url: "https://sns-webpic-qc.xhscdn.com/cover.jpg" }],
    video: { media: { stream: { h264: [{ format: "mp4", masterUrl: "http://sns-video-v3.xhscdn.com/test.mp4", duration: 12000 }] } } } }), id);
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].type, "video");
  assert.equal(result.items[0].videoUrl, "https://sns-video-v3.xhscdn.com/test.mp4");
  assert.equal(result.items[0].duration, 12);
});

test("preserves all image positions and prefers display images over previews", () => {
  const imageList = [1, 2, 3].map((n) => ({ infoList: [
    { imageScene: "WB_PRV", url: `https://sns-webpic-qc.xhscdn.com/preview-${n}` },
    { imageScene: "WB_DFT", url: `https://sns-webpic-qc.xhscdn.com/full-${n}` },
  ] }));
  const result = parseXiaohongshuPage(page({ type: "normal", imageList }), id);
  assert.deepEqual(result.items.map((item) => item.index), [1, 2, 3]);
  assert.ok(result.items.every((item) => item.imageUrl.includes("/full-") && item.total === 3));
});

test("fails closed for missing posts, missing media, and unrelated destinations", () => {
  assert.throws(() => parseXiaohongshuPage("<html>Login</html>", id));
  assert.throws(() => parseXiaohongshuPage(page({ type: "video" }), id));
  assert.throws(() => parseXiaohongshuPage(page({ type: "normal", imageList: [{ url: "https://xhscdn.com.evil.test/a" }] }), id));
  assert.throws(() => parseXiaohongshuPage(page({ type: "normal", imageList: [] }), "aaaaaaaaaaaaaaaaaaaaaaaa"));
});

test("does not execute script data or rewrite undefined inside quoted text", () => {
  const source = page({ type: "normal", title: "undefined", imageList: [{ url: "https://sns-webpic-qc.xhscdn.com/a" }] });
  assert.equal(parseXiaohongshuPage(source, id).title, "undefined");
  assert.throws(() => parseXiaohongshuPage("<script>window.__INITIAL_STATE__=(()=>{throw 1})()</script>", id));
});

test("extracts an exact Threads mixed carousel in source order", () => {
  const shortcode = "DdVxarOIGvF";
  const target = {
    code: shortcode,
    id: "target",
    caption: { text: "Mixed post" },
    user: { username: "example", full_name: "Example" },
    carousel_media: [
      { id: "image-1", image_versions2: { candidates: [{ width: 100, height: 100, url: "https://scontent.cdninstagram.com/one.jpg" }] } },
      { id: "video-2", video_versions: [{ width: 720, height: 1280, url: "https://scontent.cdninstagram.com/two.mp4" }] },
      { id: "image-3", image_versions2: { candidates: [{ width: 100, height: 100, url: "https://scontent.cdninstagram.com/three.jpg" }] } },
    ],
  };
  const unrelated = { code: "WrongPost", video_versions: [{ url: "https://scontent.cdninstagram.com/wrong.mp4" }] };
  const html = `<script type="application/json">${JSON.stringify({ unrelated, target })}</script>`;
  const result = parseThreadsPage(html, shortcode, "https://www.threads.com/@example/post/DdVxarOIGvF");
  assert.deepEqual(result.items.map((item) => item.type), ["image", "video", "image"]);
  assert.deepEqual(result.items.map((item) => item.index), [1, 2, 3]);
  assert.equal(result.items[1].videoUrl, "https://scontent.cdninstagram.com/two.mp4");
  assert.equal(result.webpage_url, "https://www.threads.com/@example/post/DdVxarOIGvF");
});

test("does not substitute a recommended Threads post for the requested post", () => {
  const html = `<script type="application/json">${JSON.stringify({
    code: "Recommended",
    video_versions: [{ url: "https://scontent.cdninstagram.com/wrong.mp4" }],
  })}</script>`;
  assert.throws(() => parseThreadsPage(html, "Requested", "https://www.threads.com/t/Requested"));
});
