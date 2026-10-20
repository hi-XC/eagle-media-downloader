/**
 * 视频下载模块
 * 处理视频下载核心逻辑
 */

const path = require("path");
const fs = require("fs");
const os = require("os");
const https = require("https");
const { execFile, spawn } = require("child_process");
const { HttpsProxyAgent } = require("https-proxy-agent");

const { getYtDlpPath, getFfmpegPath, BIN_DIR, downloadYtDlp } = require("./binary");
const { parseThreadsPage, parseXiaohongshuPage } = require("./public-page-parser");
const {
  canonicalizeInstagramPostUrl,
  canonicalizeSupportedPostUrl,
  getPlatformId,
  isAllowedInstagramMediaUrl,
  isAllowedMediaUrl,
  isAllowedMetadataUrl,
  isSupportedPostUrl,
  parseSupportedPostUrl,
  resolveSupportedRedirect,
} = require("./url-policy");

const PROGRESS_PREFIX = "__EAGLE_PROGRESS__";
const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) " +
  "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
const GOOGLEBOT_USER_AGENT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

function selectInstagramImageUrl(entry) {
  const candidates = [
    entry.thumbnail,
    ...(entry.thumbnails || []).slice().reverse().map((thumbnail) => thumbnail.url),
  ];
  return candidates.find((url) => url && isAllowedInstagramMediaUrl(url)) || null;
}

function buildInstagramCollectionInfo(info, sourceUrl) {
  const listedEntries = (info.entries || []).filter(Boolean);
  const entries = listedEntries.length > 0 ? listedEntries : [info];

  const title = info.title || info.playlist_title || i18next.t("error.untitledVideo");
  const description = info.description || "";
  const uploader = info.uploader || info.channel || i18next.t("error.unknown");
  const total = entries.length;
  const digits = Math.max(2, String(total).length);

  const items = entries.map((entry, itemIndex) => {
    const index = itemIndex + 1;
    const formats = entry.formats || [];
    const type = formats.length > 0 ? "video" : selectInstagramImageUrl(entry) ? "image" : "unsupported";

    return {
      type,
      index,
      total,
      entryId: entry.id || String(index),
      imageUrl: type === "image" ? selectInstagramImageUrl(entry) : null,
      title: `${title} ${String(index).padStart(digits, "0")}`,
      description: entry.description || description,
      duration: entry.duration || 0,
      thumbnail: entry.thumbnail || null,
      uploader: entry.uploader || uploader,
      extractor: "Instagram",
      platform: "instagram",
      webpage_url: sourceUrl,
      id: entry.id || null,
    };
  });

  return {
    type: "collection",
    title,
    description,
    uploader,
    extractor: "Instagram",
    platform: "instagram",
    webpage_url: sourceUrl,
    id: info.id || null,
    items,
  };
}

function invalidSourceUrlError() {
  return new Error(i18next.t("error.invalidUrl"));
}

function validateYtDlpArgs(args) {
  let sourceCount = 0;

  for (let index = 0; index < args.length; index++) {
    const value = args[index];
    if (value === "--referer") {
      if (args[index + 1] !== "https://www.instagram.com/") {
        throw invalidSourceUrlError();
      }
      index++;
      continue;
    }

    if (typeof value === "string" && /^https?:\/\//i.test(value)) {
      if (!isSupportedPostUrl(value)) throw invalidSourceUrlError();
      sourceCount++;
    }
  }

  if (sourceCount !== 1) throw invalidSourceUrlError();
}

function getElectronNet() {
  try {
    const electron = require("electron");
    return electron.net || electron.remote?.net || null;
  } catch (error) {
    return null;
  }
}

function getElectronSession() {
  try {
    const electron = require("electron");
    return electron.session?.defaultSession
      || electron.remote?.session?.defaultSession
      || electron.remote?.getCurrentWebContents?.()?.session
      || null;
  } catch (error) {
    return null;
  }
}

function parseElectronProxyRules(proxyRules) {
  if (typeof proxyRules !== "string") return null;

  const schemes = {
    PROXY: "http",
    HTTP: "http",
    HTTPS: "https",
    SOCKS: "socks5",
    SOCKS5: "socks5",
    SOCKS4: "socks4",
  };

  for (const rule of proxyRules.split(";")) {
    const normalizedRule = rule.trim();
    if (!normalizedRule) continue;
    if (normalizedRule.toUpperCase() === "DIRECT") return null;

    const match = normalizedRule.match(/^(PROXY|HTTP|HTTPS|SOCKS|SOCKS5|SOCKS4)\s+(.+)$/i);
    if (!match) continue;

    try {
      const protocol = schemes[match[1].toUpperCase()];
      const parsed = new URL(`${protocol}://${match[2].trim()}`);
      if (!parsed.hostname || parsed.username || parsed.password) continue;
      if ((parsed.pathname && parsed.pathname !== "/") || parsed.search || parsed.hash) continue;
      return parsed.toString();
    } catch (error) {
      // Ignore malformed proxy rules and try the next Chromium fallback.
    }
  }

  return null;
}

function normalizeHttpProxyUrl(proxyUrl) {
  if (typeof proxyUrl !== "string" || !proxyUrl.trim()) return null;

  try {
    const parsed = new URL(proxyUrl.trim());
    if (!["http:", "https:"].includes(parsed.protocol)) return null;
    if (!parsed.hostname || parsed.username || parsed.password) return null;
    if ((parsed.pathname && parsed.pathname !== "/") || parsed.search || parsed.hash) return null;
    return parsed.toString();
  } catch (error) {
    return null;
  }
}

function parseMacSystemProxy(proxySettings) {
  if (typeof proxySettings !== "string") return null;

  const readValue = (key) => {
    const match = proxySettings.match(new RegExp(`^\\s*${key}\\s*:\\s*(.+?)\\s*$`, "m"));
    return match ? match[1].trim() : null;
  };
  const enabled = readValue("HTTPSEnable") === "1";
  const host = readValue("HTTPSProxy");
  const port = Number.parseInt(readValue("HTTPSPort"), 10);
  if (!enabled || !host || !Number.isInteger(port) || port < 1 || port > 65535) return null;

  return normalizeHttpProxyUrl(`http://${host}:${port}`);
}

