// Test: aantal pos-berichten per seconde van de server (verwacht: ~20).
const WebSocket = require("ws");
const ws = new WebSocket("ws://localhost:3000/", {
  headers: { Origin: "http://localhost:3000" },
});
let pos = 0;
let msg = 0;
const t0 = Date.now();
ws.on("open", () => {
  ws.send(JSON.stringify({ t: "join", name: "TickTest" }));
  const end = setInterval(() => {
    const s = ((Date.now() - t0) / 1000).toFixed(1);
    console.log(`na ${s}s: pos=${pos} totaal=${msg}`);
    if (Date.now() - t0 > 3500) {
      clearInterval(end);
      console.log(`RESULT: ~${(pos / 3).toFixed(1)} pos/sec (doel: 20)`);
      ws.close();
      process.exit(0);
    }
  }, 1000);
});
ws.on("message", (d) => {
  msg++;
  try {
    const o = JSON.parse(d);
    if (o.t === "pos") pos++;
  } catch (_) {}
});
ws.on("error", (e) => {
  console.error("ws error", e.message);
  process.exit(1);
});
