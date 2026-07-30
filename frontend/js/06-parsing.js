/* Turns raw transcript text into data: amounts ("five hundred" -> 500), contact names, and spoken PIN digits. */

/* ---------------- Number / name parsing ---------------- */
const smallNums = {zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,
  eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,
  twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};

function wordsToNumber(text){
  const words = text.toLowerCase().replace(/[^a-z0-9\s]/g,'').split(/\s+/).filter(Boolean);
  let total=0, current=0, found=false;
  for(const w of words){
    if(w in smallNums){ current += smallNums[w]; found=true; }
    else if(w==="hundred"){ current = (current||1)*100; found=true; }
    else if(w==="thousand"){ total += (current||1)*1000; current=0; found=true; }
    else if(w==="lakh" || w==="lac"){ total += (current||1)*100000; current=0; found=true; }
  }
  total += current;
  return found ? total : null;
}

function extractAmount(text){
  const digitMatch = text.match(/\d[\d,]*(\.\d+)?/);
  if(digitMatch) return parseFloat(digitMatch[0].replace(/,/g,''));
  const w = wordsToNumber(text);
  return w;
}

function extractContact(text){
  const t = text.toLowerCase();
  for(const key of Object.keys(state.contacts)){
    if(t.includes(key)) return key;
  }
  return null;
}

function extractDigitsSpoken(text){
  // handles both literal digits ("1 2 3 4" / "1234") and spoken words ("one two three four")
  const cleaned = text.toLowerCase().replace(/[^a-z0-9\s]/g,'');
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  let digits = "";
  for(const tok of tokens){
    if(/^\d+$/.test(tok)) digits += tok;
    else if(tok in smallNums && smallNums[tok] <= 9) digits += String(smallNums[tok]);
  }
  return digits;
}
