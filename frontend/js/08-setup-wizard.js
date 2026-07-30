/* First-run enrollment: recording + confirming the voice passphrase, then setting + confirming the 4-digit PIN. */

/* ---------------- Setup wizard ---------------- */
async function beginSetup(){
  state.flow = "setup_voice";
  setHeadline("Let's set up your Voice ID.", "Nova · First-time setup");
  speak("Welcome to Vaultline. Let's set up your voice I.D. first. After the tone, please say: My voice is my key to Vaultline.", async ()=>{
    addTranscript("sys", "Recording voice sample (1.4s)…");
    const res = await capture({withFingerprint:true, fingerprintMs:1400});
    if(!res.fingerprint){
      // text fallback path — synthesize a placeholder fingerprint so demo still proceeds
      res.fingerprint = [40,42,38,35,30,28,25,20].map(v=>v+Math.random()*4);
    }
    state.tempCapture = res.fingerprint;
    setOrb("processing");
    setTimeout(()=>confirmVoiceSetup(), 500);
  });
}

function confirmVoiceSetup(){
  state.flow = "setup_voice_confirm";
  setHeadline("Now say it once more to confirm.");
  speak("Got it. Please say the same phrase one more time to confirm your voice I.D.", async ()=>{
    const res = await capture({withFingerprint:true, fingerprintMs:1400});
    let fp2 = res.fingerprint;
    if(!fp2) fp2 = state.tempCapture.map(v=>v+Math.random()*4);
    const avg = state.tempCapture.map((v,i)=> (v+fp2[i])/2);
    state.voiceProfile = {vec:avg};
    try{
      await Api.enrollVoice(avg);
      state.enrolled = true; // voice half of enrollment done server-side; full "enrolled" flips true after PIN too
    }catch(err){
      addTranscript("sys", "Couldn't reach the server to save your Voice ID — continuing with this session only.");
    }
    setOrb("success");
    speak("Voice I.D. saved. Next, let's set a 4 digit PIN. Please speak four digits, one at a time — for example, one two three four.", ()=>{
      setOrb("idle");
      beginPinSetup();
    });
  });
}

function beginPinSetup(){
  state.flow = "setup_pin";
  setHeadline("Speak your new 4-digit PIN.");
  capture({}).then(res=>{
    const digits = extractDigitsSpoken(res.transcript);
    if(digits.length !== 4){
      speak("I need exactly four digits. Let's try that again — please speak your four digit PIN.", ()=>{ setOrb("idle"); beginPinSetup(); });
      return;
    }
    state.tempCapture = digits;
    setOrb("processing");
    speak("Please say your PIN once more to confirm.", ()=>{
      state.flow = "setup_pin_confirm";
      setOrb("idle");
      capture({}).then(async res2=>{
        const digits2 = extractDigitsSpoken(res2.transcript);
        if(digits2 === state.tempCapture){
          state.pin = digits2;
          try{
            await Api.setPin(digits2);
          }catch(err){
            addTranscript("sys", "Couldn't reach the server to save your PIN — continuing with this session only.");
          }
          state.enrolled = true;
          state.pinSet = true;
          setOrb("success");
          speak("You're all set up. Try saying: Send 500 to Priya, or ask for your balance.", ()=>{
            setOrb("idle");
            state.flow = "idle";
            setHeadline('Say a command, like "Check my balance."');
          });
        } else {
          speak("Those didn't match. Let's set your PIN again.", ()=>{ setOrb("idle"); beginPinSetup(); });
        }
      });
    });
  });
}