function readMacSystemProxy() {
  if (os.platform() !== "darwin") return Promise.resolve(null);

  return new Promise((resolve) => {
    execFile("/usr/sbin/scutil", ["--proxy"], { timeout: 2000, maxBuffer: 64 * 1024 }, (error, stdout) => {
      resolve(error ? null : parseMacSystemProxy(stdout));
    });
  });
}

async function resolveYtDlpProxy(sourceUrl, electronSession = getElectronSession()) {
  if (electronSession?.resolveProxy) {
    try {
      const rules = await Promise.race([
        electronSession.resolveProxy(sourceUrl),
        new Promise((_, reject) => setTimeout(() => reject(new Error("proxy resolution timed out")), 3000)),
      ]);
      const sessionProxy = parseElectronProxyRules(rules);
      if (sessionProxy) return sessionProxy;
    } catch (error) {
      // Fall through to process and operating-system proxy settings.
    }
  }

  const environmentProxy = normalizeHttpProxyUrl(
    process.env.HTTPS_PROXY
      || process.env.https_proxy
      || process.env.HTTP_PROXY
      || process.env.http_proxy,
  );
  return environmentProxy || readMacSystemProxy();
}

function verifyWithElectronNet(requestUrl, electronNet, electronSession = getElectronSession()) {
  return new Promise((resolve, reject) => {
    let currentUrl = requestUrl;
    let redirectCount = 0;
    let settled = false;

    const requestOptions = {
      method: "GET",
      url: requestUrl,
      redirect: "manual",
      useSessionCookies: false,
      headers: {
        "User-Agent": BROWSER_USER_AGENT,
        Range: "bytes=0-0",
      },
    };
    if (electronSession) requestOptions.session = electronSession;
    const request = electronNet.request(requestOptions);

    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(currentUrl);
    };

    const timer = setTimeout(() => {
      finish(new Error(i18next.t("error.redirectCheckFailed")));
      request.abort();
    }, 20000);

    request.on("redirect", (_statusCode, _method, redirectUrl) => {
      try {
        redirectCount++;
        if (redirectCount > 5) throw invalidSourceUrlError();
        currentUrl = resolveSupportedRedirect(currentUrl, redirectUrl);
        request.followRedirect();
      } catch (error) {
        request.abort();
        finish(invalidSourceUrlError());
      }
    });
    request.on("response", (response) => {
      response.destroy?.();
      finish();
    });
    request.on("error", (error) => {
      const message = error.code === "ETIMEDOUT"
        ? i18next.t("error.networkTimeout")
        : error.message;
      finish(new Error(message));
    });
    request.end();
  });
}

function verifyWithNodeHttps(requestUrl, redirectsRemaining = 5, visited = new Set(), agent = undefined) {
  if (visited.has(requestUrl) || redirectsRemaining < 0) {
    return Promise.reject(invalidSourceUrlError());
  }
  visited.add(requestUrl);

  return new Promise((resolve, reject) => {
    const request = https.request(requestUrl, {
      method: "GET",
      agent,
      headers: {
        "User-Agent": BROWSER_USER_AGENT,
        Range: "bytes=0-0",
      },
    }, (response) => {
      const status = response.statusCode || 0;
      const location = response.headers.location;
      response.destroy();

      if (status >= 300 && status < 400) {
        if (!location) {
          reject(invalidSourceUrlError());
          return;
        }

        let nextUrl;
        try {
          nextUrl = resolveSupportedRedirect(requestUrl, location);
        } catch (error) {
          reject(invalidSourceUrlError());
          return;
        }

        verifyWithNodeHttps(nextUrl, redirectsRemaining - 1, visited, agent)
          .then(resolve)
          .catch(reject);
        return;
      }

      resolve(requestUrl);
    });

    request.setTimeout(20000, () => {
      request.destroy(new Error(i18next.t("error.redirectCheckFailed")));
    });
    request.on("error", reject);
    request.end();
  });
}

async function verifySupportedRedirectChain(url) {
  let requestUrl;
  try {
    requestUrl = canonicalizeSupportedPostUrl(url);
  } catch (error) {
    throw invalidSourceUrlError();
  }

  const proxyUrl = await resolveYtDlpProxy(requestUrl);
  if (proxyUrl && /^https?:\/\//i.test(proxyUrl)) {
    return verifyWithNodeHttps(requestUrl, 5, new Set(), new HttpsProxyAgent(proxyUrl));
  }

  const electronNet = getElectronNet();
  return electronNet
    ? verifyWithElectronNet(requestUrl, electronNet)
    : verifyWithNodeHttps(requestUrl);
}

async function requestPlatformJson(requestUrl, platformId, headers = {}, redirectsRemaining = 3) {
  if (!isAllowedMetadataUrl(requestUrl, platformId) || redirectsRemaining < 0) {
    throw invalidSourceUrlError();
  }

  const proxyUrl = await resolveYtDlpProxy(requestUrl);
  const agent = proxyUrl && /^https?:\/\//i.test(proxyUrl)
    ? new HttpsProxyAgent(proxyUrl)
    : undefined;

  return new Promise((resolve, reject) => {
    const request = https.request(requestUrl, {
      method: "GET",
      agent,
      headers: {
        "User-Agent": BROWSER_USER_AGENT,
        Accept: "application/json",
        ...headers,
      },
    }, (response) => {
      const status = response.statusCode || 0;
      const location = response.headers.location;

      if (status >= 300 && status < 400) {
        response.resume();
        if (!location) {
          reject(invalidSourceUrlError());
          return;
        }
        const nextUrl = new URL(location, requestUrl).toString();
        requestPlatformJson(nextUrl, platformId, headers, redirectsRemaining - 1)
          .then(resolve)
          .catch(reject);
        return;
      }

      if (status < 200 || status >= 300) {
        response.resume();
        reject(new Error(`HTTP ${status}`));
        return;
      }

      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => {
        body += chunk;
        if (body.length > 10 * 1024 * 1024) {
          request.destroy(new Error(i18next.t("error.fileNotFound")));
        }
      });
      response.on("end", () => {
        try {
          resolve(JSON.parse(body));
        } catch (error) {
          reject(new Error(i18next.t("error.fileNotFound")));
        }
      });
    });

    request.setTimeout(20000, () => {
      request.destroy(new Error(i18next.t("error.networkTimeout")));
    });
    request.on("error", reject);
    request.end();
  });
}

