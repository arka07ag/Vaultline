// Server-side mirror of the frontend's js/06-parsing.js + js/07-intent.js so the
// backend is the source of truth for what a transcript means (frontend also parses
// locally first for zero-latency UI feedback, then reconciles with this response).

const smallNums = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90,
};

function wordsToNumber(text) {
  const words = text.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean);
  let total = 0, current = 0, found = false;
  for (const w of words) {
    if (w in smallNums) { current += smallNums[w]; found = true; }
    else if (w === 'hundred') { current = (current || 1) * 100; found = true; }
    else if (w === 'thousand') { total += (current || 1) * 1000; current = 0; found = true; }
    else if (w === 'lakh' || w === 'lac') { total += (current || 1) * 100000; current = 0; found = true; }
  }
  total += current;
  return found ? total : null;
}

function extractAmount(text) {
  const digitMatch = text.match(/\d[\d,]*(\.\d+)?/);
  if (digitMatch) return parseFloat(digitMatch[0].replace(/,/g, ''));
  return wordsToNumber(text);
}

function extractContact(text, contacts) {
  const t = text.toLowerCase();
  for (const c of contacts) {
    if (t.includes(c.key)) return c;
  }
  return null;
}

function extractDigitsSpoken(text) {
  const cleaned = text.toLowerCase().replace(/[^a-z0-9\s]/g, '');
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  let digits = '';
  for (const tok of tokens) {
    if (/^\d+$/.test(tok)) digits += tok;
    else if (tok in smallNums && smallNums[tok] <= 9) digits += String(smallNums[tok]);
  }
  return digits;
}

function parseIntent(text, contacts) {
  const t = text.toLowerCase();
  if (/cancel|never mind|stop that|forget it/.test(t)) return { type: 'cancel' };
  if (/balance|how much (money|do i have)/.test(t)) return { type: 'balance' };
  if (/transaction|history|statement|ledger|activity/.test(t)) return { type: 'history' };
  if (/pay|send|transfer/.test(t)) {
    const contact = extractContact(t, contacts);
    let amount = extractAmount(t);
    if (!amount && contact && contact.defaultAmount) amount = contact.defaultAmount;
    if (contact) return { type: 'transfer', contactKey: contact.key, label: contact.label, amount };
    return { type: 'unclear_transfer', amount };
  }
  return { type: 'unknown' };
}

module.exports = { extractAmount, extractContact, extractDigitsSpoken, parseIntent };
