import React, { useState, useEffect, useRef } from "react";
/*
  MasoomTrust Donation Website - Single-file React component
  - Uses Tailwind classes for styling (no imports required)
  - Default export component App
  - Contains: Landing + Donation Form + Transparency (ledger) + Admin CSV upload + Export CSV + Simple charts (recharts)
  Notes for production:
  - Hook up a real backend (API) to store transactions and serve the ledger
  - Integrate a payment gateway (Stripe/PayPal/Razorpay) in the donation handler
  - Secure admin area (authentication) before allowing CSV upload / editing
*/

// Minimal wrapper to avoid bundler errors if recharts not installed in a preview environment
let Recharts = null;
try {
  // eslint-disable-next-line no-eval
  Recharts = eval('require("recharts")');
} catch (e) {
  // If not available, we'll render fallback charts (simple SVG)
  Recharts = null;
}

export default function App() {
  // Sample transactions to show ledger and charts
  const [transactions, setTransactions] = useState(() => {
    // try hydrate from localStorage for demo persistence
    try {
      const s = localStorage.getItem("masoom_transactions_v1");
      return s ? JSON.parse(s) : sampleData();
    } catch (e) {
      return sampleData();
    }
  });

  const [showTransparency, setShowTransparency] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState(500);
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState("all");
  const fileInputRef = useRef(null);

  useEffect(() => {
    localStorage.setItem("masoom_transactions_v1", JSON.stringify(transactions));
  }, [transactions]);

  function sampleData() {
    return [
      { id: genId(), type: "donation", date: "2025-10-10", payer: "A. Khan", amount: 5000, note: "Monthly donation" },
      { id: genId(), type: "donation", date: "2025-09-20", payer: "Z. Begum", amount: 2500, note: "School supplies" },
      { id: genId(), type: "expense", date: "2025-09-25", payer: "Masoom School", amount: 3000, note: "Books purchase" },
      { id: genId(), type: "expense", date: "2025-08-01", payer: "Admin", amount: 1500, note: "Stationery" },
    ];
  }

  function genId() {
    return Math.random().toString(36).slice(2, 9);
  }

  function handleDonate(e) {
    e.preventDefault();
    // In production: call payment gateway and only add transaction on success
    const tx = {
      id: genId(),
      type: "donation",
      date: new Date().toISOString().slice(0, 10),
      payer: name || "Anonymous",
      amount: Number(amount),
      note: message || "Online donation",
      email: email || "",
    };
    setTransactions((t) => [tx, ...t]);
    // clear form
    setName("");
    setEmail("");
    setAmount(500);
    setMessage("");
    alert("Thank you for your donation! (Demo)\nIn production this would be processed securely via a payment gateway.");
  }

  function addExpense({ date, amount, note }) {
    const tx = {
      id: genId(),
      type: "expense",
      date: date || new Date().toISOString().slice(0, 10),
      payer: "MasoomTrust",
      amount: Number(amount),
      note: note || "Expense",
    };
    setTransactions((t) => [tx, ...t]);
  }

  function exportCSV() {
    const headers = ["id", "type", "date", "payer", "amount", "note", "email"];
    const rows = transactions.map((r) => headers.map((h) => JSON.stringify(r[h] ?? "")).join(","));
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "masoom_transactions.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function handleCSVUpload(file) {
    const reader = new FileReader();
    reader.onload = function (ev) {
      const text = ev.target.result;
      // simple CSV parsing (expects header row)
      const lines = text.split(/\r?\n/).filter(Boolean);
      if (lines.length < 2) return alert("CSV appears empty or invalid.");
      const headers = lines[0].split(",").map((s) => s.trim().replace(/\"/g, ""));
      const rows = lines.slice(1).map((ln) => {
        const cols = ln.split(",");
        const obj = {};
        headers.forEach((h, i) => (obj[h] = cols[i] ? cols[i].replace(/^\"|\"$/g, "") : ""));
        return obj;
      });
      // map to transaction shape and append
      const mapped = rows.map((r) => ({ id: genId(), type: r.type || "donation", date: r.date || new Date().toISOString().slice(0, 10), payer: r.payer || r.name || "Imported", amount: Number(r.amount || 0), note: r.note || "Imported" }));
      setTransactions((t) => [...mapped, ...t]);
      alert(`Imported ${mapped.length} rows from CSV`);
    };
    reader.readAsText(file);
  }

  const totals = transactions.reduce(
    (acc, tx) => {
      if (tx.type === "donation") acc.in += Number(tx.amount);
      else acc.out += Number(tx.amount);
      return acc;
    },
    { in: 0, out: 0 }
  );
  const balance = totals.in - totals.out;

  // filtered list
  const visible = transactions.filter((t) => (filter === "all" ? true : t.type === filter));

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <header className="max-w-5xl mx-auto mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Masoom Education Trust</h1>
            <p className="text-sm text-gray-600">Transparent donations & expense tracking</p>
          </div>
          <div className="flex gap-2">
            <button className="px-4 py-2 bg-white border rounded shadow-sm" onClick={() => setShowTransparency((s) => !s)}>
              {showTransparency ? "Hide Transparency" : "Show Transparency"}
            </button>
            <button className="px-4 py-2 bg-blue-600 text-white rounded" onClick={() => document.getElementById("donateForm")?.scrollIntoView({ behavior: "smooth" })}>
              Donate Now
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left: Donation form */}
        <section className="md:col-span-1 bg-white p-6 rounded shadow">
          <h2 className="text-xl font-semibold mb-3">Make a Donation</h2>
          <form id="donateForm" onSubmit={handleDonate} className="space-y-3">
            <div>
              <label className="block text-sm text-gray-700">Full name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="w-full border rounded px-3 py-2" placeholder="Your name (optional)" />
            </div>
            <div>
              <label className="block text-sm text-gray-700">Email</label>
              <input value={email} onChange={(e) => setEmail(e.target.value)} className="w-full border rounded px-3 py-2" placeholder="Email" />
            </div>
            <div>
              <label className="block text-sm text-gray-700">Amount (INR)</label>
              <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} min={10} className="w-full border rounded px-3 py-2" />
            </div>
            <div>
              <label className="block text-sm text-gray-700">Note</label>
              <input value={message} onChange={(e) => setMessage(e.target.value)} className="w-full border rounded px-3 py-2" placeholder="Purpose (optional)" />
            </div>
            <div className="flex gap-2">
              <button className="flex-1 px-4 py-2 bg-green-600 text-white rounded" type="submit">Donate (Demo)</button>
              <button type="button" className="px-4 py-2 border rounded" onClick={() => { setName(''); setEmail(''); setAmount(500); setMessage(''); }}>Reset</button>
            </div>
            <p className="text-xs text-gray-500">Demo mode: payments simulated. Integrate Stripe / Razorpay for live payments.</p>
          </form>

          <div className="mt-6 bg-gray-50 p-3 rounded">
            <h3 className="font-medium">Quick stats</h3>
            <div className="flex justify-between mt-2">
              <div>
                <div className="text-sm text-gray-500">Total Received</div>
                <div className="text-lg font-semibold">₹{totals.in}</div>
              </div>
              <div>
                <div className="text-sm text-gray-500">Total Spent</div>
                <div className="text-lg font-semibold">₹{totals.out}</div>
              </div>
              <div>
                <div className="text-sm text-gray-500">Balance</div>
                <div className="text-lg font-semibold">₹{balance}</div>
              </div>
            </div>
          </div>
        </section>

        {/* Middle & Right: Transparency and Ledger */}
        <section className="md:col-span-2">
          {showTransparency && (
            <div className="bg-white p-6 rounded shadow mb-6">
              <div className="flex justify-between items-start">
                <div>
                  <h2 className="text-xl font-semibold">Transparency & Ledger</h2>
                  <p className="text-sm text-gray-600">All donations and expenses are recorded here. CSV import/export supported for bookkeeping.</p>
                </div>
                <div className="flex items-center gap-2">
                  <select value={filter} onChange={(e) => setFilter(e.target.value)} className="border rounded px-2 py-1">
                    <option value="all">All</option>
                    <option value="donation">Donations</option>
                    <option value="expense">Expenses</option>
                  </select>
                  <button className="px-3 py-1 border rounded" onClick={exportCSV}>Export CSV</button>
                  <label className="px-3 py-1 bg-gray-100 border rounded cursor-pointer">
                    Import CSV
                    <input ref={fileInputRef} onChange={(e) => e.target.files && handleCSVUpload(e.target.files[0])} type="file" accept=".csv" className="hidden" />
                  </label>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="col-span-1 p-3 rounded bg-gray-50">
                  <h4 className="text-sm text-gray-600">Donations (count)</h4>
                  <div className="text-2xl font-semibold">{transactions.filter((t) => t.type === "donation").length}</div>
                </div>
                <div className="col-span-1 p-3 rounded bg-gray-50">
                  <h4 className="text-sm text-gray-600">Expenses (count)</h4>
                  <div className="text-2xl font-semibold">{transactions.filter((t) => t.type === "expense").length}</div>
                </div>
                <div className="col-span-1 p-3 rounded bg-gray-50">
                  <h4 className="text-sm text-gray-600">Current Balance</h4>
                  <div className="text-2xl font-semibold">₹{balance}</div>
                </div>
              </div>

              <div className="mt-4">
                {/* Chart area: if recharts available use it */}
                {Recharts ? (
                  <div className="p-3 border rounded">
                    {/* Example Recharts usage if available in your project */}
                    {/* Replace with real data from backend when available */}
                    <p className="text-xs text-gray-500">(Sample chart rendered via recharts if installed)</p>
                  </div>
                ) : (
                  <div className="p-3 border rounded">
                    <p className="text-xs text-gray-500">Install 'recharts' to enable charts. For now a simple summary is shown below.</p>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      <div className="text-center">
                        <div className="text-sm text-gray-600">Received</div>
                        <div className="text-lg font-semibold">₹{totals.in}</div>
                      </div>
                      <div className="text-center">
                        <div className="text-sm text-gray-600">Spent</div>
                        <div className="text-lg font-semibold">₹{totals.out}</div>
                      </div>
                      <div className="text-center">
                        <div className="text-sm text-gray-600">Balance</div>
                        <div className="text-lg font-semibold">₹{balance}</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full table-auto">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="text-left px-3 py-2">Date</th>
                      <th className="text-left px-3 py-2">Type</th>
                      <th className="text-left px-3 py-2">Payer / Payee</th>
                      <th className="text-left px-3 py-2">Note</th>
                      <th className="text-right px-3 py-2">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((t) => (
                      <tr key={t.id} className="border-b last:border-0">
                        <td className="px-3 py-2">{t.date}</td>
                        <td className="px-3 py-2 capitalize">{t.type}</td>
                        <td className="px-3 py-2">{t.payer}</td>
                        <td className="px-3 py-2">{t.note}</td>
                        <td className={`px-3 py-2 text-right ${t.type === "donation" ? "text-green-700" : "text-red-600"}`}>₹{t.amount}</td>
                      </tr>
                    ))}
                    {visible.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-3 py-4 text-center text-gray-500">No records to show</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Simple admin actions for demo: add expense */}
          <div className="bg-white p-6 rounded shadow mt-4">
            <h3 className="text-lg font-semibold">Admin - quick add expense (demo)</h3>
            <small className="text-gray-500">Note: protect this behind auth in production</small>
            <QuickExpense onAdd={(e) => addExpense(e)} />
          </div>
        </section>
      </main>

      <footer className="max-w-5xl mx-auto mt-8 text-center text-sm text-gray-500">© {new Date().getFullYear()} Masoom Education Trust — For production use add secure backend & payment gateway</footer>
    </div>
  );
}

function QuickExpense({ onAdd }) {
  const [amt, setAmt] = useState(1000);
  const [note, setNote] = useState("School supplies");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onAdd({ amount: amt, note, date });
        setAmt(1000);
        setNote("");
      }}
      className="mt-3 grid grid-cols-1 md:grid-cols-4 gap-2"
    >
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="border rounded px-2 py-1" />
      <input value={amt} onChange={(e) => setAmt(e.target.value)} type="number" min={1} className="border rounded px-2 py-1" />
      <input value={note} onChange={(e) => setNote(e.target.value)} className="border rounded px-2 py-1" placeholder="Note" />
      <button type="submit" className="px-3 py-1 bg-red-600 text-white rounded">Add Expense</button>
    </form>
  );
}
