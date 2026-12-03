const AXLES = ["1-2","3-4","5-6","7-8","9-10","11-12","13-14","15-16"];
const BRAKE_ITEMS = ["Distributor","Regulator","Brake Cylinder","DP Valve","Reservoir Tank"];
const GCU_CODES = [
  ["1.2.1","Groove marking"],["1.2.2","Thermal overload"],["1.3.1","Tyre width greater than 140 mm"],
  ["1.3.3","Wheel flat"],["1.3.4","Build-up of metal"],["1.3.5","Cavities"],
  ["1.3.6","Cracks and notches"],["1.3.7","Deposits of oil/paint on wheel web"],
  ["1.4.1","Flange height and thickness"],["1.4.4","Burrs or sharp edges on guide face"],
  ["1.6.1","Damaged axle"],["1.7.2","Signs of wheel out of round (DT)"]
];

let currentId = null;
let beforeData = AXLES.map(a => ({ axle: a, number: "", reason: "" }));
let afterData  = AXLES.map(a => ({ axle: a, number: "" }));
let brakeData  = BRAKE_ITEMS.map(i => ({ item: i, date: "", comments: "" }));

let wagonsDB = {};
let wheelsetsDB = [];

const $ = id => document.getElementById(id);

// ---------- AUTH SESSION CHECK ----------
(async () => {
  try {
    const r = await fetch("/api/me");
    if (r.status === 401) { window.location.href = "/login.html"; return; }
    const data = await r.json();
    if (data.is_admin) {
      const adminBtn = document.getElementById("adminBtn");
      if (adminBtn) adminBtn.style.display = "inline-block";
    }
  } catch { window.location.href = "/login.html"; }
})();

// ---------- DATA LOADING ----------
async function loadDatabases() {
  try {
    const wRes = await fetch('wagons.csv?v=114');
    if (wRes.ok) {
      const wText = await wRes.text();
      const wLines = wText.split(/[\r\n]+/).map(l => l.trim()).filter(l => l);
      wLines.slice(1).forEach(line => {
        const parts = line.split(',');
        if (parts.length >= 1) {
          const wagonNo = parts[0].replace(/[^a-zA-Z0-9-]/g, '');
          const revDate = parts[1] ? parts[1].replace(/[^0-9-]/g, '') : ""; 
          if (wagonNo) wagonsDB[wagonNo] = revDate;
        }
      });
    }
    
    const wsRes = await fetch('wheelsets.csv?v=114');
    if (wsRes.ok) {
      const wsText = await wsRes.text();
      const wsLines = wsText.split(/[\r\n]+/).map(l => l.trim()).filter(l => l);
      wheelsetsDB = wsLines.slice(1).map(l => l.split(',')[0].replace(/[^a-zA-Z0-9-]/g, '')).filter(l => l);
    }
  } catch (err) { console.warn("CSV databases not loaded.", err); }
}

function getCleanDigits(str) { return String(str).replace(/[^0-9]/g, ''); }

// ---------- FLOATING CUSTOM DROPDOWN ----------
let activeDropdown = null;

function showDropdown(inputEl, matches, onSelect) {
  if (activeDropdown) activeDropdown.style.display = "none";

  const dropdown = document.createElement("div");
  dropdown.className = "custom-dropdown";
  document.body.appendChild(dropdown);
  activeDropdown = dropdown;

  if (matches.length === 0) return;

  const rect = inputEl.getBoundingClientRect();
  dropdown.style.position = "absolute";
  dropdown.style.top = (rect.bottom + window.scrollY) + "px";
  dropdown.style.left = (rect.left + window.scrollX) + "px";
  dropdown.style.width = rect.width + "px";
  dropdown.style.display = "block";

  matches.forEach(m => {
    const item = document.createElement("div");
    item.className = "custom-dropdown-item";
    item.textContent = m.display;
    
    item.onpointerdown = (ev) => {
      ev.preventDefault(); 
      onSelect(m.value);
      dropdown.style.display = "none";
    };
    dropdown.appendChild(item);
  });
}

document.addEventListener("pointerdown", (e) => {
  if (activeDropdown && !e.target.closest(".custom-dropdown") && !e.target.closest("input")) {
    activeDropdown.style.display = "none";
  }
});

