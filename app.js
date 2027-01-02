// PONTOON CUSTOMER CRM — Supabase client-side app.
// Only the Supabase publishable/anon key belongs in browser code. Never use service_role here.
const SUPABASE_URL = "https://kgdeppfywumdcugieotz.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_MRibeOGUvRRqXFVI2wWlaw_8xBm-kPM";
const $ = id => document.getElementById(id);
const db = window.supabase?.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
let currentUser=null, profile=null, selectedCustomer=null;
const isManager=()=>!!profile&&["supervisor","management","admin"].includes(profile.role);
const today=()=>new Date().toISOString().slice(0,10);
const money=n=>"$"+Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const dateAgo=days=>{const d=new Date();d.setDate(d.getDate()-days);return d.toISOString().slice(0,10)};
function say(id,msg,error=false){const el=$(id);if(el){el.textContent=msg;el.classList.toggle("error",error)}}
if(!db)$("setupNotice").classList.remove("hidden");
["visitDate","spendDate","bookingDate"].forEach(id=>$(id).value=today());

function authTab(which){document.querySelectorAll(".auth-tab").forEach(b=>b.classList.toggle("active",b.dataset.authTab===which));$("loginForm").classList.toggle("hidden",which!=="login");$("registerForm").classList.toggle("hidden",which!=="register")}
function showPasswordRecovery(){
  $("loginForm").classList.add("hidden");
  $("registerForm").classList.add("hidden");
  $("passwordRecoveryForm").classList.remove("hidden");
  document.querySelector(".auth-switch").classList.add("hidden");
  say("passwordRecoveryMessage","Enter a new password for your staff account.");
}
db.auth.onAuthStateChange((event)=>{
  if(event==="PASSWORD_RECOVERY") showPasswordRecovery();
});
$("passwordRecoveryForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const password=$("newPassword").value;
  if(password!==$("confirmNewPassword").value){say("passwordRecoveryMessage","Passwords do not match.",true);return}
  if(password.length<8){say("passwordRecoveryMessage","Password must be at least 8 characters.",true);return}
  say("passwordRecoveryMessage","Updating password…");
  const {error}=await db.auth.updateUser({password});
  if(error){say("passwordRecoveryMessage",error.message,true);return}
  $("passwordRecoveryForm").reset();
  $("passwordRecoveryForm").classList.add("hidden");
  document.querySelector(".auth-switch").classList.remove("hidden");
  authTab("login");
  say("loginMessage","Password updated successfully. Please sign in with your new password.");
  await db.auth.signOut();
});
document.querySelectorAll(".auth-tab").forEach(b=>b.addEventListener("click",()=>authTab(b.dataset.authTab)));

async function loadProfile(){
  const {data,error}=await db.from("profiles").select("id,full_name,staff_id,email,role,active,avatar_path").eq("id",currentUser.id).single();
  if(error||!data)throw new Error("Staff profile not found. Contact management.");
  if(data.active!==true)throw new Error("Your staff account is inactive. Contact management.");
  if(!["staff","supervisor","management","admin"].includes(data.role))throw new Error("Invalid staff role.");
  profile=data;
}

function staffInitials(name){return (name||"P").trim().split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase()}
async function staffPhotoUrl(path){if(!path)return null;const {data,error}=await db.storage.from("pontoon-staff-photos").createSignedUrl(path,3600);return error?null:data?.signedUrl||null}
async function renderHeaderAvatar(){
 const img=$("headerAvatar");if(!img)return;
 img.hidden=true;img.removeAttribute("src");
 if(profile?.avatar_path){const url=await staffPhotoUrl(profile.avatar_path);if(url){img.src=url;img.hidden=false}}
}
function renderStaffAvatar(){
 const img=$("staffProfilePreview"),initials=$("staffProfileInitials");if(!img||!initials)return;
 img.hidden=true;img.removeAttribute("src");initials.hidden=false;
 initials.textContent=staffInitials(profile?.full_name);
 if(profile?.avatar_path)staffPhotoUrl(profile.avatar_path).then(url=>{if(url){img.src=url;img.hidden=false;initials.hidden=true}});
}
function openStaffProfile(){$("staffProfileName").value=profile?.full_name||"";$("staffProfilePhoto").value="";say("staffProfileMessage","");$("staffProfileModal").classList.remove("hidden");renderStaffAvatar()}
function closeStaffProfile(){$("staffProfileModal").classList.add("hidden")}
$("openStaffProfile").addEventListener("click",openStaffProfile);$("closeStaffProfile").addEventListener("click",closeStaffProfile);$("cancelStaffProfile").addEventListener("click",closeStaffProfile);
$("saveStaffProfile").addEventListener("click",async()=>{
 const name=$("staffProfileName").value.trim(),file=$("staffProfilePhoto").files?.[0];
 if(!name){say("staffProfileMessage","Please enter your full name.",true);return}
 if(file&&!["image/jpeg","image/png","image/webp"].includes(file.type)){say("staffProfileMessage","Use JPG, PNG or WebP.",true);return}
 if(file&&file.size>5*1024*1024){say("staffProfileMessage","Photo must be 5 MB or smaller.",true);return}
 say("staffProfileMessage","Saving profile…");
 let path=profile.avatar_path||null;
 if(file){const ext=({"image/jpeg":"jpg","image/png":"png","image/webp":"webp"})[file.type];path=currentUser.id+"/"+crypto.randomUUID()+"."+ext;const {error}=await db.storage.from("pontoon-staff-photos").upload(path,file,{contentType:file.type,upsert:false});if(error){say("staffProfileMessage",error.message,true);return}}
 const {data,error}=await db.from("profiles").update({full_name:name,avatar_path:path}).eq("id",currentUser.id).select("id,full_name,staff_id,email,role,active,avatar_path").single();
 if(error){if(file&&path)await db.storage.from("pontoon-staff-photos").remove([path]);say("staffProfileMessage",error.code==="23505"?"That staff name is already in use. Please choose a unique name for login.":error.message,true);return}
 const old=profile.avatar_path;profile=data;if(file&&old&&old!==path)await db.storage.from("pontoon-staff-photos").remove([old]);
 $("headerUser").textContent=profile.full_name;renderHeaderAvatar();$("welcomeLine").textContent="Signed in as "+profile.full_name;renderStaffAvatar();$("staffProfilePhoto").value="";say("staffProfileMessage","Profile updated successfully.");
});

function showApp(){
  $("authView").classList.add("hidden");$("appView").classList.remove("hidden");$("logoutBtn").classList.remove("hidden");
  $("headerUser").textContent=profile.full_name||currentUser.email;
  renderHeaderAvatar();renderStaffAvatar();$("welcomeLine").textContent=`Signed in as ${profile.full_name||currentUser.email}`;$("roleBadge").textContent=profile.role.toUpperCase();
  document.querySelectorAll(".manager-only").forEach(x=>x.classList.toggle("hidden",!isManager()));
  $("customerScope").textContent=isManager()?"Management view: all customers allowed by policy.":"Staff view: only customers you registered.";
  $("welcomeMenu").classList.remove("hidden");
  document.querySelectorAll("#appView .page, #appView .page-heading, #appView .main-nav").forEach(x=>x.classList.add("hidden"));
  document.querySelectorAll(".welcome-menu-item.manager-only").forEach(x=>x.classList.toggle("hidden",!isManager()));
  document.querySelectorAll(".welcome-menu-item[data-welcome-page]").forEach(x=>x.classList.toggle("hidden",profile.role==="staff"&&!["customers","visits","bookings","percentage"].includes(x.dataset.welcomePage)));
  document.querySelectorAll(".admin-management-only").forEach(x=>x.classList.toggle("hidden",!["management","admin"].includes(profile.role)));
}
function goPage(page){
  const allowed=profile?.role==="staff"?["customers","visits","bookings","percentage"]:["overview","customers","visits","bookings","percentage"];
  if(isManager())allowed.push("bans");
  if(["management","admin"].includes(profile?.role))allowed.push("staff","pontoon-pr");
  if(!allowed.includes(page))return;
  $("welcomeMenu").classList.add("hidden");
  document.querySelectorAll("#appView .page").forEach(x=>x.classList.add("hidden"));
  const selected=$("page-"+page);
  if(!selected)return;
  selected.classList.remove("hidden");
  document.querySelectorAll("#appView .page-heading").forEach(x=>x.classList.remove("hidden"));
  document.querySelectorAll("#appView .main-nav").forEach(x=>x.classList.add("hidden"));
  document.querySelectorAll(".nav-btn").forEach(x=>x.classList.toggle("active",x.dataset.page===page));
  $("pageTitle").textContent="Management Overview";
  const functionTitle=({overview:"Dashboard",customers:"Customer Database",visits:"Visit History",bookings:"VIP Booking",bans:"Ban & Incident Review",staff:"Staff Account","pontoon-pr":"Pontoon PR",percentage:"Percentage Performance"})[page]||"";
  const subtitle=$("selectedFunctionTitle");
  subtitle.textContent=functionTitle;
  subtitle.classList.toggle("hidden",!functionTitle||page==="overview");
  if(page==="overview")loadDashboard();
  if(page==="customers")loadCustomers();
  if(page==="percentage")loadPercentagePerformance();
  if(page==="bookings")loadBookings();
  if(page==="bans"&&isManager())loadBanCases();
  if(page==="staff"&&["management","admin"].includes(profile?.role))loadStaff();
  if(page==="pontoon-pr"&&["management","admin"].includes(profile?.role))loadPontoonPR();
}
document.querySelectorAll(".nav-btn").forEach(b=>b.addEventListener("click",()=>goPage(b.dataset.page)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>goPage(b.dataset.go)));
document.querySelectorAll("[data-welcome-page]").forEach(b=>b.addEventListener("click",()=>goPage(b.dataset.welcomePage)));
$("backToMenuBtn").addEventListener("click",()=>{
  document.querySelectorAll("#appView .page").forEach(x=>x.classList.add("hidden"));
  document.querySelectorAll("#appView .page-heading, #appView .main-nav").forEach(x=>x.classList.add("hidden"));
  $("welcomeMenu").classList.remove("hidden");
});

