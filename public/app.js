const AXLES = ["1-2","3-4","5-6","7-8","9-10","11-12","13-14","15-16"];
const BRAKE_ITEMS = ["Distributor","Regulator","Brake Cylinder","DP Valve","Reservoir Tank"];
const GCU_CODES = [
  ["0.0.0","POT"],
  ["1.2.1","Groove marking"],["1.2.2","Thermal overload"],["1.3.1","Tyre width greater than 140 mm"],
  ["1.3.3","Wheel flat"],["1.3.4","Build-up of metal"],["1.3.5","Cavities"],
  ["1.3.6","Cracks and notches"],["1.3.7","Deposits of oil/paint on wheel web"],
  ["1.4.1","Flange height and thickness"],["1.4.4","Burrs or sharp edges on guide face"],
  ["1.6.1","Damaged axle"],["1.7.2","Signs of wheel out of round (DT)"]
];

const DEFAULT_TECHNICIANS = {
  tech1: "Mark Quinney",
  tech2: "Ven Yordanov"
};

let currentId = null;
let beforeData = AXLES.map(a => ({ axle: a, number: "", reason: "" }));
let afterData  = AXLES.map(a => ({ axle: a, number: "" }));
let brakeData  = BRAKE_ITEMS.map(i => ({ item: i, date: "", comments: "" }));

// Strictly isolated lookup stores
let wagonsDB = {};
let wheelsetsDB = [];

