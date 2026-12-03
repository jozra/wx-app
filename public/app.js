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
    if (r.status === 401) {
      window.location.href = "/login.html";
      return;
    }
    const data = await r.json();
    if (data.is_admin) {
      const adminBtn = document.getElementById("adminBtn");
      if (adminBtn) adminBtn.style.display = "inline-block";
    }
  } catch {
    window.location.href = "/login.html";
  }
})();

// ---------- DATA LOADING (WITH REGEX CLEANING) ----------
async function loadDatabases() {
  try {
    const wRes = await fetch('wagons.csv');
    if (wRes.ok) {
      const wText = await wRes.text();
      const wLines = wText.split('\n').map(l => l.trim()).filter(l => l);
      wLines.slice(1).forEach(line => {
        const parts = line.split(',');
        if (parts.length >= 1) {
          const wagonNo = parts[0].replace(/[^a-zA-Z0-9-]/g, '');
          const revDate = parts[1] ? parts[1].replace(/[^0-9-]/g, '') : ""; 
          
          if (wagonNo) {
            wagonsDB[wagonNo] = revDate;
          }
        }
      });
      console.log("🚂 Wagons Loaded:", Object.keys(wagonsDB).length); // DEBUGGER
    } else {
      console.warn("Failed to fetch wagons.csv:", wRes.status);
    }
    
    const wsRes = await fetch('wheelsets.csv');
    if (wsRes.ok) {
      const wsText = await wsRes.text();
      const wsLines = wsText.split('\n').map(l => l.trim()).filter(l => l);
      wheelsetsDB = wsLines.slice(1).map(l => {
        return l.split(',')[0].replace(/[^a-zA-Z0-9-]/g, '');
      }).filter(l => l);
      
      $("wheelsetList").innerHTML = wheelsetsDB.map(w => `<option value="${w}">`).join("");
    }
  } catch (err) {
    console.warn("CSV databases not loaded.", err);
  }
}

function getCleanDigits(str) {
  return String(str).replace(/[^0-9]/g, '');
}

// Search Wagon Logic
$("wagon_no").addEventListener("input", (e) => {
  const inputVal = e.target.value.trim();
  const cleanInput = getCleanDigits(inputVal);
  const list = $("wagonList");
  list.innerHTML = "";

  // DEBUGGER: Let's see exactly what is matching
  if (cleanInput.length >= 3) {
    const searchSeq = cleanInput.slice(-3);
    const matches = Object.keys(wagonsDB).filter(w => getCleanDigits(w).endsWith(searchSeq));
    console.log(`🔍 Typed: "${cleanInput}". Searching for endsWith: "${searchSeq}". Matches found:`, matches);
    
    matches.forEach(m => {
      const opt = document.createElement("option");
      opt.value = m;
      opt.textContent = `${m} (Rev: ${wagonsDB[m]})`;
      list.appendChild(opt);
    });
  }
});

// ... (rest of the code is the same, append the rest of your file here)
