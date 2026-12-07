#!/usr/bin/env node
// Jalankan Command Center dari folder mana pun: pcc <perintah>
const { spawn } = require('child_process');
const path = require('path');

const root = path.join(__dirname, '..');
const BACKEND = path.join(root, 'backend');
const WEB = path.join(root, 'web');

const HELP = `Pemakaian: pcc <perintah>

  dev      backend (:4000) dan web (:5173) sekaligus, Ctrl+C mematikan keduanya
  start    build web lalu jalankan produksi di :4000
  build    build web saja
  setup    npm install, migrasi database, build web
  seed     isi data contoh (tambah --force untuk menimpa)
  test     jalankan test backend`;

const children = new Set();

function run(cwd, args, name) {
  const child = spawn('npm', args, {
    cwd,
    detached: !!name, // grup proses sendiri, supaya anak-anaknya ikut dimatikan
    stdio: name ? ['ignore', 'pipe', 'pipe'] : 'inherit',
  });
  if (name) {
    children.add(child);
    for (const [stream, out] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
      require('readline').createInterface({ input: stream }).on('line', (line) => out.write(`[${name}] ${line}\n`));
    }
  }
  return new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('exit', (code) => {
      children.delete(child);
      if (code === 0) resolve();
      else reject(Object.assign(new Error(`npm ${args.join(' ')} gagal`), { code: code || 1 }));
    });
  });
}

function stopAll() {
  for (const child of children) {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      // sudah mati
    }
  }
}

const commands = {
  async dev() {
    let stopping = false;
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
      process.on(signal, () => {
        stopping = true;
        stopAll();
      });
    }
    try {
      await Promise.race([run(BACKEND, ['run', 'dev'], 'api'), run(WEB, ['run', 'dev'], 'web')]);
    } catch (err) {
      if (!stopping) throw err;
    } finally {
      stopAll(); // salah satu berhenti, matikan yang lain
    }
  },
  async start() {
    await run(WEB, ['run', 'build']);
    await run(BACKEND, ['start']);
  },
  build: () => run(WEB, ['run', 'build']),
  async setup() {
    await run(BACKEND, ['install']);
    await run(WEB, ['install']);
    await run(BACKEND, ['run', 'db:deploy']);
    await run(WEB, ['run', 'build']);
  },
  seed: (args) => run(BACKEND, ['run', 'db:seed', '--', ...args]),
  test: () => run(BACKEND, ['test']),
};

const [name, ...args] = process.argv.slice(2);
if (!Object.hasOwn(commands, name || '')) {
  console.log(HELP);
  process.exit(name && !['help', '-h', '--help'].includes(name) ? 1 : 0);
}
commands[name](args).catch((err) => {
  console.error(err.message);
  process.exitCode = err.code || 1;
});
