/* parseIntent() — decides what the user is asking for (balance / history / transfer / cancel / unknown) from their transcript. */

/* ---------------- Intent parsing ---------------- */
function parseIntent(text){
  const t = text.toLowerCase();
  if(/cancel|never mind|stop that|forget it/.test(t)) return {type:"cancel"};
  if(/balance|how much (money|do i have)/.test(t)) return {type:"balance"};
  if(/transaction|history|statement|ledger|activity/.test(t)) return {type:"history"};
  if(/pay|send|transfer/.test(t)){
    const contactKey = extractContact(t);
    let amount = extractAmount(t);
    if(!amount && contactKey && state.contacts[contactKey].defaultAmount){
      amount = state.contacts[contactKey].defaultAmount;
    }
    if(contactKey){
      return {type:"transfer", contactKey, amount};
    }
    return {type:"unclear_transfer", amount};
  }
  return {type:"unknown"};
}
