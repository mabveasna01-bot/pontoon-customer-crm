import { createClient } from "npm:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
function json(body: unknown, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } }); }
function temporaryPassword(length = 14) { const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%"; const bytes = crypto.getRandomValues(new Uint8Array(length)); return Array.from(bytes, b => alphabet[b % alphabet.length]).join(""); }
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL"), anonKey = Deno.env.get("SUPABASE_ANON_KEY"), serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), authHeader = req.headers.get("Authorization");
  if (!url || !anonKey || !serviceKey || !authHeader) return json({ error: "Server configuration or authorization missing." }, 500);
  const callerClient = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: callerData, error: callerError } = await callerClient.auth.getUser();
  if (callerError || !callerData.user) return json({ error: "Please sign in again." }, 401);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: callerProfile, error: profileError } = await admin.from("profiles").select("role,active").eq("id", callerData.user.id).single();
  if (profileError || !callerProfile?.active || !["admin", "management"].includes(callerProfile.role)) return json({ error: "Only active Admin or Management accounts can reset staff passwords." }, 403);
  let body: { user_id?: string }; try { body = await req.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  const targetId = body.user_id; if (!targetId || typeof targetId !== "string") return json({ error: "Staff account is required." }, 400);
  if (targetId === callerData.user.id) return json({ error: "Use your own account password settings to change your password." }, 400);
  const { data: target, error: targetError } = await admin.auth.admin.getUserById(targetId);
  if (targetError || !target.user) return json({ error: "Staff account not found." }, 404);
  const { data: targetProfile, error: targetProfileError } = await admin.from("profiles").select("role,active,full_name").eq("id", targetId).single();
  if (targetProfileError || !targetProfile?.active || !["staff", "supervisor", "management"].includes(targetProfile.role)) return json({ error: "Only active staff accounts can be reset." }, 400);
  const password = temporaryPassword();
  const { error: updateError } = await admin.auth.admin.updateUserById(targetId, { password, user_metadata: { ...(target.user.user_metadata || {}), password_change_required: true } });
  if (updateError) return json({ error: "Could not reset password. Please try again." }, 500);
  return json({ success: true, staff_name: targetProfile.full_name, temporary_password: password, message: "Temporary password created. Share it privately; it is shown only once." });
});