async function requestPlatformText(
  requestUrl,
  platformId,
  headers = {},
  cookieJar = new Map(),
  redirectsRemaining = 5,
) {
  if (!isAllowedMetadataUrl(requestUrl, platformId) || redirectsRemaining < 0) {
    throw invalidSourceUrlError();
  }

  const proxyUrl = await resolveYtDlpProxy(requestUrl);
  const agent = proxyUrl && /^https?:\/\//i.test(proxyUrl)
    ? new HttpsProxyAgent(proxyUrl)
    : undefined;
  const cookieHeader = [...cookieJar.entries()].map(([name, value]) => `${name}=${value}`).join("; ");

  return new Promise((resolve, reject) => {
    const request = https.request(requestUrl, {
      method: "GET",
      agent,
      headers: {
        "User-Agent": BROWSER_USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        ...(cookieHeader ? { Cookie: cookieHeader } : {}),
        ...headers,
      },
    }, (response) => {
      for (const cookie of response.headers["set-cookie"] || []) {
        const pair = cookie.split(";", 1)[0];
        const separator = pair.indexOf("=");
        if (separator > 0 && pair.length <= 4096 && cookieJar.size < 32) {
          cookieJar.set(pair.slice(0, separator), pair.slice(separator + 1));
        }
      }

      const status = response.statusCode || 0;
      const location = response.headers.location;
      if (status >= 300 && status < 400) {
        response.resume();
        if (!location) {
          reject(invalidSourceUrlError());
          return;
        }
        const nextUrl = new URL(location, requestUrl).toString();
        requestPlatformText(nextUrl, platformId, headers, cookieJar, redirectsRemaining - 1)
          .then(resolve)
          .catch(reject);
        return;
      }
      if (status < 200 || status >= 300) {
        response.resume();
        reject(new Error(`HTTP ${status}`));
        return;
      }

      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => {
        body += chunk;
        if (body.length > 10 * 1024 * 1024) {
          request.destroy(new Error(i18next.t("error.fileNotFound")));
        }
      });
      response.on("end", () => resolve({ body, finalUrl: requestUrl, cookieJar }));
    });
    request.setTimeout(30000, () => request.destroy(new Error(i18next.t("error.networkTimeout"))));
    request.on("error", reject);
    request.end();
  });
}

function decodeHtmlEntities(value) {
  const named = { amp: "&", apos: "'", gt: ">", lt: "<", quot: '"' };
  return String(value || "").replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity) => {
    if (entity[0] === "#") {
      const hex = entity[1].toLowerCase() === "x";
      const codePoint = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
    }
    return named[entity.toLowerCase()] || match;
  });
}

function twitterSyndicationToken(resourceId) {
  return ((Number(resourceId) / 1e15) * Math.PI)
    .toString(36)
    .replace(/(0+|\.)/g, "");
}

