const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '..');
const rootEnvPath = path.join(rootDir, '.env');

if (typeof process.loadEnvFile === 'function' && fs.existsSync(rootEnvPath)) {
  process.loadEnvFile(rootEnvPath);
}

const [, , workspaceDir, command, ...args] = process.argv;
if (!workspaceDir || !command) {
  console.error('Uso: node scripts/with-root-env.js <directorio> <comando> [args...]');
  process.exit(1);
}

const result = spawnSync(command, args, {
  cwd: path.resolve(rootDir, workspaceDir),
  env: process.env,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

process.exit(result.status ?? 1);
