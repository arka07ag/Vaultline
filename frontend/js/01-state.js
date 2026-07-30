/* State (balance, contacts, transactions, session flags) + DOM refs + small render/UI helpers (renderWallet, addTranscript, setOrb, setHeadline). Everything else in this app reads/writes this file's variables. */

/* ---------------- State ----------------
   balance/transactions/contacts are now fetched from the backend (GET /api/wallet)
   on load instead of being hardcoded here — see applyWalletData() below and
   js/10-init.js. The shapes are kept identical to the original local-only version
   so every other file (parsing, intent, command-flow) needs no changes. */
const state = {
  balance: 0,
  transactions: [],
  contacts: {},
  enrolled: false,      // mirrors user.voiceEnrolled from the backend
  pinSet: false,        // mirrors user.pinSet from the backend
  voiceProfile: null,   // {vec:[...]} local copy of the averaged fingerprint (used for offline fallback only; the server holds the authoritative copy)
  pin: null,
  flow: "idle",         // idle | setup_voice | setup_voice_confirm | setup_pin | setup_pin_confirm | listening_cmd | confirm | auth_voice | auth_pin
  pending: null,        // {contactKey, label, amount}
  tempCapture: null,
};

// Maps a GET /api/wallet response onto the local state shape and re-renders.
function applyWalletData(wallet){
  state.balance = wallet.balance;
  state.contacts = {};
  wallet.contacts.forEach(c=>{
    state.contacts[c.key] = {label:c.label, sub:c.sub, defaultAmount:c.defaultAmount || undefined};
  });
  state.transactions = wallet.recentTransactions.map(t=>({name:t.name, time:t.time, amount:t.amount, type:t.type}));
  renderWallet();
}

/* ---------------- DOM refs ---------------- */
const el = {
  balanceAmt: document.getElementById('balanceAmt'),
  contactsList: document.getElementById('contactsList'),
  ledgerMini: document.getElementById('ledgerMini'),
  resetBtn: document.getElementById('resetBtn'),
  statusLine: document.getElementById('statusLine'),
  statusHeadline: document.getElementById('statusHeadline'),
  orbZone: document.getElementById('orbZone'),
  orbCore: document.getElementById('orbCore'),
  micBtn: document.getElementById('micBtn'),
  textInput: document.getElementById('textInput'),
  textSend: document.getElementById('textSend'),
  hintText: document.getElementById('hintText'),
  transcript: document.getElementById('transcript'),
  bars: document.getElementById('bars'),
  browserNote: document.getElementById('browserNote'),
  unsupportedBanner: document.getElementById('unsupportedBanner'),
};

const fmt = n => "₹" + Number(n).toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2});
const nowStr = () => new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});

function renderWallet(){
  el.balanceAmt.textContent = fmt(state.balance);
  el.contactsList.innerHTML = "";
  const seen = new Set();
  Object.entries(state.contacts).forEach(([key,c])=>{
    if(seen.has(c.label)) return;
    seen.add(c.label);
    const chip = document.createElement('div');
    chip.className = "contact-chip";
    chip.innerHTML = `${c.label}<small>${c.sub}</small>`;
    el.contactsList.appendChild(chip);
  });
  el.ledgerMini.innerHTML = "";
  state.transactions.slice(0,6).forEach(tx=>{
    const row = document.createElement('div');
    row.className = "ledger-row";
    row.innerHTML = `<div><div class="lr-name">${tx.name}</div><div class="lr-time">${tx.time}</div></div>
      <div class="lr-amt ${tx.type}">${tx.type==='debit'?'−':'+'}${fmt(tx.amount)}</div>`;
    el.ledgerMini.appendChild(row);
  });
}

function addTranscript(tag, text){
  const row = document.createElement('div');
  row.className = "t-row";
  row.innerHTML = `<div class="t-tag ${tag}">${tag}</div><div class="t-text">${text}</div><div class="t-time">${nowStr()}</div>`;
  el.transcript.appendChild(row);
  el.transcript.scrollTop = el.transcript.scrollHeight;
}

function setOrb(mode){ // idle, listening, processing, success, fail
  el.orbZone.className = "orb-zone" + (mode!=="idle" ? " "+mode : "");
}

function setHeadline(text, statusLine){
  el.statusHeadline.textContent = text;
  if(statusLine) el.statusLine.textContent = statusLine;
}
