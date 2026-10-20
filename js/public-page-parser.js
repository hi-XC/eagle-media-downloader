// Parse public page data without evaluating page scripts.
function mediaUrl(value, domains) {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port) return null;
    if (!domains.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))) return null;
    url.protocol = "https:";
    return url.toString();
  } catch {
    return null;
  }
}

function parseXiaohongshuPage(html, noteId) {
  if (!/^[a-f0-9]{24}$/.test(noteId)) throw new Error("Invalid note ID");
  const script = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)]
    .map((match) => match[1].trim())
    .find((body) => /^window\.__INITIAL_STATE__\s*=/.test(body));
  if (!script) throw new Error("Public note data is unavailable");
  const raw = script.replace(/^window\.__INITIAL_STATE__\s*=\s*/, "").replace(/;\s*$/, "");
  // The page serializes absent values as undefined. Preserve quoted text and never execute page code.
  const state = JSON.parse(raw.replace(/"(?:\\.|[^"\\])*"|\bundefined\b/g, (token) => token === "undefined" ? "null" : token));
  const note = state.note?.noteDetailMap?.[noteId]?.note;
  if (!note || note.noteId !== noteId) throw new Error("Requested note is absent from page data");
  const domains = ["xhscdn.com", "xhscdn.net"];
  const title = note.title || noteId;
  const common = { description: note.desc || "", uploader: note.user?.nickname || "", extractor: "Xiaohongshu" };
  let items;
  if (note.type === "video") {
    if (note.video?.media?.video?.drmType) throw new Error("Protected video is unsupported");
    const formats = Object.values(note.video?.media?.stream || {}).flat()
      .filter((format) => format && format.format === "mp4")
      .map((format) => ({ ...format, url: mediaUrl(format.masterUrl, domains) }))
      .filter((format) => format.url)
      .sort((a, b) => (b.width * b.height || 0) - (a.width * a.height || 0));
    if (!formats.length) throw new Error("Public video URL is unavailable");
    items = [{ ...common, type: "video", index: 1, entryId: noteId, title,
      videoUrl: formats[0].url, duration: (formats[0].duration || 0) / 1000 }];
  } else if (note.type === "normal") {
    if (!Array.isArray(note.imageList) || !note.imageList.length) throw new Error("Public image list is unavailable");
    items = note.imageList.map((image, index) => {
      const candidates = [...(image.infoList || [])].sort((a, b) => Number(b.imageScene === "WB_DFT") - Number(a.imageScene === "WB_DFT"));
      const imageUrl = [...candidates.map((entry) => entry.url), image.urlDefault, image.url]
        .map((value) => mediaUrl(value, domains)).find(Boolean);
      if (!imageUrl) throw new Error(`Image ${index + 1} URL is unavailable`);
      return { ...common, type: "image", index: index + 1, entryId: `${noteId}_${index + 1}`,
        title: `${title} ${String(index + 1).padStart(2, "0")}`, imageUrl };
    });
  } else {
    throw new Error("Unsupported note type");
  }
  items.forEach((item) => { item.total = items.length; });
  return { type: "collection", id: noteId, title, ...common, items };
}

function parseThreadsPage(html, shortcode, webpageUrl) {
  if (!/^[A-Za-z0-9_-]+$/.test(shortcode)) throw new Error("Invalid Threads shortcode");
  let post = null;
  const collect = (value) => {
    if (!value || typeof value !== "object") return;
    if (
      value.code === shortcode
      && (value.carousel_media || value.video_versions || value.image_versions2)
    ) {
      post = value;
      return;
    }
    for (const nested of Object.values(value)) collect(nested);
  };
  for (const match of html.matchAll(/<script\b[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)) {
    try { collect(JSON.parse(match[1])); } catch (error) {}
  }
  if (!post) throw new Error("Requested Threads post is absent from page data");

  const media = Array.isArray(post.carousel_media) && post.carousel_media.length
    ? post.carousel_media
    : [post];
  const domains = ["cdninstagram.com", "fbcdn.net"];
  const description = post.caption?.text || "";
  const uploader = post.user?.full_name || post.user?.username || "";
  const baseTitle = description.split("\n")[0].slice(0, 72) || `Post by ${post.user?.username || "Threads"}`;
  const digits = Math.max(2, String(media.length).length);
  const items = media.map((entry, itemIndex) => {
    const index = itemIndex + 1;
    const title = media.length > 1 ? `${baseTitle} ${String(index).padStart(digits, "0")}` : baseTitle;
    const common = {
      index,
      total: media.length,
      entryId: entry.id || entry.code || `${shortcode}_${index}`,
      title,
      description,
      uploader,
      extractor: "Threads",
    };
    const videos = (entry.video_versions || [])
      .map((video) => ({ ...video, url: mediaUrl(video.url, domains) }))
      .filter((video) => video.url)
      .sort((a, b) => (b.width * b.height || 0) - (a.width * a.height || 0));
    if (videos.length) {
      return { ...common, type: "video", videoUrl: videos[0].url };
    }
    const images = (entry.image_versions2?.candidates || [])
      .map((image) => ({ ...image, url: mediaUrl(image.url, domains) }))
      .filter((image) => image.url)
      .sort((a, b) => (b.width * b.height || 0) - (a.width * a.height || 0));
    if (images.length) {
      return { ...common, type: "image", imageUrl: images[0].url };
    }
    return { ...common, type: "unsupported" };
  });
  if (!items.some((item) => item.type !== "unsupported")) {
    throw new Error("Public Threads media is unavailable");
  }
  return {
    type: "collection",
    id: shortcode,
    title: baseTitle,
    description,
    uploader,
    extractor: "Threads",
    webpage_url: webpageUrl,
    items,
  };
}

module.exports = { parseThreadsPage, parseXiaohongshuPage };
