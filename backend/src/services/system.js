const si = require('systeminformation');
const prisma = require('../lib/prisma');

const GB = 1024 ** 3;
const round = (n, digits = 1) => (Number.isFinite(n) ? Number(n.toFixed(digits)) : null);

let snapshot = null;

async function collect() {
  const [load, temp, mem, disks, db] = await Promise.all([
    si.currentLoad().catch(() => null),
    si.cpuTemperature().catch(() => null),
    si.mem().catch(() => null),
    si.fsSize().catch(() => []),
    prisma.$queryRaw`SELECT 1`.then(() => true, () => false),
  ]);
  const disk = disks.find((d) => d.mount === '/') || [...disks].sort((a, b) => b.size - a.size)[0];
  snapshot = {
    cpuLoad: round(load?.currentLoad),
    cpuTemp: temp?.main > 0 ? round(temp.main) : null,
    ramUsedGb: mem ? round(mem.active / GB) : null,
    ramTotalGb: mem ? round(mem.total / GB) : null,
    diskPercent: round(disk?.use),
    uptimeSec: Math.floor(si.time().uptime),
    database: db ? 'up' : 'down',
    takenAt: new Date(),
  };
  return snapshot;
}

// Snapshot diambil di background; request hanya membaca hasil terakhir.
function startMonitor(intervalMs = 4000) {
  let busy = false;
  const tick = async () => {
    if (busy) return;
    busy = true;
    await collect().catch(console.error);
    busy = false;
  };
  tick();
  setInterval(tick, intervalMs).unref();
}

const getSnapshot = async () => snapshot || collect();

module.exports = { startMonitor, getSnapshot };
