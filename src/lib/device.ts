/** "instagram-ios", "facebook-android", "safari-ios", "chrome-android", "desktop"… from a user agent */
export function deviceOf(ua: string) {
  const os = /iPhone|iPad|iPod/i.test(ua) ? "ios" : /Android/i.test(ua) ? "android" : "desktop";
  const app = /Instagram/i.test(ua)
    ? "instagram"
    : /FBAN|FBAV|FB_IAB/i.test(ua)
      ? "facebook"
      : /TikTok|musical_ly|BytedanceWebview/i.test(ua)
        ? "tiktok"
        : /Snapchat/i.test(ua)
          ? "snapchat"
          : /CriOS|Chrome/i.test(ua) && !/Edg/i.test(ua)
            ? "chrome"
            : /Safari/i.test(ua)
              ? "safari"
              : /Firefox|FxiOS/i.test(ua)
                ? "firefox"
                : "other";
  return os === "desktop" ? `desktop-${app}` : `${app}-${os}`;
}