function twitterVideoId(media, fallbackId) {
  for (const variant of media.video_info?.variants || []) {
    const match = String(variant.url || "").match(/\/(?:ext_tw_video|amplify_video)\/(\d+)\//);
    if (match) return match[1];
  }
  return fallbackId;
}

function buildTwitterCollectionInfo(status, sourceUrl) {
  const description = String(status.text || "");
  const cleanText = description.replace(/\s+https:\/\/t\.co\/\S+/g, "").trim();
  const uploader = status.user?.name || status.user?.screen_name || i18next.t("error.unknown");
  const title = cleanText ? `${uploader} - ${cleanText}` : `Post by ${uploader}`;
  const media = Array.isArray(status.mediaDetails) ? status.mediaDetails : [];
  const digits = Math.max(2, String(media.length).length);
  let videoIndex = 0;

  const items = media.map((entry, itemIndex) => {
    const index = itemIndex + 1;
    const isVideo = entry.type === "video" || entry.type === "animated_gif";
    if (isVideo) videoIndex++;

    let imageUrl = null;
    if (entry.type === "photo" && isAllowedMediaUrl(entry.media_url_https, "twitter")) {
      const originalUrl = new URL(entry.media_url_https);
      originalUrl.searchParams.set("name", "orig");
      imageUrl = originalUrl.toString();
    }

    return {
      type: isVideo ? "video" : imageUrl ? "image" : "unsupported",
      index,
      videoIndex: isVideo ? videoIndex : null,
      total: media.length,
      entryId: isVideo
        ? twitterVideoId(entry, `${status.id_str || "tweet"}-${index}`)
        : `${status.id_str || "tweet"}-${index}`,
      imageUrl,
      title: media.length > 1 ? `${title} ${String(index).padStart(digits, "0")}` : title,
      description,
      duration: (entry.video_info?.duration_millis || 0) / 1000,
      thumbnail: entry.media_url_https || null,
      uploader,
      extractor: "Twitter",
      platform: "twitter",
      webpage_url: sourceUrl,
      id: status.id_str || null,
    };
  });

  return {
    type: "collection",
    title,
    description,
    uploader,
    extractor: "Twitter",
    platform: "twitter",
    webpage_url: sourceUrl,
    id: status.id_str || null,
    items,
  };
}

function selectLargestPinterestImage(images) {
  return Object.values(images || {})
    .filter((image) => image && isAllowedMediaUrl(image.url, "pinterest"))
    .sort((left, right) => (right.width || 0) * (right.height || 0) - (left.width || 0) * (left.height || 0))[0]
    || null;
}

function getPinterestVideoFormats(data) {
  const videoLists = [data.videos?.video_list];

  for (const page of data.story_pin_data?.pages || []) {
    videoLists.push(page.video?.video_list);
    for (const block of page.blocks || []) {
      videoLists.push(block.video?.video_list);
    }
  }

  return videoLists
    .filter(Boolean)
    .flatMap((videoList) => Object.values(videoList))
    .filter((format) => isAllowedMediaUrl(format?.url, "pinterest"));
}

function buildPinterestCollectionInfo(data, sourceUrl) {
  const description = decodeHtmlEntities(data.description || data.seo_description || "");
  const uploader = data.closeup_attribution?.full_name
    || data.native_creator?.full_name
    || data.pinner?.full_name
    || i18next.t("error.unknown");
  const title = decodeHtmlEntities(data.title || data.grid_title || `Pin by ${uploader}`);
  const image = selectLargestPinterestImage(data.images);
  const videoFormats = getPinterestVideoFormats(data);
  const hasVideo = videoFormats.length > 0;
  const videoThumbnail = videoFormats.find(
    (format) => isAllowedMediaUrl(format?.thumbnail, "pinterest"),
  )?.thumbnail;

  const item = {
    type: hasVideo ? "video" : image ? "image" : "unsupported",
    index: 1,
    videoIndex: hasVideo ? 1 : null,
    total: 1,
    entryId: String(data.id || "pin"),
    imageUrl: hasVideo ? null : image?.url || null,
    title,
    description,
    duration: hasVideo
      ? Math.max(...videoFormats.map((format) => (format.duration || 0) / 1000))
      : 0,
    thumbnail: videoThumbnail || image?.url || null,
    uploader,
    extractor: "Pinterest",
    platform: "pinterest",
    webpage_url: sourceUrl,
    id: String(data.id || ""),
  };

  return {
    type: "collection",
    title,
    description,
    uploader,
    extractor: "Pinterest",
    platform: "pinterest",
    webpage_url: sourceUrl,
    id: String(data.id || ""),
    items: [item],
  };
}

/**
 * 判断 spawn 错误是否表示二进制文件本身已损坏（而非权限/路径问题）
 * - EBADMACHO (macOS, errno 88)：Mach-O 文件损坏，常见于下载中断
 * - ENOEXEC：可执行文件格式错误
 */
function isCorruptedBinaryError(error) {
  return error.code === "EBADMACHO" || error.code === "ENOEXEC" || error.errno === -88;
}

function getProgressArgs() {
  return [
    "--progress",
    "--newline",
    "--no-colors",
    "--progress-delta",
    "0.2",
    "--progress-template",
    `download:${PROGRESS_PREFIX}|%(info.playlist_index)s|%(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s`,
  ];
}

function parseYtDlpProgressLine(line) {
  const structuredMatch = line.match(
    new RegExp(`${PROGRESS_PREFIX}\\|([^|]*)\\|([^|]*)\\|([^|]*)\\|([^\\r\\n]*)`),
  );

  if (structuredMatch) {
    const playlistIndex = Number.parseInt(structuredMatch[1].trim(), 10);
    const percent = Number.parseFloat(structuredMatch[2].replace("%", "").trim());
    if (!Number.isFinite(percent)) return null;

    const normalizeField = (value) => {
      const normalized = value.trim();
      return normalized === "NA" ? "" : normalized;
    };

    return {
      percent,
      playlistIndex: Number.isFinite(playlistIndex) ? playlistIndex : null,
      totalSize: "",
      currentSpeed: normalizeField(structuredMatch[3]),
      eta: normalizeField(structuredMatch[4]),
    };
  }

  const progressMatch = line.match(/\[download\]\s+(\d+\.?\d*)%/);
  if (!progressMatch) return null;

  const sizeMatch = line.match(/of\s+~?\s*(\S+)/);
  const speedMatch = line.match(/at\s+(\S+)/);
  const etaMatch = line.match(/ETA\s+(\S+)/);

  return {
    percent: Number.parseFloat(progressMatch[1]),
    playlistIndex: null,
    totalSize: sizeMatch ? sizeMatch[1] : "",
    currentSpeed: speedMatch ? speedMatch[1] : "",
    eta: etaMatch ? etaMatch[1] : "",
  };
}

function createCollectionProgressHandler(onProgress, items, offset, total) {
  if (!onProgress) return null;

  return (progress) => {
    const matchedIndex = items.findIndex((item) => item.index === progress.playlistIndex);
    const batchPosition = matchedIndex >= 0 ? matchedIndex + 1 : 1;
    const itemIndex = offset + batchPosition;
    const overallPercent = ((itemIndex - 1) + progress.percent / 100) / total * 100;

    onProgress({
      ...progress,
      itemIndex,
      itemTotal: total,
      overallPercent: Math.min(100, Math.max(0, overallPercent)),
    });
  };
}

function createThumbnailProgressOutputHandler(onProgress, items, offset, total) {
  const reportProgress = createCollectionProgressHandler(onProgress, items, offset, total);
  if (!reportProgress) return null;

  let outputBuffer = "";

  return (output) => {
    outputBuffer += output;
    const lines = outputBuffer.split(/\r?\n|\r/);
    outputBuffer = lines.pop() || "";

    for (const line of lines) {
      const startMatch = line.match(/\[download\] Downloading item (\d+) of \d+/);
      if (startMatch) {
        const batchPosition = Number.parseInt(startMatch[1], 10);
        const item = items[batchPosition - 1];
        if (item) {
          reportProgress({
            playlistIndex: item.index,
            percent: 0,
            currentSpeed: "",
            eta: "",
          });
        }
        continue;
      }

      const completedMatch = line.match(/Writing video thumbnail .*[/\\](\d+)_/);
      if (completedMatch) {
        const playlistIndex = Number.parseInt(completedMatch[1], 10);
        reportProgress({
          playlistIndex,
          percent: 100,
          currentSpeed: "",
          eta: "",
        });
      }
    }
  };
}

/**
 * 执行 yt-dlp 命令
 */
async function execYtDlp(args, onProgress, onOutput, allowRecovery = true) {
  validateYtDlpArgs(args);

  const sourceUrl = args.find((value) => typeof value === "string" && isSupportedPostUrl(value));
  const proxyUrl = sourceUrl ? await resolveYtDlpProxy(sourceUrl) : null;
  const effectiveArgs = proxyUrl ? ["--proxy", proxyUrl, ...args] : args;

  return new Promise((resolve, reject) => {

    const ytdlp = getYtDlpPath();

    if (!fs.existsSync(ytdlp)) {
      reject(new Error(i18next.t("error.ytdlpNotInstalled")));
      return;
    }

    // 确保二进制文件有执行权限（文件可能因拷贝/恢复等操作丢失权限）
    if (os.platform() !== 'win32') {
      try { fs.chmodSync(ytdlp, '755'); } catch (e) {}
    }

    // 二进制文件损坏时：删除并重新下载，再重试一次（仅一次，避免死循环）
    const recoverFromCorruptBinary = (error) => {
      try { fs.unlinkSync(ytdlp); } catch (e) {}
      downloadYtDlp()
        .then(() => execYtDlp(args, onProgress, onOutput, false))
        .then(resolve)
        .catch(() => reject(new Error(`${i18next.t("error.failedToExecuteYtdlp")}: ${error.message}`)));
    };

    let proc;
    try {
      proc = spawn(ytdlp, effectiveArgs, { cwd: BIN_DIR });
    } catch (error) {
      if (allowRecovery && isCorruptedBinaryError(error)) {
        recoverFromCorruptBinary(error);
        return;
      }
      reject(new Error(`${i18next.t("error.failedToExecuteYtdlp")}: ${error.message}`));
      return;
    }

    let stdout = "";
    let stderr = "";
    let progressBuffer = "";

    const reportProgressLine = (line) => {
      if (!onProgress) return;
      const progress = parseYtDlpProgressLine(line);
      if (progress) onProgress(progress);
    };

    proc.stdout.on("data", (data) => {
      const output = data.toString();
      stdout += output;

      if (onOutput) onOutput(output);

      progressBuffer += output;
      const lines = progressBuffer.split(/\r?\n|\r/);
      progressBuffer = lines.pop() || "";
      lines.forEach(reportProgressLine);
    });

    proc.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    proc.on("error", (error) => {
      if (allowRecovery && isCorruptedBinaryError(error)) {
        recoverFromCorruptBinary(error);
        return;
      }

      let detail = error.message;
      if (error.code === "ENOENT") {
        detail = i18next.t("error.ytdlpNotFound") + " (ENOENT)";
      } else if (error.code === "EACCES") {
        detail = i18next.t("error.ytdlpPermissionDenied") + " (EACCES)";
      }
      reject(new Error(`${i18next.t("error.failedToExecuteYtdlp")}: ${detail}`));
    });

    proc.on("close", (code) => {
      if (progressBuffer) reportProgressLine(progressBuffer);
      if (code === 0) {
        resolve(stdout);
      } else {
        reject(
          new Error(`${i18next.t("error.ytdlpExitedWithCode")} ${code}: ${stderr}`),
        );
      }
    });
  });
}

function getInstagramArgs(url) {
  canonicalizeInstagramPostUrl(url);
  return [
    "--referer", "https://www.instagram.com/",
    "--add-header", `User-Agent:${BROWSER_USER_AGENT}`,
  ];
}

function getPlatformArgs(url) {
  return getPlatformId(url) === "instagram" ? getInstagramArgs(url) : [];
}

async function retryMetadataRequest(request, wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))) {
  const delays = [1000, 2500];
  for (let attempt = 0; ; attempt++) {
    try {
      return await request();
    } catch (error) {
      const transient = /curl:\s*\((?:28|35|56)\)|TLS connect error|socket disconnected before secure TLS|ETIMEDOUT|ECONNRESET|socket hang up/i.test(error.message || "");
      if (!transient || attempt >= delays.length) throw error;
      await wait(delays[attempt]);
    }
  }
}

