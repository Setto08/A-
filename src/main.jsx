import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";

// ── window.storage shim (localStorage-backed) ──
// The platform was built for Claude's storage API; this replicates it in the browser.
if (typeof window !== "undefined" && !window.storage) {
  window.storage = {
    async get(key) {
      try {
        const v = localStorage.getItem("tai_" + key);
        return v != null ? { key, value: v } : null;
      } catch { return null; }
    },
    async set(key, value) {
      try { localStorage.setItem("tai_" + key, value); return { key, value }; }
      catch { return null; }
    },
    async delete(key) {
      try { localStorage.removeItem("tai_" + key); return { key, deleted: true }; }
      catch { return null; }
    },
    async list(prefix = "") {
      try {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith("tai_" + prefix)) keys.push(k.slice(4));
        }
        return { keys, prefix };
      } catch { return { keys: [] }; }
    },
  };
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