const $ = id => document.getElementById(id);
const escapeAttr = s => String(s || "").replace(/"/g, "&quot;");
const getCleanDigits = str => String(str || "").replace(/[^0-9]/g, "");

// ---------- AUTH SESSION CHECK ----------
(async () => {
  try {
    const r = await fetch("/api/me");
    if (r.status === 401) { window.location.href = "/login.html"; return; }
    const data = await r.json();
    if (data && data.is_admin) {
      const adminBtn = $("adminBtn");
      if (adminBtn) adminBtn.style.display = "inline-block";
    }
  } catch {
    window.location.href = "/login.html";
  }
})();

// ---------- DATA LOADING ----------
function parseCsvCell(val) {
  return String(val || "").trim().replace(/^"|"$/g, "");
}

async function loadDatabases() {
  const nextWagons = {};
  const nextWheelsets = new Set();

  try {
    const wRes = await fetch("wagons.csv?v=117", { cache: "no-store" });
    if (wRes.ok) {
      const wText = await wRes.text();
      const wLines = wText.split(/[\r\n]+/).map(l => l.trim()).filter(Boolean);
      const startRow = wLines[0] && /wagon/i.test(wLines[0]) ? 1 : 0;
      wLines.slice(startRow).forEach(line => {
        const parts = line.split(",").map(parseCsvCell);
        const wagonNo = parts[0] ? parts[0].replace(/[^a-zA-Z0-9-]/g, "") : "";
        const revDate = parts[1] ? parts[1].replace(/[^0-9-]/g, "") : "";
        if (wagonNo) nextWagons[wagonNo] = revDate;
      });
    }
  } catch (err) {
    console.warn("wagons.csv not loaded.", err);
  }

  try {
    const wsRes = await fetch("wheelsets.csv?v=117", { cache: "no-store" });
    if (wsRes.ok) {
      const wsText = await wsRes.text();
      const wsLines = wsText.split(/[\r\n]+/).map(l => l.trim()).filter(Boolean);
      const startRow = wsLines[0] && /wheelset/i.test(wsLines[0]) ? 1 : 0;
      wsLines.slice(startRow).forEach(line => {
        const parts = line.split(",").map(parseCsvCell);
        const wheelsetNo = parts[0] ? parts[0].replace(/[^a-zA-Z0-9-]/g, "") : "";
        if (wheelsetNo) nextWheelsets.add(wheelsetNo);
      });
    }
  } catch (err) {
    console.warn("wheelsets.csv not loaded.", err);
  }

  wagonsDB = nextWagons;
  wheelsetsDB = Array.from(nextWheelsets);
  console.log("🚂 Wagons Loaded:", Object.keys(wagonsDB).length);
  console.log("⚙️ Wheelsets Loaded:", wheelsetsDB.length);
}

// ---------- TABLET-SAFE FLOATING DROPDOWN ----------
let activeDropdown = null;
let activeInput = null;
let selectionJustHappened = false;

function hideDropdown() {
  if (activeDropdown) {
    activeDropdown.style.display = "none";
    activeDropdown.innerHTML = "";
  }
  activeInput = null;
}

function positionDropdown(dropdown, inputEl) {
  if (!dropdown || !inputEl) return;
  const rect = inputEl.getBoundingClientRect();
  const width = Math.max(rect.width, 180);
  const maxLeft = Math.max(8, window.innerWidth - width - 8);
  const left = Math.min(Math.max(8, rect.left), maxLeft);
  const top = Math.min(window.innerHeight - 12, rect.bottom + 2);

  dropdown.style.top = `${top}px`;
  dropdown.style.left = `${left}px`;
  dropdown.style.width = `${width}px`;
}

function ensureDropdownElement() {
  if (!activeDropdown) {
    activeDropdown = document.createElement("div");
    activeDropdown.className = "custom-dropdown";
    activeDropdown.setAttribute("role", "listbox");
    document.body.appendChild(activeDropdown);
  }
  return activeDropdown;
}

function showDropdown(inputEl, matches, onSelect) {
  if (!inputEl || !Array.isArray(matches) || matches.length === 0) {
    if (activeInput === inputEl) hideDropdown();
    return;
  }

  const dropdown = ensureDropdownElement();
  dropdown.innerHTML = "";
  activeInput = inputEl;

  let handled = false;
  const commitSelection = (ev, value) => {
    ev.preventDefault();
    ev.stopPropagation();
    if (handled) return;
    handled = true;
    selectionJustHappened = true;
    onSelect(value);
    hideDropdown();
    setTimeout(() => { selectionJustHappened = false; }, 200);
  };

  matches.slice(0, 30).forEach(m => {
    const item = document.createElement("div");
    item.className = "custom-dropdown-item";
    item.textContent = m.display;
    item.setAttribute("role", "option");

    item.addEventListener("touchstart", ev => commitSelection(ev, m.value), { passive: false });
    item.addEventListener("mousedown", ev => commitSelection(ev, m.value));
    item.addEventListener("click", ev => commitSelection(ev, m.value));

    dropdown.appendChild(item);
  });

  dropdown.style.display = "block";
  positionDropdown(dropdown, inputEl);
}

document.addEventListener("touchstart", e => {
  if (
    activeDropdown &&
    activeDropdown.style.display !== "none" &&
    !e.target.closest(".custom-dropdown") &&
    e.target !== activeInput
  ) {
    hideDropdown();
  }
}, { passive: true });

document.addEventListener("mousedown", e => {
  if (
    activeDropdown &&
    activeDropdown.style.display !== "none" &&
    !e.target.closest(".custom-dropdown") &&
    e.target !== activeInput
  ) {
    hideDropdown();
  }
});

window.addEventListener("scroll", () => {
  if (activeDropdown && activeDropdown.style.display !== "none" && activeInput) {
    positionDropdown(activeDropdown, activeInput);
  }
}, true);

window.addEventListener("resize", () => {
  if (activeDropdown && activeDropdown.style.display !== "none" && activeInput) {
    positionDropdown(activeDropdown, activeInput);
  }
});

// ---------- ISOLATED MATCHERS ----------
function getWagonMatches(rawValue) {
  const cleanDigits = getCleanDigits(rawValue);
  if (cleanDigits.length < 3) return [];
  const lastThree = cleanDigits.slice(-3);

  return Object.keys(wagonsDB)
    .filter(wagonNo => getCleanDigits(wagonNo).endsWith(lastThree))
    .map(wagonNo => ({
      display: `${wagonNo} (Rev: ${wagonsDB[wagonNo] || "N/A"})`,
      value: wagonNo
    }));
}

function getWheelsetMatches(rawValue) {
  const cleanDigits = getCleanDigits(rawValue);
  if (cleanDigits.length < 3) return [];
  const lastThree = cleanDigits.slice(-3);

  return wheelsetsDB
    .filter(wheelsetNo => getCleanDigits(wheelsetNo).endsWith(lastThree))
    .map(wheelsetNo => ({
      display: wheelsetNo,
      value: wheelsetNo
    }));
}

// ---------- WAGON SEARCH ----------
function setupWagonSearch() {
  const wagonInput = $("wagon_no");
  if (!wagonInput) return;

  wagonInput.addEventListener("input", e => {
    const inputVal = e.target.value.trim();
    const revInput = $("revision_date");

    if (revInput) {
      revInput.value = Object.prototype.hasOwnProperty.call(wagonsDB, inputVal)
        ? wagonsDB[inputVal]
        : "";
    }

    const matches = getWagonMatches(inputVal);
    showDropdown(wagonInput, matches, selectedWagon => {
      wagonInput.value = selectedWagon;
      if (revInput) {
        revInput.value = Object.prototype.hasOwnProperty.call(wagonsDB, selectedWagon)
          ? wagonsDB[selectedWagon]
          : "";
      }
    });
  });

  wagonInput.addEventListener("blur", () => {
    setTimeout(() => {
      if (!selectionJustHappened && activeInput === wagonInput) {
        hideDropdown();
      }
    }, 150);
  });
}

// ---------- WHEELSET SEARCH ----------
function attachWheelsetSearch(inputEl, onSelectWheelset) {
  const triggerSearch = () => {
    const matches = getWheelsetMatches(inputEl.value);
    showDropdown(inputEl, matches, selectedWheelset => {
      inputEl.value = selectedWheelset;
      onSelectWheelset(selectedWheelset);
    });
  };

  inputEl.addEventListener("input", triggerSearch);
  inputEl.addEventListener("focus", () => {
    if (getCleanDigits(inputEl.value).length >= 3) {
      triggerSearch();
    }
  });
  inputEl.addEventListener("blur", () => {
    setTimeout(() => {
      if (!selectionJustHappened && activeInput === inputEl) {
        hideDropdown();
      }
    }, 150);
  });
}

// ---------- RENDER TABLES ----------
function gcuSelect(value, idx) {
  const opts = ['<option value="">—</option>'].concat(
    GCU_CODES.map(([c, d]) => `<option value="${c}" ${c === value ? "selected" : ""}>${c} – ${d}</option>`)
  );
  return `<select class="gcu-select" data-i="${idx}" data-f="reason">${opts.join("")}</select>`;
}

function applyBeforeWheelsetValue(i, val) {
  beforeData[i].number = val;
  const afterInput = document.querySelector(`#afterTable tbody tr:nth-child(${i + 1}) .after-input`);
  if (afterInput && afterInput.dataset.touched !== "true") {
    afterData[i].number = val;
    afterInput.value = val;
    updateAfterStatus(i);
  }
}

function renderBefore() {
  const tb = $("beforeTable")?.querySelector("tbody");
  if (!tb) return;

  tb.innerHTML = beforeData.map((r, i) => `
    <tr>
      <td>${r.axle}</td>
      <td><input type="tel" class="before-input" data-i="${i}" data-f="number" value="${escapeAttr(r.number)}" placeholder="Type wheelset number" autocomplete="off" /></td>
      <td>${gcuSelect(r.reason, i)}</td>
    </tr>`).join("");

  tb.querySelectorAll(".before-input").forEach(inp => {
    const i = +inp.dataset.i;

    attachWheelsetSearch(inp, selectedVal => {
      applyBeforeWheelsetValue(i, selectedVal);
    });

    inp.addEventListener("input", e => {
      applyBeforeWheelsetValue(i, e.target.value);
    });
  });

  tb.querySelectorAll("select").forEach(sel => {
    sel.onchange = e => {
      beforeData[+e.target.dataset.i].reason = e.target.value;
    };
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
  const cell = document.querySelector(`#afterTable tbody tr:nth-child(${i + 1}) .status-cell`);
  if (cell) {
    const s = computeStatus(i);
    cell.textContent = s.text;
    cell.className = "status-cell " + s.cls;
  }
}

function renderAfter() {
  const tb = $("afterTable")?.querySelector("tbody");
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
    const i = +inp.dataset.i;

    inp.addEventListener("focus", e => {
      if (
        e.target.dataset.touched !== "true" &&
        e.target.value.trim() === beforeData[i].number.trim() &&
        e.target.value !== ""
      ) {
        e.target.dataset.prevValue = e.target.value;
        e.target.value = "";
      }
    });

    attachWheelsetSearch(inp, selectedVal => {
      inp.dataset.touched = "true";
      afterData[i].number = selectedVal;
      delete inp.dataset.prevValue;
      updateAfterStatus(i);
    });

    inp.addEventListener("input", e => {
      e.target.dataset.touched = "true";
      afterData[i].number = e.target.value;
      updateAfterStatus(i);
    });

    inp.addEventListener("blur", e => {
      setTimeout(() => {
        if (selectionJustHappened) return;
        if (activeInput === e.target) {
          hideDropdown();
        }
        if (e.target.value.trim() === "" && e.target.dataset.prevValue !== undefined) {
          e.target.value = e.target.dataset.prevValue;
          afterData[i].number = e.target.dataset.prevValue;
          e.target.dataset.touched = "false";
          delete e.target.dataset.prevValue;
          updateAfterStatus(i);
        }
      }, 150);
    });
  });
}

function renderBrake() {
  const tb = $("brakeTable")?.querySelector("tbody");
  if (!tb) return;

  tb.innerHTML = brakeData.map((r, i) => `
    <tr>
      <td>${r.item}</td>
      <td><input type="date" data-i="${i}" data-f="date" value="${r.date}" /></td>
      <td><input type="text" data-i="${i}" data-f="comments" value="${escapeAttr(r.comments)}" /></td>
    </tr>`).join("");

  tb.querySelectorAll("input").forEach(inp => {
    inp.oninput = e => {
      brakeData[+e.target.dataset.i][e.target.dataset.f] = e.target.value;
    };
  });
}

function collectForm() {
  return {
    wagon_no: $("wagon_no").value,
    location: $("location").value,
    revision_date: $("revision_date").value,
    entry_date: $("entry_date").value,
    exit_date: $("exit_date").value,
    workshop: "GroupeCAT UK",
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
  $("technician1").value = rec.technician1 || "";
  $("technician2").value = rec.technician2 || "";

  const parse = str => {
    if (Array.isArray(str)) return str;
    try { return JSON.parse(str); } catch { return []; }
  };
  const bArr = parse(rec.before_wheelsets);
  const aArr = parse(rec.after_wheelsets);
  const brArr = parse(rec.brake_equipment);

  beforeData = AXLES.map((a, i) => bArr[i] || { axle: a, number: "", reason: "" });
  afterData  = AXLES.map((a, i) => aArr[i] || { axle: a, number: "" });
  brakeData  = BRAKE_ITEMS.map((it, i) => brArr[i] || { item: it, date: "", comments: "" });

  renderBefore();
  renderAfter();
  renderBrake();

  document.querySelectorAll("#afterTable .after-input").forEach((el, i) => {
    if (afterData[i].number.trim() !== beforeData[i].number.trim() && afterData[i].number.trim() !== "") {
      el.dataset.touched = "true";
    }
  });
}

function resetForm() {
  currentId = null;
  hideDropdown();
  ["wagon_no", "location", "revision_date", "entry_date", "exit_date"].forEach(id => {
    const el = $(id);
    if (el) el.value = "";
  });
  if ($("technician1")) $("technician1").value = DEFAULT_TECHNICIANS.tech1;
  if ($("technician2")) $("technician2").value = DEFAULT_TECHNICIANS.tech2;

  beforeData = AXLES.map(a => ({ axle: a, number: "", reason: "" }));
  afterData  = AXLES.map(a => ({ axle: a, number: "" }));
  brakeData  = BRAKE_ITEMS.map(i => ({ item: i, date: "", comments: "" }));
  renderBefore();
  renderAfter();
  renderBrake();
  const saveMsg = $("saveMsg");
  if (saveMsg) saveMsg.textContent = "";
}

function closeRecord() {
  currentId = null;
  hideDropdown();
  const saveMsg = $("saveMsg");
  if (saveMsg) saveMsg.textContent = "";
  showList();
}

async function saveRecord() {
  const body = collectForm();
  const url = currentId ? `/api/records/${currentId}` : "/api/records";
  const method = currentId ? "PUT" : "POST";
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (res.ok) {
      if (!currentId && data.id) currentId = data.id;
      $("saveMsg").textContent = "Saved ✓";
      setTimeout(() => { if ($("saveMsg")) $("saveMsg").textContent = ""; }, 2500);
    } else {
      $("saveMsg").textContent = "Error: " + (data.error || res.status);
    }
  } catch {
    $("saveMsg").textContent = "Network Error";
  }
}

async function exportRecordAsPdf(recordId, recordName) {
  try {
    const res = await fetch(`/api/records/${recordId}`);
    if (res.status === 401) { window.location.href = "/login.html"; return; }
    const rec = await res.json();

    fillForm(rec);
    showForm();

    const prevTitle = document.title;
    document.title = recordName;

    setTimeout(() => {
      window.print();
      document.title = prevTitle;
    }, 150);
  } catch (err) {
    alert("Failed to load record for PDF export.");
  }
}

function parseTimestamp(val) {
  if (!val) return 0;
  const normalized = String(val).trim().replace(" ", "T");
  const ts = Date.parse(normalized);
  return Number.isNaN(ts) ? 0 : ts;
}

async function loadList() {
  const res = await fetch("/api/records");
  if (res.status === 401) { window.location.href = "/login.html"; return; }
  const rows = await res.json();

  const sortedRows = Array.isArray(rows)
    ? [...rows].sort((a, b) => {
        const timeDiff = parseTimestamp(b.created_at) - parseTimestamp(a.created_at);
        if (timeDiff !== 0) return timeDiff;
        return (Number(b.id) || 0) - (Number(a.id) || 0);
      })
    : [];

  const tb = $("recordsTable").querySelector("tbody");
  tb.innerHTML = sortedRows.map(r => {
    const wagon = (r.wagon_no || "Unknown").trim();
    const datePart = (r.entry_date || (r.created_at ? r.created_at.split(" ")[0] : "") || "no-date").trim();
    const recordName = `${wagon}_${datePart}`;

    return `
      <tr>
        <td><strong>${recordName}</strong></td>
        <td>${r.wagon_no || ""}</td>
        <td>${r.location || ""}</td>
        <td>${r.entry_date || ""}</td>
        <td>${r.exit_date || ""}</td>
        <td>${r.workshop || ""}</td>
        <td>${r.created_at || ""}</td>
        <td style="white-space: nowrap;">
          <button type="button" data-open="${r.id}">Open</button>
          <button type="button" data-pdf="${r.id}" data-name="${escapeAttr(recordName)}" style="margin-left: 6px; background: #ec4899; color: #fff; border-color: #db2777;">Export PDF</button>
        </td>
      </tr>`;
  }).join("");

  tb.querySelectorAll("[data-open]").forEach(b => {
    b.onclick = async () => {
      const r = await fetch(`/api/records/${b.dataset.open}`);
      fillForm(await r.json());
      showForm();
    };
  });

  tb.querySelectorAll("[data-pdf]").forEach(b => {
    b.onclick = () => exportRecordAsPdf(b.dataset.pdf, b.dataset.name);
  });
}

function showForm() {
  hideDropdown();
  $("formView").classList.remove("hidden");
  $("listView").classList.add("hidden");
}

function showList() {
  hideDropdown();
  $("listView").classList.remove("hidden");
  $("formView").classList.add("hidden");
  loadList();
}

$("newBtn").onclick = () => { resetForm(); showForm(); };
$("listBtn").onclick = showList;
$("saveBtn").onclick = saveRecord;

const closeBtn = $("closeBtn");
if (closeBtn) {
  closeBtn.onclick = closeRecord;
}

const logoutBtn = $("logoutBtn");
if (logoutBtn) {
  logoutBtn.onclick = async () => {
    await fetch("/api/logout", { method: "POST" });
    window.location.href = "/login.html";
  };
}

setupWagonSearch();
resetForm();
loadDatabases();
