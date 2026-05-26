// src/deploy-commands.js
// Jalanin SEKALI: node src/deploy-commands.js
// Ini daftarin semua slash command ke Discord

import { REST, Routes } from 'discord.js';
import { commandDefs } from './commandDefs.js';
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

// Load .env manual (tanpa dotenv)
try {
  const __dirname = dirname(fileURLToPath(import.meta.url));
  const envPath = resolve(__dirname, '../.env');
  const envContent = readFileSync(envPath, 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [key, ...vals] = trimmed.split('=');
    process.env[key.trim()] = vals.join('=').trim();
  }
} catch {}

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID;

if (!token || !clientId) {
  console.error('❌ Set DISCORD_TOKEN dan CLIENT_ID di .env dulu!');
  process.exit(1);
}

const rest = new REST({ version: '10' }).setToken(token);
const body = commandDefs.map((cmd) => cmd.toJSON());

try {
  console.log(`🔄 Mendaftarkan ${body.length} slash command(s) secara global...`);
  const data = await rest.put(Routes.applicationCommands(clientId), { body });
  console.log(`✅ Berhasil mendaftarkan ${data.length} command(s)!`);
} catch (err) {
  console.error('❌ Gagal deploy commands:', err);
}
