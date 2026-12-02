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

const $ = id => document.getElementById(id);

// ---------- Render tables ----------
function gcuSelect(value) {
  const opts = ['<option value="">—</option>']
    .concat(GCU_CODES.map(([c, d]) => `<option value="${c}" ${c === value ? "selected" : ""}>${c} – ${d}</option>`));
  return `<select class="gcu-select">${opts.join("")}</select>`;
}

function renderBefore() {
  const tb = $("beforeTable").querySelector("tbody");
  tb.innerHTML = beforeData.map((r, i) => `
    <tr>
      <td>${r.axle}</td>
      <td><input data-i="${i}" data-f="number" value="${escapeAttr(r.number)}" /></td>
      <td>${gcuSelect(r.reason).replace('class="gcu-select"', `class="gcu-select" data-i="${i}" data-f="reason"`)}</td>
    </tr>`).join("");
  tb.querySelectorAll("input").forEach(inp => inp.oninput = e => {
    beforeData[+e.target.dataset.i][e.target.dataset.f] = e.target.value;
    renderAfter();
  });
  tb.querySelectorAll("select").forEach(sel => sel.onchange = e => {
    beforeData[+e.target.dataset.i].reason = e.target.value;
  });
}

function computeStatus(i) {
  const b = beforeData[i].number.trim();
  const a = afterData[i].number.trim();
  if (!b && !a) return { text: "", cls: "" };
  if (b === a) return { text: "Unchanged", cls: "status-unchanged" };
  return { text: `Exchanged (${b || "∅"} → ${a || "∅"})`, cls: "status-exchanged" };
}

function renderAfter() {
  const tb = $("afterTable").querySelector("tbody");
  tb.innerHTML = afterData.map((r, i) => {
    const s = computeStatus(i);
    return `<tr>
      <td>${r.axle}</td>
      <td><input data-i="${i}" value="${escapeAttr(r.number)}" /></td>
      <td class="status-cell ${s.cls}">${s.text}</td>
    </tr>`;
  }).join("");
  tb.querySelectorAll("input").forEach(inp => inp.oninput = e => {
    afterData[+e.target.dataset.i].number = e.target.value;
    const i = +e.target.dataset.i;
    const cell = e.target.closest("tr").children[2];
    const s = computeStatus(i);
    cell.textContent = s.text;
    cell.className = "status-cell " + s.cls;
  });
}

function renderBrake() {
  const tb = $("brakeTable").querySelector("tbody");
  tb.innerHTML = brakeData.map((r, i) => `
    <tr>
      <td>${r.item}</td>
      <td><input type="date" data-i="${i}" data-f="date" value="${r.date}" /></td>
      <td><input data-i="${i}" data-f="comments" value="${escapeAttr(r.comments)}" /></td>
    </tr>`).join("");
  tb.querySelectorAll("input").forEach(inp => inp.oninput = e => {
    brakeData[+e.target.dataset.i][e.target.dataset.f] = e.target.value;
  });
}

function escapeAttr(s) { return String(s || "").replace(/"/g, "&quot;"); }

// ---------- Form <-> data ----------
function collectForm() {
  return {
    wagon_no: $("wagon_no").value,
    location: $("location").value,
    revision_date: $("revision_date").value,
    entry_date: $("entry_date").value,
    exit_date: $("exit_date").value,
    workshop: $("workshop").value,
    before_wheelsets: beforeData,
    after_wheelsets: afterData,
    brake_equipment: brakeData,
    technician1: $("technician1").value,
    technician2: $("technician2").value
  };
}

function fillForm(rec) {
  currentId = rec.id;
  $("wagon_no").value = rec.wagon_no || "";
  $("location").value = rec.location || "";
  $("revision_date").value = rec.revision_date || "";
  $("entry_date").value = rec.entry_date || "";
  $("exit_date").value = rec.exit_date || "";
  $("workshop").value = rec.workshop || "";
  $("technician1").value = rec.technician1 || "";
  $("technician2").value = rec.technician2 || "";

  beforeData = normalize(rec.before_wheelsets, AXLES, { axle: a => a, number: "", reason: "" });
  afterData  = normalize(rec.after_wheelsets,  AXLES, { axle: a => a, number: "" });
  brakeData  = normalize(rec.brake_equipment, BRAKE_ITEMS, { item: i => i, date: "", comments: "" });

  renderBefore(); renderAfter(); renderBrake();
}

function normalize(arr, keys, def) {
  arr = Array.isArray(arr) ? arr : [];
  return keys.map((k, i) => Object.assign({}, typeof def === "function" ? def(k) : def, arr[i] || {}));
}

function resetForm() {
  currentId = null;
  ["wagon_no","location","revision_date","entry_date","exit_date","workshop","technician1","technician2"]
    .forEach(id => $(id).value = "");
  beforeData = AXLES.map(a => ({ axle: a, number: "", reason: "" }));
  afterData  = AXLES.map(a => ({ axle: a, number: "" }));
  brakeData  = BRAKE_ITEMS.map(i => ({ item: i, date: "", comments: "" }));
  renderBefore(); renderAfter(); renderBrake();
  $("saveMsg").textContent = "";
}

// ---------- API ----------
async function saveRecord() {
  const body = collectForm();
  const url = currentId ? `/api/records/${currentId}` : "/api/records";
  const method = currentId ? "PUT" : "POST";
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json();
  if (res.ok) {
    if (!currentId && data.id) currentId = data.id;
    $("saveMsg").textContent = "Saved ✓";
    setTimeout(() => $("saveMsg").textContent = "", 2500);
  } else {
    $("saveMsg").textContent = "Error: " + (data.error || res.status);
  }
}

async function loadList() {
  const res = await fetch("/api/records");
  const rows = await res.json();
  const tb = $("recordsTable").querySelector("tbody");
  tb.innerHTML = rows.map(r => `
    <tr>
      <td>${r.id}</td><td>${r.wagon_no || ""}</td><td>${r.location || ""}</td>
      <td>${r.entry_date || ""}</td><td>${r.exit_date || ""}</td><td>${r.workshop || ""}</td>
      <td>${r.created_at || ""}</td>
      <td>
        <button data-open="${r.id}">Open</button>
        <button data-del="${r.id}">Delete</button>
      </td>
    </tr>`).join("");
  tb.querySelectorAll("[data-open]").forEach(b => b.onclick = async () => {
    const res = await fetch(`/api/records/${b.dataset.open}`);
    const rec = await res.json();
    fillForm(rec);
    showForm();
  });
  tb.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => {
    if (!confirm("Delete this record?")) return;
    await fetch(`/api/records/${b.dataset.del}`, { method: "DELETE" });
    loadList();
  });
}

function showForm() { $("formView").classList.remove("hidden"); $("listView").classList.add("hidden"); }
function showList() { $("listView").classList.remove("hidden"); $("formView").classList.add("hidden"); loadList(); }

// ---------- Wire up ----------
$("newBtn").onclick = () => { resetForm(); showForm(); };
$("listBtn").onclick = showList;
$("saveBtn").onclick = saveRecord;
$("printBtn").onclick = () => window.print();

resetForm();
