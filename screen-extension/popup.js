const $ = (id) => document.getElementById(id);
chrome.storage.local.get(["code", "kid", "lastSync", "lastError"]).then(({ code, kid, lastSync, lastError }) => {
  const off = !code;
  $("t").textContent = off ? "Screen history is not connected" : "Screen history is on";
  $("s").textContent = !code ? (lastError === "code" ? "The code was turned off. Ask your parent for a new one." : "Open Settings and type the code your parent gave you.")
    : lastError ? "The last send didn't work. It tries again by itself." : `Connected for ${kid[0].toUpperCase() + kid.slice(1)}. Last sent ${lastSync ? new Date(lastSync).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "in a moment"}.`;
  $("w").hidden = off;
});
$("o").onclick = (e) => { e.preventDefault(); chrome.runtime.openOptionsPage(); };
