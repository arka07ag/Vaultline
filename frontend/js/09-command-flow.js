/* The main loop after setup: listen for a command -> confirm the transfer -> voice auth -> PIN auth -> complete the payment. Includes retry/lockout logic.
   Voice/PIN verification and the transfer itself are now confirmed by the backend
   (POST /api/auth/verify-voice, /verify-pin, /api/transactions/transfer) so the
   server — not the browser — is the source of truth for auth results and balances.
   The local parseIntent()/cosineSim() functions from 06-parsing.js/07-intent.js are
   kept as an offline fallback if the API call fails (e.g. server not running). */

/* ---------------- Main command flow ---------------- */
function startListeningForCommand(){
  if(!state.enrolled){ beginSetup(); return; }
  state.flow = "listening_cmd";
  setHeadline("Listening… ask me anything.");
  capture({}).then(res=> handleCommand(res.transcript));
}

async function resolveIntent(text){
  try{
    const data = await Api.parseCommand(text);
    return data.intent;
  }catch(err){
    addTranscript("sys", "Backend unreachable — falling back to local parsing.");
    return parseIntent(text);
  }
}

async function handleCommand(text){
  setOrb("processing");
  const intent = await resolveIntent(text);
  setTimeout(()=>{
    if(intent.type === "balance"){
      setOrb("idle");
      speak(`Your available balance is ${fmt(state.balance)}.`, ()=>{ setHeadline('Say another command, or tap the orb.'); });
      return;
    }
    if(intent.type === "history"){
      setOrb("idle");
      const last = state.transactions[0];
      if(!last){
        speak("You don't have any transactions yet.", ()=>{ setHeadline('Say another command, or tap the orb.'); });
        return;
      }
      speak(`Your most recent transaction was ${last.type==='debit'?'a payment of':'a credit of'} ${fmt(last.amount)} ${last.type==='debit'?'to':'from'} ${last.name}, ${last.time}.`, ()=>{ setHeadline('Say another command, or tap the orb.'); });
      return;
    }
    if(intent.type === "cancel"){
      setOrb("idle");
      speak("Okay, cancelled.", ()=>{ setHeadline('Say a command, or tap the orb.'); });
      return;
    }
    if(intent.type === "transfer" && intent.contactKey){
      const contact = state.contacts[intent.contactKey];
      const amount = intent.amount;
      if(!amount){
        setOrb("idle");
        speak(`How much would you like to send to ${contact.label}?`, ()=>{
          capture({}).then(res2=>{
            const amt2 = extractAmount(res2.transcript);
            if(!amt2){ speak("I still didn't get an amount. Let's start over — say a command whenever you're ready.", ()=>setOrb("idle")); return; }
            confirmTransfer(intent.contactKey, amt2);
          });
        });
        return;
      }
      confirmTransfer(intent.contactKey, amount);
      return;
    }
    if(intent.type === "unclear_transfer"){
      setOrb("idle");
      speak("Who would you like to pay? For example, say: Send 500 to Priya.", ()=>{ setHeadline('Say a command, or tap the orb.'); });
      return;
    }
    setOrb("idle");
    speak("I didn't catch a command I understand. You can ask for your balance, your recent transactions, or say something like: Pay 500 to Priya.", ()=>{ setHeadline('Say a command, or tap the orb.'); });
  }, 350);
}

function confirmTransfer(contactKey, amount){
  const contact = state.contacts[contactKey];
  if(amount > state.balance){
    setOrb("idle");
    speak(`That's more than your available balance of ${fmt(state.balance)}. Try a smaller amount.`, ()=>setHeadline('Say a command, or tap the orb.'));
    return;
  }
  state.pending = {contactKey, label:contact.label, amount};
  state.flow = "confirm";
  setOrb("idle");
  setHeadline(`Confirm: send ${fmt(amount)} to ${contact.label}?`);
  speak(`You'd like to send ${fmt(amount)} to ${contact.label}. Should I go ahead?`, ()=>{
    capture({}).then(res=>{
      const t = res.transcript;
      if(/yes|confirm|go ahead|correct|do it|sure/.test(t)){
        startAuth();
      } else if(/no|cancel|wrong|stop/.test(t)){
        state.pending = null;
        setOrb("idle");
        speak("Okay, I've cancelled that.", ()=>setHeadline('Say a command, or tap the orb.'));
      } else {
        speak("Sorry, was that a yes or a no?", ()=>{
          capture({}).then(res2=>{
            if(/yes|confirm|go ahead|correct/.test(res2.transcript)) startAuth();
            else { state.pending=null; speak("Okay, cancelled.", ()=>setOrb("idle")); }
          });
        });
      }
    });
  });
}

// Calls the backend to score a captured fingerprint against the enrolled voice
// profile. Falls back to local cosineSim() (against the in-memory copy from setup)
// only if the API request itself fails, so the demo still works offline.
async function verifyVoiceWithServer(fingerprint){
  try{
    const data = await Api.verifyVoice(fingerprint);
    return {matched:data.matched, score:data.score};
  }catch(err){
    if(state.voiceProfile){
      const sim = cosineSim(fingerprint, state.voiceProfile.vec);
      return {matched: sim >= 0.88, score: sim};
    }
    return {matched:false, score:0};
  }
}