async function getInstagramInfo(sourceUrl) {
  const args = [
    "--dump-single-json",
    "--ignore-no-formats-error",
    "--skip-download",
    "--no-warnings",
    ...getInstagramArgs(sourceUrl),
    sourceUrl,
  ];
  // Retry only metadata extraction; replaying an import could create duplicates.
  const output = await retryMetadataRequest(() => execYtDlp(args));
  return buildInstagramCollectionInfo(JSON.parse(output.trim()), sourceUrl);
}

async function getTwitterInfo(sourceUrl) {
  const { resourceId } = parseSupportedPostUrl(sourceUrl);
  const endpoint = new URL("https://cdn.syndication.twimg.com/tweet-result");
  endpoint.searchParams.set("id", resourceId);
  endpoint.searchParams.set("token", twitterSyndicationToken(resourceId));
  const status = await requestPlatformJson(endpoint.toString(), "twitter", {
    "User-Agent": "Googlebot",
  });
  const info = buildTwitterCollectionInfo(status, sourceUrl);
  if (info.id !== resourceId || info.items.length === 0) {
    throw new Error(i18next.t("error.fileNotFound"));
  }
  return info;
}

async function getPinterestInfo(sourceUrl) {
  const { resourceId } = parseSupportedPostUrl(sourceUrl);
  const endpoint = new URL("https://www.pinterest.com/resource/PinResource/get/");
  endpoint.searchParams.set("data", JSON.stringify({
    options: {
      field_set_key: "unauth_react_main_pin",
      id: resourceId,
    },
  }));
  const response = await requestPlatformJson(endpoint.toString(), "pinterest", {
    "X-Pinterest-PWS-Handler": "www/[username].js",
  });
  const data = response.resource_response?.data;
  if (!data || String(data.id) !== resourceId) {
    throw new Error(i18next.t("error.fileNotFound"));
  }
  return buildPinterestCollectionInfo(data, sourceUrl);
}

