import { getSessionCookie, verifySession } from "./login.js";

export async function onRequest(context) {
  const { request, env, params } = context;
  const url = new URL(request.url);
  const pathParts = (params.path || []).filter(Boolean);
  const method = request.method;

  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };

  if (method === "OPTIONS") return new Response(null, { headers: cors });

  // ---------- AUTH GUARD ----------
  const session = await verifySession(getSessionCookie(request), env.SESSION_SECRET);
  if (!session) {
    return json({ error: "Unauthorized" }, cors, 401);
  }

  try {
    // GET /api/records -> list
    if (pathParts[0] === "records" && !pathParts[1] && method === "GET") {
      const { results } = await env.DB.prepare(
        "SELECT * FROM records ORDER BY created_at DESC"
      ).all();
      return json(results, cors);
    }

    // GET /api/records/:id
    if (pathParts[0] === "records" && pathParts[1] && method === "GET") {
      const row = await env.DB.prepare(
        "SELECT * FROM records WHERE id = ?"
      ).bind(pathParts[1]).first();
      if (!row) return json({ error: "Not found" }, cors, 404);
      return json(row, cors);
    }

    // POST /api/records
    if (pathParts[0] === "records" && !pathParts[1] && method === "POST") {
      const body = await request.json();
      const stmt = env.DB.prepare(
        `INSERT INTO records (wagon_no, location, revision_date, entry_date, exit_date, workshop,
          before_wheelsets, after_wheelsets, brake_equipment, technician1, technician2)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        body.wagon_no || "", body.location || "", body.revision_date || "",
        body.entry_date || "", body.exit_date || "", body.workshop || "",
        JSON.stringify(body.before_wheelsets || []),
        JSON.stringify(body.after_wheelsets || []),
        JSON.stringify(body.brake_equipment || []),
        body.technician1 || "", body.technician2 || ""
      );
      const res = await stmt.run();
      return json({ id: res.meta.last_row_id }, cors, 201);
    }

    // PUT /api/records/:id
    if (pathParts[0] === "records" && pathParts[1] && method === "PUT") {
      const body = await request.json();
      await env.DB.prepare(
        `UPDATE records SET wagon_no=?, location=?, revision_date=?, entry_date=?, exit_date=?,
          workshop=?, before_wheelsets=?, after_wheelsets=?, brake_equipment=?,
          technician1=?, technician2=?, updated_at=datetime('now') WHERE id=?`
      ).bind(
        body.wagon_no || "", body.location || "", body.revision_date || "",
        body.entry_date || "", body.exit_date || "", body.workshop || "",
        JSON.stringify(body.before_wheelsets || []),
        JSON.stringify(body.after_wheelsets || []),
        JSON.stringify(body.brake_equipment || []),
        body.technician1 || "", body.technician2 || "",
        pathParts[1]
      ).run();
      return json({ ok: true }, cors);
    }

    // DELETE /api/records/:id
    if (pathParts[0] === "records" && pathParts[1] && method === "DELETE") {
      await env.DB.prepare("DELETE FROM records WHERE id=?").bind(pathParts[1]).run();
      return json({ ok: true }, cors);
    }

    return json({ error: "Not found" }, cors, 404);
  } catch (err) {
    return json({ error: err.message }, cors, 500);
  }
}

function json(data, headers, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}
