#!/usr/bin/env node

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('🚀 Starting PocketPoppins...\n');

// Check if environment files exist
import { existsSync } from 'fs';

const webEnvPath = join(__dirname, 'apps/web/.env.local');
const workerEnvPath = join(__dirname, 'apps/worker/.env');

if (!existsSync(webEnvPath)) {
  console.error('❌ Missing apps/web/.env.local');
  console.log('📋 Copy apps/web/.env.local.example and configure with your Supabase keys\n');
  process.exit(1);
}

if (!existsSync(workerEnvPath)) {
  console.error('❌ Missing apps/worker/.env');
  console.log('📋 Copy apps/worker/.env.example and configure with your Supabase keys\n');
  process.exit(1);
}

console.log('✅ Environment files found');
console.log('🔧 Starting both web app and worker...\n');

// Start both services using pnpm
const pnpmDev = spawn('pnpm', ['dev'], {
  stdio: 'inherit',
  shell: true,
  cwd: __dirname
});

// Handle process termination
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down...');
  pnpmDev.kill('SIGINT');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Shutting down...');
  pnpmDev.kill('SIGTERM');
  process.exit(0);
});

pnpmDev.on('close', (code) => {
  console.log(`\n📊 Process exited with code ${code}`);
  process.exit(code);
});