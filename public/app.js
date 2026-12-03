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
const escapeAttr = s => String(s || "").replace(/"/g, "&quot;");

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
    const wRes = await fetch('wagons.csv?v=106');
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
      console.log("🚂 Wagons Loaded:", Object.keys(wagonsDB).length);
    }
    
    const wsRes = await fetch('wheelsets.csv?v=106');
    if (wsRes.ok) {
      const wsText = await wsRes.text();
      const wsLines = wsText.split(/[\r\n]+/).map(l => l.trim()).filter(l => l);
      wheelsetsDB = wsLines.slice(1).map(l => l.split(',')[0].replace(/[^a-zA-Z0-9-]/g, '')).filter(l => l);
      console.log("⚙️ Wheelsets Loaded:", wheelsetsDB.length);
    }
  } catch (err) { console.warn("CSV databases not loaded.", err); }
}

function getCleanDigits(str) { return String(str).replace(/[^0-9]/g, ''); }

// ---------- CUSTOM DROPDOWN HELPERS ----------
function showDropdown(inputEl, matches, onSelect) {
  // Find dropdown inside this specific input's parent
  let dropdown = inputEl.parentNode.querySelector(".custom-dropdown");
  if (!dropdown) {
    dropdown = document.createElement("div");
    dropdown.className = "custom-dropdown";
    inputEl.parentNode.style.position = "relative";
    inputEl.parentNode.appendChild(dropdown);
  }
  
  dropdown.innerHTML = "";
  if (matches.length === 0) {
    dropdown.style.display = "none";
    return;
  }
  
  dropdown.style.display = "block";
  matches.forEach(m => {
    const item = document.createElement("div");
    item.className = "custom-dropdown-item";
    item.textContent = m.display;
    
    // Use onmousedown instead of onclick so it fires before the input blur
    item.onmousedown = (ev) => {
      ev.preventDefault(); // Prevents input from losing focus
      onSelect(m.value);
      dropdown.style.display = "none";
    };
    dropdown.appendChild(item);
  });
}

// Close all dropdowns when clicking outside
document.addEventListener("mousedown", (e) => {
  if (!e.target.closest(".custom-dropdown") && !e.target.closest("input")) {
    document.querySelectorAll(".custom-dropdown").forEach(d => d.style.display = "none");
  }
});

// ---------- WAGON SEARCH ----------
const wagonInput = $("wagon_no");
let wagonDropdown = document.createElement("div");
wagonDropdown.className = "custom-dropdown";
wagonInput.parentNode.style.position = "relative";
wagonInput.parentNode.appendChild(wagonDropdown);

wagonInput.addEventListener("input", (e) => {
  const inputVal = e.target.value.trim();
  const cleanInput = getCleanDigits(inputVal);
  wagonDropdown.innerHTML = "";
  
  if (wagonsDB[inputVal]) {
    $("revision_date").value = wagonsDB[inputVal];
  } else {
    $("revision_date").value = "";
  }

  if (cleanInput.length >= 3) {
    const searchSeq = cleanInput.slice(-3);
    const matches = Object.keys(wagonsDB).filter(w => getCleanDigits(w).endsWith(searchSeq));
    if (matches.length > 0) {
      wagonDropdown.style.display = "block";
      matches.forEach(m => {
        const item = document.createElement("div");
        item.className = "custom-dropdown-item";
        item.textContent = `${m} (Rev: ${wagonsDB[m] || "N/A"})`;
        item.onmousedown = (ev) => {
          ev.preventDefault();
          wagonInput.value = m;
          $("revision_date").value = wagonsDB[m];
          wagonDropdown.style.display = "none";
        };
        wagonDropdown.appendChild(item);
      });
    } else {
      wagonDropdown.style.display = "none";
    }
  } else {
    wagonDropdown.style.display = "none";
  }
});

// ---------- RENDER TABLES ----------
function gcuSelect(value, idx) {
  const opts = ['<option value="">—</option>'].concat(GCU_CODES.map(([c, d]) => `<option value="${c}" ${c === value ? "selected" : ""}>${c} – ${d}</option>`));
  return `<select class="gcu-select" data-i="${idx}" data-f="reason">${opts.join("")}</select>`;
}

