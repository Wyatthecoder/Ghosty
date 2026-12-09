export async function reportActivity(type, target) {
  const response = await fetch("/__admin/api/activity", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, target }),
    keepalive: true,
  });
  if (!response.ok) {
    throw new Error(`Activity history update failed (${response.status}).`);
  }
}

export async function reportVisitorPresence() {
  const response = await fetch("/__admin/api/activity", {
    method: "POST",
    keepalive: true,
  });
  if (!response.ok) {
    throw new Error(`Visitor presence update failed (${response.status}).`);
  }
}
