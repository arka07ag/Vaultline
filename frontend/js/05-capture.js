/* capture() — the one function every listening step calls. Bridges speech recognition, the text fallback input, and (optionally) a fingerprint capture into a single promise. */

/* ---------------- Capture: unified voice+text input ---------------- */
// opts: {withFingerprint:bool, fingerprintMs:number}
function capture(opts={}){
  return new Promise(async (resolve)=>{
    let settled = false;
    const finish = (result) => {
      if(settled) return;
      settled = true;
      try{ if(hasSR) recognition.stop(); }catch(e){}
      stopBars();
      setOrb("processing");
      resolve(result);
    };

    // enable text fallback always
    const onTextSend = () => {
      const val = el.textInput.value.trim();
      if(!val) return;
      el.textInput.value = "";
      addTranscript("user", val);
      finish({transcript: val.toLowerCase(), fingerprint:null});
    };
    el.textSend.onclick = onTextSend;
    el.textInput.onkeydown = (e)=>{ if(e.key==="Enter") onTextSend(); };

    if(!hasSR){
      setOrb("listening");
      setHeadline("Type your response below…");
      return; // wait for text input
    }

    try{
      await ensureAudioGraph();
    }catch(err){
      setHeadline("Mic access denied — type your response below.");
      setOrb("idle");
      return;
    }

    setOrb("listening");
    animateBars();

    let fingerprintPromise = null;
    if(opts.withFingerprint){
      fingerprintPromise = captureFingerprint(opts.fingerprintMs || 1400);
    }

    let gotResult = false;
    recognition.onresult = (e)=>{
      gotResult = true;
      const transcript = e.results[0][0].transcript.trim();
      addTranscript("user", transcript);
      if(fingerprintPromise){
        fingerprintPromise.then(fp=> finish({transcript: transcript.toLowerCase(), fingerprint:fp}));
      } else {
        finish({transcript: transcript.toLowerCase(), fingerprint:null});
      }
    };
    recognition.onerror = ()=>{
      if(!gotResult){
        addTranscript("sys", "Didn't catch that — you can type instead.");
        setOrb("idle");
        setHeadline("Didn't catch that. Try again or type below.");
      }
    };
    recognition.onend = ()=>{
      if(!gotResult && !settled){
        setOrb("idle");
      }
    };
    try{ recognition.start(); }catch(e){ /* already started */ }
  });
}
