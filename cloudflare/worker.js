import { DurableObject } from "cloudflare:workers";
import {
  constantTimeEqual,
  jsonResponse,
  normalizeIp,
} from "../admin-utils.js";

const PORT = 8000;
const STARTUP_ATTEMPTS = 60;
const STARTUP_RETRY_DELAY_MS = 250;
const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;
const ADMIN_API_PATH = "/__admin/api/bans";
const ADMIN_PASSWORD_RESET_COMPLETE_PATH = "/__admin/api/password-reset/complete";
const VISITOR_API_PATH = "/__admin/api/visitor";
const ACTIVITY_API_PATH = "/__admin/api/activity";
const BAN_PREFIX = "banned:";
const VISITOR_PREFIX = "visitor:";
const ACTIVE_WINDOW_MS = 2 * 60 * 1000;
const ACTIVITY_WRITE_INTERVAL_MS = 60 * 1000;
const ADMIN_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const ADMIN_LOCKOUT_MS = 15 * 60 * 1000;
const ADMIN_MAX_ATTEMPTS = 5;
const ADMIN_MAX_TRACKED_IPS = 1000;
const MAX_TRACKED_ACTIVITY_IPS = 2000;
const PROFILE_API_PREFIX = "/__profile/api/";
const PROFILE_COOKIE = "ghosty_session";
const PROFILE_SESSION_MS = 400 * 24 * 60 * 60 * 1000;
const PROFILE_LOCKOUT_MS = 15 * 60 * 1000;
const PROFILE_MAX_ATTEMPTS = 5;
const PROFILE_USERNAME_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,23}$/;
const PROFILE_PASSWORD_MIN_LENGTH = 1;
const PROFILE_PASSWORD_MAX_LENGTH = 128;
const PROFILE_NAME_MAX_LENGTH = 48;
const PROFILE_PASSWORD_HASH_ITERATIONS = 210000;

function toHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function fromHex(value) {
  return Uint8Array.from(
    value.match(/.{2}/g) || [],
    (byte) => Number.parseInt(byte, 16),
  );
}

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

async function digestHex(value) {
  return toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", value)));
}

async function deriveProfilePasswordHash(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: PROFILE_PASSWORD_HASH_ITERATIONS,
      hash: "SHA-256",
    },
    key,
    256,
  );
  return toHex(new Uint8Array(bits));
}

function getCookie(request, name) {
  for (const part of (request.headers.get("cookie") || "").split(";")) {
    const separator = part.indexOf("=");
    if (separator >= 0 && part.slice(0, separator).trim() === name) {
      return part.slice(separator + 1).trim();
    }
  }
  return "";
}

