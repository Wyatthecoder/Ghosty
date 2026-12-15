import {
  createHash,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";
import { constantTimeEqual, normalizeIp } from "./admin-utils.js";

const ADMIN_API_PATH = "/__admin/api/bans";
const ACTIVITY_API_PATH = "/__admin/api/activity";
const VISITOR_API_PATH = "/__admin/api/visitor";
const ADMIN_PASSWORD_RESET_REQUEST_PATH = "/__admin/api/password-reset/request";
const ADMIN_PASSWORD_RESET_COMPLETE_PATH = "/__admin/api/password-reset/complete";
const PROFILE_API_PREFIX = "/__profile/api/";
const ACTIVE_WINDOW_MS = 2 * 60 * 1000;
const ACTIVITY_WRITE_INTERVAL_MS = 60 * 1000;
const ACTIVITY_EVENT_LIMIT_PER_MINUTE = 60;
const ADMIN_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const ADMIN_LOCKOUT_MS = 15 * 60 * 1000;
const ADMIN_MAX_ATTEMPTS = 5;
const ADMIN_RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
const ADMIN_RESET_RATE_WINDOW_MS = 60 * 60 * 1000;
const ADMIN_RESET_MAX_ATTEMPTS = 3;
const ADMIN_PASSWORD_MIN_LENGTH = 16;
const ADMIN_PASSWORD_MAX_LENGTH = 128;
const PROFILE_LOCKOUT_MS = 15 * 60 * 1000;
const MAX_BODY_BYTES = 4096;
const MAX_NAME_LENGTH = 48;
const MAX_ACTIVITY_TARGET_LENGTH = 2000;
const PROFILE_COOKIE = "ghosty_session";
const PROFILE_SESSION_MS = 400 * 24 * 60 * 60 * 1000;
const PROFILE_PASSWORD_MIN_LENGTH = 1;
const PROFILE_PASSWORD_MAX_LENGTH = 128;
const PROFILE_USERNAME_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,23}$/;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function sendJson(response, status, body, headers = {}) {
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    ...headers,
  });
  response.end(JSON.stringify(body));
}

function sendNoContent(response) {
  response.writeHead(204, { "Cache-Control": "no-store" });
  response.end();
}

function getClientIp(request, trustProxyHops) {
  const socketIp = normalizeIp(request.socket?.remoteAddress);
  if (!trustProxyHops) return socketIp;

  const forwardedFor = request.headers["x-forwarded-for"];
  const chain = (Array.isArray(forwardedFor) ? forwardedFor.join(",") : forwardedFor || "")
    .split(",")
    .map((ip) => ip.trim())
    .filter(Boolean);
  const clientIndex = chain.length - trustProxyHops;
  return clientIndex >= 0 ? normalizeIp(chain[clientIndex]) || socketIp : socketIp;
}

function parseTrustProxyHops(value) {
  const hops = Number(value);
  return Number.isSafeInteger(hops) && hops > 0 ? hops : 0;
}

function parseAdminProfileUsernames(value) {
  const usernames = Array.isArray(value) ? value : String(value || "").split(",");
  return new Set(
    usernames
      .map((username) => String(username).trim().toLowerCase())
      .filter((username) => PROFILE_USERNAME_PATTERN.test(username)),
  );
}

function derivePasswordHash(password, salt) {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 1 << 14, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (error, derivedKey) => {
        if (error) reject(error);
        else resolve(derivedKey);
      },
    );
  });
}

function isStoredAdminPassword(value) {
  return (
    isRecord(value) &&
    typeof value.salt === "string" &&
    /^[a-f\d]{32}$/i.test(value.salt) &&
    typeof value.passwordHash === "string" &&
    /^[a-f\d]{128}$/i.test(value.passwordHash)
  );
}

function isStoredPasswordReset(value) {
  return (
    isRecord(value) &&
    typeof value.tokenHash === "string" &&
    /^[a-f\d]{64}$/i.test(value.tokenHash) &&
    Number.isSafeInteger(value.expiresAt)
  );
}

