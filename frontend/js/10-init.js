/* Wires up button clicks, shows the browser-support banner, and kicks off the first
   render when the page loads. Also silently provisions/logs the browser in against
   the backend (demo-login) and pulls the real wallet/enrollment state before the
   app becomes interactive. */

/* ---------------- Wire up buttons ---------------- */
el.micBtn.addEventListener('click', ()=>{
  if(state.flow === "idle") startListeningForCommand();
});
el.orbCore.addEventListener('click', ()=>{
  if(state.flow === "idle") startListeningForCommand();
});
el.resetBtn.addEventListener('click', async ()=>{
  try{ await Api.resetDemo(); }catch(err){ /* best-effort; still reset the UI below */ }
  state.enrolled=false; state.pinSet=false; state.voiceProfile=null; state.pin=null; state.pending=null; state.flow="idle";
  el.transcript.innerHTML="";
  setOrb("idle");
  setHeadline("Tap the orb to begin.");
  addTranscript("sys","Demo reset. Voice I.D. and PIN cleared.");
});

/* ---------------- Browser support banner ---------------- */
if(!hasSR){
  el.browserNote.textContent = "Voice recognition: unavailable (use text fallback)";
  el.unsupportedBanner.style.display = "block";
  el.micBtn.textContent = "🎙 Unavailable — use text below";
} else {
  el.browserNote.textContent = "Voice recognition: ready (Chrome/Edge)";
}

/* ---------------- Init: log in to the backend, then load real wallet state ---------------- */
async function boot(){
  addTranscript("sys", "Session started. Tap the orb or type a command to begin.");
  try{
    const auth = await Api.demoLogin();
    state.enrolled = !!auth.user.voiceEnrolled;
    state.pinSet = !!auth.user.pinSet;

    const walletData = await Api.getWallet();
    applyWalletData(walletData.wallet);
  }catch(err){
    addTranscript("sys", "Couldn't reach the Vaultline backend — running in local-only demo mode.");
    // Fall back to a minimal local demo dataset so the UI isn't empty if the server is down.
    state.balance = 25430.00;
    state.contacts = {
      "priya": {label:"Priya", sub:"Contact"},
      "rahul": {label:"Rahul", sub:"Contact"},
      "ma": {label:"Ma", sub:"Contact"},
      "mom": {label:"Ma", sub:"Contact"},
      "landlord": {label:"Landlord", sub:"Rent · ₹12,000"},
      "electricity": {label:"Electricity Board", sub:"Bill · ₹1,240", defaultAmount:1240},
      "netflix": {label:"Netflix", sub:"Bill · ₹649", defaultAmount:649},
    };
    state.transactions = [
      {name:"Rahul", time:"Yesterday, 6:12 PM", amount:1200, type:"debit"},
      {name:"Salary Credit", time:"Jul 1, 9:00 AM", amount:52000, type:"credit"},
      {name:"Netflix", time:"Jun 29, 8:40 AM", amount:649, type:"debit"},
    ];
    renderWallet();
  }
}

boot();
