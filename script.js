/* =========================================================
   INVENTORY APP (fixed + navigation added)
========================================================= */

/* ---------- helpers ---------- */
const warned = new Set();
// Safe lookup: a missing element no longer crashes the whole script.
const $ = (id) => {
  const el = document.getElementById(id);
  if (el) return el;
  if (!warned.has(id)) {
    warned.add(id);
    console.warn(`[inventory] element #${id} not found in HTML`);
  }
  return document.createElement("input"); // harmless detached stand-in
};
const exists = (id) => !!document.getElementById(id);

const num = (v, d = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};

const PER_PAGE = 8;
const FIELDS = [
  "code",
  "name",
  "category",
  "brand",
  "unit",
  "cost",
  "price",
  "qty",
  "min",
  "supplier",
  "expiry",
  "note",
];
const LABELS = {
  ok: "មានស្តុក",
  low: "ជិតអស់",
  out: "អស់ស្តុក",
  expired: "ផុតកំណត់",
};

function load(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v === null || v === undefined ? fallback : v;
  } catch (e) {
    return fallback;
  }
}

// Fill in missing fields (also upgrades data saved by the first version)
function normalize(p, i) {
  return {
    id: Number(p.id) || Date.now() + i,
    code: String(p.code || "P" + String(i + 1).padStart(3, "0")),
    name: String(p.name || ""),
    category: String(p.category || "ផ្សេងៗ"),
    brand: String(p.brand || ""),
    unit: String(p.unit || "ដុំ"),
    cost: Math.max(0, num(p.cost)),
    price: Math.max(0, num(p.price)),
    qty: Math.max(0, Math.floor(num(p.qty))),
    min: Math.max(0, Math.floor(num(p.min, 10))),
    supplier: String(p.supplier || ""),
    expiry: String(p.expiry || ""),
    note: String(p.note || ""),
    image: String(p.image || "").startsWith("data:image/") ? p.image : "",
  };
}

const DEFAULT_PRODUCTS = [
  {
    id: 1,
    code: "P001",
    name: "ទឹកសុទ្ធ",
    category: "ភេសជ្ជៈ",
    unit: "ដប",
    cost: 0.15,
    price: 0.25,
    qty: 120,
    min: 24,
  },
  {
    id: 2,
    code: "P002",
    name: "មីកញ្ចប់",
    category: "អាហារ",
    unit: "កញ្ចប់",
    cost: 0.2,
    price: 0.3,
    qty: 8,
    min: 20,
  },
  {
    id: 3,
    code: "P003",
    name: "សាប៊ូ",
    category: "គ្រឿងប្រើប្រាស់",
    unit: "ដុំ",
    cost: 1,
    price: 1.5,
    qty: 0,
    min: 5,
  },
];

let products = load("products", DEFAULT_PRODUCTS);
if (!Array.isArray(products)) products = DEFAULT_PRODUCTS;
products = products.map(normalize);

let logs = load("stockLogs", []);
if (!Array.isArray(logs)) logs = [];

let editId = null;
let page = 1;
let printAll = false;

function save() {
  try {
    localStorage.setItem("products", JSON.stringify(products));
    localStorage.setItem("stockLogs", JSON.stringify(logs));
  } catch (e) {
    alert('មិនអាចរក្សាទុកបានទេ (ទំហំផ្ទុកអាចពេញ)។ សូមចុច "បម្រុងទុក"។');
  }
}

const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const money = (n) => "$" + n.toFixed(2);

