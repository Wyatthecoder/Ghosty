import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { createAdminApi } from "../server-admin-api.js";

const emailEnvironment = {
  SMTP_HOST: "smtp.example.test",
  SMTP_PORT: "587",
  SMTP_SECURE: "false",
  SMTP_USER: "sender@example.test",
  SMTP_PASSWORD: "test-only-password",
  SMTP_FROM: "sender@example.test",
  ADMIN_RESET_EMAIL: "wyattjohnson2025@outlook.com",
  ADMIN_RESET_BASE_URL: "https://ghosty.example.test",
};

async function startAdminServer(dataFilePath, options = {}) {
  const handler = createAdminApi({
    password: "initial-admin-password",
    dataFilePath,
    ...options,
  });
  const server = createServer((request, response) => {
    handler(request, response, () => {
      response.writeHead(404);
      response.end();
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  return {
    origin: `http://127.0.0.1:${address.port}`,
    close: () => new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    }),
  };
}

async function postJson(origin, endpoint, body) {
  const response = await fetch(`${origin}${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
    },
    body: JSON.stringify(body),
  });
  return { response, body: await response.json() };
}

test("admin password reset uses a single-use token and persists the new hash", async () => {
  const previousEnvironment = Object.fromEntries(
    Object.keys(emailEnvironment).map((key) => [key, process.env[key]]),
  );
  Object.assign(process.env, emailEnvironment);
  const temporaryDirectory = await mkdtemp(
    path.join(os.tmpdir(), "ghosty-admin-reset-"),
  );
  const dataFilePath = path.join(temporaryDirectory, "admin-data.json");
  let resetLink = "";
  let server;

  try {
    server = await startAdminServer(dataFilePath, {
      sendResetEmail: async (_config, link) => {
        resetLink = link;
      },
    });

    const originalLogin = await fetch(
      `${server.origin}/__admin/api/bans`,
      { headers: { Authorization: "Bearer initial-admin-password" } },
    );
    assert.equal(originalLogin.status, 200);

    const resetRequest = await postJson(
      server.origin,
      "/__admin/api/password-reset/request",
      {},
    );
    assert.equal(resetRequest.response.status, 200);
    assert.ok(resetLink.startsWith("https://ghosty.example.test/#admin-reset="));

    const token = new URLSearchParams(new URL(resetLink).hash.slice(1)).get(
      "admin-reset",
    );
    assert.ok(token);
    const newPassword = "a-long-unique-admin-password-2026";
    const reset = await postJson(
      server.origin,
      "/__admin/api/password-reset/complete",
      { token, password: newPassword },
    );
    assert.equal(reset.response.status, 200);

    const repeatedReset = await postJson(
      server.origin,
      "/__admin/api/password-reset/complete",
      { token, password: "another-long-password-2026" },
    );
    assert.equal(repeatedReset.response.status, 400);

    const oldPasswordLogin = await fetch(
      `${server.origin}/__admin/api/bans`,
      { headers: { Authorization: "Bearer initial-admin-password" } },
    );
    assert.equal(oldPasswordLogin.status, 401);

    await server.close();
    server = await startAdminServer(dataFilePath);
    const newPasswordLogin = await fetch(
      `${server.origin}/__admin/api/bans`,
      { headers: { Authorization: `Bearer ${newPassword}` } },
    );
    assert.equal(newPasswordLogin.status, 200);
  } finally {
    if (server) await server.close();
    await rm(temporaryDirectory, { recursive: true, force: true });
    for (const [key, value] of Object.entries(previousEnvironment)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("admin password reset reports missing mail configuration", async () => {
  const previousEnvironment = Object.fromEntries(
    Object.keys(emailEnvironment).map((key) => [key, process.env[key]]),
  );
  for (const key of Object.keys(emailEnvironment)) process.env[key] = "";
  const temporaryDirectory = await mkdtemp(
    path.join(os.tmpdir(), "ghosty-admin-reset-config-"),
  );
  let server;

  try {
    server = await startAdminServer(
      path.join(temporaryDirectory, "admin-data.json"),
    );
    const result = await postJson(
      server.origin,
      "/__admin/api/password-reset/request",
      {},
    );
    assert.equal(result.response.status, 503);
    assert.match(result.body.error, /not configured/);
  } finally {
    if (server) await server.close();
    await rm(temporaryDirectory, { recursive: true, force: true });
    for (const [key, value] of Object.entries(previousEnvironment)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