$("registerForm").addEventListener("submit",async e=>{
  e.preventDefault();const password=$("registerPassword").value;if(password!==$("registerConfirm").value){say("registerMessage","Passwords do not match.",true);return}
  say("registerMessage","Creating account…");
  const {data,error}=await db.auth.signUp({email:$("registerEmail").value.trim().toLowerCase(),password,options:{data:{full_name:$("registerName").value.trim(),staff_id:$("registerStaffId").value.trim()}}});
  if(error){say("registerMessage",error.message,true);return}
  if(data.session){currentUser=data.user;try{await loadProfile();showApp()}catch(err){say("registerMessage",err.message,true)}}
  else{say("registerMessage","Account created. Verify your email if confirmation is enabled, then log in.");authTab("login")}
});
$("loginForm").addEventListener("submit",async e=>{
  e.preventDefault();say("loginMessage","Signing in…");
  const response=await fetch(SUPABASE_URL+"/functions/v1/staff-id-login",{method:"POST",headers:{"Content-Type":"application/json","apikey":SUPABASE_ANON_KEY},body:JSON.stringify({staff_name:$("loginStaffName").value.trim(),password:$("loginPassword").value})});
  const result=await response.json().catch(()=>({error:"Unable to sign in. Please try again."}));
  if(!response.ok||!result.session){say("loginMessage",result.error||"Invalid staff name or password.",true);return}
  const {data,error}=await db.auth.setSession({access_token:result.session.access_token,refresh_token:result.session.refresh_token});
  if(error||!data.user){say("loginMessage",error?.message||"Unable to start your session.",true);return}
  currentUser=data.user;
  if(currentUser.user_metadata?.password_change_required){showMandatoryPasswordChange();return}
  try{await loadProfile();showApp()}catch(err){await db.auth.signOut();currentUser=null;say("loginMessage",err.message,true)}
});
function showMandatoryPasswordChange(){
  $("loginForm").classList.add("hidden");$("registerForm").classList.add("hidden");$("passwordRecoveryForm").classList.add("hidden");
  $("mandatoryPasswordChangeForm").classList.remove("hidden");document.querySelector(".auth-switch").classList.add("hidden");
  say("mandatoryPasswordMessage","For account security, create your own password before continuing.");
}
$("mandatoryPasswordChangeForm").addEventListener("submit",async e=>{
  e.preventDefault();const password=$("mandatoryNewPassword").value;
  if(password.length<8){say("mandatoryPasswordMessage","Use at least 8 characters.",true);return}
  if(password!==$("mandatoryConfirmPassword").value){say("mandatoryPasswordMessage","Passwords do not match.",true);return}
  say("mandatoryPasswordMessage","Updating your password…");
  const {data,error}=await db.auth.updateUser({password,data:{...(currentUser.user_metadata||{}),password_change_required:false}});
  if(error){say("mandatoryPasswordMessage",error.message,true);return}
  currentUser=data.user;try{await loadProfile();showApp()}catch(err){say("mandatoryPasswordMessage",err.message,true)}
});

$("logoutBtn").addEventListener("click",async()=>{await db.auth.signOut();location.reload()});


async function loadPrPerformance(venue,since){
  if(!["management","admin"].includes(profile?.role))return;
  const box=$("prPerformanceList");if(!box)return;
  let q=db.from("customers").select("created_by,created_at,venue").limit(10000);
  if(venue)q=q.eq("venue",venue);
  const {data,error}=await q;
  if(error){box.textContent=error.message;return}
  const rows=(data||[]).filter(c=>!since||c.created_at?.slice(0,10)>=since.slice(0,10));
  const counts=new Map();rows.forEach(c=>{if(c.created_by)counts.set(c.created_by,(counts.get(c.created_by)||0)+1)});
  const ids=[...counts.keys()];
  if(!ids.length){box.innerHTML="<p class='muted'>No PR registrations recorded for this period.</p>";return}
  const {data:staff,error:staffError}=await db.from("profiles").select("id,full_name,staff_id,role,active").in("id",ids);
  if(staffError){box.textContent=staffError.message;return}
  const ranked=(staff||[]).map(s=>({...s,registered:counts.get(s.id)||0})).sort((a,b)=>b.registered-a.registered);
  box.innerHTML=`<table><thead><tr><th>Rank</th><th>PR / Staff</th><th>Staff ID</th><th>Customers Registered</th><th>Status</th></tr></thead><tbody>${ranked.map((s,i)=>`<tr><td>${i+1}</td><td>${esc(s.full_name)}</td><td>${esc(s.staff_id||"—")}</td><td><b>${s.registered}</b></td><td>${s.active?"Active":"Inactive"}</td></tr>`).join("")}</tbody></table>`;
}