function today() {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function addLog(text) {
  logs.unshift(`${new Date().toLocaleString()} | ${text}`);
  logs = logs.slice(0, 200);
}

function statusOf(p) {
  if (p.expiry && p.expiry < today()) return "expired";
  if (p.qty === 0) return "out";
  return p.qty <= p.min ? "low" : "ok";
}

/* ---------- filtering / sorting ---------- */
function filtered() {
  const term = $("search").value.trim().toLowerCase();
  const cat = $("filterCategory").value;
  const st = $("filterStatus").value;
  const sorters = {
    new: (a, b) => b.id - a.id,
    name: (a, b) => a.name.localeCompare(b.name, "km"),
    priceAsc: (a, b) => a.price - b.price,
    priceDesc: (a, b) => b.price - a.price,
    qty: (a, b) => a.qty - b.qty,
  };
  const sorter = sorters[$("sort").value] || sorters.new;
  return products
    .filter((p) =>
      [p.code, p.name, p.brand, p.supplier]
        .join(" ")
        .toLowerCase()
        .includes(term),
    )
    .filter((p) => (!cat || p.category === cat) && (!st || statusOf(p) === st))
    .sort(sorter);
}

function renderCategories() {
  const cats = [
    ...new Set([
      "ភេសជ្ជៈ",
      "អាហារ",
      "គ្រឿងប្រើប្រាស់",
      "អេឡិចត្រូនិក",
      "ផ្សេងៗ",
      ...products.map((p) => p.category),
    ]),
  ];
  const current = $("filterCategory").value;
  $("categories").innerHTML = cats
    .map((c) => `<option value="${esc(c)}"></option>`)
    .join("");
  $("filterCategory").innerHTML =
    '<option value="">គ្រប់ប្រភេទ</option>' +
    cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
  $("filterCategory").value = cats.includes(current) ? current : "";
}

/* ---------- render ---------- */
function render() {
  renderCategories();
  const list = filtered();
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  page = Math.min(Math.max(1, page), pages);

  const visible = printAll
    ? list
    : list.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  $("rows").innerHTML =
    visible
      .map((p) => {
        const st = statusOf(p);
        return `
    <tr>
      <td>${p.image ? `<img class="thumb" src="${esc(p.image)}" alt="">` : '<span class="thumb"></span>'}</td>
      <td>${esc(p.code)}</td>
      <td title="${esc(p.note)}">${esc(p.name)}<small>${esc(p.brand)}</small></td>
      <td>${esc(p.category)}</td>
      <td>${money(p.cost)}</td>
      <td>${money(p.price)}</td>
      <td>${p.qty} ${esc(p.unit)}</td>
      <td>${esc(p.expiry || "-")}</td>
      <td><span class="badge ${st}">${LABELS[st]}</span></td>
      <td>
        <button type="button" class="btn-sm btn-in" data-action="in" data-id="${p.id}">ចូល</button>
        <button type="button" class="btn-sm btn-out" data-action="out" data-id="${p.id}">ចេញ</button>
        <button type="button" class="btn-sm btn-edit" data-action="edit" data-id="${p.id}">កែ</button>
        <button type="button" class="btn-sm btn-del" data-action="del" data-id="${p.id}">លុប</button>
      </td>
    </tr>`;
      })
      .join("") || '<tr><td colspan="10" class="empty">មិនមានទំនិញ</td></tr>';

  const sum = (fn) => products.reduce((s, p) => s + fn(p), 0);
  $("sItems").textContent = products.length;
  $("sQty").textContent = sum((p) => p.qty);
  $("sCost").textContent = money(sum((p) => p.cost * p.qty));
  $("sValue").textContent = money(sum((p) => p.price * p.qty));
  $("sProfit").textContent = money(sum((p) => (p.price - p.cost) * p.qty));
  $("sLow").textContent = products.filter((p) => p.qty <= p.min).length;

  $("pageInfo").textContent = `ទំព័រ ${page} / ${pages}`;
  $("prevBtn").disabled = page === 1;
  $("nextBtn").disabled = page === pages;

  $("logs").innerHTML =
    logs
      .slice(0, 20)
      .map((l) => `<li>${esc(l)}</li>`)
      .join("") || '<li class="empty">មិនទាន់មានប្រវត្តិ</li>';
}

/* ---------- image ---------- */
// Shrink photos so they fit in browser storage
function readImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, 200 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("bad image"));
    };
    img.src = url;
  });
}

