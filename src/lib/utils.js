export function randomLetter(not) {
  const random = String.fromCharCode(
    (!Math.round(Math.random()) ? 65 : 97) + Math.floor(Math.random() * 26),
  );

  if (random !== not) {
    return random;
  } else {
    return randomLetter(not);
  }
}

export const hiddenClass = randomLetter();

export function isUrl(str = "") {
  const s = str.trim();
  if (!s || s.includes(" ")) return false;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(s)) return true;
  if (/^(localhost|\[[0-9a-f:]+\]|(?:\d{1,3}\.){3}\d{1,3})(:\d+)?(\/.*)?$/i.test(s)) {
    return true;
  }
  return /^(?=.{1,253}$)[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+(\/.*)?$/.test(s);
}

export function normalizeUrl(url = "") {
  const s = url.trim();
  if (!s) return "";
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(s)) return s;
  return isUrl(s) ? `https://${s}` : s;
}

export function getIconUrl(rawUrl) {
  if (!rawUrl) return "";
  try {
    const url = normalizeUrl(rawUrl);
    const parsedUrl = new URL(url);
    if (!["http:", "https:"].includes(parsedUrl.protocol)) return "";

    const iconUrl = new URL("https://www.google.com/s2/favicons");
    iconUrl.searchParams.set("domain_url", parsedUrl.origin);
    iconUrl.searchParams.set("sz", "64");
    return iconUrl.href;
  } catch {
    return "";
  }
}

export function clearSiteData() {
  const keysToPreserve = [
    "apps",
    "theme",
    "settings",
    "history",
    "playobsidian.com@theme",
    "playobsidian.com@libraryModeDismissed",
    "playobsidian.com@settings",
  ];

  const preservedData = {};
  keysToPreserve.forEach((key) => {
    const value = localStorage.getItem(key);
    if (value !== null) {
      preservedData[key] = value;
    }
  });

  localStorage.clear();

  Object.keys(preservedData).forEach((key) => {
    localStorage.setItem(key, preservedData[key]);
  });

  sessionStorage.clear();

  if (window.indexedDB && window.indexedDB.databases) {
    window.indexedDB
      .databases()
      .then((databases) => {
        databases.forEach((db) => {
          window.indexedDB.deleteDatabase(db.name);
        });
      })
      .catch((err) => console.error("Error clearing IndexedDB:", err));
  }

  document.cookie.split(";").forEach((cookie) => {
    const eqPos = cookie.indexOf("=");
    const name = eqPos > -1 ? cookie.substr(0, eqPos).trim() : cookie.trim();
    document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
    document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=${window.location.hostname}`;
  });
}