async function loadDashboard(){
  const venue=$("dashboardVenue").value,period=$("dashboardPeriod").value;
  const since=period==="all"?null:dateAgo(Number(period));
  let cq=db.from("customers").select("*").order("created_at",{ascending:false}).limit(5000);
  let vq=db.from("customer_visits").select("*").order("visit_date",{ascending:false}).limit(10000);
  let sq=db.from("customer_spending").select("*").limit(10000);
  if(venue){cq=cq.eq("venue",venue);vq=vq.eq("venue",venue);sq=sq.eq("venue",venue)}
  const [cr,vr,sr]=await Promise.all([cq,vq,sq]);
  const error=cr.error||vr.error||sr.error;
  if(error){$("topCustomers").textContent="Dashboard data error: "+error.message;return}
  const customers=cr.data||[],allVisits=vr.data||[],spend=sr.data||[];
  if(isManager()){
    const {data:cases}=await db.from("customer_ban_cases").select("status,ban_start,ban_end");
    const now=new Date().toISOString(),rows=cases||[];
    $("pendingBanCount").textContent=rows.filter(x=>x.status==="pending").length;
    $("activeBanCount").textContent=rows.filter(x=>x.status==="banned"&&x.ban_start<=now&&(!x.ban_end||x.ban_end>now)).length;
  }
  const periodVisits=since?allVisits.filter(v=>v.visit_date>=since):allVisits;
  const periodCustomerIds=new Set(periodVisits.map(v=>v.customer_id));
  const visitsByCustomer=new Map();
  allVisits.forEach(v=>visitsByCustomer.set(v.customer_id,(visitsByCustomer.get(v.customer_id)||0)+1));
  const returning=[...visitsByCustomer.values()].filter(n=>n>=2).length;
  const totalSpend=spend.reduce((n,x)=>n+Number(x.amount||0),0);
  $("statCustomers").textContent=customers.length.toLocaleString();
  $("statVisits").textContent=periodVisits.length.toLocaleString();
  $("statReturning").textContent=returning.toLocaleString();
  $("statAverage").textContent=money(allVisits.length?totalSpend/allVisits.length:0);
  $("visitsPeriodLabel").textContent=since?`From ${since} · ${periodCustomerIds.size} unique visitors`:`All time · ${periodCustomerIds.size} unique visitors`;
  const byId=new Map(customers.map(c=>[c.id,c]));
  const spendingByCustomer=new Map();
  allVisits.forEach(v=>spendingByCustomer.set(v.customer_id,(spendingByCustomer.get(v.customer_id)||0)+Number(v.total_spending||0)));
  // Use the separate spending ledger only when no visit-level spending has been recorded for that customer,
  // avoiding double-counting the same visit spend in both tables.
  spend.forEach(x=>{if(!spendingByCustomer.get(x.customer_id))spendingByCustomer.set(x.customer_id,(spendingByCustomer.get(x.customer_id)||0)+Number(x.amount||0))});
  const ranked=[...visitsByCustomer.entries()].map(([id,count])=>({id,count,totalSpend:spendingByCustomer.get(id)||0}))
    .sort((a,b)=>b.count-a.count||b.totalSpend-a.totalSpend);
  const positions=ranked.slice(1,3);
  $("topCustomers").innerHTML=positions.length?positions.map(item=>{const c=byId.get(item.id);const rank=ranked.findIndex(x=>x.id===item.id)+1;return `<div class="rank-row"><span class="rank-number">${rank}</span><div class="rank-info"><b>${esc(c?.full_name||"Customer")}</b><small>${esc(c?.customer_code||"")} · ${esc(c?.venue||"")}</small></div><strong>${item.count} visits · ${money(item.totalSpend)}</strong></div>`}).join(""):"<div class='empty'>Not enough customer visit records yet to show second and third place.</div>";
  const newCustomers=customers.filter(c=>since&&c.created_at?.slice(0,10)>=since).length;
  const firstTime=periodVisits.filter(v=>visitsByCustomer.get(v.customer_id)===1).length;
  const unique=periodCustomerIds.size;
  $("activityMetrics").innerHTML=metricRow("Unique visitors",unique)+metricRow("New profiles",newCustomers)+metricRow("First recorded visits",firstTime)+metricRow("Repeat visits",Math.max(0,periodVisits.length-firstTime));
  const cats=countBy(customers,"customer_category");
  $("categoryMetrics").innerHTML=cats.length?cats.map(x=>metricRow(x[0],x[1])).join(""):"<p class='muted small'>No category data.</p>";
  const music=countBy(customers,"preferred_music").slice(0,4),services=countBy(customers,"preferred_service").slice(0,4);
  $("preferenceMetrics").innerHTML=[...music.map(x=>metricRow("Music · "+x[0],x[1])),...services.map(x=>metricRow("Service · "+x[0],x[1]))].join("")||"<p class='muted small'>No preference data.</p>";
  loadExtendedDashboard();
  loadPrPerformance(venue,since);
}
async function loadExtendedDashboard(){const {data,error}=await db.from("customers").select("id,customer_code,full_name,phone,customer_category,nationality,birthday,created_at");if(error){$("birthdayAlerts").textContent=error.message;return}const rows=data||[],now=new Date(),monthStart=new Date(now.getFullYear(),now.getMonth(),1).toISOString().slice(0,10);$("statVip").textContent=rows.filter(c=>["VIP","VVIP"].includes((c.customer_category||"").toUpperCase())).length.toLocaleString();$("statRegular").textContent=rows.filter(c=>(c.customer_category||"").toUpperCase()==="REGULAR").length.toLocaleString();$("statNewMonth").textContent=rows.filter(c=>(c.created_at||"").slice(0,10)>=monthStart).length.toLocaleString();$("nationalityMetrics").innerHTML=countBy(rows,"nationality").slice(0,8).map(x=>metricRow(x[0],x[1])).join("")||"<p class='muted small'>No nationality data.</p>";const months=[];for(let n=5;n>=0;n--){const d=new Date(now.getFullYear(),now.getMonth()-n,1),key=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");months.push({key,label:d.toLocaleString("en",{month:"short"}),count:rows.filter(c=>(c.created_at||"").slice(0,7)===key).length})}const max=Math.max(1,...months.map(x=>x.count));$("registrationTrend").innerHTML=months.map(m=>"<div class='trend-col'><b>"+m.count+"</b><span class='trend-track'><i style='height:"+Math.max(4,m.count/max*100)+"%'></i></span><small>"+m.label+"</small></div>").join("");const birthdays=rows.filter(c=>c.birthday).map(c=>{const b=new Date(c.birthday+"T00:00:00");let next=new Date(now.getFullYear(),b.getMonth(),b.getDate());if(next<new Date(now.getFullYear(),now.getMonth(),now.getDate()))next.setFullYear(now.getFullYear()+1);return {...c,days:Math.round((next-new Date(now.getFullYear(),now.getMonth(),now.getDate()))/86400000)}}).filter(c=>c.days<=30).sort((a,b)=>a.days-b.days);$("birthdayAlerts").innerHTML=birthdays.length?birthdays.map(c=>"<div class='birthday-row'><div><b>"+esc(c.full_name)+"</b><small>"+esc(c.customer_code)+" · "+esc(c.phone)+"</small></div><strong>"+(c.days===0?"Today":c.days+" days")+"</strong></div>").join(""):"<p class='muted small'>No birthdays in the next 30 days.</p>";
}
function countBy(rows,key){const m=new Map();rows.forEach(x=>{const k=x[key]||"Not specified";m.set(k,(m.get(k)||0)+1)});return [...m.entries()].sort((a,b)=>b[1]-a[1])}
function metricRow(label,value){return `<div class="metric-row"><span>${esc(label)}</span><b>${Number(value).toLocaleString()}</b></div>`}
$("dashboardVenue").addEventListener("change",loadDashboard);$("dashboardPeriod").addEventListener("change",loadDashboard);$("refreshDashboard").addEventListener("click",loadDashboard);

function customerMarkup(c){return `<tr><td><b>${esc(c.customer_code)}</b></td><td><strong>${esc(c.full_name)}</strong><div class="muted">${esc(c.phone)}</div></td><td>${esc(c.venue)}</td><td>${esc(c.customer_category||"—")}</td><td>${esc(c.nationality||"—")}</td><td><button class="table-action" data-customer="${c.id}">View profile</button></td><td><button class="table-action danger" data-remove-customer="${c.id}" type="button">Remove</button></td></tr>`}
async function searchCustomers(term,venue=""){
  let q=db.from("customers").select("*").order("created_at",{ascending:false}).limit(500);
  if(venue)q=q.eq("venue",venue);
  if(profile?.role==="staff")q=q.eq("created_by",currentUser.id);
  if(term){const t=term.replace(/[,%()]/g," ").trim();q=q.or(`full_name.ilike.%${t}%,phone.ilike.%${t}%,customer_code.ilike.%${t}%`)}
  return await q;
}
async function removeCustomer(id){
  const {data:customer,error:lookupError}=await db.from("customers").select("id,customer_code,full_name").eq("id",id).single();
  if(lookupError||!customer){alert(lookupError?.message||"Customer record not found.");return}
  if(!confirm(`Remove customer ${customer.customer_code||""} — ${customer.full_name||"this customer"}? This action cannot be undone.`))return;
  const {data,error}=await db.from("customers").delete().eq("id",id).select("id");
  if(error){alert("Could not remove customer: "+error.message);return}
  if(!data?.length){alert("Customer was not removed. Your account may not have permission to delete this record.");return}
  if(selectedCustomer?.id===id){selectedCustomer=null;$("customerDetail").classList.add("hidden");$("customerEditor").classList.add("hidden")}
  await loadCustomers();
  if(typeof loadDashboard==="function")await loadDashboard();
}
async function loadCustomers(){
  const box=$("customerList");box.innerHTML="<p class='muted'>Loading customer records…</p>";
  const {data,error}=await searchCustomers($("customerSearch").value.trim(),$("venueFilter").value);
  if(error){box.textContent=error.message;return}
  if(!data?.length){box.innerHTML="<div class='empty'>No matching customers. Register a new customer if this is their first visit.</div>";return}
  box.innerHTML=`<table><thead><tr><th>Customer ID</th><th>Customer</th><th>Club</th><th>Category</th><th>Nationality</th><th>Profile</th><th>Remove</th></tr></thead><tbody>${data.map(customerMarkup).join("")}</tbody></table>`;
  box.querySelectorAll("[data-customer]").forEach(b=>b.addEventListener("click",()=>openCustomer(b.dataset.customer)));
  box.querySelectorAll("[data-remove-customer]").forEach(b=>b.addEventListener("click",()=>removeCustomer(b.dataset.removeCustomer)));
}
$("customerSearch").addEventListener("input",loadCustomers);$("venueFilter").addEventListener("change",loadCustomers);
$("showCustomerForm").addEventListener("click",()=>{resetCustomerForm();$("customerEditor").classList.remove("hidden");$("customerDetail").classList.add("hidden")});
$("closeCustomerForm").addEventListener("click",()=>$("customerEditor").classList.add("hidden"));$("closeDetailBtn").addEventListener("click",()=>$("customerDetail").classList.add("hidden"));
function resetCustomerForm(){ $("customerForm").reset();$("customerId").value="";$("customerCode").value="Generated automatically";$("customerFormTitle").textContent="Customer registration";$("customerMessage").textContent=""; }
$("customerForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const id=$("customerId").value,phone=$("customerPhone").value.trim();
  if(!id){
    const dup=await db.from("customers").select("id,customer_code,full_name").eq("phone",phone).limit(1);
    if(dup.data?.length){say("customerMessage",`This contact already exists (${dup.data[0].customer_code} · ${dup.data[0].full_name}). Search and open the existing profile instead of registering again.`,true);return}
  }
  const payload={full_name:$("customerName").value.trim(),phone,gender:$("customerGender").value||null,email_address:$("customerEmail").value.trim()||null,assigned_pr:$("customerAssignedPr").value||null,age:Number($("customerAge").value),nationality:$("customerNationality").value.trim(),occupation:$("customerOccupation").value.trim(),preferred_music:$("customerMusic").value,preferred_service:$("customerService").value,social_media:$("customerSocial").value.trim()||null,social_media_account:$("customerSocialAccount").value.trim()||null,venue:$("customerVenue").value,customer_category:$("customerCategory").value,customer_source:$("customerSource").value||null,birthday:$("customerBirthday").value||null};
  const note=$("customerNotes").value.trim();
  let result;
  if(id)result=await db.from("customers").update(payload).eq("id",id);
  else result=await db.from("customers").insert({...payload,owner_staff_id:currentUser.id,created_by:currentUser.id}).select("id").single();
  if(result.error){say("customerMessage",result.error.message,true);return}
  const newId=id||result.data?.id;
  if(note&&!id){const n=await db.from("customer_notes").insert({customer_id:newId,note,created_by:currentUser.id});if(n.error)say("customerMessage","Customer saved, but note could not be saved: "+n.error.message,true)}
  say("customerMessage",id?"Customer profile updated.":"Customer registered successfully. Customer ID has been generated.");
  await loadCustomers();await loadDashboard();
  if(newId)await openCustomer(newId);
});
async function openCustomer(id){
  const {data,error}=await db.from("customers").select("*").eq("id",id).single();if(error){alert(error.message);return}
  selectedCustomer=data;$("customerEditor").classList.add("hidden");$("customerDetail").classList.remove("hidden");
  $("detailName").textContent=data.full_name;$("detailMeta").textContent=`${data.customer_code} · ${data.phone} · ${data.venue}`;
  $("customerId").value=data.id;$("customerCode").value=data.customer_code;$("customerName").value=data.full_name;$("customerPhone").value=data.phone;$("customerGender").value=data.gender||"";$("customerEmail").value=data.email_address||"";$("customerAssignedPr").value=data.assigned_pr||"";$("customerAge").value=data.age??"";
  $("customerNationality").value=data.nationality||"";$("customerOccupation").value=data.occupation||"";$("customerMusic").value=data.preferred_music||"";$("customerService").value=data.preferred_service||"";
  $("customerSocial").value=data.social_media||"";$("customerSocialAccount").value=data.social_media_account||"";$("customerVenue").value=data.venue;$("customerCategory").value=data.customer_category||"";
  $("customerSource").value=data.customer_source||"";$("customerBirthday").value=data.birthday||"";
  $("visitVenue").value=data.venue;$("spendVenue").value=data.venue;
  $("detailFields").innerHTML=[["Age",data.age],["Nationality",data.nationality],["Occupation",data.occupation],["Preferred music",data.preferred_music],["Preferred service",data.preferred_service],["Social media",`${data.social_media||"—"} ${data.social_media_account||""}`],["Customer category",data.customer_category],["Customer source",data.customer_source],["Birthday",data.birthday]].map(([k,v])=>`<div><small>${esc(k)}</small><b>${esc(v||"—")}</b></div>`).join("");
  await refreshCustomerPhoto();
  await loadCustomerHistory(id);
  await loadCustomerBanStatus(id);
}
$("editCustomerBtn").addEventListener("click",()=>{$("customerFormTitle").textContent="Edit customer profile";$("customerEditor").classList.remove("hidden");$("customerDetail").classList.add("hidden")});
async function refreshCustomerPhoto(){
  const img=$("customerPhotoPreview");
  img.hidden=true;img.removeAttribute("src");
  if(!selectedCustomer?.photo_path)return;
  const {data,error}=await db.storage.from("pontoon-customer-photos").createSignedUrl(selectedCustomer.photo_path,3600);
  if(error){say("customerPhotoMessage","Photo could not be loaded: "+error.message,true);return}
  img.src=data.signedUrl;img.hidden=false;
}
$("uploadCustomerPhotoBtn").addEventListener("click",async()=>{
  if(!selectedCustomer){say("customerPhotoMessage","Open a customer profile first.",true);return}
  const file=$("customerPhotoInput").files?.[0];
  if(!file){say("customerPhotoMessage","Please choose a photo first.",true);return}
  const allowed=["image/jpeg","image/png","image/webp"];
  if(!allowed.includes(file.type)){say("customerPhotoMessage","Please use JPG, PNG or WebP.",true);return}
  if(file.size>5*1024*1024){say("customerPhotoMessage","Photo must be 5 MB or smaller.",true);return}
  say("customerPhotoMessage","Uploading photo…");
  const ext=({ "image/jpeg":"jpg","image/png":"png","image/webp":"webp"})[file.type];
  const path=`${selectedCustomer.id}/${Date.now()}.${ext}`;
  const {error:uploadError}=await db.storage.from("pontoon-customer-photos").upload(path,file,{contentType:file.type,upsert:false});
  if(uploadError){say("customerPhotoMessage",uploadError.message,true);return}
  const oldPath=selectedCustomer.photo_path;
  const {error:updateError}=await db.from("customers").update({photo_path:path}).eq("id",selectedCustomer.id);
  if(updateError){
    await db.storage.from("pontoon-customer-photos").remove([path]);
    say("customerPhotoMessage","Photo uploaded but customer record was not updated: "+updateError.message,true);return;
  }
  selectedCustomer.photo_path=path;
  if(oldPath)await db.storage.from("pontoon-customer-photos").remove([oldPath]);
  $("customerPhotoInput").value="";
  await refreshCustomerPhoto();
  say("customerPhotoMessage","Customer photo saved successfully.");
});
async function loadCustomerHistory(id){
  const [vr,sr]=await Promise.all([db.from("customer_visits").select("*").eq("customer_id",id).order("visit_date",{ascending:false}),db.from("customer_spending").select("*").eq("customer_id",id).order("spend_date",{ascending:false})]);
  if(vr.error||sr.error){say("visitMessage",vr.error?.message||sr.error?.message,true);return}
  const visits=vr.data||[],spends=sr.data||[],total=spends.reduce((n,x)=>n+Number(x.amount||0),0);
  $("detailVisits").textContent=`${visits.length} visits`;$("detailSpending").textContent=money(total);$("detailAverage").textContent=money(visits.length?total/visits.length:0);
  $("visitHistory").innerHTML=visits.length?visits.map(v=>`<div class="history-item"><b>${esc(v.visit_date)} · ${esc(v.venue)}</b>${Number(v.guest_count)} guest(s)<div class="muted">${esc(v.visit_notes||"")}</div></div>`).join(""):"<p class='muted small'>No visit records yet.</p>";
  $("spendingHistory").innerHTML=spends.length?spends.map(s=>`<div class="history-item"><b>${money(s.amount)} · ${esc(s.spend_date)}</b>${esc(s.venue)} · ${esc(s.spending_category)}<div class="muted">${esc(s.description||"")}</div></div>`).join(""):"<p class='muted small'>No spending records yet.</p>";
}

