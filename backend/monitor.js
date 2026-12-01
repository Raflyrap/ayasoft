// Pemantauan server: CPU, memori, event loop lag, dan riwayat singkat untuk grafik admin.
const os = require("os");

const INTERVAL = 10 * 1000;
const MAX_POINTS = 90; // 15 menit
const history = [];

let lastCpu = os.cpus();
let lastTick = Date.now();
let lag = 0;

function cpuPercent() {
  const now = os.cpus();
  let idle = 0, total = 0;
  now.forEach((c, i) => {
    const p = lastCpu[i] || c;
    for (const k of Object.keys(c.times)) total += c.times[k] - (p.times[k] || 0);
    idle += c.times.idle - (p.times.idle || 0);
  });
  lastCpu = now;
  return total > 0 ? Math.round((1 - idle / total) * 1000) / 10 : 0;
}

function sample() {
  const now = Date.now();
  lag = Math.max(0, now - lastTick - INTERVAL); // keterlambatan timer = beban event loop
  lastTick = now;
  const mem = process.memoryUsage();
  history.push({ t: now, cpu: cpuPercent(), rss: mem.rss, heap: mem.heapUsed, lag });
  if (history.length > MAX_POINTS) history.shift();
}
sample();
setInterval(sample, INTERVAL).unref();

function snapshot() {
  const mem = process.memoryUsage();
  const total = os.totalmem(), free = os.freemem();
  return {
    node: process.version, platform: `${os.type()} ${os.release()}`, arch: os.arch(), hostname: os.hostname(),
    pid: process.pid, uptime: Math.round(process.uptime()), osUptime: Math.round(os.uptime()),
    cpuCount: os.cpus().length, cpuModel: (os.cpus()[0] || {}).model || "",
    load: os.loadavg(), cpu: history.length ? history[history.length - 1].cpu : 0,
    memTotal: total, memFree: free, memUsedPct: Math.round((1 - free / total) * 1000) / 10,
    rss: mem.rss, heapUsed: mem.heapUsed, heapTotal: mem.heapTotal, external: mem.external,
    lag, history,
  };
}

module.exports = { snapshot };
