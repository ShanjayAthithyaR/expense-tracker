const DB_NAME = "SpendWiseLocalDB";
const DB_VERSION = 2;
const STORES = ["users","transactions","bills","investments","cards","goals"];
let db;
const $ = (selector, parent=document) => parent.querySelector(selector);
const money = value => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(value)||0);
const today = () => new Date().toISOString().slice(0,10);
const currentUser = () => sessionStorage.getItem("spendwiseCurrentUser");

function openDB(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(DB_NAME,DB_VERSION);
    request.onupgradeneeded=event=>{
      const database=event.target.result;
      if(!database.objectStoreNames.contains("users")) database.createObjectStore("users",{keyPath:"identity"});
      for(const store of STORES.filter(s=>s!=="users")){
        if(!database.objectStoreNames.contains(store)){
          const objectStore=database.createObjectStore(store,{keyPath:"id",autoIncrement:true});
          objectStore.createIndex("user","user",{unique:false});
        }
      }
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
function storeRequest(store,mode,action){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(store,mode), objectStore=tx.objectStore(store);
    let request;
    try{request=action(objectStore)}catch(error){reject(error);return}
    if(request){
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    }else{
      tx.oncomplete=()=>resolve();
      tx.onerror=()=>reject(tx.error);
    }
  });
}
function getAll(store){
  return storeRequest(store,"readonly",s=>s.getAll()).then(rows=>rows.filter(r=>r.user===currentUser()));
}
function addRecord(store,record){return storeRequest(store,"readwrite",s=>s.add({...record,user:currentUser(),createdAt:new Date().toISOString()}))}
function deleteRecord(store,id){return storeRequest(store,"readwrite",s=>s.delete(Number(id)))}
function updateRecord(store,record){return storeRequest(store,"readwrite",s=>s.put(record))}
function toast(text){
  const el=document.createElement("div");el.className="toast";el.textContent=text;document.body.append(el);setTimeout(()=>el.remove(),2600);
}
function escapeHTML(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function shellInfo(){
  $("#today-label").textContent=new Date().toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
  $("#user-avatar").textContent=(currentUser()?.[0]||"U").toUpperCase();
  $("#logout-button").addEventListener("click",()=>{sessionStorage.removeItem("spendwiseCurrentUser");location.href="login.html"});
}
function pageHeading(title,subtitle=""){return `<div class="section-row"><div><h2 class="section-title">${title}</h2>${subtitle?`<p class="panel-sub">${subtitle}</p>`:""}</div></div>`}
function stat(label,value,icon,foot=""){return `<article class="stat-card"><div class="stat-top"><span>${label}</span><span class="stat-icon">${icon}</span></div><div class="stat-value">${value}</div><div class="stat-foot">${foot}</div></article>`}
function table(headers,rows,empty="No records yet. Add your first record to get started.") {
  if(!rows.length)return `<div class="empty-state">${empty}</div>`;
  return `<div class="table-wrap"><table class="data-table"><thead><tr>${headers.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
}
function formField(label,name,type="text",placeholder="",required=true,extra=""){
  return `<div class="field"><label for="${name}">${label}</label><input id="${name}" name="${name}" type="${type}" placeholder="${placeholder}" ${required?"required":""} ${extra}></div>`;
}
function selectField(label,name,options){
  return `<div class="field"><label for="${name}">${label}</label><select id="${name}" name="${name}" required>${options.map(o=>`<option>${o}</option>`).join("")}</select></div>`;
}
function recordForm(title,fields,buttonText="Save"){
  return `<div class="form-card"><h2 class="section-title">${title}</h2><form id="record-form"><div class="form-grid">${fields}</div><div class="form-actions"><button class="primary-btn" type="submit">${buttonText}</button></div></form></div>`;
}
async function dashboard(){
  const tx=await getAll("transactions"), bills=await getAll("bills");
  const income=tx.filter(t=>t.type==="Income").reduce((a,t)=>a+Number(t.amount),0);
  const expenses=tx.filter(t=>t.type==="Expense").reduce((a,t)=>a+Number(t.amount),0);
  const balance=income-expenses;
  const recent=[...tx].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
  const cats={};tx.filter(t=>t.type==="Expense").forEach(t=>cats[t.category]=(cats[t.category]||0)+Number(t.amount));
  const max=Math.max(1,...Object.values(cats));
  const catRows=Object.entries(cats).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([name,val])=>`<div class="category-row"><span class="category-icon">•</span><div><div class="category-name">${escapeHTML(name)}</div><div class="category-track"><div class="category-fill" style="width:${val/max*100}%"></div></div></div><span class="category-amount">${money(val)}</span></div>`).join("");
  const rows=recent.map(t=>`<tr><td>${escapeHTML(t.title)}</td><td><span class="pill">${escapeHTML(t.category)}</span></td><td>${escapeHTML(t.date)}</td><td class="${t.type==="Income"?"positive":"negative"}">${t.type==="Income"?"+":"−"}${money(t.amount)}</td></tr>`);
  $("#page-content").innerHTML=`
    <div class="notice">Welcome to Aurum. Add income and expenses to see your financial summary update automatically.</div>
    <div class="grid stats-grid" style="margin-top:16px">
      ${stat("Available balance",money(balance),"◉","Income minus expenses")}
      ${stat("Total income",money(income),"↗","All recorded income")}
      ${stat("Total expenses",money(expenses),"↘","All recorded expenses")}
      ${stat("Bills to track",String(bills.length),"▤","Saved bills and subscriptions")}
    </div>
    <div class="grid two-col">
      <section class="panel"><div class="panel-head"><div><h2>Money overview</h2><p class="panel-sub">Income and expenses recorded so far</p></div><a class="link-button" href="insights.html">View analysis</a></div>
        <div class="bar-chart">${[["Income",income],["Expenses",expenses]].map(([n,v])=>`<div class="bar-group"><div class="bar ${n==="Income"?"income":"expense"}" style="height:${Math.max(3,v/Math.max(1,income,expenses)*100)}%"></div><span class="bar-label">${n}</span></div>`).join("")}</div>
        <div class="chart-legend"><span><i class="legend-dot"></i>Income</span><span><i class="legend-dot blue"></i>Expenses</span></div>
      </section>
      <section class="panel"><div class="panel-head"><div><h2>Spending categories</h2><p class="panel-sub">Where your money goes</p></div></div><div class="category-list">${catRows||'<div class="empty-state">Your categories will appear here.</div>'}</div></section>
    </div>
    <section class="panel"><div class="panel-head"><div><h2>Recent transactions</h2><p class="panel-sub">Your latest recorded activity</p></div><a class="link-button" href="expenses.html">See all</a></div>
      ${table(["Description","Category","Date","Amount"],rows)}
    </section>`;
}
async function expensesPage(){
  const tx=await getAll("transactions");
  $("#page-content").innerHTML=`
    <div class="section-row"><div><h2 class="section-title">Record a transaction</h2><p class="panel-sub">Add income or an expense to your local ledger.</p></div></div>
    ${recordForm("New transaction",`${selectField("Type","type",["Expense","Income"])}${formField("Description","title","text","e.g. Lunch")}${formField("Amount (₹)","amount","number","0",true,'min="1" step="0.01"')}${selectField("Category","category",["Food","Travel","Shopping","Education","Bills","Health","Salary","Other"])}${formField("Date","date","date", "",true,`value="${today()}"`)}`)}
    <div class="section-row"><div><h2 class="section-title">Transaction history</h2><p class="panel-sub">${tx.length} records stored in this browser.</p></div><div class="toolbar"><input id="transaction-search" placeholder="Search transactions"></div></div>
    <section class="panel" id="transaction-table">${transactionTable(tx)}</section>`;
  $("#record-form").addEventListener("submit",async e=>{
    e.preventDefault();const f=new FormData(e.currentTarget);
    await addRecord("transactions",{type:f.get("type"),title:f.get("title").trim(),amount:Number(f.get("amount")),category:f.get("category"),date:f.get("date")});
    toast("Transaction saved");expensesPage();
  });
  $("#transaction-search").addEventListener("input",e=>{
    const q=e.target.value.toLowerCase();
    $("#transaction-table").innerHTML=transactionTable(tx.filter(t=>(t.title+t.category+t.type).toLowerCase().includes(q)));
  });
}
function transactionTable(tx){
  const rows=tx.sort((a,b)=>b.date.localeCompare(a.date)).map(t=>`<tr><td>${escapeHTML(t.title)}</td><td>${escapeHTML(t.type)}</td><td>${escapeHTML(t.category)}</td><td>${escapeHTML(t.date)}</td><td>${money(t.amount)}</td><td><button class="link-button delete-record" data-id="${t.id}">Delete</button></td></tr>`);
  return table(["Description","Type","Category","Date","Amount",""],rows);
}
async function billsPage(){
  const rows=await getAll("bills");
  $("#page-content").innerHTML=`<div class="section-row"><div><h2 class="section-title">Bills & subscriptions</h2><p class="panel-sub">Keep track of recurring payments and due dates.</p></div></div>
    ${recordForm("Add a bill",`${formField("Bill or service","name","text","e.g. Internet")}${formField("Amount (₹)","amount","number","0",true,'min="1" step="0.01"')}${formField("Due date","dueDate","date","",true,`value="${today()}"`)}${selectField("Frequency","frequency",["Monthly","Yearly","Weekly","One-time"])}`)}
    <div class="section-row"><h2 class="section-title">Saved bills</h2></div><section class="panel">${table(["Name","Amount","Due date","Frequency",""],rows.map(b=>`<tr><td>${escapeHTML(b.name)}</td><td>${money(b.amount)}</td><td>${escapeHTML(b.dueDate)}</td><td>${escapeHTML(b.frequency)}</td><td><button class="link-button delete-record" data-id="${b.id}">Delete</button></td></tr>`))}</section>`;
  $("#record-form").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);await addRecord("bills",{name:f.get("name"),amount:Number(f.get("amount")),dueDate:f.get("dueDate"),frequency:f.get("frequency")});toast("Bill saved");billsPage()});
}
async function goalsPage(){
  const goals=await getAll("goals");
  $("#page-content").innerHTML=`<div class="section-row"><div><h2 class="section-title">Savings goals</h2><p class="panel-sub">Give your savings a purpose and track your progress.</p></div></div>
    ${recordForm("Create a goal",`${formField("Goal name","name","text","e.g. New laptop")}${formField("Target amount (₹)","target","number","0",true,'min="1"')}${formField("Amount saved (₹)","saved","number","0",true,'min="0"')}${formField("Target date","targetDate","date","",false)}`)}
    <div class="section-row"><h2 class="section-title">Your goals</h2></div><div class="grid insight-grid">${goals.map(g=>`<article class="insight-card"><span class="mini-label">SAVINGS GOAL</span><h3>${escapeHTML(g.name)}</h3><strong>${money(g.saved)} <span class="small-muted">of ${money(g.target)}</span></strong><div class="progress"><span style="width:${Math.min(100,g.saved/g.target*100)}%"></span></div><p>${Math.round(Math.min(100,g.saved/g.target*100))}% completed · ${escapeHTML(g.targetDate||"No deadline")}</p><button class="link-button delete-record" data-id="${g.id}">Delete goal</button></article>`).join("")||'<div class="empty-card empty-state">No savings goals yet.</div>'}</div>`;
  $("#record-form").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);await addRecord("goals",{name:f.get("name"),target:Number(f.get("target")),saved:Number(f.get("saved")),targetDate:f.get("targetDate")});toast("Goal created");goalsPage()});
}
async function simplePage(store,title,fields,headers,mapper){
  const rows=await getAll(store);
  $("#page-content").innerHTML=`<div class="section-row"><div><h2 class="section-title">${title}</h2><p class="panel-sub">Keep your information organized in your local Aurum database.</p></div></div>${recordForm("Add new record",fields)}<div class="section-row"><h2 class="section-title">Saved records</h2></div><section class="panel">${table([...headers,""],rows.map(r=>`<tr>${mapper(r)}<td><button class="link-button delete-record" data-id="${r.id}">Delete</button></td></tr>`))}</section>`;
  $("#record-form").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const record={};for(const [k,v] of f.entries())record[k]=v; if(record.amount)record.amount=Number(record.amount);await addRecord(store,record);toast("Saved successfully");simplePage(store,title,fields,headers,mapper)});
}
async function investmentPage(){return simplePage("investments","Investment tracker",`${formField("Investment name","name","text","e.g. Mutual fund")}${formField("Amount (₹)","amount","number","0",true,'min="1"')}${formField("Date","date","date","",true,`value="${today()}"`)}${selectField("Type","type",["Mutual Fund","Stocks","Fixed Deposit","Other"])}`,["Investment","Amount","Date","Type"],r=>`<td>${escapeHTML(r.name)}</td><td>${money(r.amount)}</td><td>${escapeHTML(r.date)}</td><td>${escapeHTML(r.type)}</td>`)}
async function cardsPage(){return simplePage("cards","Cards",`${formField("Card nickname","name","text","e.g. Daily spending card")}${selectField("Card type","type",["Debit","Credit","Prepaid"])}${formField("Last four digits","lastFour","text","1234",true,'maxlength="4" pattern="[0-9]{4}"')}`,["Nickname","Type","Last four digits"],r=>`<td>${escapeHTML(r.name)}</td><td>${escapeHTML(r.type)}</td><td>•••• ${escapeHTML(r.lastFour)}</td>`)}
async function insightsPage(){
  const tx=await getAll("transactions");
  const inc=tx.filter(t=>t.type==="Income").reduce((s,t)=>s+Number(t.amount),0);
  const exp=tx.filter(t=>t.type==="Expense").reduce((s,t)=>s+Number(t.amount),0);
  const categories={};tx.filter(t=>t.type==="Expense").forEach(t=>categories[t.category]=(categories[t.category]||0)+Number(t.amount));
  const top=Object.entries(categories).sort((a,b)=>b[1]-a[1])[0];
  const months={};tx.forEach(t=>{const m=t.date?.slice(0,7)||"Unknown";months[m]??={income:0,expense:0};months[m][t.type==="Income"?"income":"expense"]+=Number(t.amount)});
  const monthRows=Object.entries(months).sort((a,b)=>b[0].localeCompare(a[0])).map(([m,v])=>`<tr><td>${m}</td><td class="positive">${money(v.income)}</td><td class="negative">${money(v.expense)}</td><td>${money(v.income-v.expense)}</td></tr>`);
  const topText=top?`${top[0]} is your highest recorded spending category at ${money(top[1])}.`:"Add expenses to discover your highest spending category.";
  const savingText=inc>0?`You have ${money(inc-exp)} remaining from your recorded income. Consider setting a savings goal for part of it.`:"Record your income to see a personalized savings suggestion.";
  $("#page-content").innerHTML=`<div class="grid stats-grid">${stat("Total income",money(inc),"↗","Across all recorded dates")}${stat("Total expenses",money(exp),"↘","Across all recorded dates")}${stat("Net balance",money(inc-exp),"◉","Income minus expenses")}${stat("Savings rate",inc?Math.max(0,(inc-exp)/inc*100).toFixed(1)+"%":"—","◎","Based on recorded income")}</div>
    <div class="grid two-col"><section class="panel"><div class="panel-head"><div><h2>Income vs expenses</h2><p class="panel-sub">Monthly totals based on your records</p></div></div>${table(["Month","Income","Expenses","Net"],monthRows)}</section>
    <section class="panel"><div class="panel-head"><div><h2>Spending breakdown</h2><p class="panel-sub">Expense categories</p></div></div><div class="category-list">${Object.entries(categories).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="category-row"><span class="category-icon">•</span><div><div class="category-name">${escapeHTML(k)}</div><div class="category-track"><div class="category-fill" style="width:${v/Math.max(1,exp)*100}%"></div></div></div><span class="category-amount">${money(v)}</span></div>`).join("")||'<div class="empty-state">No expense data yet.</div>'}</div></section></div>
    <div class="section-row"><h2 class="section-title">Your money insights</h2></div><div class="grid insight-grid">
      <article class="insight-card"><span class="mini-label">TOP SPENDING CATEGORY</span><h3>${top?escapeHTML(top[0]):"Waiting for data"}</h3><p>${topText}</p></article>
      <article class="insight-card"><span class="mini-label">SAVINGS SUGGESTION</span><h3>Build your savings habit</h3><p>${savingText}</p></article>
      <article class="insight-card"><span class="mini-label">TRACKING TIP</span><h3>Record purchases regularly</h3><p>Adding transactions soon after spending makes your reports more useful.</p></article>
      <article class="insight-card"><span class="mini-label">DATA NOTE</span><h3>Personal finance snapshot</h3><p>These summaries use only the income and expense records saved in this browser.</p></article>
    </div>`;
}
async function settingsPage(){
  $("#page-content").innerHTML=`<div class="panel"><h2 class="section-title">Settings</h2><p class="panel-sub">Basic preferences for this local demo.</p><div class="section-row"><div><strong>Signed-in account</strong><p class="small-muted">${escapeHTML(currentUser())}</p></div></div><div class="notice">Your Aurum data is stored in this browser's IndexedDB database. It does not automatically sync to other devices.</div><div class="section-row"><button class="danger-btn" id="clear-data">Delete my financial records</button></div></div>`;
  $("#clear-data").addEventListener("click",async()=>{if(!confirm("Delete all your transactions, bills, investments, cards and goals for this account? This cannot be undone."))return;for(const s of STORES.filter(s=>s!=="users")){const rows=await getAll(s);for(const r of rows)await deleteRecord(s,r.id)}toast("Financial records deleted");settingsPage()});
}
async function supportPage(){
  $("#page-content").innerHTML=`<div class="panel"><h2 class="section-title">Help & support</h2><p class="panel-sub">A few useful notes about this project.</p><div class="section-row"><div><strong>Where is my data stored?</strong><p class="small-muted">In IndexedDB inside the browser profile for this website.</p></div></div><div class="section-row"><div><strong>Can I access it on another device?</strong><p class="small-muted">Not automatically. This version stores data locally in the current browser.</p></div></div><div class="section-row"><div><strong>Will clearing browser data remove my records?</strong><p class="small-muted">Yes. Export/backup functionality can be added in a future version.</p></div></div><div class="notice">This is an educational project. Do not store real bank credentials, card numbers or sensitive financial information.</div></div>`;
}
document.addEventListener("click",async e=>{
  const button=e.target.closest(".delete-record");if(!button)return;
  const page=document.body.dataset.page;
  const store=({expenses:"transactions",bills:"bills",goals:"goals",investment:"investments",cards:"cards"})[page];
  if(store&&confirm("Delete this record?")){await deleteRecord(store,button.dataset.id);toast("Record deleted");renderPage()}
});
async function renderPage(){
  const page=document.body.dataset.page;
  const routes={dashboard,expenses:expensesPage,bills:billsPage,goals:goalsPage,investment:investmentPage,cards:cardsPage,insights:insightsPage,settings:settingsPage,support:supportPage};
  await (routes[page]||dashboard)();
}
(async function init(){
  if(!currentUser()){location.href="login.html";return}
  try{db=await openDB();shellInfo();await renderPage()}
  catch(error){console.error(error);$("#page-content").innerHTML='<div class="notice">Could not open the local database. Run this project through VS Code Live Server or localhost.</div>'}
})();
