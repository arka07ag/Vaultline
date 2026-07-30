/* Raw mic access: live waveform bars + the simplified "voice fingerprint" capture used for biometric comparison. */

/* ---------------- Mic amplitude visualizer + fingerprinting ---------------- */
let audioCtx=null, analyser=null, micStream=null, sourceNode=null, rafId=null;
const BAR_COUNT = 18;
(function buildBars(){
  for(let i=0;i<BAR_COUNT;i++){
    const s = document.createElement('span');
    el.bars.appendChild(s);
  }
})();

async function ensureAudioGraph(){
  if(audioCtx) return;
  micStream = await navigator.mediaDevices.getUserMedia({audio:true});
  audioCtx = new (window.AudioContext||window.webkitAudioContext)();
  sourceNode = audioCtx.createMediaStreamSource(micStream);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  sourceNode.connect(analyser);
}

function animateBars(){
  if(!analyser) return;
  const data = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(data);
  const bars = el.bars.children;
  const step = Math.floor(data.length / BAR_COUNT);
  for(let i=0;i<BAR_COUNT;i++){
    const v = data[i*step] || 0;
    bars[i].style.height = Math.max(4, (v/255)*26) + "px";
  }
  rafId = requestAnimationFrame(animateBars);
}
function stopBars(){
  if(rafId) cancelAnimationFrame(rafId);
  rafId = null;
  Array.from(el.bars.children).forEach(b=>b.style.height="4px");
}

// Capture a short audio "fingerprint": average energy across 8 frequency bands over ~1.4s
function captureFingerprint(durationMs){
  return new Promise((resolve)=>{
    const bands = 8;
    const sums = new Array(bands).fill(0);
    let frames = 0;
    const data = new Uint8Array(analyser.frequencyBinCount);
    const bandSize = Math.floor(data.length / bands);
    const start = performance.now();
    function tick(){
      analyser.getByteFrequencyData(data);
      for(let b=0;b<bands;b++){
        let sum=0;
        for(let i=b*bandSize;i<(b+1)*bandSize;i++) sum += data[i];
        sums[b]+= sum/bandSize;
      }
      frames++;
      if(performance.now()-start < durationMs){
        requestAnimationFrame(tick);
      } else {
        resolve(sums.map(s=>s/Math.max(1,frames)));
      }
    }
    tick();
  });
}

function cosineSim(a,b){
  let dot=0,na=0,nb=0;
  for(let i=0;i<a.length;i++){ dot+=a[i]*b[i]; na+=a[i]*a[i]; nb+=b[i]*b[i]; }
  if(na===0||nb===0) return 0;
  return dot/(Math.sqrt(na)*Math.sqrt(nb));
}
