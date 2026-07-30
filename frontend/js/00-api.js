/* API layer: device-id provisioning + a small authenticated fetch wrapper.
   Loaded before 01-state.js. Every other file that needs the backend calls
   window.Api.<method>(...) rather than touching fetch()/localStorage directly. */

(function () {
  const API_BASE = ""; // same-origin: Express serves both the static frontend and /api/*

  function getDeviceId() {
    let id = localStorage.getItem("vaultline_device_id");
    if (!id) {
      id = "dev_" + (crypto.randomUUID ? crypto.randomUUID() : (Date.now() + "_" + Math.random().toString(36).slice(2)));
      localStorage.setItem("vaultline_device_id", id);
    }
    return id;
  }

  function getToken() {
    return localStorage.getItem("vaultline_token");
  }
  function setToken(token) {
    if (token) localStorage.setItem("vaultline_token", token);
  }
  function clearToken() {
    localStorage.removeItem("vaultline_token");
  }

  async function request(path, { method = "GET", body, auth = true } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (auth) {
      const token = getToken();
      if (token) headers["Authorization"] = "Bearer " + token;
    }
    const res = await fetch(API_BASE + path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = null;
    try { data = await res.json(); } catch (e) { /* no body */ }
    if (!res.ok) {
      const err = new Error((data && data.message) || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  // Silently provisions/logs in a backend-tracked user tied to this browser's
  // device id, so the existing no-login UI stays exactly the same while every
  // wallet/voice/transaction call underneath is authenticated with a real JWT.
  async function demoLogin() {
    const data = await request("/api/auth/demo-login", {
      method: "POST",
      auth: false,
      body: { deviceId: getDeviceId() },
    });
    setToken(data.token);
    return data;
  }

  window.Api = {
    getDeviceId,
    getToken,
    setToken,
    clearToken,
    request,
    demoLogin,
    getWallet: () => request("/api/wallet"),
    getTransactions: (limit) => request(`/api/transactions?limit=${limit || 20}`),
    transfer: (contactKey, amount, channel) => request("/api/transactions/transfer", { method: "POST", body: { contactKey, amount, channel } }),
    parseCommand: (transcript) => request("/api/voice/command", { method: "POST", body: { transcript } }),
    enrollVoice: (fingerprint) => request("/api/auth/enroll-voice", { method: "POST", body: { fingerprint } }),
    verifyVoice: (fingerprint) => request("/api/auth/verify-voice", { method: "POST", body: { fingerprint } }),
    setPin: (pin) => request("/api/auth/set-pin", { method: "POST", body: { pin } }),
    verifyPin: (pin) => request("/api/auth/verify-pin", { method: "POST", body: { pin } }),
    resetDemo: () => request("/api/auth/reset-demo", { method: "POST" }),
    me: () => request("/api/auth/me"),
  };
})();