window.addEventListener("scroll", () => { if (activeDropdown) activeDropdown.style.display = "none"; }, true);

// ---------- WAGON SEARCH ----------
const wagonInput = $("wagon_no");
wagonInput.addEventListener("input", (e) => {
  const inputVal = e.target.value.trim();
  const cleanInput = getCleanDigits(inputVal);
  
  if (wagonsDB[inputVal]) {
    $("revision_date").value = wagonsDB[inputVal];
  } else {
    $("revision_date").value = "";
  }

  if (cleanInput.length >= 3) {
    const searchSeq = cleanInput.slice(-3);
    const matches = Object.keys(wagonsDB).filter(w => getCleanDigits(w).endsWith(searchSeq));
    showDropdown(wagonInput, matches.map(m => ({ display: `${m} (Rev: ${wagonsDB[m] || "N/A"})`, value: m })), (val) => {
      wagonInput.value = val;
      $("revision_date").value = wagonsDB[val];
    });
  } else {
    if (activeDropdown) activeDropdown.style.display = "none";
  }
});

// ---------- RENDER TABLES (DOM BASED TO PREVENT GITHUB STRIPPING) ----------
function renderBefore() {
  const tb = $("beforeTable").querySelector("tbody");
  if (!tb) return;
  tb.innerHTML = "";

  beforeData.forEach((r, i) => {
    const tr = document.createElement("tr");
    
    const td1 = document.createElement("td");
    td1.textContent = r.axle;
    
    const td2 = document.createElement("td");
    const input = document.createElement("input");
    input.type = "text";
    input.inputMode = "numeric";
    input.className = "before-input";
    input.dataset.i = i;
    input.value = r.number;
    input.placeholder = "Type number...";
    input.autocomplete = "off";
    input.oninput = e => {
      const idx = +e.target.dataset.i;
      const val = e.target.value;
      beforeData[idx].number = val;
      const afterInput = document.querySelector(`#afterTable tbody tr:nth-child(${idx+1}) .after-input`);
      if (afterInput && afterInput.dataset.touched !== "true") {
        afterData[idx].number = val;
        afterInput.value = val;
        updateAfterStatus(idx);
      }
    };
    td2.appendChild(input);
    
    const td3 = document.createElement("td");
    const select = document.createElement("select");
    select.className = "gcu-select";
    select.dataset.i = i;
    select.onchange = e => { beforeData[+e.target.dataset.i].reason = e.target.value; };
    
    const optDefault = document.createElement("option");
    optDefault.value = "";
    optDefault.textContent = "—";
    select.appendChild(optDefault);
    
    GCU_CODES.forEach(([c, d]) => {
      const opt = document.createElement("option");
      opt.value = c;
      opt.textContent = `${c} – ${d}`;
      if (c === r.reason) opt.selected = true;
      select.appendChild(opt);
    });
    td3.appendChild(select);

    tr.appendChild(td1);
    tr.appendChild(td2);
    tr.appendChild(td3);
    tb.appendChild(tr);
  });
}

function computeStatus(i) {
  const b = beforeData[i].number.trim();
  const a = afterData[i].number.trim();
  if (!b && !a) return { text: "", cls: "" };
  if (b === a) return { text: "Unchanged", cls: "status-unchanged" };
  return { text: `Exchanged (${b || "∅"} → ${a || "∅"})`, cls: "status-exchanged" };
}

function updateAfterStatus(i) {
  const cell = document.querySelector(`#afterTable tbody tr:nth-child(${i+1}) .status-cell`);
  if (cell) {
    const s = computeStatus(i);
    cell.textContent = s.text;
    cell.className = "status-cell " + s.cls;
  }
}