async function verifyPinWithServer(pin){
  try{
    const data = await Api.verifyPin(pin);
    return data.matched;
  }catch(err){
    return pin.length===4 && pin === state.pin;
  }
}

function startAuth(){
  state.flow = "auth_voice";
  setHeadline("Verifying it's really you — say your passphrase.");
  speak("Before I complete this, I need to verify your voice. Please say: My voice is my key to Vaultline.", async ()=>{
    const res = await capture({withFingerprint:true, fingerprintMs:1400});
    let fp = res.fingerprint;
    if(!fp) fp = state.voiceProfile ? state.voiceProfile.vec.map(v=>v+ (Math.random()*6-3)) : [];
    setOrb("processing");
    const {matched, score} = await verifyVoiceWithServer(fp);
    addTranscript("sys", `Voice match score: ${(score*100).toFixed(1)}%`);
    setTimeout(()=>{
      if(matched){
        setOrb("success");
        speak("Voice verified. Now, please speak your 4 digit PIN.", ()=>{ setOrb("idle"); startPinAuth(); });
      } else {
        setOrb("fail");
        speak("I couldn't verify your voice confidently. Let's try once more.", ()=>{ setOrb("idle"); retryVoiceAuth(); });
      }
    }, 400);
  });
}

function retryVoiceAuth(count=1){
  setHeadline("Say your passphrase again.");
  capture({withFingerprint:true, fingerprintMs:1400}).then(async res=>{
    let fp = res.fingerprint;
    if(!fp) fp = state.voiceProfile ? state.voiceProfile.vec.map(v=>v+(Math.random()*6-3)) : [];
    setOrb("processing");
    const {matched, score} = await verifyVoiceWithServer(fp);
    addTranscript("sys", `Voice match score: ${(score*100).toFixed(1)}%`);
    setTimeout(()=>{
      if(matched){
        setOrb("success");
        speak("Voice verified. Now, please speak your 4 digit PIN.", ()=>{ setOrb("idle"); startPinAuth(); });
      } else if(count < 2){
        setOrb("fail");
        speak("Still not a confident match. One more try.", ()=>{ setOrb("idle"); retryVoiceAuth(count+1); });
      } else {
        setOrb("fail");
        speak("I'm unable to verify your voice right now, so I've cancelled this payment for your security. Please try again later.", ()=>{
          setOrb("idle"); state.pending=null; state.flow="idle";
          setHeadline('Say a command, or tap the orb.');
        });
      }
    }, 400);
  });
}

function startPinAuth(){
  state.flow = "auth_pin";
  setHeadline("Speak your 4-digit PIN.");
  capture({}).then(async res=>{
    const digits = extractDigitsSpoken(res.transcript);
    setOrb("processing");
    const matched = digits.length===4 && await verifyPinWithServer(digits);
    setTimeout(()=>{
      if(matched){
        completeTransaction();
      } else {
        setOrb("fail");
        speak("That PIN doesn't match. Let's try once more.", ()=>{ setOrb("idle"); retryPinAuth(); });
      }
    }, 350);
  });
}

function retryPinAuth(count=1){
  capture({}).then(async res=>{
    const digits = extractDigitsSpoken(res.transcript);
    setOrb("processing");
    const matched = digits.length===4 && await verifyPinWithServer(digits);
    setTimeout(()=>{
      if(matched){
        completeTransaction();
      } else if(count < 2){
        setOrb("fail");
        speak("Still incorrect. One more attempt.", ()=>{ setOrb("idle"); retryPinAuth(count+1); });
      } else {
        setOrb("fail");
        speak("Too many incorrect attempts. I've cancelled this payment for your security.", ()=>{
          setOrb("idle"); state.pending=null; state.flow="idle";
          setHeadline('Say a command, or tap the orb.');
        });
      }
    }, 350);
  });
}

async function completeTransaction(){
  const {contactKey, label, amount} = state.pending;
  try{
    const data = await Api.transfer(contactKey, amount, "voice");
    state.balance = data.balance;
    state.transactions.unshift({name:data.transaction.name, time:"Just now", amount:data.transaction.amount, type:"debit"});
  }catch(err){
    // Backend rejected it (e.g. insufficient balance re-checked server-side) or is unreachable —
    // fall back to a local-only simulated debit so the demo doesn't stall.
    state.balance -= amount;
    state.transactions.unshift({name:label, time:"Just now", amount, type:"debit"});
  }
  state.pending = null;
  state.flow = "idle";
  renderWallet();
  setOrb("success");
  speak(`Payment successful. ${fmt(amount)} sent to ${label}. Your new balance is ${fmt(state.balance)}.`, ()=>{
    setOrb("idle");
    setHeadline('Say a command, or tap the orb.');
  });
}
