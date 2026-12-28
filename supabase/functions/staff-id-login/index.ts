import { createClient } from "npm:@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
function json(body: unknown, status=200) { return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } }); }
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url=Deno.env.get("SUPABASE_URL"), anon=Deno.env.get("SUPABASE_ANON_KEY"), service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({error:"Login service is not configured."},500);
  let body: { staff_name?: string; password?: string }; try { body=await req.json(); } catch { return json({error:"Invalid login request."},400); }
  const staffName=String(body.staff_name||"").trim(), password=String(body.password||"");
  if (!staffName || !password || staffName.length>100 || password.length>200) return json({error:"Enter your full staff name and password."},400);
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:profiles,error:profileError}=await admin.from("profiles").select("id,active,role").eq("full_name",staffName).limit(2);
  if (profileError || !profiles || profiles.length!==1) return json({error:profiles?.length>1?"More than one staff account has this name. Please ask management to make the names unique.":"Invalid staff name or password."},401);
  const profile=profiles[0];
  if (!profile.active || !["staff","supervisor","management","admin"].includes(profile.role)) return json({error:"Invalid staff name or password."},401);
  const {data:userData,error:userError}=await admin.auth.admin.getUserById(profile.id), email=userData?.user?.email;
  if (userError || !email) return json({error:"This staff account needs management assistance."},401);
  const client=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await client.auth.signInWithPassword({email,password});
  if(error || !data.session) return json({error:"Invalid staff name or password."},401);
  return json({session:data.session});
});