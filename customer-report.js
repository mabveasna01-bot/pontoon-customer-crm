// Customer Summary Report module for Pontoon VIP Booking.
document.addEventListener("DOMContentLoaded", () => {
  const app = document.getElementById("appView");
  if (!app || !window.supabase) return;
  const menu = document.querySelector(".welcome-menu-list");
  const nav = document.querySelector(".main-nav");
  if (menu) {
    const item = document.createElement("button");
    item.className = "welcome-menu-item";
    item.dataset.customerReport = "true";
    item.innerHTML = '<span class="welcome-menu-icon">▤</span><span class="welcome-menu-label">Customer Summary Report</span><span class="welcome-menu-arrow">↗</span>';
    menu.appendChild(item);
  }
  if (nav) {
    const item = document.createElement("button");
    item.className = "nav-btn";
    item.dataset.customerReport = "true";
    item.textContent = "Customer Report";
    nav.appendChild(item);
  }
  const page = document.createElement("section");
  page.id = "page-customer-report";
  page.className = "page hidden";
  page.innerHTML = `
    <div class="panel">
      <div class="section-head responsive-head"><div><h2>Customer Summary Report</h2><p class="muted small">Live summary from your customer database.</p></div><button id="customerReportRefresh" class="btn btn-outline" type="button">Refresh</button></div>
      <div class="filter-strip">
        <label>Report type<select id="customerReportType"><option value="summary">Summary Report</option><option value="detail">Detail Report</option><option value="both">Summary + Detail</option></select></label>
        <label>Club<select id="customerReportClub"><option value="">All clubs</option><option>Pontoon Club</option><option>Pontoon Pulse</option><option>Vibe Club</option></select></label>
        <label>From date<input id="customerReportFrom" type="date"></label>
        <label>To date<input id="customerReportTo" type="date"></label>
        <button id="customerReportApply" class="btn btn-primary" type="button">Apply filters</button>
        <button id="customerReportPrint" class="btn btn-outline" type="button">Print / Save PDF</button>
      </div>
      <p id="customerReportMessage" class="muted small" aria-live="polite"></p>
      <div class="stat-grid">
        <article class="stat-card"><span>Total customers</span><strong id="crTotal">—</strong><small>Profiles in selected period</small></article>
        <article class="stat-card"><span>Active customers</span><strong id="crActive">—</strong><small>Active profiles</small></article>
        <article class="stat-card"><span>VIP + VVIP</span><strong id="crVip">—</strong><small>Premium customer profiles</small></article>
        <article class="stat-card"><span>New this month</span><strong id="crMonth">—</strong><small>Based on registration date</small></article>
      </div>
      <div id="customerReportSummary">
      <div class="dashboard-grid">
        <section class="panel"><h2>By club</h2><div id="crClub" class="metric-rows"></div></section>
        <section class="panel"><h2>Customer category</h2><div id="crCategory" class="metric-rows"></div></section>
        <section class="panel"><h2>Nationality</h2><div id="crNationality" class="metric-rows"></div></section>
        <section class="panel"><h2>Registration source</h2><div id="crSource" class="metric-rows"></div></section>
        <section class="panel"><h2>Assigned PR / Staff</h2><div id="crPr" class="metric-rows"></div></section>
        <section class="panel"><h2>Monthly registrations</h2><div id="crMonths" class="metric-rows"></div></section>
      </div>
      </div>
      <section id="customerReportDetail" class="panel hidden"><h2>Customer Detail List</h2><p class="muted small">Customer-by-customer registration information.</p><div id="crDetailTable" class="table-wrap"></div></section>
    </div>`;
  app.appendChild(page);

  function openReport() {
    document.querySelectorAll("#appView .page").forEach(p => p.classList.add("hidden"));
    document.getElementById("welcomeMenu")?.classList.add("hidden");
    document.querySelectorAll("#appView .page-heading").forEach(p => p.classList.remove("hidden"));
    document.querySelectorAll("#appView .main-nav").forEach(p => p.classList.add("hidden"));
    page.classList.remove("hidden");
    document.getElementById("pageTitle").textContent = "Management Overview";
    const sub = document.getElementById("selectedFunctionTitle");
    sub.textContent = "Customer Summary Report"; sub.classList.remove("hidden");
    loadReport();
  }
  document.querySelectorAll("[data-customer-report]").forEach(b => b.addEventListener("click", openReport));
  document.getElementById("customerReportRefresh").addEventListener("click", loadReport);
  document.getElementById("customerReportApply").addEventListener("click", loadReport);

  function tally(rows, field, emptyLabel) {
    const counts = new Map();
    rows.forEach(r => { const k = String(r[field] ?? "").trim() || emptyLabel; counts.set(k, (counts.get(k)||0)+1); });
    return [...counts.entries()].sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0]));
  }
  function renderRows(id, pairs, total) {
    const el = document.getElementById(id);
    if (!pairs.length) { el.innerHTML = '<p class="muted small">No data available.</p>'; return; }
    el.innerHTML = pairs.slice(0,12).map(([name,count]) => {
      const pct = total ? Math.round(count/total*100) : 0;
      return '<div class="metric-row"><span>'+safe(name)+'</span><span><b>'+count+'</b> <small class="muted">('+pct+'%)</small></span></div>';
    }).join("");
  }
  function safe(s) { return String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  async function loadReport() {
    const msg = document.getElementById("customerReportMessage");
    msg.textContent = "Loading customer records…";
    let q = db.from("customers").select("*").order("created_at", {ascending:true}).limit(10000);
    const club = document.getElementById("customerReportClub").value;
    const from = document.getElementById("customerReportFrom").value;
    const to = document.getElementById("customerReportTo").value;
    if (club) q = q.eq("venue", club);
    if (from) q = q.gte("created_at", from+"T00:00:00");
    if (to) q = q.lt("created_at", new Date(new Date(to+"T00:00:00").getTime()+86400000).toISOString());
    const {data,error} = await q;
    if (error) { msg.textContent = "Could not load report: "+error.message; return; }
    const rows = data || [], now = new Date(), month = now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0");
    const active = rows.filter(r => !r.status || !["inactive","blocked","banned"].includes(String(r.status).toLowerCase())).length;
    const vip = rows.filter(r => ["vip","vvip"].includes(String(r.customer_category || r.category || "").toLowerCase())).length;
    const thisMonth = rows.filter(r => String(r.created_at||"").slice(0,7)===month).length;
    document.getElementById("crTotal").textContent = rows.length.toLocaleString();
    document.getElementById("crActive").textContent = active.toLocaleString();
    document.getElementById("crVip").textContent = vip.toLocaleString();
    document.getElementById("crMonth").textContent = thisMonth.toLocaleString();
    renderRows("crClub",tally(rows,"venue","Not specified"),rows.length);
    renderRows("crCategory",tally(rows,"customer_category","Not specified"),rows.length);
    renderRows("crNationality",tally(rows,"nationality","Not specified"),rows.length);
    renderRows("crSource",tally(rows,"customer_source","Not specified"),rows.length);
    renderRows("crPr",tally(rows,"assigned_pr","Not assigned"),rows.length);
    const months = new Map();
    rows.forEach(r=>{const m=String(r.created_at||"").slice(0,7)||"Unknown";months.set(m,(months.get(m)||0)+1)});
    renderRows("crMonths",[...months.entries()].sort((a,b)=>b[0].localeCompare(a[0])).slice(0,12).reverse(),rows.length);
    const detailRows = rows.map(r => "<tr><td>"+safe(r.customer_code||"—")+"</td><td><b>"+safe(r.full_name||"—")+"</b></td><td>"+safe(r.phone||"—")+"</td><td>"+safe(r.venue||"—")+"</td><td>"+safe(r.customer_category||"—")+"</td><td>"+safe(r.nationality||"—")+"</td><td>"+safe(r.customer_source||"—")+"</td><td>"+safe(r.assigned_pr||"—")+"</td><td>"+safe(r.created_at?new Date(r.created_at).toLocaleDateString():"—")+"</td></tr>").join("");
    document.getElementById("crDetailTable").innerHTML = rows.length ? "<table><thead><tr><th>Customer ID</th><th>Full name</th><th>Contact</th><th>Club</th><th>Category</th><th>Nationality</th><th>Source</th><th>Assigned PR</th><th>Registered</th></tr></thead><tbody>"+detailRows+"</tbody></table>" : "<p class=\"muted small\">No customer records match these filters.</p>";
    const mode = document.getElementById("customerReportType").value;
    document.getElementById("customerReportSummary").classList.toggle("hidden", mode==="detail");
    document.getElementById("customerReportDetail").classList.toggle("hidden", mode==="summary");
    msg.textContent = rows.length+" customer records included. Data is limited by your existing staff permissions.";
  }
  document.getElementById("customerReportPrint").addEventListener("click",()=>{
    const w=window.open("","_blank");
    if(!w){document.getElementById("customerReportMessage").textContent="Please allow pop-ups to print the report.";return;}
    const summary=document.getElementById("customerReportSummary").innerHTML;
    const detail=document.getElementById("customerReportDetail").innerHTML;
    const mode=document.getElementById("customerReportType").value;
    const body=(mode==="detail"?"":summary)+(mode==="summary"?"":detail);
    const title=mode==="both"?"Customer Summary & Detail Report":mode==="detail"?"Customer Detail Report":"Customer Summary Report";
    w.document.write("<html><head><title>Pontoon "+title+"</title><style>body{font:12px Arial;color:#182338;margin:24px}h1{font-size:22px}h2{font-size:16px}.panel{margin:12px 0;padding:10px;border:1px solid #ccd3dd}.stat-grid,.dashboard-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.stat-card{padding:10px;border:1px solid #ccd3dd}.stat-card strong{display:block;font-size:22px}.metric-row{display:flex;justify-content:space-between;padding:6px;border-bottom:1px solid #ddd}table{width:100%;border-collapse:collapse;margin-top:10px}th,td{border:1px solid #ccd3dd;padding:6px;text-align:left;font-size:9px}th{background:#eef2f7}button{display:none}@media print{body{margin:12mm}}</style></head><body><h1>PONTOON VIP BOOKING — "+title.toUpperCase()+"</h1><p>Generated: "+new Date().toLocaleString()+"</p>"+body+"<script>window.onload=function(){window.print()}<\\/script></body></html>");
    w.document.close();
  });
});
