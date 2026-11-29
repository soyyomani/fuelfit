const AUTH_ENDPOINT = "/api/auth";
const DATA_ENDPOINT = "/api/data";

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    credentials: "same-origin",
    headers: { Accept: "application/json", ...options.headers }
  });
  const contentType = response.headers.get("content-type") || "";
  const body = contentType.includes("application/json") ? await response.json() : null;

  if (!response.ok) {
    const message = typeof body?.error === "string" ? body.error : `Request failed (${response.status}).`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return body;
}

export function checkSession() {
  return requestJson(`${AUTH_ENDPOINT}?action=me`);
}

export function authenticate(action, username, password) {
  return requestJson(AUTH_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, username, password })
  });
}

export function endSession() {
  return requestJson(AUTH_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "logout" })
  });
}

export function loadAccountData() {
  return requestJson(DATA_ENDPOINT);
}

export function saveAccountData(data) {
  return requestJson(DATA_ENDPOINT, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });
}