function getPasswordResetConfig() {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_PASSWORD;
  const oauthClientId = process.env.SMTP_OAUTH_CLIENT_ID?.trim();
  const oauthClientSecret = process.env.SMTP_OAUTH_CLIENT_SECRET;
  const oauthRefreshToken = process.env.SMTP_OAUTH_REFRESH_TOKEN;
  const oauthAccessUrl =
    process.env.SMTP_OAUTH_ACCESS_URL?.trim() ||
    "https://login.microsoftonline.com/consumers/oauth2/v2.0/token";
  const from = process.env.SMTP_FROM?.trim() || user?.trim();
  const recipient = process.env.ADMIN_RESET_EMAIL?.trim();
  const baseUrl = process.env.ADMIN_RESET_BASE_URL?.trim();
  const secureValue = process.env.SMTP_SECURE?.trim().toLowerCase();

  if (
    !host ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !user ||
    !(
      password ||
      (oauthClientId && oauthClientSecret && oauthRefreshToken)
    ) ||
    !from ||
    !recipient ||
    !baseUrl ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient) ||
    (secureValue && !["true", "false"].includes(secureValue))
  ) {
    return null;
  }

  let parsedBaseUrl;
  try {
    parsedBaseUrl = new URL(baseUrl);
  } catch {
    return null;
  }
  const isLocalHost = ["localhost", "127.0.0.1", "[::1]"].includes(
    parsedBaseUrl.hostname,
  );
  if (
    (parsedBaseUrl.protocol !== "https:" &&
      !(parsedBaseUrl.protocol === "http:" && isLocalHost)) ||
    parsedBaseUrl.pathname !== "/" ||
    parsedBaseUrl.search ||
    parsedBaseUrl.hash
  ) {
    return null;
  }

  return {
    host,
    port,
    secure: secureValue ? secureValue === "true" : port === 465,
    user,
    password,
    oauth: oauthClientId && oauthClientSecret && oauthRefreshToken
      ? {
          clientId: oauthClientId,
          clientSecret: oauthClientSecret,
          refreshToken: oauthRefreshToken,
          accessUrl: oauthAccessUrl,
        }
      : null,
    from,
    recipient,
    baseUrl: parsedBaseUrl.origin,
  };
}

async function sendAdminPasswordResetEmail(config, link) {
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.oauth
      ? {
          type: "OAuth2",
          user: config.user,
          ...config.oauth,
          customParams: {
            scope: "https://outlook.office.com/SMTP.Send offline_access",
          },
        }
      : { user: config.user, pass: config.password },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  try {
    await transporter.sendMail({
      from: config.from,
      to: config.recipient,
      subject: "Ghosty Proxy admin password reset",
      text: `Use this link within 15 minutes to reset the Ghosty Proxy admin password:\n\n${link}\n\nIf you did not request this, you can ignore this email.`,
      html: `<p>Use this link within 15 minutes to reset the Ghosty Proxy admin password:</p><p><a href="${link}">Reset admin password</a></p><p>If you did not request this, you can ignore this email.</p>`,
    });
  } finally {
    transporter.close();
  }
}

function getCookie(request, name) {
  const cookieHeader = request.headers.cookie || "";
  const cookies = Array.isArray(cookieHeader)
    ? cookieHeader.join(";")
    : cookieHeader;
  for (const part of cookies.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0 || part.slice(0, separator).trim() !== name) continue;
    return part.slice(separator + 1).trim();
  }
  return "";
}

function isSameOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host.toLowerCase() ===
      String(request.headers.host || "").toLowerCase();
  } catch {
    return false;
  }
}

function isRateLimited(attempts, key, response) {
  const previous = attempts.get(key);
  if (previous?.blockedUntil > Date.now()) {
    sendJson(
      response,
      429,
      { error: "Too many attempts. Try again later." },
      {
        "Retry-After": String(
          Math.ceil((previous.blockedUntil - Date.now()) / 1000),
        ),
      },
    );
    return true;
  }
  return false;
}

function recordRateLimitFailure(
  attempts,
  key,
  maxAttempts,
  windowMs,
  lockoutMs,
) {
  const now = Date.now();
  const previous = attempts.get(key);
  const inWindow = previous && now - previous.windowStartedAt < windowMs;
  const attempt = {
    count: inWindow ? previous.count + 1 : 1,
    windowStartedAt: inWindow ? previous.windowStartedAt : now,
    blockedUntil: undefined,
  };
  if (attempt.count >= maxAttempts) {
    attempt.blockedUntil = now + lockoutMs;
  }
  attempts.set(key, attempt);
  return attempt;
}

function updateVisitorProfiles(profiles, profileUser, now) {
  const knownProfiles = Array.isArray(profiles)
    ? profiles.filter(
        (profile) =>
          isRecord(profile) &&
          typeof profile.username === "string" &&
          typeof profile.displayName === "string",
      )
    : [];
  if (!profileUser) return knownProfiles;

  const existingIndex = knownProfiles.findIndex(
    (profile) =>
      profile.username.toLowerCase() === profileUser.username.toLowerCase(),
  );
  if (existingIndex < 0) {
    return [
      ...knownProfiles,
      {
        ...profileUser,
        firstSeen: now,
        lastSeen: now,
      },
    ];
  }

  return knownProfiles.map((profile, index) =>
    index === existingIndex
      ? { ...profile, ...profileUser, lastSeen: now }
      : profile,
  );
}