async function loadCustomerBanStatus(customerId){
  const box=$("customerBanStatus");box.className="ban-status";box.textContent="Checking customer status…";
  const {data,error}=await db.from("customer_ban_cases").select("id,status,ban_start,ban_end,decision_reason,incident_type").eq("customer_id",customerId).in("status",["banned","pending"]).order("created_at",{ascending:false}).limit(5);
  if(error){box.textContent="Ban status unavailable: "+error.message;return}
  const now=new Date().toISOString();
  const active=(data||[]).find(x=>x.status==="banned"&&x.ban_start<=now&&(!x.ban_end||x.ban_end>now));
  const pending=(data||[]).find(x=>x.status==="pending");
  if(active){box.classList.add("banned");box.innerHTML=`<b>ACTIVE BAN</b><br>Reason: ${esc(active.incident_type)} · Until: ${active.ban_end?esc(active.ban_end.slice(0,10)):"Permanent"}<br>${esc(active.decision_reason||"")}`; $("visitForm").classList.add("hidden");}
  else if(pending){box.textContent="PENDING INCIDENT REVIEW — management decision required."; $("visitForm").classList.remove("hidden");}
  else{box.classList.add("clear");box.textContent="No active ban recorded."; $("visitForm").classList.remove("hidden");}
}
$("incidentForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!selectedCustomer)return;
  const {error}=await db.from("customer_ban_cases").insert({
    customer_id:selectedCustomer.id,incident_at:$("incidentDate").value,
    incident_type:$("incidentType").value,severity:$("incidentSeverity").value,
    requested_action:$("incidentAction").value,description:$("incidentDescription").value.trim(),
    evidence_notes:$("incidentEvidence").value.trim()||null,status:"pending",reported_by:currentUser.id
  });
  if(error){say("incidentMessage",error.message,true);return}
  say("incidentMessage","Incident report submitted. Management review is required before a ban takes effect.");
  e.target.reset();await loadCustomerBanStatus(selectedCustomer.id);
});
async function loadBanCases(){
  if(!isManager())return;
  const box=$("banCasesList");box.innerHTML="<p class='muted'>Loading incident reports…</p>";
  const {data,error}=await db.from("customer_ban_cases").select("*, customers(customer_code,full_name,phone)").order("created_at",{ascending:false}).limit(300);
  if(error){box.textContent=error.message+" — run the customer ban migration first.";return}
  if(!data?.length){box.innerHTML="<div class='empty'>No customer incident reports yet.</div>";return}
  box.innerHTML=data.map(c=>`<article class="ban-case"><div class="ban-case-head"><div><b>${esc(c.customers?.full_name||"Customer")}</b><div class="muted small">${esc(c.customers?.customer_code||"")} · ${esc(c.customers?.phone||"")} · ${esc(c.incident_at||"")}</div></div><span class="status-pill ${c.status==="banned"?"inactive":""}">${esc(c.status.toUpperCase())}</span></div><p><b>${esc(c.incident_type)}</b> · ${esc(c.severity)} · Requested: ${esc(c.requested_action)}<br>${esc(c.description)}<br><span class="muted">Evidence / witnesses: ${esc(c.evidence_notes||"Not provided")}</span></p>${c.status==="pending"?`<div class="ban-actions"><select id="banDuration-${c.id}"><option value="30">Approve 30-day ban</option><option value="90">Approve 90-day ban</option><option value="365">Approve 1-year ban</option><option value="permanent">Approve permanent ban</option></select><input id="banReason-${c.id}" placeholder="Management decision reason" maxlength="500"><button class="danger-btn" data-approve="${c.id}">Approve ban</button><button class="btn btn-outline" data-reject="${c.id}">Reject ban request</button><button class="btn btn-outline" data-warn="${c.id}">Warning only</button></div>`:`<p class="muted small">Decision: ${esc(c.decision_reason||"—")} · ${esc(c.ban_start||"")} → ${esc(c.ban_end||"Permanent / not set")}</p>`}</article>`).join("");
  box.querySelectorAll("[data-approve]").forEach(b=>b.addEventListener("click",()=>decideBan(b.dataset.approve,"banned")));
  box.querySelectorAll("[data-reject]").forEach(b=>b.addEventListener("click",()=>decideBan(b.dataset.reject,"rejected")));
  box.querySelectorAll("[data-warn]").forEach(b=>b.addEventListener("click",()=>decideBan(b.dataset.warn,"warning")));
}
async function decideBan(id,status){
  const duration=$("banDuration-"+id)?.value||"30",reason=$("banReason-"+id)?.value.trim()||"Management decision";
  if(status==="banned"&&!confirm("Confirm this customer ban? This decision will be recorded."))return;
  let banEnd=null;if(status==="banned"&&duration!=="permanent"){const d=new Date();d.setDate(d.getDate()+Number(duration));banEnd=d.toISOString()}
  const update={status,decision_reason:reason,reviewed_by:currentUser.id,reviewed_at:new Date().toISOString(),ban_start:status==="banned"?new Date().toISOString():null,ban_end:status==="banned"?banEnd:null};
  const {error}=await db.from("customer_ban_cases").update(update).eq("id",id).eq("status","pending");
  if(error){alert(error.message);return}await loadBanCases();
}
$("refreshBans")?.addEventListener("click",loadBanCases);

