const test = require("node:test");
const assert = require("node:assert/strict");

global.i18next = {
  t() {
    return "Downloaded media";
  },
};

const {
  importToEagle,
  importRemoteImagesToEagle,
  isTransientNetworkError,
} = require("../js/eagle");

test("imports media without automatically adding tags", async () => {
  let receivedOptions;
  global.eagle = {
    item: {
      async addFromPath(_mediaPath, options) {
        receivedOptions = options;
        return "item-id";
      },
    },
  };

  await importToEagle(
    "/tmp/media.jpg",
    {
      title: "Carousel item 01",
      description: "Description",
      extractor: "Instagram",
    },
    "https://www.instagram.com/p/ABC123/",
  );

  assert.equal(Object.hasOwn(receivedOptions, "tags"), false);
  assert.equal(receivedOptions.name, "Carousel item 01");
  assert.equal(receivedOptions.website, "https://www.instagram.com/p/ABC123/");
});

test("does not store Xiaohongshu access parameters in Eagle", async () => {
  let receivedOptions;
  global.eagle = {
    item: {
      async addFromPath(_mediaPath, options) {
        receivedOptions = options;
        return "item-id";
      },
    },
  };

  await importToEagle(
    "/tmp/media.mp4",
    { title: "Public note" },
    "https://www.xiaohongshu.com/explore/6a7ee64a000000002c004e1b?xsec_token=temporary_token&xsec_source=pc_feed",
  );

  assert.equal(
    receivedOptions.website,
    "https://www.xiaohongshu.com/explore/6a7ee64a000000002c004e1b",
  );
});

test("imports remote carousel images with at most eight concurrent Eagle requests", async () => {
  let activeRequests = 0;
  let maxActiveRequests = 0;
  const receivedOptions = [];

  global.eagle = {
    item: {
      async addFromURL(url, options) {
        activeRequests++;
        maxActiveRequests = Math.max(maxActiveRequests, activeRequests);
        receivedOptions.push({ url, options });
        await new Promise((resolve) => setTimeout(resolve, 5));
        activeRequests--;
        return `item-${url}`;
      },
    },
  };

  const items = Array.from({ length: 20 }, (_, index) => ({
    type: "image",
    index: index + 1,
    title: `Carousel item ${String(index + 1).padStart(2, "0")}`,
    imageUrl: `https://scontent.cdninstagram.com/image-${index + 1}.jpg`,
  }));
  const updates = [];
  const outcome = await importRemoteImagesToEagle(
    items,
    "https://www.instagram.com/p/ABC123/",
    (progress) => updates.push(progress),
  );

  assert.equal(outcome.failures.length, 0);
  assert.equal(outcome.imported.length, 20);
  assert.equal(maxActiveRequests, 8);
  assert.deepEqual(outcome.imported.map((result) => result.item.index), items.map((item) => item.index));
  assert.equal(updates.some((progress) => progress.activeItems === 8), true);
  assert.equal(Object.hasOwn(receivedOptions[0].options, "tags"), false);
});

test("returns failed remote images for refresh or yt-dlp fallback", async () => {
  global.eagle = {
    item: {
      async addFromURL(url) {
        if (url.includes("image-2")) throw new Error("network failed");
        return "item-id";
      },
    },
  };

  const items = [
    { index: 1, title: "01", imageUrl: "https://scontent.cdninstagram.com/image-1.jpg" },
    { index: 2, title: "02", imageUrl: "https://scontent.cdninstagram.com/image-2.jpg" },
  ];
  const outcome = await importRemoteImagesToEagle(items, "https://www.instagram.com/p/ABC123/");

  assert.deepEqual(outcome.imported.map((result) => result.item.index), [1]);
  assert.deepEqual(outcome.failures.map((failure) => failure.item.index), [2]);
  assert.equal(outcome.failures[0].error, "network failed");
});

test("honors reduced concurrency during a recovery pass", async () => {
  let activeRequests = 0;
  let maxActiveRequests = 0;
  global.eagle = {
    item: {
      async addFromURL() {
        activeRequests++;
        maxActiveRequests = Math.max(maxActiveRequests, activeRequests);
        await new Promise((resolve) => setTimeout(resolve, 5));
        activeRequests--;
        return "item-id";
      },
    },
  };

  const items = Array.from({ length: 8 }, (_, index) => ({
    index: index + 1,
    imageUrl: `https://scontent.cdninstagram.com/retry-${index + 1}.jpg`,
  }));
  await importRemoteImagesToEagle(
    items,
    "https://www.instagram.com/p/ABC123/",
    undefined,
    3,
  );

  assert.equal(maxActiveRequests, 3);
});

test("recognizes transient TLS and network failures", () => {
  assert.equal(
    isTransientNetworkError(
      "Client network socket disconnected before secure TLS connection was established",
    ),
    true,
  );
  assert.equal(isTransientNetworkError("connect ETIMEDOUT 38.121.72.166:443"), true);
  assert.equal(isTransientNetworkError("This post is private"), false);
  assert.equal(isTransientNetworkError("Invalid URL"), false);
});

test("accepts only media hosts belonging to the submitted source platform", async () => {
  const importedUrls = [];
  global.eagle = {
    item: {
      async addFromURL(url) {
        importedUrls.push(url);
        return `item-${importedUrls.length}`;
      },
    },
  };

  const twitterOutcome = await importRemoteImagesToEagle(
    [{ index: 1, imageUrl: "https://pbs.twimg.com/media/example.jpg" }],
    "https://x.com/example/status/123456",
  );
  const pinterestOutcome = await importRemoteImagesToEagle(
    [{ index: 1, imageUrl: "https://i.pinimg.com/originals/example.jpg" }],
    "https://www.pinterest.com/pin/93379392274455247/",
  );
  const crossPlatformOutcome = await importRemoteImagesToEagle(
    [{ index: 1, imageUrl: "https://pbs.twimg.com/media/example.jpg" }],
    "https://www.pinterest.com/pin/93379392274455247/",
  );

  assert.equal(twitterOutcome.imported.length, 1);
  assert.equal(pinterestOutcome.imported.length, 1);
  assert.equal(crossPlatformOutcome.imported.length, 0);
  assert.equal(crossPlatformOutcome.failures.length, 1);
});
