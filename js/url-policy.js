const PLATFORM_DEFINITIONS = {
  instagram: {
    id: "instagram",
    sourceDomains: ["instagram.com"],
    mediaDomains: ["cdninstagram.com", "fbcdn.net"],
    metadataDomains: [],
    parsePath(pathname) {
      const match = pathname.match(/^\/p\/([A-Za-z0-9_-]+)\/?$/);
      return match ? { resourceId: match[1] } : null;
    },
    canonicalize({ resourceId }) {
      return `https://www.instagram.com/p/${resourceId}/`;
    },
  },
  twitter: {
    id: "twitter",
    sourceDomains: ["x.com", "twitter.com"],
    mediaDomains: ["pbs.twimg.com", "video.twimg.com"],
    metadataDomains: ["cdn.syndication.twimg.com"],
    parsePath(pathname) {
      const match = pathname.match(
        /^\/([A-Za-z0-9_]{1,15})\/status\/(\d+)(?:\/(?:photo|video)\/\d+)?\/?$/,
      );
      return match ? { username: match[1], resourceId: match[2] } : null;
    },
    canonicalize({ username, resourceId }) {
      return `https://x.com/${username}/status/${resourceId}`;
    },
  },
  pinterest: {
    id: "pinterest",
    sourceDomains: ["pinterest.com"],
    mediaDomains: ["pinimg.com"],
    metadataDomains: ["pinterest.com"],
    parsePath(pathname) {
      const match = pathname.match(/^\/pin\/(?:[^/]+--)?(\d+)\/?$/);
      return match ? { resourceId: match[1] } : null;
    },
    canonicalize({ resourceId }) {
      return `https://www.pinterest.com/pin/${resourceId}/`;
    },
  },
  threads: {
    id: "threads",
    sourceDomains: ["threads.com", "threads.net"],
    mediaDomains: ["cdninstagram.com", "fbcdn.net"],
    metadataDomains: [],
    parsePath(pathname) {
      const post = pathname.match(/^\/@([^/]+)\/post\/([A-Za-z0-9_-]+)\/?$/);
      if (post) return { username: post[1], resourceId: post[2], sourceType: "post" };
      const compact = pathname.match(/^\/t\/([A-Za-z0-9_-]+)\/?$/);
      if (compact) return { resourceId: compact[1], sourceType: "compact" };
      const share = pathname.match(/^\/share\/([A-Za-z0-9_-]+)\/?$/);
      return share ? { resourceId: share[1], sourceType: "share" } : null;
    },
    canonicalize({ username, resourceId, sourceType }) {
      if (sourceType === "post") return `https://www.threads.com/@${username}/post/${resourceId}`;
      if (sourceType === "compact") return `https://www.threads.com/t/${resourceId}`;
      return `https://www.threads.com/share/${resourceId}/`;
    },
  },
  xiaohongshu: {
    id: "xiaohongshu",
    sourceDomains: ["xiaohongshu.com"],
    mediaDomains: ["xhscdn.com", "xhscdn.net"],
    metadataDomains: [],
    parsePath(pathname, parsed) {
      const match = pathname.match(/^\/explore\/([a-f0-9]{24})\/?$/);
      if (!match) return null;
      const token = parsed.searchParams.get("xsec_token");
      const source = parsed.searchParams.get("xsec_source");
      if (token && !/^[A-Za-z0-9_-]{1,256}$/.test(token)) return null;
      if (source && !/^[A-Za-z0-9_-]{1,64}$/.test(source)) return null;
      return { resourceId: match[1], token, source };
    },
    canonicalize({ resourceId, token, source }) {
      const url = new URL(`https://www.xiaohongshu.com/explore/${resourceId}`);
      if (token) url.searchParams.set("xsec_token", token);
      if (source) url.searchParams.set("xsec_source", source);
      return url.toString();
    },
  },
};

