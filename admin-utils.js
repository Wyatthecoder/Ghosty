export function jsonResponse(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      ...headers,
    },
  });
}

export function normalizeIp(value) {
  if (typeof value !== "string" || !value || value !== value.trim()) {
    return null;
  }

  if (value.includes(":")) {
    try {
      return new URL(`http://[${value}]/`).hostname.slice(1, -1).toLowerCase();
    } catch {
      return null;
    }
  }

  const parts = value.split(".");
  if (
    parts.length !== 4 ||
    parts.some((part) => !/^\d{1,3}$/.test(part) || Number(part) > 255)
  ) {
    return null;
  }

  return parts.map((part) => String(Number(part))).join(".");
}

export function constantTimeEqual(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index++) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}
