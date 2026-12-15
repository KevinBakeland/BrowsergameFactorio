// Test: aantal pos-berichten per seconde van de server (verwacht: ~20).
const WebSocket = require("ws");
const ws = new WebSocket('ws://localhost:' + (process.env.PORT || 3000));
let pos = 0;
let msg = 0;
ws.on("open", () => {
  const t0 = Date.now();
  ws.send(JSON.stringify({ t: "join", name: "TickTest" }));
  const end = setInterval(() => {
    const seconds = (Date.now() - t0) / 1000;
    console.log(`na ${seconds.toFixed(1)}s: pos=${pos} totaal=${msg}`);
    if (seconds >= 4) {
      clearInterval(end);
      console.log(`RESULT: ~${(pos / seconds).toFixed(1)} pos/sec (doel: 20)`);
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
