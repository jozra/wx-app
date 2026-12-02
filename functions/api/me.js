import { getSessionCookie, verifySession } from "./login.js";

export async function onRequest(context) {
  const { request, env } = context;
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
  
  if (request.method === "OPTIONS") return new Response(null, { headers: cors });

  const session = await verifySession(getSessionCookie(request), env.SESSION_SECRET);
  
  if (!session) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json", ...cors },
    });
  }

  return new Response(JSON.stringify({ 
    username: session.u, 
    is_admin: session.a === 1 
  }), {
    status: 200,
    headers: { "Content-Type": "application/json", ...cors },
  });
}