$("visitForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!selectedCustomer)return;
  const banCheck=await db.from("customer_ban_cases").select("id").eq("customer_id",selectedCustomer.id).eq("status","banned").or(`ban_end.is.null,ban_end.gt.${new Date().toISOString()}`).limit(1);
  if(banCheck.data?.length){say("visitMessage","Visit blocked: this customer has an active ban. Contact management.",true);return}
  const paymentStatus=$("visitPaymentStatus").value;if(paymentStatus==="Cancelled"){say("visitMessage","Cancelled bookings are not recorded as visits.",true);return;}const payload={customer_id:selectedCustomer.id,venue:$("visitVenue").value,visit_date:$("visitDate").value,visit_time:$("visitTime").value||null,table_number:$("visitTable").value?Number($("visitTable").value):null,booking_type:$("visitBookingType").value,assigned_pr:$("visitAssignedPr").value||null,total_spending:Number($("visitTotalSpending").value||0),payment_status:paymentStatus,guest_count:Number($("visitGuests").value),visit_type:"Club visit",visit_notes:$("visitNotes").value.trim()||null,remarks:$("visitNotes").value.trim()||null,created_by:currentUser.id};
  const {error}=await db.from("customer_visits").insert(payload);if(error){say("visitMessage",error.message,true);return}
  say("visitMessage","Visit successfully recorded.");$("visitGuests").value=1;$("visitNotes").value="";$("visitDate").value=today();
  await loadCustomerHistory(selectedCustomer.id);await loadDashboard();
});
$("spendingForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!selectedCustomer)return;
  const amount=Number($("spendAmount").value);if(!Number.isFinite(amount)||amount<0){say("spendMessage","Enter a valid amount.",true);return}
  const {error}=await db.from("customer_spending").insert({customer_id:selectedCustomer.id,venue:$("spendVenue").value,spend_date:$("spendDate").value,amount,spending_category:$("spendCategory").value,description:$("spendDescription").value.trim()||null,recorded_by:currentUser.id});
  if(error){say("spendMessage",error.message,true);return}say("spendMessage","Spending saved.");$("spendAmount").value="";$("spendDescription").value="";$("spendDate").value=today();await loadCustomerHistory(selectedCustomer.id);await loadDashboard();
});

$("returningSearchBtn").addEventListener("click",searchReturning);
$("returningSearch").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();searchReturning()}});
async function searchReturning(){
  const term=$("returningSearch").value.trim(),box=$("returningResults");
  if(!term){box.innerHTML="<div class='empty'>Enter customer name, Customer ID or contact to search.</div>";return}
  box.innerHTML="<p class='muted'>Searching…</p>";
  const {data,error}=await searchCustomers(term);
  if(error){box.textContent=error.message;return}
  if(!data?.length){box.innerHTML="<div class='empty'>No matching customer found. Confirm the contact details before registering a new profile.</div>";return}
  const ids=data.map(c=>c.id);
  const {data:visitRows,error:visitError}=await db.from("customer_visits").select("customer_id").in("customer_id",ids);
  if(visitError){box.textContent=visitError.message;return}
  const visitCounts=new Map();(visitRows||[]).forEach(v=>visitCounts.set(v.customer_id,(visitCounts.get(v.customer_id)||0)+1));
  box.innerHTML=data.map(c=>`<div class="returning-card"><span><b>${esc(c.full_name)}</b><small>${esc(c.customer_code)} · ${esc(c.phone)} · ${esc(c.venue)}</small><small>${esc(c.nationality||"")} · ${esc(c.customer_category||"")}</small><small><b>${visitCounts.get(c.id)||0}</b> recorded visits before this check-in</small></span><button class="btn btn-primary" type="button" data-visit-again="${c.id}">Visit Again</button></div>`).join("");
  box.querySelectorAll("[data-visit-again]").forEach(b=>b.addEventListener("click",async()=>{
    const customer=data.find(c=>c.id===b.dataset.visitAgain);if(!customer)return;
    if(!confirm(`Confirm ${customer.full_name}'s return visit to ${customer.venue}?`))return;
    b.disabled=true;b.textContent="Recording…";
    const banCheck=await db.from("customer_ban_cases").select("id").eq("customer_id",customer.id).eq("status","banned").or(`ban_end.is.null,ban_end.gt.${new Date().toISOString()}`).limit(1);
    if(banCheck.error){b.disabled=false;b.textContent="Visit Again";alert(banCheck.error.message);return}
    if(banCheck.data?.length){b.disabled=false;b.textContent="Visit Again";alert("Visit blocked: this customer has an active ban. Contact management.");return}
    const payload={customer_id:customer.id,venue:customer.venue||"Pontoon Club",visit_date:today(),visit_time:null,guest_count:1,visit_type:"Club visit",booking_type:null,assigned_pr:customer.assigned_pr||null,total_spending:0,payment_status:"Not recorded",visit_notes:"Returning customer check-in",remarks:"Returning customer check-in",created_by:currentUser.id};
    const {error:insertError}=await db.from("customer_visits").insert(payload);
    if(insertError){b.disabled=false;b.textContent="Visit Again";alert(insertError.message);return}
    const count=(visitCounts.get(customer.id)||0)+1;visitCounts.set(customer.id,count);
    b.textContent="Visit Recorded ✓";
    const small=b.parentElement.querySelector("small:last-child");if(small)small.innerHTML=`<b>${count}</b> recorded visits including today`;
    alert(`Visit recorded successfully. Total recorded visits: ${count}.`);
  }));
}

async function loadBookings(){
  const box=$("bookingList");box.innerHTML="<p class='muted'>Loading…</p>";
  let query=db.from("vip_bookings").select("*").order("created_at",{ascending:false}).limit(300);
  if(profile?.role==="staff")query=query.eq("created_by",currentUser.id);
  const {data,error}=await query;
  if(error){box.textContent=error.message;return}
  if(!data?.length){box.innerHTML="<div class='empty'>No booking records found.</div>";return}
  box.innerHTML=`<table><thead><tr><th>Booking ID</th><th>Customer</th><th>Date</th><th>Club</th><th>Type</th><th>Table / Sofa No.</th><th>Guests</th><th>Status</th></tr></thead><tbody>${data.map(x=>`<tr><td>${esc(x.booking_id||"—")}</td><td><b>${esc(x.customer_name)}</b><div class="muted">${esc(x.phone)}</div></td><td>${esc(x.event_date)}</td><td>${esc(x.venue||"Pontoon Club")}</td><td>${esc(x.booking_type)}</td><td><b>${esc(x.table_number||"Not assigned")}</b></td><td>${Number(x.guest_count||0)}</td><td>${esc(x.status)}</td></tr>`).join("")}</tbody></table>`;
}
$("refreshBookings").addEventListener("click",loadBookings);
$("bookingForm").addEventListener("submit",async e=>{
  e.preventDefault();const minimum=Number($("bookingMinimum").value),deposit=Number($("bookingDeposit").value),guests=Number($("bookingGuests").value);
  if(minimum<0||deposit<0||deposit>minimum||guests<1){say("bookingMessage","Check guest count, minimum spend and deposit.",true);return}
  const banCustomer=await db.from("customers").select("id").eq("phone",$("bookingPhone").value.trim()).limit(1).maybeSingle();
  if(banCustomer.data?.id){const ban=await db.from("customer_ban_cases").select("id").eq("customer_id",banCustomer.data.id).eq("status","banned").or(`ban_end.is.null,ban_end.gt.${new Date().toISOString()}`).limit(1);if(ban.data?.length){say("bookingMessage","Booking blocked: this customer has an active ban. Contact management.",true);return}}
  const booking_id="PTV-"+today().replaceAll("-","")+"-"+Math.random().toString(36).slice(2,6).toUpperCase();
  const {error}=await db.from("vip_bookings").insert({booking_id,created_by:currentUser.id,customer_name:$("bookingCustomer").value.trim(),phone:$("bookingPhone").value.trim(),event_date:$("bookingDate").value,booking_time:$("bookingTime").value||null,booking_type:$("bookingType").value,table_number:$("bookingTable").value.trim(),guest_count:guests,minimum_spend:minimum,deposit,special_requests:$("bookingRequests").value.trim(),status:"Pending",venue:$("bookingVenue").value});
  if(error){say("bookingMessage",error.message,true);return}say("bookingMessage",`Booking ${booking_id} submitted.`);e.target.reset();$("bookingDate").value=today();$("bookingGuests").value=5;$("bookingTime").value="21:00";await loadBookings();
});

