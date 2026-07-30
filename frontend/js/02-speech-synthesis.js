/* Nova speaking: wraps SpeechSynthesis so any file can call speak(text, onEnd). */

/* ---------------- Speech synthesis ---------------- */
function speak(text, onEnd){
  addTranscript("ai", text);
  if(!('speechSynthesis' in window)){ if(onEnd) setTimeout(onEnd, 300); return; }
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1.02; u.pitch = 1.0;
  const voices = speechSynthesis.getVoices();
  const preferred = voices.find(v=>/en-US|en-GB/.test(v.lang) && /female|Samantha|Google US English/i.test(v.name)) || voices.find(v=>/en/.test(v.lang));
  if(preferred) u.voice = preferred;
  u.onend = () => { if(onEnd) onEnd(); };
  u.onerror = () => { if(onEnd) onEnd(); };
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