function matchesDomain(hostname, domains) {
  const host = String(hostname || "").toLowerCase();
  return domains.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

function parseHttpsUrl(value) {
  const parsed = new URL(String(value || "").trim());
  if (
    parsed.protocol !== "https:"
    || parsed.username
    || parsed.password
    || parsed.port
  ) {
    throw new TypeError("Unsupported URL");
  }
  return parsed;
}

function parseSupportedPostUrl(value) {
  const parsed = parseHttpsUrl(value);

  for (const platform of Object.values(PLATFORM_DEFINITIONS)) {
    if (!matchesDomain(parsed.hostname, platform.sourceDomains)) continue;
    const fields = platform.parsePath(parsed.pathname, parsed);
    if (fields) return { parsed, platform, ...fields };
  }

  throw new TypeError("Unsupported public post URL");
}

function isSupportedPostUrl(value) {
  try {
    parseSupportedPostUrl(value);
    return true;
  } catch (error) {
    return false;
  }
}

function canonicalizeSupportedPostUrl(value) {
  const parsedPost = parseSupportedPostUrl(value);
  return parsedPost.platform.canonicalize(parsedPost);
}

function canonicalizeStoredPostUrl(value) {
  const parsedPost = parseSupportedPostUrl(value);
  if (parsedPost.platform.id === "xiaohongshu") {
    return `https://www.xiaohongshu.com/explore/${parsedPost.resourceId}`;
  }
  return parsedPost.platform.canonicalize(parsedPost);
}

function getPlatformId(value) {
  return parseSupportedPostUrl(value).platform.id;
}

function resolveSupportedRedirect(currentUrl, location) {
  const current = parseSupportedPostUrl(currentUrl);
  const targetUrl = new URL(location, currentUrl);
  const target = parseSupportedPostUrl(targetUrl.toString());
  if (target.platform.id !== current.platform.id) {
    throw new TypeError("Cross-platform redirects are not allowed");
  }
  targetUrl.hash = "";
  return targetUrl.toString();
}

function resolvePlatform(value) {
  if (PLATFORM_DEFINITIONS[value]) return PLATFORM_DEFINITIONS[value];
  return parseSupportedPostUrl(value).platform;
}

function isAllowedPlatformUrl(value, platformValue, domainKey) {
  try {
    const parsed = parseHttpsUrl(value);
    const platform = resolvePlatform(platformValue);
    return matchesDomain(parsed.hostname, platform[domainKey] || []);
  } catch (error) {
    return false;
  }
}

function isAllowedMediaUrl(value, platformValue) {
  return isAllowedPlatformUrl(value, platformValue, "mediaDomains");
}

function isAllowedMetadataUrl(value, platformValue) {
  const platform = resolvePlatform(platformValue);
  return isAllowedPlatformUrl(value, platform.id, "metadataDomains")
    || isAllowedPlatformUrl(value, platform.id, "sourceDomains");
}

function requireInstagram(value) {
  const parsed = parseSupportedPostUrl(value);
  if (parsed.platform.id !== "instagram") throw new TypeError("Unsupported Instagram post URL");
  return parsed;
}

function isInstagramPostUrl(value) {
  try {
    requireInstagram(value);
    return true;
  } catch (error) {
    return false;
  }
}

function canonicalizeInstagramPostUrl(value) {
  const parsed = requireInstagram(value);
  return parsed.platform.canonicalize(parsed);
}

function resolveInstagramRedirect(currentUrl, location) {
  requireInstagram(currentUrl);
  const resolved = resolveSupportedRedirect(currentUrl, location);
  requireInstagram(resolved);
  return resolved;
}

function isAllowedInstagramMediaUrl(value) {
  return isAllowedMediaUrl(value, "instagram");
}

module.exports = {
  PLATFORM_DEFINITIONS,
  canonicalizeInstagramPostUrl,
  canonicalizeStoredPostUrl,
  canonicalizeSupportedPostUrl,
  getPlatformId,
  isAllowedInstagramMediaUrl,
  isAllowedMediaUrl,
  isAllowedMetadataUrl,
  isInstagramPostUrl,
  isSupportedPostUrl,
  matchesDomain,
  parseSupportedPostUrl,
  resolveInstagramRedirect,
  resolveSupportedRedirect,
};
