module.exports = {
  apps: [
    {
      name: 'command-center',
      script: 'src/server.js',
      cwd: __dirname,
      instances: 1, // SSE dan timer disimpan di memori: jangan pakai cluster
      max_memory_restart: '300M',
      env: { NODE_ENV: 'production', TZ: 'Asia/Jakarta' },
    },
  ],
};