async function getThreadsInfo(sourceUrl) {
  const response = await requestPlatformText(sourceUrl, "threads", {
    "User-Agent": GOOGLEBOT_USER_AGENT,
  });
  let resolvedUrl = response.finalUrl;
  let resolvedPost = parseSupportedPostUrl(resolvedUrl);
  if (resolvedPost.sourceType !== "post") {
    const ogUrl = response.body.match(/<meta\s+property=["']og:url["']\s+content=["']([^"']+)["']/i)?.[1];
    if (!ogUrl) throw new Error(i18next.t("error.fileNotFound"));
    resolvedUrl = canonicalizeSupportedPostUrl(decodeHtmlEntities(ogUrl));
    resolvedPost = parseSupportedPostUrl(resolvedUrl);
  }
  if (resolvedPost.platform.id !== "threads" || resolvedPost.sourceType !== "post") {
    throw invalidSourceUrlError();
  }
  return parseThreadsPage(response.body, resolvedPost.resourceId, resolvedUrl);
}

async function getXiaohongshuInfo(sourceUrl) {
  const cookieJar = new Map();
  await requestPlatformText("https://www.xiaohongshu.com/", "xiaohongshu", {}, cookieJar);
  const response = await requestPlatformText(sourceUrl, "xiaohongshu", {
    Referer: "https://www.xiaohongshu.com/explore",
  }, cookieJar);
  const { resourceId } = parseSupportedPostUrl(sourceUrl);
  const info = parseXiaohongshuPage(response.body, resourceId);
  info.webpage_url = sourceUrl;
  return info;
}

/**
 * 获取视频信息
 */
async function getVideoInfo(url) {
  let sourceUrl;
  try {
    sourceUrl = canonicalizeSupportedPostUrl(url);
  } catch (error) {
    throw invalidSourceUrlError();
  }
  const platformId = getPlatformId(sourceUrl);
  if (platformId === "threads") return getThreadsInfo(sourceUrl);
  if (platformId === "xiaohongshu") return getXiaohongshuInfo(sourceUrl);
  await verifySupportedRedirectChain(sourceUrl);
  if (platformId === "instagram") return getInstagramInfo(sourceUrl);
  if (platformId === "twitter") return getTwitterInfo(sourceUrl);
  if (platformId === "pinterest") return getPinterestInfo(sourceUrl);
  throw invalidSourceUrlError();
}

/**
 * 获取下载临时目录
 */
function getTempDir() {
  const tempDir = path.join(os.tmpdir(), "eagle-video-downloader");
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }
  return tempDir;
}

async function refreshImageItems(url, imageItems) {
  const refreshedInfo = await getVideoInfo(url);
  if (refreshedInfo.type !== "collection") return imageItems;

  const refreshedByIndex = new Map(
    refreshedInfo.items
      .filter((item) => item.type === "image" && item.imageUrl)
      .map((item) => [item.index, item]),
  );

  return imageItems.map((item) => refreshedByIndex.get(item.index) || item);
}

async function downloadInstagramImageFallbacks(url, imageItems) {
  if (imageItems.length === 0) return { files: [], failures: [] };

  const outputDir = fs.mkdtempSync(path.join(getTempDir(), "instagram-images-"));
  const total = Math.max(...imageItems.map((item) => item.total || item.index));
  const digits = Math.max(2, String(total).length);
  const canonicalUrl = canonicalizeInstagramPostUrl(url);
  await verifySupportedRedirectChain(canonicalUrl);
  const outputTemplate = path.join(outputDir, `%(playlist_index)0${digits}d_%(id)s.%(ext)s`);
  const args = [
    canonicalUrl,
    "-o",
    outputTemplate,
    "--playlist-items",
    imageItems.map((item) => item.index).join(","),
    "--skip-download",
    "--write-thumbnail",
    "--ignore-errors",
    "--ignore-no-formats-error",
    "--no-warnings",
    ...getInstagramArgs(canonicalUrl),
  ];

  try {
    await execYtDlp(args);
  } catch (error) {
    // Keep thumbnails completed before a later item failed.
  }

  const downloadedNames = fs.readdirSync(outputDir);
  const files = [];
  const failures = [];
  for (const item of imageItems) {
    const prefix = `${String(item.index).padStart(digits, "0")}_${item.entryId}.`;
    const filename = downloadedNames.find((name) => name.startsWith(prefix));
    if (filename) {
      files.push({ path: path.join(outputDir, filename), metadata: item, filename });
    } else {
      failures.push({ index: item.index, type: item.type });
    }
  }

  files.sort((left, right) => left.metadata.index - right.metadata.index);
  if (files.length === 0) {
    try { fs.rmdirSync(outputDir); } catch (error) {}
  }
  return { files, failures };
}

async function downloadInstagramCollection(url, collection, onProgress, onStatus) {
  const outputDir = fs.mkdtempSync(path.join(getTempDir(), "instagram-"));
  const files = [];
  const failures = [];
  const digits = Math.max(2, String(collection.items.length).length);
  const canonicalUrl = canonicalizeInstagramPostUrl(url);
  await verifySupportedRedirectChain(canonicalUrl);
  const videoItems = collection.items.filter((item) => item.type === "video");

  if (onStatus) onStatus(i18next.t("ui.downloading"));

  if (videoItems.length > 0) {
    const outputTemplate = path.join(outputDir, `%(playlist_index)0${digits}d_%(id)s.%(ext)s`);
    const args = [
      canonicalUrl,
      "-o",
      outputTemplate,
      "-f",
      "bestvideo+bestaudio/best",
      "--merge-output-format",
      "mp4",
      "--playlist-items",
      videoItems.map((item) => item.index).join(","),
      "--ignore-errors",
      "--ignore-no-formats-error",
      "--no-warnings",
      ...getProgressArgs(),
      ...getInstagramArgs(canonicalUrl),
    ];

    const ffmpeg = getFfmpegPath();
    if (ffmpeg && fs.existsSync(ffmpeg)) {
      args.push("--ffmpeg-location", path.dirname(ffmpeg));
    }

    try {
      await execYtDlp(
        args,
        createCollectionProgressHandler(onProgress, videoItems, 0, collection.items.length),
      );
    } catch (error) {
      // Keep any files yt-dlp completed before a later item failed.
    }

    const downloadedNames = fs.readdirSync(outputDir);
    for (const item of videoItems) {
      const prefix = `${String(item.index).padStart(digits, "0")}_${item.entryId}.`;
      const filename = downloadedNames.find((name) => name.startsWith(prefix));
      if (filename) {
        files.push({ path: path.join(outputDir, filename), metadata: item, filename });
      } else {
        failures.push({ index: item.index, type: item.type });
      }
    }
  }

  const imageItems = collection.items.filter((entry) => entry.type === "image");

  for (const item of collection.items.filter((entry) => entry.type === "unsupported")) {
    failures.push({ index: item.index, type: item.type });
  }

  files.sort((left, right) => left.metadata.index - right.metadata.index);

  if (files.length === 0) {
    try { fs.rmdirSync(outputDir); } catch (error) {}
  }
  if (files.length === 0 && imageItems.length === 0) {
    throw new Error(i18next.t("error.fileNotFound"));
  }

  return { files, total: collection.items.length, failures };
}

function createPlatformVideoProgressHandler(onProgress, videoItems, total) {
  if (!onProgress) return null;

  return (progress) => {
    const matchedIndex = videoItems.findIndex(
      (item) => (item.videoIndex || item.index) === progress.playlistIndex,
    );
    const videoPosition = matchedIndex >= 0 ? matchedIndex : 0;
    const item = videoItems[videoPosition];
    const overallPercent = (videoPosition + progress.percent / 100) / total * 100;
    onProgress({
      ...progress,
      itemIndex: item?.index || 1,
      itemTotal: total,
      overallPercent: Math.min(100, Math.max(0, overallPercent)),
    });
  };
}

function findFinalDownloadedFile(downloadedNames, entryId) {
  const prefix = `${entryId}.`;
  return downloadedNames.find((name) => {
    if (!name.startsWith(prefix)) return false;
    const extension = name.slice(prefix.length);
    return extension && !extension.includes(".");
  }) || null;
}

async function downloadDirectMediaUrl(
  mediaUrl,
  sourceUrl,
  destination,
  onProgress,
  redirectsRemaining = 5,
) {
  if (!isAllowedMediaUrl(mediaUrl, sourceUrl) || redirectsRemaining < 0) {
    throw invalidSourceUrlError();
  }
  const proxyUrl = await resolveYtDlpProxy(mediaUrl);
  const agent = proxyUrl && /^https?:\/\//i.test(proxyUrl)
    ? new HttpsProxyAgent(proxyUrl)
    : undefined;

  return new Promise((resolve, reject) => {
    const request = https.request(mediaUrl, {
      method: "GET",
      agent,
      headers: {
        "User-Agent": BROWSER_USER_AGENT,
        Referer: canonicalizeSupportedPostUrl(sourceUrl),
      },
    }, (response) => {
      const status = response.statusCode || 0;
      const location = response.headers.location;
      if (status >= 300 && status < 400) {
        response.resume();
        if (!location) {
          reject(invalidSourceUrlError());
          return;
        }
        const nextUrl = new URL(location, mediaUrl).toString();
        downloadDirectMediaUrl(
          nextUrl,
          sourceUrl,
          destination,
          onProgress,
          redirectsRemaining - 1,
        ).then(resolve).catch(reject);
        return;
      }
      if (status < 200 || status >= 300) {
        response.resume();
        reject(new Error(`HTTP ${status}`));
        return;
      }
      const contentType = String(response.headers["content-type"] || "").toLowerCase();
      if (contentType.includes("text/html") || contentType.includes("application/json")) {
        response.resume();
        reject(new Error(i18next.t("error.fileNotFound")));
        return;
      }

      const totalBytes = Number.parseInt(response.headers["content-length"], 10) || 0;
      let downloadedBytes = 0;
      const output = fs.createWriteStream(destination, { flags: "wx" });
      const fail = (error) => {
        output.destroy();
        try { fs.unlinkSync(destination); } catch (cleanupError) {}
        reject(error);
      };
      output.on("error", fail);
      response.on("error", fail);
      response.on("data", (chunk) => {
        downloadedBytes += chunk.length;
        if (totalBytes > 0) onProgress?.(downloadedBytes / totalBytes * 100);
      });
      output.on("finish", () => resolve(destination));
      response.pipe(output);
    });
    request.setTimeout(60000, () => request.destroy(new Error(i18next.t("error.networkTimeout"))));
    request.on("error", (error) => {
      try { fs.unlinkSync(destination); } catch (cleanupError) {}
      reject(error);
    });
    request.end();
  });
}

async function downloadDirectVideoCollection(url, collection, onProgress, onStatus) {
  const platformId = getPlatformId(url);
  const outputDir = fs.mkdtempSync(path.join(getTempDir(), `${platformId}-`));
  const files = [];
  const failures = [];
  const videoItems = collection.items.filter((item) => item.type === "video");
  const imageItems = collection.items.filter((item) => item.type === "image");
  if (onStatus) onStatus(i18next.t("ui.downloading"));

  for (let videoPosition = 0; videoPosition < videoItems.length; videoPosition++) {
    const item = videoItems[videoPosition];
    const safeId = String(item.entryId || item.index).replace(/[^A-Za-z0-9_-]/g, "_");
    const filename = `${safeId}.mp4`;
    const destination = path.join(outputDir, filename);
    try {
      await downloadDirectMediaUrl(item.videoUrl, url, destination, (percent) => {
        const overallPercent = (videoPosition + percent / 100) / collection.items.length * 100;
        onProgress?.({
          percent,
          overallPercent,
          itemIndex: item.index,
          itemTotal: collection.items.length,
          currentSpeed: "",
          eta: "",
        });
      });
      files.push({ path: destination, metadata: item, filename });
    } catch (error) {
      failures.push({ index: item.index, type: item.type, error: error.message });
    }
  }

  for (const item of collection.items.filter((entry) => entry.type === "unsupported")) {
    failures.push({ index: item.index, type: item.type });
  }
  if (files.length === 0 && imageItems.length === 0) {
    try { fs.rmdirSync(outputDir); } catch (error) {}
    throw new Error(failures[0]?.error || i18next.t("error.fileNotFound"));
  }
  return { files, total: collection.items.length, failures };
}

async function downloadPlatformCollection(url, collection, onProgress, onStatus) {
  const platformId = getPlatformId(url);
  const videoItems = collection.items.filter((item) => item.type === "video");
  const imageItems = collection.items.filter((item) => item.type === "image");

  if (videoItems.length > 0 && videoItems.every((item) => item.videoUrl)) {
    return downloadDirectVideoCollection(url, collection, onProgress, onStatus);
  }
  if (videoItems.length === 0 && ["threads", "xiaohongshu"].includes(platformId)) {
    const failures = collection.items
      .filter((item) => item.type === "unsupported")
      .map((item) => ({ index: item.index, type: item.type }));
    return { files: [], total: collection.items.length, failures };
  }

  const outputDir = fs.mkdtempSync(path.join(getTempDir(), `${platformId}-`));
  const files = [];
  const failures = [];
  const canonicalUrl = canonicalizeSupportedPostUrl(url);
  await verifySupportedRedirectChain(canonicalUrl);

  if (onStatus) onStatus(i18next.t("ui.downloading"));

  if (videoItems.length > 0) {
    const outputTemplate = path.join(outputDir, "%(id)s.%(ext)s");
    const args = [
      canonicalUrl,
      "-o",
      outputTemplate,
      "-f",
      "bestvideo+bestaudio/best",
      "--merge-output-format",
      "mp4",
      "--playlist-items",
      videoItems.map((item) => item.videoIndex || item.index).join(","),
      "--ignore-errors",
      "--ignore-no-formats-error",
      "--no-warnings",
      ...getProgressArgs(),
      ...getPlatformArgs(canonicalUrl),
    ];

    const ffmpeg = getFfmpegPath();
    if (ffmpeg && fs.existsSync(ffmpeg)) {
      args.push("--ffmpeg-location", path.dirname(ffmpeg));
    }

    try {
      await execYtDlp(
        args,
        createPlatformVideoProgressHandler(onProgress, videoItems, collection.items.length),
      );
    } catch (error) {
      // Keep files completed before a later item failed.
    }

    const downloadedNames = fs.readdirSync(outputDir);
    for (const item of videoItems) {
      const filename = findFinalDownloadedFile(downloadedNames, item.entryId);
      if (filename) {
        files.push({ path: path.join(outputDir, filename), metadata: item, filename });
      } else {
        failures.push({ index: item.index, type: item.type });
      }
    }
  }

  for (const item of collection.items.filter((entry) => entry.type === "unsupported")) {
    failures.push({ index: item.index, type: item.type });
  }

  files.sort((left, right) => left.metadata.index - right.metadata.index);
  if (files.length === 0) {
    try { fs.rmdirSync(outputDir); } catch (error) {}
  }
  if (files.length === 0 && imageItems.length === 0) {
    throw new Error(i18next.t("error.fileNotFound"));
  }

  return { files, total: collection.items.length, failures };
}

/**
 * 下载视频
 * @param {string} url - 视频 URL
 * @param {Function} onProgress - 进度回调
 * @param {Function} onStatus - 状态回调
 * @param {Object} preloadedInfo - 可选，预先获取的视频信息，避免重复请求
 * @returns {Promise<Object>} - 返回成功文件、总数和失败项
 */
async function downloadVideo(url, onProgress, onStatus, preloadedInfo = null) {
  let sourceUrl;
  try {
    sourceUrl = canonicalizeSupportedPostUrl(url);
  } catch (error) {
    throw invalidSourceUrlError();
  }
  let videoInfo;

  if (preloadedInfo) {
    // 使用预先获取的信息
    videoInfo = preloadedInfo;
  } else {
    // 需要获取信息
    if (onStatus) onStatus(i18next.t("download.fetchingInfo"));
    videoInfo = await getVideoInfo(sourceUrl);
    if (onStatus) onStatus(`${i18next.t("download.foundVideo")}: ${videoInfo.title}`);
  }

  if (videoInfo.type !== "collection") throw invalidSourceUrlError();
  return getPlatformId(sourceUrl) === "instagram"
    ? downloadInstagramCollection(sourceUrl, videoInfo, onProgress, onStatus)
    : downloadPlatformCollection(sourceUrl, videoInfo, onProgress, onStatus);
}

/**
 * 清理临时文件
 */
function cleanup(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      const parentDir = path.dirname(filePath);
      const tempDir = getTempDir();
      if (parentDir !== tempDir && parentDir.startsWith(`${tempDir}${path.sep}`)) {
        try { fs.rmdirSync(parentDir); } catch (error) {}
      }
    }
  } catch (error) {
    // Ignore cleanup errors
  }
}

module.exports = {
  retryMetadataRequest,
  downloadVideo,
  getVideoInfo,
  cleanup,
  buildInstagramCollectionInfo,
  buildPinterestCollectionInfo,
  getPinterestVideoFormats,
  buildTwitterCollectionInfo,
  canonicalizeInstagramPostUrl,
  selectInstagramImageUrl,
  parseYtDlpProgressLine,
  createCollectionProgressHandler,
  createThumbnailProgressOutputHandler,
  parseElectronProxyRules,
  parseMacSystemProxy,
  resolveYtDlpProxy,
  verifySupportedRedirectChain,
  refreshImageItems,
  downloadInstagramImageFallbacks,
  twitterSyndicationToken,
  findFinalDownloadedFile,
};
