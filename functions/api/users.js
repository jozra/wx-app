import { getSessionCookie, verifySession } from "./login.js";

export async function onRequest(context) {
  const { request, env, params } = context;
  const url = new URL(request.url);
  const path = (params.path || []).filter(Boolean);
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
  if (request.method === "OPTIONS") return new Response(null, { headers: cors });

  const session = await verifySession(getSessionCookie(request), env.SESSION_SECRET);
  if (!session) return json({ error: "Unauthorized" }, cors, 401);
  if (!session.a) return json({ error: "Admin only" }, cors, 403);

  // GET /api/users  — list
  if (path[0] === "users" && !path[1] && request.method === "GET") {
    const { results } = await env.DB.prepare(
      "SELECT id, username, is_admin, created_at FROM users ORDER BY id"
    ).all();
    return json(results, cors);
  }

  // POST /api/users  — create
  if (path[0] === "users" && !path[1] && request.method === "POST") {
    const { username, password, is_admin } = await request.json().catch(() => ({}));
    if (!username || !password) return json({ error: "Missing fields" }, cors, 400);
    const salt = randomHex(16);
    const hash = await hashPassword(password, salt);
    try {
      const res = await env.DB.prepare(
        "INSERT INTO users (username, password_hash, salt, is_admin) VALUES (?, ?, ?, ?)"
      ).bind(username, hash, salt, is_admin ? 1 : 0).run();
      return json({ id: res.meta.last_row_id }, cors, 201);
    } catch (e) {
      return json({ error: "Username already exists" }, cors, 409);
    }
  }

  // PUT /api/users/:id  — change password
  if (path[0] === "users" && path[1] && request.method === "PUT") {
    const { password } = await request.json().catch(() => ({}));
    if (!password) return json({ error: "Missing password" }, cors, 400);
    const salt = randomHex(16);
    const hash = await hashPassword(password, salt);
    await env.DB.prepare(
      "UPDATE users SET password_hash = ?, salt = ? WHERE id = ?"
    ).bind(hash, salt, path[1]).run();
    return json({ ok: true }, cors);
  }

  // DELETE /api/users/:id
  if (path[0] === "users" && path[1] && request.method === "DELETE") {
    if (Number(path[1]) === session.uid) return json({ error: "Cannot delete yourself" }, cors, 400);
    await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(path[1]).run();
    return json({ ok: true }, cors);
  }

  return json({ error: "Not found" }, cors, 404);
}

function json(data, headers, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  const keyMat = await crypto.subtle.importKey(
    "raw", enc.encode(password), { name: "PBKDF2" }, false, ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: hexToBytes(saltHex), iterations: 100000, hash: "SHA-256" },
    keyMat, 256
  );
  return Array.from(new Uint8Array(bits)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function randomHex(n) {
  const arr = new Uint8Array(n);
  crypto.getRandomValues(arr);
  return Array.from(arr).map(b => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex) {
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) arr[i] = parseInt(hex.substr(i * 2, 2), 16);
  return arr;
}