export function createAdminApi({
  password,
  dataFilePath,
  trustProxyHops,
  adminProfileUsernames,
  sendResetEmail = sendAdminPasswordResetEmail,
} = {}) {
  const storePath = path.resolve(
    dataFilePath ||
      process.env.ADMIN_DATA_FILE ||
      path.join(process.cwd(), "data", "admin-data.json"),
  );
  const trustedHops = parseTrustProxyHops(
    trustProxyHops ?? process.env.ADMIN_TRUST_PROXY_HOPS,
  );
  const profileAdmins = parseAdminProfileUsernames(
    adminProfileUsernames ?? process.env.ADMIN_PROFILE_USERNAMES,
  );
  const failedAttempts = new Map();
  const passwordResetRequestAttempts = new Map();
  const passwordResetCompleteAttempts = new Map();
  const profileLoginAttempts = new Map();
  const profileSignupAttempts = new Map();
  const registeringUsernames = new Set();
  const recentActivityWrites = new Map();
  const activityEventAttempts = new Map();
  let store;
  let storePromise;
  let writeQueue = Promise.resolve();

  async function getStore() {
    if (store) return store;
    storePromise ??= (async () => {
      try {
        const content = await readFile(storePath, "utf8");
        const parsed = JSON.parse(content);
        if (
          parsed?.version !== 1 ||
          !isRecord(parsed.visitors) ||
          !isRecord(parsed.bans)
        ) {
          throw new Error("The admin data file has an invalid format.");
        }
        if (
          (parsed.adminPassword != null &&
            !isStoredAdminPassword(parsed.adminPassword)) ||
          (parsed.adminReset != null &&
            !isStoredPasswordReset(parsed.adminReset)) ||
          (parsed.adminResetLastRequestAt != null &&
            (!Number.isSafeInteger(parsed.adminResetLastRequestAt) ||
              parsed.adminResetLastRequestAt < 0))
        ) {
          throw new Error("The admin credential data has an invalid format.");
        }
        store = {
          version: 1,
          visitors: parsed.visitors,
          bans: parsed.bans,
          accounts: isRecord(parsed.accounts) ? parsed.accounts : {},
          sessions: isRecord(parsed.sessions) ? parsed.sessions : {},
          adminPassword: parsed.adminPassword || null,
          adminReset: parsed.adminReset || null,
          adminResetLastRequestAt: parsed.adminResetLastRequestAt || 0,
        };
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
        store = {
          version: 1,
          visitors: {},
          bans: {},
          accounts: {},
          sessions: {},
          adminPassword: null,
          adminReset: null,
          adminResetLastRequestAt: 0,
        };
      }
      return store;
    })();
    return storePromise;
  }

  function persistStore() {
    const snapshot = JSON.stringify(store);
    const temporaryPath = `${storePath}.${process.pid}.tmp`;
    const write = writeQueue.then(async () => {
      await mkdir(path.dirname(storePath), { recursive: true, mode: 0o700 });
      await writeFile(temporaryPath, snapshot, { mode: 0o600 });
      await rename(temporaryPath, storePath);
    });
    writeQueue = write.catch((error) => {
      console.error("Could not save admin visitor data", error);
    });
    return write;
  }

  async function authorize(request, response, clientIp, currentStore) {
    const profileUser = await getProfileUser(request, response, currentStore);
    if (profileUser && profileAdmins.has(profileUser.username.toLowerCase())) {
      failedAttempts.delete(clientIp || "unknown");
      return true;
    }

    const storedPassword = currentStore.adminPassword;
    if (
      !storedPassword &&
      (typeof password !== "string" || !password)
    ) {
      sendJson(response, 503, {
        error: "Set ADMIN_PASSWORD in the server environment to use the admin panel.",
      });
      return false;
    }

    const key = clientIp || "unknown";
    const now = Date.now();
    const previous = failedAttempts.get(key);
    if (previous?.blockedUntil > now) {
      sendJson(
        response,
        429,
        { error: "Too many incorrect passwords. Please try again later." },
        {
          "Retry-After": String(
            Math.ceil((previous.blockedUntil - now) / 1000),
          ),
        },
      );
      return false;
    }

    const authorization = request.headers.authorization || "";
    const providedPassword = authorization.startsWith("Bearer ")
      ? authorization.slice(7)
      : "";
    let passwordMatches;
    if (storedPassword) {
      const salt = Buffer.from(storedPassword.salt, "hex");
      const expectedHash = Buffer.from(storedPassword.passwordHash, "hex");
      const suppliedHash = await derivePasswordHash(providedPassword, salt);
      passwordMatches =
        expectedHash.length === suppliedHash.length &&
        timingSafeEqual(expectedHash, suppliedHash);
    } else {
      passwordMatches = constantTimeEqual(providedPassword, password);
    }

    if (passwordMatches) {
      failedAttempts.delete(key);
      return true;
    }

    const inWindow =
      previous && now - previous.windowStartedAt < ADMIN_ATTEMPT_WINDOW_MS;
    const attempt = {
      count: inWindow ? previous.count + 1 : 1,
      windowStartedAt: inWindow ? previous.windowStartedAt : now,
      blockedUntil: undefined,
    };
    if (attempt.count >= ADMIN_MAX_ATTEMPTS) {
      attempt.blockedUntil = now + ADMIN_LOCKOUT_MS;
    }
    failedAttempts.set(key, attempt);

    if (attempt.blockedUntil) {
      sendJson(
        response,
        429,
        { error: "Too many incorrect passwords. Please try again later." },
        { "Retry-After": String(ADMIN_LOCKOUT_MS / 1000) },
      );
    } else {
      sendJson(response, 401, { error: "Incorrect admin password." });
    }
    return false;
  }

  async function readRequestBody(request, response) {
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        sendJson(response, 413, { error: "Request body is too large." });
        return null;
      }
      chunks.push(chunk);
    }
    try {
      return JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      sendJson(response, 400, { error: "Request body must be valid JSON." });
      return null;
    }
  }

  function sanitizeActivityTarget(type, target) {
    const cleanTarget = target
      .trim()
      .replace(/[\u0000-\u001f\u007f]/g, "");
    if (cleanTarget.length > MAX_ACTIVITY_TARGET_LENGTH) return null;
    if (type !== "navigation") return cleanTarget;

    try {
      const url = new URL(cleanTarget);
      url.username = "";
      url.password = "";
      url.hash = "";
      for (const key of [...url.searchParams.keys()]) {
        if (/(token|pass(word)?|secret|auth|api.?key|session|code)/i.test(key)) {
          url.searchParams.delete(key);
        }
      }
      return url.toString();
    } catch {
      return cleanTarget;
    }
  }

  async function handleActivity(request, response, clientIp, currentStore) {
    if (!clientIp) {
      sendJson(response, 400, { error: "Could not identify visitor IP." });
      return;
    }

    const now = Date.now();
    const profileUser = await getProfileUser(request, currentStore);
    const hasBody =
      Number(request.headers["content-length"] || 0) > 0 ||
      Boolean(request.headers["transfer-encoding"]);
    let activity;
    if (hasBody) {
      activity = await readRequestBody(request, response);
      if (!activity) return;
      if (
        !isRecord(activity) ||
        !["search", "navigation"].includes(activity.type) ||
        typeof activity.target !== "string"
      ) {
        sendJson(response, 400, { error: "Invalid activity event." });
        return;
      }
      const target = sanitizeActivityTarget(activity.type, activity.target);
      if (!target) {
        sendJson(response, 400, {
          error: `Activity targets must be ${MAX_ACTIVITY_TARGET_LENGTH} characters or fewer.`,
        });
        return;
      }
      const previousAttempt = activityEventAttempts.get(clientIp);
      const inWindow =
        previousAttempt &&
        now - previousAttempt.windowStartedAt < 60 * 1000;
      const eventAttempt = {
        count: inWindow ? previousAttempt.count + 1 : 1,
        windowStartedAt: inWindow ? previousAttempt.windowStartedAt : now,
      };
      activityEventAttempts.set(clientIp, eventAttempt);
      if (eventAttempt.count > ACTIVITY_EVENT_LIMIT_PER_MINUTE) {
        sendJson(response, 429, {
          error: "Too many activity events. Try again shortly.",
        });
        return;
      }

      const visitor = currentStore.visitors[clientIp];
      const profiles = updateVisitorProfiles(
        visitor?.profiles,
        profileUser,
        now,
      );
      currentStore.visitors[clientIp] = {
        firstSeen: visitor?.firstSeen ?? now,
        lastSeen: now,
        ...(visitor?.name ? { name: visitor.name } : {}),
        ...(profiles.length ? { profiles } : {}),
        events: [
          ...(Array.isArray(visitor?.events) ? visitor.events : []),
          {
            type: activity.type,
            target,
            createdAt: now,
            ...(profileUser ? { user: profileUser } : {}),
          },
        ],
      };
      await persistStore();
      sendNoContent(response);
      return;
    }

    const lastWrite = recentActivityWrites.get(clientIp);
    if (
      lastWrite &&
      now - lastWrite < ACTIVITY_WRITE_INTERVAL_MS &&
      !profileUser
    ) {
      sendNoContent(response);
      return;
    }

    const visitor = currentStore.visitors[clientIp];
    const profiles = updateVisitorProfiles(
      visitor?.profiles,
      profileUser,
      now,
    );
    currentStore.visitors[clientIp] = {
      firstSeen: visitor?.firstSeen ?? now,
      lastSeen: now,
      ...(visitor?.name ? { name: visitor.name } : {}),
      ...(profiles.length ? { profiles } : {}),
      ...(Array.isArray(visitor?.events) ? { events: visitor.events } : {}),
    };
    await persistStore();
    recentActivityWrites.set(clientIp, now);
    sendNoContent(response);
  }

  async function handleVisitorApi(request, response, clientIp, currentStore) {
    if (!(await authorize(request, response, clientIp, currentStore))) return;
    if (request.method !== "GET") {
      sendJson(
        response,
        405,
        { error: "Method not allowed." },
        { Allow: "GET" },
      );
      return;
    }

    const address = normalizeIp(
      new URL(request.url || "/", "http://localhost").searchParams.get("ip"),
    );
    if (!address) {
      sendJson(response, 400, { error: "Enter a valid IPv4 or IPv6 address." });
      return;
    }
    const visitor = currentStore.visitors[address];
    if (!visitor) {
      sendJson(response, 404, { error: "That IP is not in visitor history yet." });
      return;
    }
    const events = Array.isArray(visitor.events) ? visitor.events : [];
    sendJson(response, 200, {
      visitor: {
        ip: address,
        name: visitor.name || "",
        profiles: Array.isArray(visitor.profiles) ? visitor.profiles : [],
        firstSeen: visitor.firstSeen,
        lastSeen: visitor.lastSeen,
        active: Date.now() - visitor.lastSeen <= ACTIVE_WINDOW_MS,
        events: events
          .map((event, index) => ({ event, index }))
          .sort(
            (left, right) =>
              right.event.createdAt - left.event.createdAt ||
              right.index - left.index,
          )
          .map(({ event }) => event),
      },
    });
  }

  function createProfileCookie(request, token, maxAge) {
    const secure = request.socket?.encrypted ||
      (trustedHops > 0 &&
        String(request.headers["x-forwarded-proto"] || "")
          .split(",")
          .at(-trustedHops)
          ?.trim()
          .toLowerCase() === "https");
    return `${PROFILE_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
  }

  async function getProfileUser(request, response, currentStore) {
    const token = getCookie(request, PROFILE_COOKIE);
    if (!token) return null;

    const sessionKey = createHash("sha256").update(token).digest("hex");
    const session = currentStore.sessions[sessionKey];
    if (!session) return null;
    if (
      session.expiresAt <= Date.now() ||
      !currentStore.accounts[session.username]
    ) {
      delete currentStore.sessions[sessionKey];
      await persistStore();
      return null;
    }
    if (session.expiresAt < Date.now() + PROFILE_SESSION_MS / 2) {
      session.expiresAt = Date.now() + PROFILE_SESSION_MS;
      await persistStore();
    }
    response.setHeader(
      "Set-Cookie",
      createProfileCookie(request, token, PROFILE_SESSION_MS / 1000),
    );
    const account = currentStore.accounts[session.username];
    return {
      username: account.username,
      displayName: account.displayName,
    };
  }

  async function createProfileSession(
    request,
    response,
    currentStore,
    account,
    status,
  ) {
    const token = randomBytes(32).toString("base64url");
    const sessionKey = createHash("sha256").update(token).digest("hex");
    const expiresAt = Date.now() + PROFILE_SESSION_MS;
    for (const [key, session] of Object.entries(currentStore.sessions)) {
      if (session.expiresAt <= Date.now()) delete currentStore.sessions[key];
    }
    currentStore.sessions[sessionKey] = {
      username: account.username.toLowerCase(),
      expiresAt,
    };
    await persistStore();
    response.setHeader(
      "Set-Cookie",
      createProfileCookie(request, token, PROFILE_SESSION_MS / 1000),
    );
    sendJson(
      response,
      status,
      {
        user: {
          username: account.username,
          displayName: account.displayName,
          isAdmin: profileAdmins.has(account.username.toLowerCase()),
        },
      },
    );
  }

  async function handleProfileApi(
    request,
    response,
    pathname,
    clientIp,
    currentStore,
  ) {
    const route = pathname.slice(PROFILE_API_PREFIX.length);
    if (route === "me") {
      if (request.method !== "GET") {
        sendJson(
          response,
          405,
          { error: "Method not allowed." },
          { Allow: "GET" },
        );
        return;
      }
      const user = await getProfileUser(request, response, currentStore);
      sendJson(
        response,
        200,
        {
          user: user
            ? {
                ...user,
                isAdmin: profileAdmins.has(user.username.toLowerCase()),
              }
            : null,
        },
      );
      return;
    }

    if (!["register", "login", "logout"].includes(route)) {
      sendJson(response, 404, { error: "Profile endpoint not found." });
      return;
    }
    if (request.method !== "POST") {
      sendJson(
        response,
        405,
        { error: "Method not allowed." },
        { Allow: "POST" },
      );
      return;
    }
    if (!isSameOrigin(request)) {
      sendJson(response, 403, { error: "Cross-origin request rejected." });
      return;
    }

    if (route === "logout") {
      const token = getCookie(request, PROFILE_COOKIE);
      if (token) {
        const sessionKey = createHash("sha256").update(token).digest("hex");
        delete currentStore.sessions[sessionKey];
        await persistStore();
      }
      response.setHeader("Set-Cookie", createProfileCookie(request, "", 0));
      sendJson(response, 200, { user: null });
      return;
    }

    const attemptKey = clientIp || "unknown";
    const attempts =
      route === "register" ? profileSignupAttempts : profileLoginAttempts;
    if (isRateLimited(attempts, attemptKey, response)) return;
    if (route === "register") {
      const registration = recordRateLimitFailure(
        attempts,
        attemptKey,
        5,
        60 * 60 * 1000,
        PROFILE_LOCKOUT_MS,
      );
      if (registration.blockedUntil) {
        sendJson(
          response,
          429,
          { error: "Too many accounts created from this address. Try again later." },
          { "Retry-After": String(PROFILE_LOCKOUT_MS / 1000) },
        );
        return;
      }
    }

    const body = await readRequestBody(request, response);
    if (!body) return;
    if (!isRecord(body)) {
      sendJson(response, 400, { error: "Invalid request body." });
      return;
    }

    const username =
      typeof body.username === "string" ? body.username.trim() : "";
    const usernameKey = username.toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    if (!PROFILE_USERNAME_PATTERN.test(username)) {
      sendJson(response, 400, {
        error: "Usernames must be 1–24 letters, numbers, dots, dashes, or underscores.",
      });
      return;
    }
    if (
      password.length < PROFILE_PASSWORD_MIN_LENGTH ||
      password.length > PROFILE_PASSWORD_MAX_LENGTH
    ) {
      sendJson(response, 400, {
        error: `Passwords must be ${PROFILE_PASSWORD_MIN_LENGTH}–${PROFILE_PASSWORD_MAX_LENGTH} characters.`,
      });
      return;
    }

    if (route === "register") {
      const displayName =
        typeof body.displayName === "string" ? body.displayName.trim() : "";
      if (
        !displayName ||
        displayName.length > MAX_NAME_LENGTH ||
        /[\u0000-\u001f\u007f]/.test(displayName)
      ) {
        sendJson(response, 400, {
          error: `Display names must be 1–${MAX_NAME_LENGTH} characters.`,
        });
        return;
      }
      if (
        currentStore.accounts[usernameKey] ||
        registeringUsernames.has(usernameKey)
      ) {
        sendJson(response, 409, { error: "That username is already taken." });
        return;
      }
      if (profileAdmins.has(usernameKey)) {
        sendJson(response, 403, {
          error: "This username is reserved for an admin account that must already exist.",
        });
        return;
      }

      registeringUsernames.add(usernameKey);
      try {
        const salt = randomBytes(16);
        const passwordHash = await derivePasswordHash(password, salt);
        if (currentStore.accounts[usernameKey]) {
          sendJson(response, 409, { error: "That username is already taken." });
          return;
        }
        const account = {
          username,
          displayName,
          salt: salt.toString("hex"),
          passwordHash: passwordHash.toString("hex"),
          createdAt: Date.now(),
        };
        currentStore.accounts[usernameKey] = account;
        try {
          await createProfileSession(
            request,
            response,
            currentStore,
            account,
            201,
          );
        } catch (error) {
          delete currentStore.accounts[usernameKey];
          throw error;
        }
      } finally {
        registeringUsernames.delete(usernameKey);
      }
      return;
    }

    const account = currentStore.accounts[usernameKey];
    const salt = account ? Buffer.from(account.salt, "hex") : randomBytes(16);
    const providedHash = await derivePasswordHash(password, salt);
    const expectedHash = account
      ? Buffer.from(account.passwordHash, "hex")
      : Buffer.alloc(0);
    if (
      !account ||
      expectedHash.length !== providedHash.length ||
      !timingSafeEqual(expectedHash, providedHash)
    ) {
      const attempt = recordRateLimitFailure(
        profileLoginAttempts,
        attemptKey,
        5,
        ADMIN_ATTEMPT_WINDOW_MS,
        PROFILE_LOCKOUT_MS,
      );
      sendJson(
        response,
        attempt.blockedUntil ? 429 : 401,
        { error: "Incorrect username or password." },
        attempt.blockedUntil
          ? { "Retry-After": String(PROFILE_LOCKOUT_MS / 1000) }
          : {},
      );
      return;
    }

    profileLoginAttempts.delete(attemptKey);
    await createProfileSession(request, response, currentStore, account, 200);
  }

  async function handleAdminApi(request, response, clientIp, currentStore) {
    if (!(await authorize(request, response, clientIp, currentStore))) return;

    if (request.method === "GET") {
      const bans = Object.entries(currentStore.bans)
        .map(([ip, createdAt]) => ({
          ip,
          createdAt,
          name: currentStore.visitors[ip]?.name || "",
          profiles: Array.isArray(currentStore.visitors[ip]?.profiles)
            ? currentStore.visitors[ip].profiles
            : [],
        }))
        .sort((left, right) => right.createdAt - left.createdAt);
      const now = Date.now();
      const visitors = Object.entries(currentStore.visitors)
        .map(([ip, visitor]) => ({
          ip,
          name: visitor.name || "",
          profiles: Array.isArray(visitor.profiles) ? visitor.profiles : [],
          firstSeen: visitor.firstSeen,
          lastSeen: visitor.lastSeen,
          eventCount: Array.isArray(visitor.events) ? visitor.events.length : 0,
          active: now - visitor.lastSeen <= ACTIVE_WINDOW_MS,
          banned: Object.hasOwn(currentStore.bans, ip),
        }))
        .sort((left, right) => right.lastSeen - left.lastSeen);
const users = Object.entries(currentStore.accounts)
  .map(([username, account]) => ({
    username: account.username,
    displayName: account.displayName,
    createdAt: account.createdAt,
    isAdmin: profileAdmins.has(username.toLowerCase()),
  }))
  .sort((a, b) => a.username.localeCompare(b.username));

sendJson(response, 200, {
  bans,
  visitors,
  users,
  currentIp: clientIp || "",
});      return;
    }

    if (request.method !== "POST") {
      sendJson(
        response,
        405,
        { error: "Method not allowed." },
        { Allow: "GET, POST" },
      );
      return;
    }

    const body = await readRequestBody(request, response);
    if (!body) return;
    if (!isRecord(body)) {
      sendJson(response, 400, { error: "Invalid request body." });
      return;
    }

    const ip = normalizeIp(body.ip);
    if (!ip) {
      sendJson(response, 400, {
        error: "Enter a valid IPv4 or IPv6 address.",
      });
      return;
    }

    if (body.action === "ban") {
      if (ip === clientIp) {
        sendJson(response, 400, {
          error: "You cannot block the IP address you are using now.",
        });
        return;
      }
      currentStore.bans[ip] = Date.now();
      await persistStore();
      sendJson(response, 201, { ok: true, ip, action: "ban" });
      return;
    }

    if (body.action === "unban") {
      delete currentStore.bans[ip];
      await persistStore();
      sendJson(response, 200, { ok: true, ip, action: "unban" });
      return;
    }

    if (body.action === "name") {
      if (typeof body.name !== "string") {
        sendJson(response, 400, { error: "Enter a name for this IP." });
        return;
      }
      const name = body.name.trim();
      if (
        name.length > MAX_NAME_LENGTH ||
        /[\u0000-\u001f\u007f]/.test(name)
      ) {
        sendJson(response, 400, {
          error: `Names must be ${MAX_NAME_LENGTH} characters or fewer.`,
        });
        return;
      }
      const visitor = currentStore.visitors[ip];
      if (!visitor) {
        sendJson(response, 404, {
          error: "That IP is not in visitor history yet.",
        });
        return;
      }
      if (name) visitor.name = name;
      else delete visitor.name;
      await persistStore();
      sendJson(response, 200, { ok: true, ip, name });
      return;
    }

    sendJson(response, 400, {
      error: "Action must be ban, unban, or name.",
    });
  }

  async function handlePasswordResetRequest(
    request,
    response,
    clientIp,
    currentStore,
  ) {
    if (request.method !== "POST") {
      sendJson(
        response,
        405,
        { error: "Method not allowed." },
        { Allow: "POST" },
      );
      return;
    }
    if (!isSameOrigin(request)) {
      sendJson(response, 403, { error: "Cross-origin request rejected." });
      return;
    }

    const config = getPasswordResetConfig();
    if (!config) {
      sendJson(response, 503, {
        error: "Password reset email is not configured on this server.",
      });
      return;
    }

    const now = Date.now();
    const cooldownRemaining =
      60_000 - (now - currentStore.adminResetLastRequestAt);
    if (cooldownRemaining > 0) {
      sendJson(
        response,
        429,
        { error: "Wait before requesting another password reset email." },
        { "Retry-After": String(Math.ceil(cooldownRemaining / 1000)) },
      );
      return;
    }

    const attemptKey = clientIp || "unknown";
    if (isRateLimited(passwordResetRequestAttempts, attemptKey, response)) {
      return;
    }
    recordRateLimitFailure(
      passwordResetRequestAttempts,
      attemptKey,
      ADMIN_RESET_MAX_ATTEMPTS,
      ADMIN_RESET_RATE_WINDOW_MS,
      ADMIN_RESET_RATE_WINDOW_MS,
    );

    const body = await readRequestBody(request, response);
    if (!body) return;
    if (!isRecord(body)) {
      sendJson(response, 400, { error: "Invalid request body." });
      return;
    }

    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    currentStore.adminResetLastRequestAt = now;
    currentStore.adminReset = {
      tokenHash,
      expiresAt: now + ADMIN_RESET_TOKEN_TTL_MS,
    };
    await persistStore();

    const resetLink = `${config.baseUrl}/#admin-reset=${token}`;
    try {
      await sendResetEmail(config, resetLink);
    } catch (error) {
      if (currentStore.adminReset?.tokenHash === tokenHash) {
        currentStore.adminReset = null;
        await persistStore();
      }
      console.error("Could not send the admin password reset email", error);
      sendJson(response, 502, {
        error: "Could not send the reset email. Check the server mail settings.",
      });
      return;
    }

    sendJson(response, 200, {
      message: "A password reset link was sent to the configured admin email.",
    });
  }

  async function handlePasswordResetComplete(
    request,
    response,
    clientIp,
    currentStore,
  ) {
    if (request.method !== "POST") {
      sendJson(
        response,
        405,
        { error: "Method not allowed." },
        { Allow: "POST" },
      );
      return;
    }
    if (!isSameOrigin(request)) {
      sendJson(response, 403, { error: "Cross-origin request rejected." });
      return;
    }

    const attemptKey = clientIp || "unknown";
    if (isRateLimited(passwordResetCompleteAttempts, attemptKey, response)) {
      return;
    }
    recordRateLimitFailure(
      passwordResetCompleteAttempts,
      attemptKey,
      ADMIN_RESET_MAX_ATTEMPTS,
      ADMIN_RESET_RATE_WINDOW_MS,
      ADMIN_RESET_RATE_WINDOW_MS,
    );

    const body = await readRequestBody(request, response);
    if (!body) return;
    if (!isRecord(body)) {
      sendJson(response, 400, { error: "Invalid request body." });
      return;
    }
    const token = typeof body.token === "string" ? body.token : "";
    const newPassword =
      typeof body.password === "string" ? body.password : "";
    if (
      newPassword.length < ADMIN_PASSWORD_MIN_LENGTH ||
      newPassword.length > ADMIN_PASSWORD_MAX_LENGTH
    ) {
      sendJson(response, 400, {
        error: `Admin passwords must be ${ADMIN_PASSWORD_MIN_LENGTH}–${ADMIN_PASSWORD_MAX_LENGTH} characters.`,
      });
      return;
    }

    const reset = currentStore.adminReset;
    const suppliedTokenHash = createHash("sha256").update(token).digest("hex");
    if (
      !reset ||
      reset.expiresAt <= Date.now() ||
      !constantTimeEqual(suppliedTokenHash, reset.tokenHash)
    ) {
      if (reset && reset.expiresAt <= Date.now()) {
        currentStore.adminReset = null;
        await persistStore();
      }
      sendJson(response, 400, {
        error: "This password reset link is invalid or has expired.",
      });
      return;
    }

    const salt = randomBytes(16);
    const passwordHash = await derivePasswordHash(newPassword, salt);
    currentStore.adminPassword = {
      salt: salt.toString("hex"),
      passwordHash: passwordHash.toString("hex"),
    };
    currentStore.adminReset = null;
    await persistStore();
    failedAttempts.clear();
    sendJson(response, 200, { ok: true });
  }

  return function adminApi(request, response, next) {
    const pathname = new URL(request.url || "/", "http://localhost").pathname;
    const isAdminApi = pathname === ADMIN_API_PATH;
    const isActivityApi = pathname === ACTIVITY_API_PATH;
    const isVisitorApi = pathname === VISITOR_API_PATH;
    const isPasswordResetRequest =
      pathname === ADMIN_PASSWORD_RESET_REQUEST_PATH;
    const isPasswordResetComplete =
      pathname === ADMIN_PASSWORD_RESET_COMPLETE_PATH;
    const isPasswordResetApi =
      isPasswordResetRequest || isPasswordResetComplete;
    const isProfileApi = pathname.startsWith(PROFILE_API_PREFIX);
    const clientIp = getClientIp(request, trustedHops);

    void (async () => {
      const currentStore = await getStore();
      if (
        pathname !== ADMIN_API_PATH &&
        pathname !== VISITOR_API_PATH &&
        !isPasswordResetApi &&
        clientIp &&
        Object.hasOwn(currentStore.bans, clientIp)
      ) {
        response.writeHead(403, {
          "Cache-Control": "no-store",
          "Content-Type": "text/plain; charset=utf-8",
        });
        response.end(
          "You have been blocked from accessing this website. If you wished to be unblocked please contact a site administrator.",
        );
        return;
      }

      if (isActivityApi) {
        if (request.method !== "POST") {
          sendJson(
            response,
            405,
            { error: "Method not allowed." },
            { Allow: "POST" },
          );
          return;
        }
        await handleActivity(request, response, clientIp, currentStore);
        return;
      }
      if (isVisitorApi) {
        await handleVisitorApi(request, response, clientIp, currentStore);
        return;
      }
      if (isAdminApi) {
        await handleAdminApi(request, response, clientIp, currentStore);
        return;
      }
      if (isPasswordResetRequest) {
        await handlePasswordResetRequest(
          request,
          response,
          clientIp,
          currentStore,
        );
        return;
      }
      if (isPasswordResetComplete) {
        await handlePasswordResetComplete(
          request,
          response,
          clientIp,
          currentStore,
        );
        return;
      }
      if (isProfileApi) {
        await handleProfileApi(
          request,
          response,
          pathname,
          clientIp,
          currentStore,
        );
        return;
      }
      next();
    })().catch((error) => {
      console.error("Admin API request failed", error);
      if (response.headersSent) return;
      if (
        isAdminApi ||
        isActivityApi ||
        isVisitorApi ||
        isPasswordResetApi ||
        isProfileApi
      ) {
        sendJson(response, 500, {
          error: "The server could not process the admin request.",
        });
      } else {
        next(error);
      }
    });
  };
}