function profileCookie(token, maxAge = PROFILE_SESSION_MS / 1000) {
  return `${PROFILE_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

function configuredProfileAdmins(value) {
  return new Set(
    String(value || "")
      .split(",")
      .map((username) => username.trim().toLowerCase())
      .filter((username) => PROFILE_USERNAME_PATTERN.test(username)),
  );
}

function invalidProfileBody(request) {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 4096) return true;
  return false;
}

function isSameOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host.toLowerCase() ===
      new URL(request.url).host.toLowerCase();
  } catch {
    return false;
  }
}

function needsSameOriginCheck(pathname, method) {
  return method === "POST" && (
    pathname.startsWith("/__profile/api/") ||
    pathname.startsWith("/__admin/api/password-reset/")
  );
}

export class MetallicContainer extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
  }

  starting;
  failedAdminAttempts = new Map();
  recentActivityWrites = new Map();
  failedProfileAttempts = new Map();
  signupAttempts = new Map();

  async fetch(request) {
    const url = new URL(request.url);
    const clientIp = normalizeIp(request.headers.get("cf-connecting-ip"));

    if (needsSameOriginCheck(url.pathname, request.method) && !isSameOrigin(request)) {
      return jsonResponse({ error: "Cross-origin request rejected." }, 403);
    }

    if (url.pathname === ADMIN_API_PATH) {
      return this.handleAdminApi(request, clientIp);
    }
    if (url.pathname === VISITOR_API_PATH) {
      return this.handleAdminVisitorApi(request, clientIp);
    }

    if (
      clientIp &&
      (await this.ctx.storage.get(`${BAN_PREFIX}${clientIp}`)) !== undefined
    ) {
      return new Response(
        "You have been blocked from accessing this website. Contact the site administrator if you believe this is a mistake.",
        {
          status: 403,
          headers: {
            "Cache-Control": "no-store",
            "Content-Type": "text/plain; charset=utf-8",
          },
        },
      );
    }

    if (url.pathname.startsWith(PROFILE_API_PREFIX)) {
      return this.handleProfileApi(request, clientIp);
    }

    if (url.pathname === ACTIVITY_API_PATH) {
      return this.handleActivity(request, clientIp);
    }

    this.starting ??= this.startAndWaitForPort().finally(() => {
      this.starting = undefined;
    });
    await this.starting;

    url.protocol = "http:";
    url.host = "container";
    const forwarded = new Request(url, request);
    forwarded.headers.delete("host");
    // The Node service compares Origin and Host for state-changing requests.
    // Cloudflare's internal container hostname differs from the public host,
    // so translate the already-validated Origin to the internal request host.
    if (
      needsSameOriginCheck(new URL(request.url).pathname, request.method) &&
      request.headers.has("origin")
    ) {
      forwarded.headers.set("origin", url.origin);
    }
    const response = await this.ctx.container.getTcpPort(PORT).fetch(forwarded);
    if (
      new URL(request.url).pathname === ADMIN_PASSWORD_RESET_COMPLETE_PATH &&
      response.ok
    ) {
      try {
        const body = await request.clone().json();
        if (typeof body.password === "string") {
          const salt = crypto.getRandomValues(new Uint8Array(16));
          const passwordHash = await deriveProfilePasswordHash(body.password, salt);
          await this.ctx.storage.put("admin-password-reset", {
            salt: toHex(salt),
            passwordHash,
            updatedAt: Date.now(),
          });
        }
      } catch (error) {
        console.error("Could not store the reset admin password hash", error);
        return jsonResponse({ error: "Could not save the new admin password." }, 500);
      }
    }
    return response;
  }

  async getProfileUser(request, refresh = true) {
    const token = getCookie(request, PROFILE_COOKIE);
    if (!token) return null;
    const tokenHash = await digestHex(new TextEncoder().encode(token));
    const sessionKey = `profile-session:${tokenHash}`;
    const session = await this.ctx.storage.get(sessionKey);
    if (!session || session.expiresAt <= Date.now()) {
      if (session) await this.ctx.storage.delete(sessionKey);
      return null;
    }
    const account = await this.ctx.storage.get(
      `profile-account:${session.username}`,
    );
    if (!account) {
      await this.ctx.storage.delete(sessionKey);
      return null;
    }
    if (refresh && session.expiresAt < Date.now() + PROFILE_SESSION_MS / 2) {
      session.expiresAt = Date.now() + PROFILE_SESSION_MS;
      await this.ctx.storage.put(sessionKey, session);
    }
    return {
      username: account.username,
      displayName: account.displayName,
      token: refresh ? token : undefined,
    };
  }

  isProfileAdmin(username) {
    return configuredProfileAdmins(this.env.ADMIN_PROFILE_USERNAMES).has(
      String(username || "").toLowerCase(),
    );
  }

  async authorizeAdminRequest(request, clientIp) {
    const profile = await this.getProfileUser(request, false);
    if (profile && this.isProfileAdmin(profile.username)) return null;

    const authorization = request.headers.get("authorization") || "";
    const providedPassword = authorization.startsWith("Bearer ")
      ? authorization.slice(7)
      : "";
    const resetPassword = await this.ctx.storage.get("admin-password-reset");
    let passwordMatches = false;
    if (resetPassword?.salt && resetPassword?.passwordHash) {
      passwordMatches = constantTimeEqual(
        await deriveProfilePasswordHash(providedPassword, fromHex(resetPassword.salt)),
        resetPassword.passwordHash,
      );
    } else {
      const expectedPassword = this.env.ADMIN_PASSWORD;
      if (typeof expectedPassword !== "string" || !expectedPassword) {
        return jsonResponse(
          { error: "Admin password is not configured in Cloudflare yet." },
          503,
        );
      }
      passwordMatches = constantTimeEqual(providedPassword, expectedPassword);
    }
    if (passwordMatches) {
      this.failedAdminAttempts.delete(clientIp || "unknown");
      return null;
    }

    const key = clientIp || "unknown";
    const now = Date.now();
    const previous = this.failedAdminAttempts.get(key);
    if (previous?.blockedUntil > now) {
      return jsonResponse(
        { error: "Too many incorrect passwords. Try again later." },
        429,
        { "Retry-After": String(Math.ceil((previous.blockedUntil - now) / 1000)) },
      );
    }
    const inWindow = previous && now - previous.windowStartedAt < ADMIN_ATTEMPT_WINDOW_MS;
    const attempt = {
      count: inWindow ? previous.count + 1 : 1,
      windowStartedAt: inWindow ? previous.windowStartedAt : now,
      blockedUntil: undefined,
    };
    if (attempt.count >= ADMIN_MAX_ATTEMPTS) {
      attempt.blockedUntil = now + ADMIN_LOCKOUT_MS;
    }
    this.failedAdminAttempts.set(key, attempt);
    if (this.failedAdminAttempts.size > ADMIN_MAX_TRACKED_IPS) {
      const oldestKey = this.failedAdminAttempts.keys().next().value;
      this.failedAdminAttempts.delete(oldestKey);
    }
    return jsonResponse(
      { error: "Incorrect admin password." },
      attempt.blockedUntil ? 429 : 401,
      attempt.blockedUntil ? { "Retry-After": String(ADMIN_LOCKOUT_MS / 1000) } : {},
    );
  }

  async createProfileSession(username) {
    const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
    const token = toBase64Url(tokenBytes);
    const tokenHash = await digestHex(new TextEncoder().encode(token));
    await this.ctx.storage.put(`profile-session:${tokenHash}`, {
      username,
      expiresAt: Date.now() + PROFILE_SESSION_MS,
    });
    return token;
  }

  rateLimitResponse(attempts, key) {
    const now = Date.now();
    const previous = attempts.get(key);
    if (previous?.blockedUntil > now) {
      return jsonResponse(
        { error: "Too many attempts. Try again later." },
        429,
        { "Retry-After": String(Math.ceil((previous.blockedUntil - now) / 1000)) },
      );
    }
    const inWindow = previous && now - previous.windowStartedAt < PROFILE_LOCKOUT_MS;
    const attempt = {
      count: inWindow ? previous.count + 1 : 1,
      windowStartedAt: inWindow ? previous.windowStartedAt : now,
      blockedUntil: undefined,
    };
    if (attempt.count >= PROFILE_MAX_ATTEMPTS) {
      attempt.blockedUntil = now + PROFILE_LOCKOUT_MS;
    }
    attempts.set(key, attempt);
    if (attempt.blockedUntil) {
      return jsonResponse(
        { error: "Too many attempts. Try again later." },
        429,
        { "Retry-After": String(PROFILE_LOCKOUT_MS / 1000) },
      );
    }
    return null;
  }

  async handleProfileApi(request, clientIp) {
    const route = new URL(request.url).pathname.slice(PROFILE_API_PREFIX.length);
    if (route === "me") {
      if (request.method !== "GET") {
        return jsonResponse({ error: "Method not allowed." }, 405, { Allow: "GET" });
      }
      const user = await this.getProfileUser(request);
      return jsonResponse(
        {
          user: user
            ? {
                username: user.username,
                displayName: user.displayName,
                isAdmin: this.isProfileAdmin(user.username),
              }
            : null,
        },
        200,
        user ? { "Set-Cookie": profileCookie(user.token) } : {},
      );
    }

    if (!["register", "login", "logout"].includes(route)) {
      return jsonResponse({ error: "Profile endpoint not found." }, 404);
    }
    if (request.method !== "POST") {
      return jsonResponse({ error: "Method not allowed." }, 405, { Allow: "POST" });
    }
    if (route === "logout") {
      const token = getCookie(request, PROFILE_COOKIE);
      if (token) {
        const tokenHash = await digestHex(new TextEncoder().encode(token));
        await this.ctx.storage.delete(`profile-session:${tokenHash}`);
      }
      return jsonResponse({ user: null }, 200, { "Set-Cookie": profileCookie("", 0) });
    }
    if (invalidProfileBody(request)) {
      return jsonResponse({ error: "Request body is too large." }, 413);
    }

    const attemptKey = clientIp || "unknown";
    const attempts = route === "register" ? this.signupAttempts : this.failedProfileAttempts;
    if (attempts.get(attemptKey)?.blockedUntil > Date.now()) {
      const retry = Math.ceil((attempts.get(attemptKey).blockedUntil - Date.now()) / 1000);
      return jsonResponse({ error: "Too many attempts. Try again later." }, 429, {
        "Retry-After": String(retry),
      });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "Request body must be valid JSON." }, 400);
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonResponse({ error: "Invalid request body." }, 400);
    }

    const username = typeof body.username === "string" ? body.username.trim() : "";
    const usernameKey = username.toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    if (!PROFILE_USERNAME_PATTERN.test(username)) {
      return jsonResponse(
        { error: "Usernames must be 1–24 letters, numbers, dots, dashes, or underscores." },
        400,
      );
    }
    if (
      password.length < PROFILE_PASSWORD_MIN_LENGTH ||
      password.length > PROFILE_PASSWORD_MAX_LENGTH
    ) {
      return jsonResponse(
        { error: `Passwords must be ${PROFILE_PASSWORD_MIN_LENGTH}–${PROFILE_PASSWORD_MAX_LENGTH} characters.` },
        400,
      );
    }

    if (route === "register") {
      const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
      if (
        !displayName ||
        displayName.length > PROFILE_NAME_MAX_LENGTH ||
        /[\u0000-\u001f\u007f]/.test(displayName)
      ) {
        return jsonResponse(
          { error: `Display names must be 1–${PROFILE_NAME_MAX_LENGTH} characters.` },
          400,
        );
      }
      const signupLimit = this.rateLimitResponse(this.signupAttempts, attemptKey);
      if (signupLimit) return signupLimit;
      if (
        this.isProfileAdmin(usernameKey) &&
        !(await this.ctx.storage.get(`profile-account:${usernameKey}`))
      ) {
        return jsonResponse(
          { error: "This username is reserved for an admin account that must already exist." },
          403,
        );
      }
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const account = {
        username,
        displayName,
        salt: toHex(salt),
        passwordHash: await deriveProfilePasswordHash(password, salt),
        createdAt: Date.now(),
      };
      const accountKey = `profile-account:${usernameKey}`;
      const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
      const token = toBase64Url(tokenBytes);
      const tokenHash = await digestHex(new TextEncoder().encode(token));
      const created = await this.ctx.storage.transaction(async (transaction) => {
        if (await transaction.get(accountKey)) return false;
        await transaction.put(accountKey, account);
        await transaction.put(`profile-session:${tokenHash}`, {
          username: usernameKey,
          expiresAt: Date.now() + PROFILE_SESSION_MS,
        });
        return true;
      });
      if (!created) return jsonResponse({ error: "That username is already taken." }, 409);
      return jsonResponse(
        { user: { username, displayName, isAdmin: this.isProfileAdmin(username) } },
        201,
        { "Set-Cookie": profileCookie(token) },
      );
    }

    const account = await this.ctx.storage.get(`profile-account:${usernameKey}`);
    const salt = account ? fromHex(account.salt) : crypto.getRandomValues(new Uint8Array(16));
    const suppliedHash = await deriveProfilePasswordHash(password, salt);
    if (!account || !constantTimeEqual(suppliedHash, account.passwordHash)) {
      const attempt = this.rateLimitResponse(this.failedProfileAttempts, attemptKey);
      return attempt || jsonResponse({ error: "Incorrect username or password." }, 401);
    }
    this.failedProfileAttempts.delete(attemptKey);
    const token = await this.createProfileSession(usernameKey);
    return jsonResponse(
      {
        user: {
          username: account.username,
          displayName: account.displayName,
          isAdmin: this.isProfileAdmin(account.username),
        },
      },
      200,
      { "Set-Cookie": profileCookie(token) },
    );
  }

  async handleActivity(request, clientIp) {
    if (request.method !== "POST") {
      return jsonResponse({ error: "Method not allowed." }, 405, {
        Allow: "POST",
      });
    }
    if (!clientIp) {
      return jsonResponse({ error: "Could not identify visitor IP." }, 400);
    }

    const now = Date.now();
    const key = `${VISITOR_PREFIX}${clientIp}`;
    const previous = await this.ctx.storage.get(key);
    const visit = {
      firstSeen: previous?.firstSeen ?? now,
      lastSeen: previous?.lastSeen ?? now,
      profiles: Array.isArray(previous?.profiles) ? previous.profiles : [],
      ...(previous?.name ? { name: previous.name } : {}),
      ...(Array.isArray(previous?.events) ? { events: previous.events } : {}),
    };
    const profile = await this.getProfileUser(request, false);
    if (profile) {
      const normalizedUsername = profile.username.toLowerCase();
      const profileIndex = visit.profiles.findIndex(
        (savedProfile) => savedProfile.username.toLowerCase() === normalizedUsername,
      );
      const savedProfile = {
        username: profile.username,
        displayName: profile.displayName,
        lastSeen: now,
      };
      if (profileIndex >= 0) visit.profiles[profileIndex] = savedProfile;
      else visit.profiles.push(savedProfile);
    }

    const lastWrite = this.recentActivityWrites.get(clientIp);
    if (lastWrite && now - lastWrite < ACTIVITY_WRITE_INTERVAL_MS) {
      if (profile) await this.ctx.storage.put(key, visit);
      return new Response(null, {
        status: 204,
        headers: { "Cache-Control": "no-store" },
      });
    }
    visit.lastSeen = now;
    await this.ctx.storage.put(key, visit);

    this.recentActivityWrites.set(clientIp, now);
    if (this.recentActivityWrites.size > MAX_TRACKED_ACTIVITY_IPS) {
      const oldestIp = this.recentActivityWrites.keys().next().value;
      this.recentActivityWrites.delete(oldestIp);
    }

    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    });
  }

  async handleAdminApi(request, clientIp) {
    const authorizationError = await this.authorizeAdminRequest(request, clientIp);
    if (authorizationError) return authorizationError;

    if (request.method === "GET") {
      const storedBans = await this.ctx.storage.list({ prefix: BAN_PREFIX });
      const storedVisitors = await this.ctx.storage.list({
        prefix: VISITOR_PREFIX,
      });
      const banKeys = new Set(storedBans.keys());
      const bans = [...storedBans].map(([key, createdAt]) => ({
        ip: key.slice(BAN_PREFIX.length),
        createdAt,
        name: storedVisitors.get(`${VISITOR_PREFIX}${key.slice(BAN_PREFIX.length)}`)?.name || "",
        profiles: storedVisitors.get(`${VISITOR_PREFIX}${key.slice(BAN_PREFIX.length)}`)?.profiles || [],
      }));
      bans.sort((left, right) => right.createdAt - left.createdAt);
      const now = Date.now();
      const visitors = [...storedVisitors].map(([key, visit]) => {
        const ip = key.slice(VISITOR_PREFIX.length);
        return {
          ip,
          name: visit.name || "",
          firstSeen: visit.firstSeen,
          lastSeen: visit.lastSeen,
          profiles: Array.isArray(visit.profiles) ? visit.profiles : [],
          active: now - visit.lastSeen <= ACTIVE_WINDOW_MS,
          banned: banKeys.has(`${BAN_PREFIX}${ip}`),
        };
      });
      visitors.sort((left, right) => right.lastSeen - left.lastSeen);
      return jsonResponse({ bans, visitors, currentIp: clientIp });
    }

    if (request.method !== "POST") {
      return jsonResponse({ error: "Method not allowed." }, 405, {
        Allow: "GET, POST",
      });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "Request body must be valid JSON." }, 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonResponse({ error: "Invalid request body." }, 400);
    }

    const ip = normalizeIp(body.ip);
    if (!ip) {
      return jsonResponse(
        { error: "Enter a valid IPv4 or IPv6 address." },
        400,
      );
    }

    if (body.action === "ban") {
      if (ip === clientIp) {
        return jsonResponse(
          { error: "You cannot block the IP address you are using now." },
          400,
        );
      }
      await this.ctx.storage.put(`${BAN_PREFIX}${ip}`, Date.now());
      return jsonResponse({ ok: true, ip, action: "ban" }, 201);
    }

    if (body.action === "unban") {
      await this.ctx.storage.delete(`${BAN_PREFIX}${ip}`);
      return jsonResponse({ ok: true, ip, action: "unban" });
    }

    if (body.action === "name") {
      if (typeof body.name !== "string") {
        return jsonResponse({ error: "Enter a name for this IP." }, 400);
      }
      const name = body.name.trim();
      if (name.length > PROFILE_NAME_MAX_LENGTH || /[\u0000-\u001f\u007f]/.test(name)) {
        return jsonResponse({ error: "Admin labels must be 48 characters or fewer." }, 400);
      }
      const visitorKey = `${VISITOR_PREFIX}${ip}`;
      const visitor = await this.ctx.storage.get(visitorKey);
      if (!visitor) return jsonResponse({ error: "That IP is not in visitor history yet." }, 404);
      if (name) visitor.name = name;
      else delete visitor.name;
      await this.ctx.storage.put(visitorKey, visitor);
      return jsonResponse({ ok: true, ip, name });
    }

    return jsonResponse({ error: "Action must be ban or unban." }, 400);
  }

  async handleAdminVisitorApi(request, clientIp) {
    const authorizationError = await this.authorizeAdminRequest(request, clientIp);
    if (authorizationError) return authorizationError;
    if (request.method !== "GET") {
      return jsonResponse({ error: "Method not allowed." }, 405, { Allow: "GET" });
    }
    const url = new URL(request.url);
    const ip = normalizeIp(url.searchParams.get("ip"));
    if (!ip) return jsonResponse({ error: "Enter a valid IP address." }, 400);
    const visitor = await this.ctx.storage.get(`${VISITOR_PREFIX}${ip}`);
    if (!visitor) {
      return jsonResponse({ error: "That IP is not in visitor history yet." }, 404);
    }
    const banned =
      (await this.ctx.storage.get(`${BAN_PREFIX}${ip}`)) !== undefined;
    return jsonResponse({
      visitor: {
        ip,
        name: visitor.name || "",
        profiles: Array.isArray(visitor.profiles) ? visitor.profiles : [],
        firstSeen: visitor.firstSeen,
        lastSeen: visitor.lastSeen,
        active: Date.now() - visitor.lastSeen <= ACTIVE_WINDOW_MS,
        banned,
        events: Array.isArray(visitor.events) ? visitor.events : [],
      },
    });
  }

  async startAndWaitForPort() {
    const container = this.ctx.container;
    const containerEnv = Object.fromEntries(
      [
        "ADMIN_PASSWORD",
        "ADMIN_RESET_EMAIL",
        "ADMIN_RESET_BASE_URL",
        "SMTP_HOST",
        "SMTP_PORT",
        "SMTP_SECURE",
        "SMTP_USER",
        "SMTP_PASSWORD",
        "SMTP_FROM",
            "SMTP_OAUTH_CLIENT_ID",
            "SMTP_OAUTH_CLIENT_SECRET",
            "SMTP_OAUTH_REFRESH_TOKEN",
            "SMTP_OAUTH_ACCESS_URL",
      ]
        .filter((name) => this.env[name] !== undefined)
        .map((name) => [name, String(this.env[name])]),
    );
    const envFingerprint = await digestHex(
      new TextEncoder().encode(
        JSON.stringify({ image: container.images.base, env: containerEnv }),
      ),
    );
    const previousEnvFingerprint = await this.ctx.storage.get(
      "container-env-fingerprint",
    );
    if (container.running && previousEnvFingerprint !== envFingerprint) {
      await container.destroy("Container runtime configuration changed");
    }
    if (!container.running) {
      container.start({
        image: container.images.base,
        instance: "lite",
        enableInternet: true,
        env: containerEnv,
      });
      await this.ctx.storage.put("container-env-fingerprint", envFingerprint);
    }
    await container.setInactivityTimeout(INACTIVITY_TIMEOUT_MS);

    const port = container.getTcpPort(PORT);
    let lastError;
    for (let attempt = 0; attempt < STARTUP_ATTEMPTS; attempt++) {
      try {
        const response = await port.fetch("http://container/health", {
          signal: AbortSignal.timeout(1000),
        });
        await response.body?.cancel();
        if (!response.ok) {
          throw new Error(`Container health check returned ${response.status}`);
        }
        return;
      } catch (error) {
        lastError = error;
        await scheduler.wait(STARTUP_RETRY_DELAY_MS);
      }
    }

    throw new Error("Metallic container did not become ready", {
      cause: lastError,
    });
  }
}

export default {
  fetch(request, env) {
    return env.METALLIC_CONTAINER.getByName("metallic").fetch(request);
  },
};