function renderAfter() {
  const tb = $("afterTable").querySelector("tbody");
  if (!tb) return;
  tb.innerHTML = "";

  afterData.forEach((r, i) => {
    const s = computeStatus(i);
    const tr = document.createElement("tr");

    const td1 = document.createElement("td");
    td1.textContent = r.axle;

    const td2 = document.createElement("td");
    const input = document.createElement("input");
    input.type = "text";
    input.inputMode = "numeric";
    input.className = "after-input";
    input.dataset.i = i;
    input.value = r.number;
    input.placeholder = "Tap to change...";
    input.autocomplete = "off";

    input.onfocus = e => {
      const idx = +e.target.dataset.i;
      if (e.target.dataset.touched !== "true" && e.target.value.trim() === beforeData[idx].number.trim() && e.target.value !== "") {
        e.target.dataset.prevValue = e.target.value;
        e.target.value = "";
      }
    };

    input.oninput = e => {
      const idx = +e.target.dataset.i;
      e.target.dataset.touched = "true";
      afterData[idx].number = e.target.value;
      updateAfterStatus(idx);

      const cleanInput = getCleanDigits(e.target.value);
      if (cleanInput.length >= 3) {
        const searchSeq = cleanInput.slice(-3);
        const matches = wheelsetsDB.filter(w => getCleanDigits(w).endsWith(searchSeq));
        showDropdown(e.target, matches.map(m => ({ display: m, value: m })), (val) => {
          e.target.value = val;
          afterData[idx].number = val;
          updateAfterStatus(idx);
        });
      } else {
        if (activeDropdown) activeDropdown.style.display = "none";
      }
    };

    input.onblur = e => {
      const idx = +e.target.dataset.i;
      if (e.target.value.trim() === "" && e.target.dataset.prevValue !== undefined) {
        e.target.value = e.target.dataset.prevValue;
        afterData[idx].number = e.target.dataset.prevValue;
        e.target.dataset.touched = "false";
        delete e.target.dataset.prevValue;
        updateAfterStatus(idx);
      }
    };
    td2.appendChild(input);

    const td3 = document.createElement("td");
    td3.className = "status-cell " + s.cls;
    td3.textContent = s.text;

    tr.appendChild(td1);
    tr.appendChild(td2);
    tr.appendChild(td3);
    tb.appendChild(tr);
  });
}

function renderBrake() {
  const tb = $("brakeTable").querySelector("tbody");
  if (!tb) return;
  tb.innerHTML = "";

  brakeData.forEach((r, i) => {
    const tr = document.createElement("tr");
    
    const td1 = document.createElement("td");
    td1.textContent = r.item;
    
    const td2 = document.createElement("td");
    const dateInput = document.createElement("input");
    dateInput.type = "date";
    dateInput.dataset.i = i;
    dateInput.dataset.f = "date";
    dateInput.value = r.date;
    dateInput.oninput = e => { brakeData[+e.target.dataset.i][e.target.dataset.f] = e.target.value; };
    td2.appendChild(dateInput);

    const td3 = document.createElement("td");
    const commentInput = document.createElement("input");
    commentInput.type = "text";
    commentInput.dataset.i = i;
    commentInput.dataset.f = "comments";
    commentInput.value = r.comments;
    commentInput.oninput = e => { brakeData[+e.target.dataset.i][e.target.dataset.f] = e.target.value; };
    td3.appendChild(commentInput);

    tr.appendChild(td1);
    tr.appendChild(td2);
    tr.appendChild(td3);
    tb.appendChild(tr);
  });
}

function collectForm() {
  return {
    wagon_no: $("wagon_no").value, location: $("location").value, revision_date: $("revision_date").value,
    entry_date: $("entry_date").value, exit_date: $("exit_date").value, workshop: "GroupeCAT UK",
    before_wheelsets: beforeData, after_wheelsets: afterData, brake_equipment: brakeData,
    technician1: $("technician1").value, technician2: $("technician2").value
  };
}

function fillForm(rec) {
  currentId = rec.id;
  $("wagon_no").value = rec.wagon_no || ""; $("location").value = rec.location || "";
  $("revision_date").value = rec.revision_date || ""; $("entry_date").value = rec.entry_date || "";
  $("exit_date").value = rec.exit_date || ""; $("technician1").value = rec.technician1 || "";
  $("technician2").value = rec.technician2 || "";

  const parse = (str) => { try { return JSON.parse(str); } catch(e) { return []; } };
  const bArr = parse(rec.before_wheelsets), aArr = parse(rec.after_wheelsets), brArr = parse(rec.brake_equipment);

  beforeData = AXLES.map((a, i) => bArr[i] || { axle: a, number: "", reason: "" });
  afterData  = AXLES.map((a, i) => aArr[i] || { axle: a, number: "" });
  brakeData  = BRAKE_ITEMS.map((it, i) => brArr[i] || { item: it, date: "", comments: "" });

  renderBefore(); renderAfter(); renderBrake();
  document.querySelectorAll("#afterTable .after-input").forEach((el, i) => {
    if (afterData[i].number.trim() !== beforeData[i].number.trim() && afterData[i].number.trim() !== "") el.dataset.touched = "true";
  });
}

