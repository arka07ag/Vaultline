/* Sets up the SpeechRecognition object (or hasSR=false if the browser doesn't support it). */

/* ---------------- Speech recognition ---------------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const hasSR = !!SR;
let recognition = null;
if(hasSR){
  recognition = new SR();
  recognition.lang = "en-US";
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
}
