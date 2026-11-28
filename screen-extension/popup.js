const B = typeof browser !== "undefined" ? browser : chrome;
B.storage.local.get(["code", "kid", "lastSync", "lastError"]).then(({ code, kid, lastSync, lastError }) => {
  document.getElementById("s").textContent = !code ? "Not connected yet." : lastError ? `Connected (${kid}). Last send didn't work (${lastError}); it will retry.` : `Connected (${kid}). Last sent ${lastSync ? new Date(lastSync).toLocaleTimeString() : "soon"}.`;
});
document.getElementById("o").onclick = (e) => { e.preventDefault(); B.runtime.openOptionsPage(); };