function resetForm() {
  currentId = null;
  ["wagon_no","location","revision_date","entry_date","exit_date","technician1","technician2"].forEach(id => $(id).value = "");
  beforeData = AXLES.map(a => ({ axle: a, number: "", reason: "" }));
  afterData  = AXLES.map(a => ({ axle: a, number: "" }));
  brakeData  = BRAKE_ITEMS.map(i => ({ item: i, date: "", comments: "" }));
  renderBefore(); renderAfter(); renderBrake();
  $("saveMsg").textContent = "";
}

async function saveRecord() {
  const body = collectForm();
  const url = currentId ? `/api/records/${currentId}` : "/api/records";
  const method = currentId ? "PUT" : "POST";
  try {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    if (res.ok) {
      if (!currentId && data.id) currentId = data.id;
      $("saveMsg").textContent = "Saved ✓";
      setTimeout(() => $("saveMsg").textContent = "", 2500);
    } else { $("saveMsg").textContent = "Error: " + (data.error || res.status); }
  } catch (err) { $("saveMsg").textContent = "Network Error"; }
}

async function loadList() {
  const res = await fetch("/api/records");
  if (res.status === 401) { window.location.href = "/login.html"; return; }
  const rows = await res.json();
  const tb = $("recordsTable").querySelector("tbody");
  
  tb.innerHTML = "";
  rows.forEach(r => {
    const tr = document.createElement("tr");
    
    const tdId = document.createElement("td"); tdId.textContent = r.id;
    const tdWagon = document.createElement("td"); tdWagon.textContent = r.wagon_no || "";
    const tdLoc = document.createElement("td"); tdLoc.textContent = r.location || "";
    const tdEntry = document.createElement("td"); tdEntry.textContent = r.entry_date || "";
    const tdExit = document.createElement("td"); tdExit.textContent = r.exit_date || "";
    const tdWork = document.createElement("td"); tdWork.textContent = r.workshop || "";
    const tdCreated = document.createElement("td"); tdCreated.textContent = r.created_at || "";
    
    const tdActions = document.createElement("td");
    const btnOpen = document.createElement("button");
    btnOpen.textContent = "Open";
    btnOpen.onclick = async () => {
      const res = await fetch(`/api/records/${r.id}`);
      fillForm(await res.json()); showForm();
    };
    const btnDel = document.createElement("button");
    btnDel.textContent = "Delete";
    btnDel.onclick = async () => {
      if (!confirm("Delete this record?")) return;
      await fetch(`/api/records/${r.id}`, { method: "DELETE" }); loadList();
    };
    tdActions.appendChild(btnOpen);
    tdActions.appendChild(btnDel);

    tr.appendChild(tdId);
    tr.appendChild(tdWagon);
    tr.appendChild(tdLoc);
    tr.appendChild(tdEntry);
    tr.appendChild(tdExit);
    tr.appendChild(tdWork);
    tr.appendChild(tdCreated);
    tr.appendChild(tdActions);
    tb.appendChild(tr);
  });
}

function showForm() { $("formView").classList.remove("hidden"); $("listView").classList.add("hidden"); }
function showList() { $("listView").classList.remove("hidden"); $("formView").classList.add("hidden"); loadList(); }

$("newBtn").onclick = () => { resetForm(); showForm(); };
$("listBtn").onclick = showList;
$("saveBtn").onclick = saveRecord;
$("printBtn").onclick = () => window.print();

const logoutBtn = document.getElementById("logoutBtn");
if (logoutBtn) {
  logoutBtn.onclick = async () => { await fetch("/api/logout", { method: "POST" }); window.location.href = "/login.html"; };
}

resetForm();
loadDatabases();