async function loadPontoonPR(){
  if(!["management","admin"].includes(profile?.role))return;
  const box=$("pontoonPRList");if(!box)return;
  box.innerHTML="<p class='muted'>Loading PR performance…</p>";
  const venue=$("prVenue").value,period=$("prPeriod").value,since=period==="all"?null:dateAgo(Number(period));
  let customersQuery=db.from("customers").select("id,created_by,owner_staff_id,created_at,venue").limit(10000);
  if(venue)customersQuery=customersQuery.eq("venue",venue);
  let visitsQuery=db.from("customer_visits").select("customer_id,visit_date,venue").limit(20000);
  if(venue)visitsQuery=visitsQuery.eq("venue",venue);
  const [staffResult,customersResult,visitsResult]=await Promise.all([
    db.from("profiles").select("id,full_name,staff_id,role,active").in("role",["staff","pr"]),
    customersQuery,visitsQuery
  ]);
  const error=staffResult.error||customersResult.error||visitsResult.error;
  if(error){box.textContent=error.message;return}
  const staff=(staffResult.data||[]).filter(s=>s.role==="staff"||s.role==="pr");
  const allCustomers=customersResult.data||[];
  const periodCustomers=allCustomers.filter(c=>!since||c.created_at?.slice(0,10)>=since);
  const byPr=new Map(staff.map(s=>[s.id,{...s,registered:0,visits:0}]));
  const customerOwner=new Map();
  allCustomers.forEach(c=>{
    const owner=c.created_by||c.owner_staff_id;
    if(owner&&byPr.has(owner))customerOwner.set(c.id,owner);
  });
  periodCustomers.forEach(c=>{
    const owner=c.created_by||c.owner_staff_id;
    if(owner&&byPr.has(owner))byPr.get(owner).registered++;
  });
  const allVisits=(visitsResult.data||[]).filter(v=>!since||v.visit_date>=since);
  allVisits.forEach(v=>{const owner=customerOwner.get(v.customer_id);if(owner)byPr.get(owner).visits++});
  const ranked=[...byPr.values()].sort((a,b)=>b.registered-a.registered||b.visits-a.visits||a.full_name.localeCompare(b.full_name));
  const totalCustomers=ranked.reduce((n,s)=>n+s.registered,0),totalVisits=ranked.reduce((n,s)=>n+s.visits,0),top=ranked[0];
  $("prTotalStaff").textContent=staff.length.toLocaleString();
  $("prTotalCustomers").textContent=totalCustomers.toLocaleString();
  $("prTotalVisits").textContent=totalVisits.toLocaleString();
  $("prTopName").textContent=top&&top.registered?top.full_name:"—";
  $("prTopCount").textContent=top&&top.registered?top.registered+" customers registered":"No registrations in this period";
  box.innerHTML=ranked.length?`<table><thead><tr><th>Rank</th><th>PR Name</th><th>Staff ID</th><th>Customers Registered</th><th>Recorded Visits</th><th>Status</th></tr></thead><tbody>${ranked.map((s,i)=>`<tr><td>${i+1}</td><td><b>${esc(s.full_name)}</b></td><td>${esc(s.staff_id||"—")}</td><td>${s.registered.toLocaleString()}</td><td>${s.visits.toLocaleString()}</td><td>${s.active?"Active":"Inactive"}</td></tr>`).join("")}</tbody></table>`:"<p class='muted'>No PR / staff accounts found.</p>";
}
$("refreshPontoonPR").addEventListener("click",loadPontoonPR);
$("prVenue").addEventListener("change",loadPontoonPR);
$("prPeriod").addEventListener("change",loadPontoonPR);

async function loadStaff(){
  if(!["management","admin"].includes(profile?.role))return;
  const box=$("staffList");box.innerHTML="<p class='muted'>Loading…</p>";
  const {data,error}=await db.rpc("admin_list_staff");
  if(error){box.textContent=error.message;return}
  const staffRows=data||[];const {data:photoRows}=await db.from("profiles").select("id,avatar_path").in("id",staffRows.map(x=>x.id));const photoPaths=new Map((photoRows||[]).map(x=>[x.id,x.avatar_path]));const photoUrls=await Promise.all(staffRows.map(x=>staffPhotoUrl(photoPaths.get(x.id))));box.innerHTML=`<table><thead><tr><th>Name</th><th>Staff ID</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead><tbody>${staffRows.map((x,i)=>`<tr><td><span class="staff-name-cell">${photoUrls[i]?`<img class="staff-list-avatar" src="${photoUrls[i]}" alt="">`:`<span class="staff-list-avatar staff-list-initials">${esc(staffInitials(x.full_name))}</span>`}<b>${esc(x.full_name)}</b></span></td><td>${esc(x.staff_id)}</td><td>${esc(x.email)}</td><td>${esc(x.role)}</td><td>${x.active?"Active":"Inactive"}</td><td>${x.id===currentUser.id?"Current account":`<button class="table-action" data-reset-staff="${x.id}">Reset password</button> <button class="table-action" data-staff="${x.id}" data-active="${x.active}">${x.active?"Deactivate":"Reactivate"}</button>`}</td></tr>`).join("")}</tbody></table>`;
  box.querySelectorAll("[data-reset-staff]").forEach(b=>b.addEventListener("click",async()=>{
    const row=(data||[]).find(x=>x.id===b.dataset.resetStaff);
    if(!row||!confirm("Generate a NEW temporary password for "+row.full_name+"? Their previous temporary password will stop working."))return;
    b.disabled=true;b.textContent="Resetting…";
    const {data:sessionData,error:sessionError}=await db.auth.getSession();
    if(sessionError||!sessionData?.session?.access_token){b.disabled=false;b.textContent="Reset password";alert("Your management session has expired. Please sign in again.");return}
    try{
      const response=await fetch(SUPABASE_URL+"/functions/v1/admin-reset-staff-password",{method:"POST",headers:{"Content-Type":"application/json","apikey":SUPABASE_ANON_KEY,"Authorization":"Bearer "+sessionData.session.access_token},body:JSON.stringify({user_id:row.id})});
      const result=await response.json().catch(()=>({error:"Unexpected server response."}));
      if(!response.ok||!result.success)throw new Error(result.error||("Password reset failed (HTTP "+response.status+")."));
      let panel=$("temporaryPasswordResult");
      if(!panel){panel=document.createElement("section");panel.id="temporaryPasswordResult";panel.className="panel";panel.style.cssText="border:2px solid #16834a;margin:16px 0;padding:18px;background:#f0fff5;color:#17251d";$("page-staff").prepend(panel)}
      panel.innerHTML="";
      const heading=document.createElement("h2");heading.textContent="Temporary password generated";panel.appendChild(heading);
      const note=document.createElement("p");note.textContent="For "+(result.staff_name||row.full_name)+". Copy this password now and share it privately. It will not be shown again.";panel.appendChild(note);
      const field=document.createElement("input");field.type="text";field.readOnly=true;field.autocomplete="off";field.value=result.temporary_password||"";field.style.cssText="width:100%;font-size:20px;padding:12px;letter-spacing:1px";panel.appendChild(field);
      const copy=document.createElement("button");copy.type="button";copy.className="btn btn-primary";copy.textContent="Copy temporary password";copy.style.marginTop="12px";panel.appendChild(copy);
      const status=document.createElement("p");status.setAttribute("aria-live","polite");status.style.marginTop="8px";panel.appendChild(status);
      copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(field.value);status.textContent="Copied. Send it privately to the staff member."}catch(_){field.focus();field.select();status.textContent="Password selected. Use Copy from your device menu to copy it."}});
      field.addEventListener("click",()=>{field.focus();field.select();status.textContent="Password selected. Use Copy from your device menu."});
      panel.scrollIntoView({behavior:"smooth",block:"center"});
    }catch(err){alert(err.message||"Password reset failed.");}
    finally{b.disabled=false;b.textContent="Reset password"}
  }));
  box.querySelectorAll("[data-staff]").forEach(b=>b.addEventListener("click",async()=>{const active=b.dataset.active!=="true";if(!confirm(`${active?"Reactivate":"Deactivate"} this account?`))return;const {error}=await db.rpc("admin_set_staff_active",{p_user_id:b.dataset.staff,p_active:active});if(error)alert(error.message);else loadStaff()}));
}
$("refreshStaff").addEventListener("click",loadStaff);

