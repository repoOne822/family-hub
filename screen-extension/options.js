const $ = (id) => document.getElementById(id);
const say = (t) => { $("st").textContent = t; };
const send = (m) => chrome.runtime.sendMessage(m);
const nice = (k) => (k ? k[0].toUpperCase() + k.slice(1) : "");
const WHY = { offline: "Couldn't reach the hub. Check the internet and try again.", code: "The hub didn't accept that code. Check it with your parent, or ask for a new one.", server: "The hub had a problem. Try again in a few minutes." };

async function show() {
  const { code, kid, lastSync, lastError } = await chrome.storage.local.get(["code", "kid", "lastSync", "lastError"]);
  $("off").hidden = !!code; $("on").hidden = !code;
  if (!code) { if (lastError === "code") say("The code that was here was turned off, so nothing is being shared. Ask your parent for a new one."); return; }
  $("who").textContent = `✅ Connected for ${nice(kid)}. Screen history is on.`;
  $("last").textContent = lastError ? "The last send didn't work. It tries again every 5 minutes."
    : `You're done, and you can close this page. Last sent ${lastSync ? new Date(lastSync).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "in a moment"}.`;
}
// put the dashes in while he types or pastes
$("code").oninput = () => { const v = $("code").value.toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1").replace(/[^0-9A-Z]/g, "").slice(0, 12); $("code").value = v.replace(/(.{4})(?=.)/g, "$1-"); };
$("code").onkeydown = (e) => { if (e.key === "Enter") $("save").click(); };
$("save").onclick = async () => {
  const code = $("code").value.trim();
  if (!/^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/.test(code)) return say("That isn't a full code yet. It has 12 characters: the numbers 0 to 9 and the letters A to F.");
  $("save").disabled = true; say("Checking…");
  const r = await send({ type: "connect", code }).catch(() => null);
  $("save").disabled = false;
  if (!r || !r.kid) return say("❌ " + (WHY[r && r.error] || WHY.server));
  $("code").value = ""; say(""); show();
};
$("clear").onclick = async () => {
  $("clear").disabled = true; say("Telling the hub…");
  const r = await send({ type: "stop" }).catch(() => null);
  $("clear").disabled = false;
  if (r && r.error === "code") return show();
  if (!r || !r.ok) return say("Sharing is still on, because the hub couldn't be told. Check the internet and try again.");
  say("Sharing has stopped, and your parents were told."); show();
};
show();