/* ---------- form: add / edit ---------- */
$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = editId;
  const data = {};
  FIELDS.forEach((k) => (data[k] = $(k).value.trim()));

  if (!data.code || !data.name || !data.category)
    return alert("សូមបំពេញ កូដ ឈ្មោះ និងប្រភេទ");

  for (const k of ["cost", "price", "qty", "min"]) {
    if (
      data[k] !== "" &&
      (!Number.isFinite(Number(data[k])) || Number(data[k]) < 0)
    )
      return alert("តម្លៃ និងចំនួន មិនអាចតិចជាង 0 ឬមិនមែនជាលេខទេ");
  }
  if (data.qty !== "" && !Number.isInteger(Number(data.qty)))
    return alert("ចំនួនស្តុកត្រូវតែជាចំនួនគត់");

  if (
    products.some(
      (p) => p.id !== id && p.code.toLowerCase() === data.code.toLowerCase(),
    )
  )
    return alert("កូដទំនិញនេះមានរួចហើយ");

  const old = products.find((p) => p.id === id);
  data.image = old ? old.image : "";
  const file = $("image").files && $("image").files[0];
  if (file) {
    try {
      data.image = await readImage(file);
    } catch (err) {
      return alert("មិនអាចអានរូបភាពនេះបានទេ");
    }
  }

  const product = normalize({ ...data, id: id ?? Date.now() }, 0);
  if (old) {
    products = products.map((p) => (p.id === id ? product : p));
    addLog(`កែប្រែទំនិញ | ${product.code} ${product.name}`);
  } else {
    products = [...products, product];
    addLog(`បន្ថែមទំនិញ | ${product.code} ${product.name}`);
  }
  save();
  $("form").reset();
  render();
});

$("form").addEventListener("reset", () => {
  editId = null;
  $("formTitle").textContent = "បន្ថែមទំនិញ";
  $("saveBtn").textContent = "រក្សាទុក";
});

/* ---------- table actions ---------- */
$("rows").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const { action, id } = btn.dataset;
  const p = products.find((x) => x.id === Number(id));
  if (!p) return;

  if (action === "edit") {
    $("form").reset();
    editId = p.id;
    FIELDS.forEach((k) => ($(k).value = p[k]));
    $("formTitle").textContent = "កែប្រែទំនិញ";
    $("saveBtn").textContent = "ធ្វើបច្ចុប្បន្នភាព";
    goTo("add");
    $("name").focus({ preventScroll: true });
    return;
  }

  if (action === "del") {
    if (!confirm(`លុប "${p.name}" មែនទេ?`)) return;
    products = products.filter((x) => x.id !== p.id);
    addLog(`លុបទំនិញ | ${p.code} ${p.name}`);
    if (editId === p.id) $("form").reset();
  } else {
    const word = action === "in" ? "ចូល" : "ចេញ";
    const input = prompt(`ចំនួនស្តុក${word} សម្រាប់ "${p.name}"`);
    if (input === null) return;
    const n = Number(input);
    if (!Number.isInteger(n) || n <= 0)
      return alert("សូមបញ្ចូលចំនួនគត់ធំជាង 0");
    if (action === "out" && n > p.qty) return alert("ស្តុកមិនគ្រប់គ្រាន់");
    p.qty += action === "in" ? n : -n;
    if (editId === p.id) $("qty").value = p.qty;
    addLog(
      `ស្តុក${word} ${n} ${p.unit} | ${p.code} ${p.name} | នៅសល់ ${p.qty}`,
    );
  }
  save();
  render();
});

/* ---------- filters / paging ---------- */
["search", "filterCategory", "filterStatus", "sort"].forEach((id) => {
  const el = $(id);
  el.addEventListener("input", () => {
    page = 1;
    render();
  });
  el.addEventListener("change", () => {
    page = 1;
    render();
  });
});
$("prevBtn").onclick = () => {
  page--;
  render();
};
$("nextBtn").onclick = () => {
  page++;
  render();
};

/* ---------- export / backup / print ---------- */
function download(filename, content, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

$("csvBtn").onclick = () => {
  const cell = (v) => {
    let s = String(v);
    // block spreadsheet formula injection (text only, so negative numbers stay numbers)
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const rows = [FIELDS, ...filtered().map((p) => FIELDS.map((k) => p[k]))];
  download(
    "products.csv",
    "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n"),
    "text/csv;charset=utf-8",
  );
};

$("backupBtn").onclick = () =>
  download(
    `backup-${today()}.json`,
    JSON.stringify({ products, logs }),
    "application/json",
  );

$("restoreBtn").onclick = () => $("restoreFile").click();
$("restoreFile").addEventListener("change", async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.products)) throw new Error("bad file");
    const restored = data.products.map(normalize);
    if (confirm("ទិន្នន័យបច្ចុប្បន្ននឹងត្រូវជំនួស។ បន្តទេ?")) {
      products = restored;
      logs = Array.isArray(data.logs) ? data.logs.map(String) : [];
      $("form").reset();
      save();
      render();
    }
  } catch (err) {
    alert("ឯកសារមិនត្រឹមត្រូវ");
  }
  e.target.value = "";
});