function percentageCalculation(){
  const club=$("percentageClub").value,discount=$("percentageDiscount").value,total=Math.max(0,Number($("percentageTotal").value)||0);
  const after=Number((total*(discount==="10%"?0.9:discount==="20%"?0.8:1)).toFixed(2));
  const rate=club==="PONTOON CLUB"?5:(discount==="None"?7:3);
  const commission=Number((after*rate/100).toFixed(2));
  $("percentageAfter").textContent=money(after);$("percentageRate").textContent=rate+"%";$("percentageCommission").textContent=money(commission);
  return {after,rate,commission};
}
["percentageClub","percentageDiscount","percentageTotal"].forEach(id=>$(id).addEventListener("input",percentageCalculation));
["percentageClub","percentageDiscount"].forEach(id=>$(id).addEventListener("change",percentageCalculation));
async function loadPercentagePerformance(){
  $("percentageScope").textContent=isManager()?"Management view: all staff performance records.":"Staff view: only your own performance records.";
  const box=$("percentageRecords");box.innerHTML="<p class='muted'>Loading records…</p>";
  let q=db.from("staff_percentage_performance").select("*").order("performance_date",{ascending:false}).order("created_at",{ascending:false}).limit(1000);
  if(profile?.role==="staff")q=q.eq("created_by",currentUser.id);
  const {data,error}=await q;
  if(error){box.textContent="Could not load records: "+error.message;return}
  if(!data?.length){box.innerHTML="<div class='empty'>No performance records yet.</div>";return}
  const vibeRows=data.filter(r=>r.club==="VIBE CLUB");
  const monthTotals=new Map();
  vibeRows.forEach(r=>{
    const month=String(r.performance_date).slice(0,7),key=r.created_by+"|"+month;
    monthTotals.set(key,(monthTotals.get(key)||0)+Number(r.amount_after_discount||0));
  });
  const earnedById=new Map(), billSplitById=new Map();
  const chronological=vibeRows.slice().sort((a,b)=>String(a.performance_date).localeCompare(String(b.performance_date))||String(a.created_at).localeCompare(String(b.created_at))||String(a.id).localeCompare(String(b.id)));
  const running=new Map();
  chronological.forEach(r=>{
    const key=r.created_by+"|"+String(r.performance_date).slice(0,7),before=running.get(key)||0,amount=Number(r.amount_after_discount||0);
    const fillTarget=Math.min(amount,Math.max(0,5000-before));
    const commissionable=Math.max(0,amount-fillTarget);
    const excess=Math.max(0,before+amount-5000)-Math.max(0,before-5000);
    billSplitById.set(r.id,{fillTarget,commissionable,before,after:before+amount});
    earnedById.set(r.id,Number((excess*Number(r.commission_rate||0)/100).toFixed(2)));
    running.set(key,before+amount);
  });
  const earnedCommission=r=>r.club==="VIBE CLUB"?earnedById.get(r.id)||0:Number(r.commission_amount||0);
  const renderClub=club=>{
    const rows=data.filter(r=>r.club===club);if(!rows.length)return "";
    const totalSales=rows.reduce((sum,r)=>sum+Number(r.amount_after_discount||0),0);
    const totalCommission=rows.reduce((sum,r)=>sum+earnedCommission(r),0);
    const targetRows=club==="VIBE CLUB"?[...monthTotals.entries()].filter(([key])=>rows.some(r=>key===r.created_by+"|"+String(r.performance_date).slice(0,7))).map(([key,amount])=>{
      const [staff,month]=key.split("|"),excess=Math.max(0,amount-5000);
      return `<div class="metric-row"><span>${isManager()?"Staff "+esc(staff.slice(0,8))+" · ":""}${esc(month)}</span><span><b style="color:${amount>=5000?"#15803d":"#b45309"}">${money(amount)}</b> total · <b style="color:${amount>=5000?"#15803d":"#b45309"}">${money(excess)}</b> above target · <span style="color:${amount>=5000?"#15803d":"#b45309"};font-weight:700">${amount>=5000?"TARGET REACHED":"TARGET NOT REACHED"}</span></span></div>`;
    }).join(""):"";
    return `<section class="panel performance-club-section"><div class="section-head"><div><h2>${club}</h2><p class="muted small">Total amount after discount: <b>${money(totalSales)}</b> · Total commission: <b>${money(totalCommission)}</b></p></div></div>
      ${club==="VIBE CLUB"?`<div class="metric-rows">${targetRows}</div><p class="muted small">VIBE commission is calculated automatically on sales above $5,000 per staff member per calendar month.</p>`:""}
      <div class="table-wrap"><table><thead><tr><th>Date</th><th>${isManager()?"Staff / Owner":"Club"}</th><th>Bill No.</th><th>Customer</th><th>Contact</th><th>Total</th><th>Discount</th><th>After Discount</th>${club==="VIBE CLUB"?"<th>Amount to Fill Target</th><th>Amount for Commission</th>":""}<th>Rate</th><th>Commission</th><th>Action</th></tr></thead><tbody>${rows.map(r=>{
        const earned=earnedCommission(r),split=billSplitById.get(r.id)||{fillTarget:0,commissionable:0};
        const common=`<td>${esc(r.performance_date)}</td><td>${isManager()?esc(r.created_by.slice(0,8)):club}</td><td>${esc(r.bill_number)}</td><td>${esc(r.customer_name)}</td><td>${esc(r.customer_contact)}</td><td>${money(r.total_amount)}</td><td>${esc(r.discount_type)}</td><td><b>${money(r.amount_after_discount)}</b></td>`;
        const action=(r.created_by===currentUser.id||isManager())?`<button class="table-action danger" data-delete-percentage="${r.id}">Delete</button>`:"—";
        if(club==="VIBE CLUB"&&split.fillTarget>0&&split.commissionable>0){
          return `<tr class="vibe-fill-target-row">${common}<td><b style="color:#15803d">${money(split.fillTarget)}</b></td><td>—</td><td>${Number(r.commission_rate)}%</td><td>—</td><td>${action}</td></tr>
          <tr class="vibe-commission-row">${common}<td>—</td><td><b style="color:#15803d">${money(split.commissionable)}</b></td><td>${Number(r.commission_rate)}%</td><td><b>${money(earned)}</b></td><td>—</td></tr>`;
        }
        return `<tr class="${club==="VIBE CLUB"&&split.commissionable>0?"vibe-target-crossing":""}">${common}${club==="VIBE CLUB"?`<td><b style="color:${split.fillTarget>0?"#15803d":"inherit"}">${money(split.fillTarget)}</b></td><td><b style="color:${split.commissionable>0?"#15803d":"inherit"}">${money(split.commissionable)}</b></td>`:""}<td>${Number(r.commission_rate)}%</td><td><b>${money(earned)}</b></td><td>${action}</td></tr>`;
      }).join("")}</tbody></table></div></section>`;
  };
  box.innerHTML=renderClub("PONTOON CLUB")+renderClub("VIBE CLUB")||"<div class='empty'>No performance records yet.</div>";
  box.querySelectorAll("[data-delete-percentage]").forEach(button=>button.addEventListener("click",async()=>{
    const row=data.find(item=>item.id===button.dataset.deletePercentage);
    if(!row||!confirm(`Delete percentage record for ${row.customer_name} (Bill ${row.bill_number})? This cannot be undone.`))return;
    button.disabled=true;
    const {error:deleteError}=await db.from("staff_percentage_performance").delete().eq("id",row.id);
    if(deleteError){button.disabled=false;alert("Could not delete record: "+deleteError.message);return}
    await loadPercentagePerformance();
  }));
}
$("refreshPercentage").addEventListener("click",loadPercentagePerformance);