function renderBefore() {
  const tb = $("beforeTable").querySelector("tbody");
  if (!tb) return;
  tb.innerHTML = beforeData.map((r, i) => `
    <tr>
      <td>${r.axle}</td>
      <td><input type="tel" class="before-input" data-i="${i}" data-f="number" value="${escapeAttr(r.number)}" placeholder="Type number..." autocomplete="off" /></td>
      <td>${gcuSelect(r.reason, i)}</td>
    </tr>`).join("");
  tb.querySelectorAll(".before-input").forEach(inp => {
    inp.oninput = e => {
      const i = +e.target.dataset.i;
      const val = e.target.value;
      beforeData[i].number = val;
      const afterInput = document.querySelector(`#afterTable tbody tr:nth-child(${i+1}) .after-input`);
      if (afterInput && afterInput.dataset.touched !== "true") {
        afterData[i].number = val;
        afterInput.value = val;
        updateAfterStatus(i);
      }
    };
  });
  tb.querySelectorAll("select").forEach(sel => {
    sel.onchange = e => { beforeData[+e.target.dataset.i].reason = e.target.value; };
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
  
  tb.innerHTML = afterData.map((r, i) => {
    const s = computeStatus(i);
    return `<tr>
      <td>${r.axle}</td>
      <td><input type="tel" class="after-input" data-i="${i}" value="${escapeAttr(r.number)}" placeholder="Tap to change..." autocomplete="off" /></td>
      <td class="status-cell ${s.cls}">${s.text}</td>
    </tr>`;
  }).join("");

  tb.querySelectorAll(".after-input").forEach(inp => {
    inp.onfocus = e => {
      const i = +e.target.dataset.i;
      if (e.target.dataset.touched !== "true" && e.target.value.trim() === beforeData[i].number.trim() && e.target.value !== "") {
        e.target.dataset.prevValue = e.target.value;
        e.target.value = "";
      }
    };
    
    inp.oninput = e => {
      const i = +e.target.dataset.i;
      e.target.dataset.touched = "true";
      afterData[i].number = e.target.value;
      updateAfterStatus(i);
      
      const cleanInput = getCleanDigits(e.target.value);
      if (cleanInput.length >= 3) {
        const searchSeq = cleanInput.slice(-3);
        const matches = wheelsetsDB.filter(w => getCleanDigits(w).endsWith(searchSeq));
        showDropdown(e.target, matches.map(m => ({ display: m, value: m })), (val) => {
          e.target.value = val;
          afterData[i].number = val;
          updateAfterStatus(i);
        });
      } else {
        const dd = e.target.parentNode.querySelector(".custom-dropdown");
        if (dd) dd.style.display = "none";
      }
    };

    inp.onblur = e => {
      const i = +e.target.dataset.i;
      if (e.target.value.trim() === "" && e.target.dataset.prevValue !== undefined) {
        e.target.value = e.target.dataset.prevValue;
        afterData[i].number = e.target.dataset.prevValue;
        e.target.dataset.touched = "false";
        delete e.target.dataset.prevValue;
        updateAfterStatus(i);
      }
    };
  });
}

function renderBrake() {
  const tb = $("brakeTable").querySelector("tbody");
  if (!tb) return;
  tb.innerHTML = brakeData.map((r, i) => `
    <tr>
      <td>${r.item}</td>
      <td><input type="date" data-i="${i}" data-f="date" value="${r.date}" /></td>
      <td><input type="text" data-i="${i}" data-f="comments" value="${escapeAttr(r.comments)}" /></td>
    </tr>`).join("");
  tb.querySelectorAll("input").forEach(inp => {
    inp.oninput = e => { brakeData[+e.target.dataset.i][e.target.dataset.f] = e.target.value; };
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
  tb.innerHTML = rows.map(r => `
    <tr>
      <td>${r.id}</td><td>${r.wagon_no || ""}</td><td>${r.location || ""}</td>
      <td>${r.entry_date || ""}</td><td>${r.exit_date || ""}</td><td>${r.workshop || ""}</td>
      <td>${r.created_at || ""}</td>
      <td><button data-open="${r.id}">Open</button><button data-del="${r.id}">Delete</button></td>
    </tr>`).join("");
  tb.querySelectorAll("[data-open]").forEach(b => b.onclick = async () => {
    const res = await fetch(`/api/records/${b.dataset.open}`);
    fillForm(await res.json()); showForm();
  });
  tb.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => {
    if (!confirm("Delete this record?")) return;
    await fetch(`/api/records/${b.dataset.del}`, { method: "DELETE" }); loadList();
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