$("printBtn").onclick = () => window.print();
// Print every page of the table, then go back to the paged view.
window.addEventListener("beforeprint", () => {
  printAll = true;
  render();
});
window.addEventListener("afterprint", () => {
  printAll = false;
  render();
});

/* ---------- theme ---------- */
$("themeBtn").onclick = () => {
  const dark = document.body.classList.toggle("dark");
  try {
    localStorage.setItem("theme", dark ? "dark" : "light");
  } catch (e) {}
};
try {
  document.body.classList.toggle(
    "dark",
    localStorage.getItem("theme") === "dark",
  );
} catch (e) {}

const STATUS_ALIASES = ["ok", "low", "out", "expired"];
const LIST_ALIASES = [
  "all",
  "products",
  "product",
  "inventory",
  "list",
  "stock",
  "table",
];

// Panel that holds the product table (fallback target for list-type menu items)
const listPanel = () =>
  (exists("rows") && $("rows").closest(".panel, section")) || null;

function flash(el) {
  el.style.transition = "box-shadow .3s";
  el.style.boxShadow = "0 0 0 3px var(--primary)";
  setTimeout(() => (el.style.boxShadow = ""), 1200);
}

// Go to a section by id, or apply a status/category filter, or open a details block.
function goTo(target) {
  if (!target) return false;
  let key = String(target).trim().replace(/^#/, "");
  if (!key) return false;

  // "status:low", "category:អាហារ" style values
  const m = key.match(/^(status|category|cat):(.*)$/i);
  if (m) {
    const [, kind, val] = m;
    if (kind.toLowerCase() === "status") $("filterStatus").value = val;
    else $("filterCategory").value = val;
    page = 1;
    render();
    const panel = listPanel();
    if (panel) {
      scrollToEl(panel);
      return true;
    }
    return false;
  }

  let el = document.getElementById(key);

  if (!el) {
    const lower = key.toLowerCase();
    // #low / #out / #expired / #ok -> filter the table by that status
    if (STATUS_ALIASES.includes(lower)) {
      $("filterStatus").value = lower;
      page = 1;
      render();
      el = listPanel();
    } else if (LIST_ALIASES.includes(lower)) {
      $("filterStatus").value = "";
      $("filterCategory").value = "";
      $("search").value = "";
      page = 1;
      render();
      el = listPanel();
    }
  }

  if (!el) return false;
  scrollToEl(el);
  return true;
}

function scrollToEl(el) {
  const d = el.closest("details");
  if (d) d.open = true;
  if (el.tagName === "DETAILS") el.open = true;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  flash(el);
}

// Sidebar (and any other) in-page links: <a href="#section">
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const href = a.getAttribute("href");
  if (href === "#" || href === "") {
    e.preventDefault();
    return;
  }
  if (goTo(href)) {
    e.preventDefault();
    try {
      history.replaceState(null, "", href);
    } catch (err) {}
  }
});

// The six menu cards: <select> whose option value is a section id / alias
document.addEventListener("change", (e) => {
  const sel = e.target;
  if (!(sel instanceof HTMLSelectElement) || !sel.closest(".card")) return;
  const opt = sel.selectedOptions[0];
  const target = (opt && (opt.dataset.target || opt.value)) || "";
  if (!target) return;
  goTo(target);
  sel.selectedIndex = 0; // reset so the same item can be chosen again
});

// Support deep links on page load (e.g. index.html#history)
window.addEventListener("hashchange", () => goTo(location.hash));

/* ---------- start ---------- */
render();
if (location.hash) setTimeout(() => goTo(location.hash), 100);
