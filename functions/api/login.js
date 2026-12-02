// POST /api/login  { username, password }
// POST /api/logout

const COOKIE_NAME = "rs_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };

  if (request.method === "OPTIONS") return new Response(null, { headers: cors });

  if (url.pathname.endsWith("/login") && request.method === "POST") {
    const { username, password } = await request.json().catch(() => ({}));
    if (!username || !password) return json({ error: "Missing credentials" }, cors, 400);

    const user = await env.DB.prepare(
      "SELECT * FROM users WHERE username = ?"
    ).bind(username).first();

    if (!user) return json({ error: "Invalid username or password" }, cors, 401);

    const ok = await verifyPassword(password, user.password_hash, user.salt);
    if (!ok) return json({ error: "Invalid username or password" }, cors, 401);

    const token = await signSession(user, env.SESSION_SECRET);
    const setCookie = `${COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_TTL_SECONDS}`;

    return new Response(JSON.stringify({
      ok: true,
      username: user.username,
      is_admin: !!user.is_admin
    }), {
      status: 200,
      headers: { "Content-Type": "application/json", "Set-Cookie": setCookie, ...cors },
    });
  }

  if (url.pathname.endsWith("/logout") && request.method === "POST") {
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Set-Cookie": `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`,
        ...cors,
      },
    });
  }

  return json({ error: "Not found" }, cors, 404);
}

// ---------- helpers ----------
export function json(data, headers, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

async function verifyPassword(password, hashHex, saltHex) {
  const enc = new TextEncoder();
  const keyMat = await crypto.subtle.importKey(
    "raw", enc.encode(password), { name: "PBKDF2" }, false, ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: hexToBytes(saltHex), iterations: 100000, hash: "SHA-256" },
    keyMat, 256
  );
  const computed = bytesToHex(new Uint8Array(bits));
  return timingSafeEqual(computed, hashHex);
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function hexToBytes(hex) {
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) arr[i] = parseInt(hex.substr(i * 2, 2), 16);
  return arr;
}
function bytesToHex(bytes) {
  return Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("");
}

// HMAC-signed session token:  base64(payload) + "." + base64(sig)
export async function signSession(user, secret) {
  const payload = JSON.stringify({
    uid: user.id, u: user.username, a: user.is_admin ? 1 : 0, exp: Date.now() + SESSION_TTL_SECONDS * 1000
  });
  const p64 = btoa(payload);
  const sig = await hmac(secret, p64);
  return `${p64}.${sig}`;
}

export async function verifySession(token, secret) {
  if (!token || !token.includes(".")) return null;
  const [p64, sig] = token.split(".");
  const expected = await hmac(secret, p64);
  if (sig !== expected) return null;
  try {
    const payload = JSON.parse(atob(p64));
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch { return null; }
}

async function hmac(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return btoa(String.fromCharCode(...new Uint8Array(sig)));
}

export function getSessionCookie(request) {
  const cookie = request.headers.get("Cookie") || "";
  const m = cookie.match(new RegExp(`${COOKIE_NAME}=([^;]+)`));
  return m ? m[1] : null;
}
export { COOKIE_NAME };
