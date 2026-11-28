const B = typeof browser !== "undefined" ? browser : chrome;
const API = "https://iiplawparuxicjyflhzu.supabase.co/functions/v1/screen-log";
const $ = (id) => document.getElementById(id);
B.storage.local.get(["code", "kid"]).then(({ code, kid }) => { if (code) { $("code").value = code; $("st").textContent = `✅ Connected${kid ? ` for ${kid}` : ""}.`; } });
$("save").onclick = async () => {
  const code = $("code").value.trim().toUpperCase();
  if (!/^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/.test(code)) { $("st").textContent = "That doesn't look like a code (XXXX-XXXX-XXXX)."; return; }
  $("st").textContent = "Testing…";
  try {
    const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, ping: true }) });
    const j = await r.json();
    if (!r.ok || !j.kid) { $("st").textContent = "❌ The hub didn't accept that code. Make a new one and try again."; return; }
    await B.storage.local.set({ code, kid: j.kid });
    $("st").textContent = `✅ Connected for ${j.kid}. History from now on will show in the Family Hub within about 5 minutes.`;
  } catch { $("st").textContent = "❌ Couldn't reach the hub. Check the internet and try again."; }
};
$("clear").onclick = async () => {
  await new Promise((res) => B.runtime.sendMessage({ type: "paused" }, res)); // parents get told it was paused
  await B.storage.local.remove(["code", "kid"]);
  $("code").value = ""; $("st").textContent = "Code removed. Nothing is being shared now (your parents were told).";
};