function reportMoney(n){return "$"+Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}
function reportMonthDefault(){const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")}
async function makePercentagePrint(staffOnly,savePdf=false){
 const month=$("percentageReportMonth").value,club=$("percentageReportClub").value,staffId=isManager()?$("percentageReportStaff").value:currentUser.id,reportType=$("percentageReportType").value;
 if(!month){say("percentageReportMessage","Select a month first.",true);return}
 if(staffOnly&&isManager()&&!staffId){say("percentageReportMessage","Select a staff member for an individual statement.",true);return}
 const year=Number(month.slice(0,4)),monthNumber=Number(month.slice(5,7));
 const nextMonth=monthNumber===12?(year+1)+"-01-01":year+"-"+String(monthNumber+1).padStart(2,"0")+"-01";
 const {data,error}=await db.from("staff_percentage_performance").select("*").gte("performance_date",month+"-01").lt("performance_date",nextMonth).order("performance_date").order("created_at");
 if(error){say("percentageReportMessage",error.message,true);return}
 const all=data||[],vibe=all.filter(r=>r.club==="VIBE CLUB"),running=new Map(),earned=new Map(),split=new Map();
 vibe.forEach(r=>{const key=r.created_by+"|"+String(r.performance_date).slice(0,7),before=running.get(key)||0,amount=Number(r.amount_after_discount||0),fill=Math.min(amount,Math.max(0,5000-before)),excess=Math.max(0,before+amount-5000)-Math.max(0,before-5000);split.set(r.id,{fill,commissionable:Math.max(0,amount-fill)});earned.set(r.id,Number((excess*Number(r.commission_rate||0)/100).toFixed(2)));running.set(key,before+amount)});
 const rows=all.filter(r=>(!club||r.club===club)&&(!staffOnly||r.created_by===staffId));
 if(!rows.length){say("percentageReportMessage","No records found for this month and selection.",true);return}
 const ids=[...new Set(rows.map(r=>r.created_by))],staffRes=await db.from("profiles").select("id,full_name,staff_id").in("id",ids),staffMap=new Map((staffRes.data||[]).map(s=>[s.id,s]));
 const staffGroups=[...new Set(rows.map(r=>r.created_by))].map(id=>({id,person:staffMap.get(id),items:rows.filter(r=>r.created_by===id)})).sort((a,b)=>(a.person?.full_name||"").localeCompare(b.person?.full_name||""));
 const commission=r=>r.club==="VIBE CLUB"?(earned.get(r.id)||0):Number(r.commission_amount||0);
 const sales=items=>items.reduce((n,r)=>n+Number(r.amount_after_discount||0),0);
 const comm=items=>items.reduce((n,r)=>n+commission(r),0);
 const totalRow=items=>"<p class='totals'>Total sales: <b>"+reportMoney(sales(items))+"</b> &nbsp; | &nbsp; Total commission: <b>"+reportMoney(comm(items))+"</b></p>";
 let sections="";
 if(reportType==="summary"){
   const summaryRows=staffGroups.map(g=>{
     const pontoon=g.items.filter(r=>r.club==="PONTOON CLUB"),vibeItems=g.items.filter(r=>r.club==="VIBE CLUB");
     const vibeFill=vibeItems.reduce((n,r)=>n+(split.get(r.id)?.fill||0),0),vibeEligible=vibeItems.reduce((n,r)=>n+(split.get(r.id)?.commissionable||0),0);
     return "<tr><td><b>"+esc(g.person?.full_name||"Staff")+"</b><div>"+esc(g.person?.staff_id||"")+"</div></td><td>"+reportMoney(sales(pontoon))+"</td><td>"+reportMoney(sales(vibeItems))+"</td><td>"+reportMoney(vibeFill)+"</td><td>"+reportMoney(vibeEligible)+"</td><td><b>"+reportMoney(sales(g.items))+"</b></td><td><b>"+reportMoney(comm(g.items))+"</b></td></tr>";
   }).join("");
   const allPontoon=rows.filter(r=>r.club==="PONTOON CLUB"),allVibe=rows.filter(r=>r.club==="VIBE CLUB"),allFill=allVibe.reduce((n,r)=>n+(split.get(r.id)?.fill||0),0),allEligible=allVibe.reduce((n,r)=>n+(split.get(r.id)?.commissionable||0),0);
   sections="<section><h2>Staff Summary</h2><table><thead><tr><th>Staff</th><th>Pontoon Sales</th><th>VIBE Sales</th><th>VIBE Target Fill</th><th>VIBE Commissionable</th><th>Total Sales</th><th>Total Commission</th></tr></thead><tbody>"+summaryRows+"<tr class='grand'><td><b>ALL STAFF TOTAL</b></td><td>"+reportMoney(sales(allPontoon))+"</td><td>"+reportMoney(sales(allVibe))+"</td><td>"+reportMoney(allFill)+"</td><td>"+reportMoney(allEligible)+"</td><td>"+reportMoney(sales(rows))+"</td><td>"+reportMoney(comm(rows))+"</td></tr></tbody></table></section>";
 }else{
   sections=staffGroups.map(g=>{
     const body=g.items.map(r=>{const s=split.get(r.id)||{fill:0,commissionable:0},c=commission(r);return "<tr><td>"+esc(r.performance_date)+"</td><td>"+esc(r.club)+"</td><td>"+esc(r.bill_number)+"</td><td>"+esc(r.customer_name)+"</td><td>"+esc(r.customer_contact)+"</td><td>"+reportMoney(r.total_amount)+"</td><td>"+esc(r.discount_type)+"</td><td>"+reportMoney(r.amount_after_discount)+"</td><td>"+(r.club==="VIBE CLUB"?reportMoney(s.fill):"—")+"</td><td>"+(r.club==="VIBE CLUB"?reportMoney(s.commissionable):"—")+"</td><td>"+Number(r.commission_rate)+"%</td><td>"+reportMoney(c)+"</td></tr>"}).join("");
     return "<section class='staff-section'><h2>"+esc(g.person?.full_name||"Staff")+" · "+esc(g.person?.staff_id||"")+"</h2>"+totalRow(g.items)+"<table><thead><tr><th>Date</th><th>Club</th><th>Bill</th><th>Customer</th><th>Contact</th><th>Total</th><th>Discount</th><th>After Discount</th><th>VIBE Target Fill</th><th>VIBE Commissionable</th><th>Rate</th><th>Commission</th></tr></thead><tbody>"+body+"</tbody></table></section>";
   }).join("")+"<section class='grand-total'><h2>All Staff Total</h2>"+totalRow(rows)+"</section>";
 }
 const title=(reportType==="summary"?"Summary":"Detail")+" Percentage Performance Report",scope=staffOnly?"Individual Staff":"All Staff",dateLabel=new Date(month+"-01T00:00:00").toLocaleDateString("en-US",{month:"long",year:"numeric"});
 const w=window.open("","_blank");if(!w){say("percentageReportMessage","Allow pop-ups to open the report.",true);return}
 w.document.write("<html><head><title>"+title+"</title><style>body{font:12px Arial;margin:24px;color:#182338}h1{font-size:22px}h2{font-size:16px;margin:20px 0 6px}.staff-section{page-break-inside:avoid;margin-top:22px}.grand-total{margin-top:28px;padding-top:12px;border-top:2px solid #182338}table{width:100%;border-collapse:collapse;margin:12px 0 24px}th,td{border:1px solid #ccd3dd;padding:6px;text-align:left;font-size:9px}th{background:#eef2f7}.grand{font-weight:bold;background:#e8eef7}.totals{margin:8px 0 14px}.sign{display:grid;grid-template-columns:1fr 1fr;gap:38px;margin-top:40px}.sign div{border-top:1px solid #333;padding-top:7px}@media print{body{margin:12mm}}</style></head><body><h1>PONTOON CRM</h1><p>"+title+" · "+scope+" · "+dateLabel+" · "+(club||"All clubs")+"</p>"+sections+"<div class='sign'><div>Prepared by</div><div>Checked by</div><div>Verified by</div><div>Approved by</div></div><script>window.onload=function(){window.print()}</script></body></html>");
 w.document.close();say("percentageReportMessage",(savePdf?"PDF report opened. Choose Save as PDF in the print destination.":"Report opened in a new tab.")+" "+(reportType==="summary"?"Summary":"Detail")+" · "+scope+".");
}
$("percentageReportMonth").value=reportMonthDefault();
$("printAllPercentageReport").addEventListener("click",()=>makePercentagePrint(false));
$("printStaffPercentageReport").addEventListener("click",()=>makePercentagePrint(true));
$("downloadAllPercentagePdf").addEventListener("click",()=>makePercentagePrint(false,true));
$("downloadStaffPercentagePdf").addEventListener("click",()=>makePercentagePrint(true,true));
if(isManager()){$("percentageReportStaffWrap").classList.remove("hidden");db.from("profiles").select("id,full_name,staff_id").eq("active",true).order("full_name").then(({data,error})=>{if(!error)$("percentageReportStaff").innerHTML='<option value="">All staff</option>'+(data||[]).map(s=>'<option value="'+esc(s.id)+'">'+esc(s.full_name)+' · '+esc(s.staff_id||"")+'</option>').join("")})}

$("percentageForm").addEventListener("submit",async e=>{
  e.preventDefault();say("percentageMessage","Saving record…");
  const calc=percentageCalculation();
  const payload={club:$("percentageClub").value,performance_date:$("percentageDate").value,bill_number:$("percentageBill").value.trim(),customer_name:$("percentageCustomer").value.trim(),customer_contact:$("percentageContact").value.trim(),total_amount:Number($("percentageTotal").value),discount_type:$("percentageDiscount").value,amount_after_discount:calc.after,commission_rate:calc.rate,commission_amount:calc.commission,created_by:currentUser.id};
  if(!payload.bill_number||!payload.customer_name||!payload.customer_contact||!payload.performance_date||!Number.isFinite(payload.total_amount)||payload.total_amount<0){say("percentageMessage","Please complete all required fields with a valid amount.",true);return}
  const {error}=await db.from("staff_percentage_performance").insert(payload);
  if(error){say("percentageMessage",error.message,true);return}
  say("percentageMessage","Performance record saved successfully.");
  $("percentageForm").reset();$("percentageDate").value=today();percentageCalculation();await loadPercentagePerformance();
});
$("percentageDate").value=today();percentageCalculation();

async function restore(){if(!db)return;const {data}=await db.auth.getSession();if(data.session){currentUser=data.session.user;try{await loadProfile();showApp()}catch(err){await db.auth.signOut();say("loginMessage",err.message,true)}}}
restore();
