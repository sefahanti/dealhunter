// Ajan: modele hedefi, skill'i ve araç listesini verir. Model hangi aracı hangi bilgiyle çağıracağını söyler,
// ajan aracı MCP sunucusunda çalıştırır ve sonucu modele geri verir. Bütün işler bitene kadar bu döngü sürer.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { ModelError } from './lib/model.js';

const SERVER = fileURLToPath(new URL('./sunucu.js', import.meta.url));
const MAX_TURNS = 14;
const TOOL_TIMEOUT = 180_000; // geçmiş arşivinden çok sayıda dosya inebilir

// Skill: işin nasıl yapılacağını anlatan talimat dosyası. Baştaki ad ve açıklama bölümü atılır, gerisi modele verilir.
export async function readSkill(name) {
  const text = await readFile(new URL(`./skills/${name}/SKILL.md`, import.meta.url), 'utf8');
  return text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim();
}

// MCP sunucusunu başlatır. Gemini anahtarı araçlara verilmez.
async function startServer(settings) {
  const { GEMINI_API_KEY, ...env } = process.env;
  const client = new Client({ name: 'al-mi-bekle-mi', version: '1.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [SERVER], env: { ...env, ...settings } }));
  return client;
}

// jobs: bitmesi gereken araçlar. ask: modele soran işlev (lib/model.js). settings: sunucuya verilecek ortam değişkenleri.
export async function runAgent({ goal, skill, jobs, ask, settings = {}, log }) {
  const server = await startServer(settings);
  try {
    const tools = (await server.listTools()).tools.filter(({ name }) => jobs.includes(name));
    const left = new Set(jobs);
    const contents = [{ role: 'user', parts: [{ text: goal }] }];
    let turns = 0;
    let fixes = 0; // aracın geri çevirip modelin düzelttiği yanıtlar

    while (left.size) {
      if (turns === MAX_TURNS) throw new ModelError(`${MAX_TURNS} istekte işleri bitiremedi`);
      turns += 1;
      const message = await ask({ system: skill, contents, tools, allowed: [...left] });
      contents.push(message);

      const results = [];
      for (const { functionCall } of message.parts.filter((part) => part.functionCall)) {
        const { id, name, args } = functionCall;
        const { ok, data } = left.has(name) ? await callTool(server, name, args) : { ok: false, data: { hata: 'Bu iş zaten bitti.' } };
        if (ok) {
          left.delete(name);
          log(`[${jobs.length - left.size}/${jobs.length}] ${name}: ${data.ozet}`);
        } else {
          fixes += 1;
          log(`      ${name} geri çevirdi, model düzeltiyor:\n${data.hata.split('\n').map((reason) => `        - ${reason}`).join('\n')}`);
        }
        results.push({ functionResponse: { ...(id && { id }), name, response: data } });
      }
      contents.push({ role: 'user', parts: results });
    }
    return { turns, fixes };
  } finally {
    await server.close();
  }
}

async function callTool(server, name, args) {
  const { content, isError, _meta } = await server.callTool({ name, arguments: args ?? {} }, undefined, { timeout: TOOL_TIMEOUT });
  const { text } = content[0];
  if (_meta?.fatal) throw new Error(text);
  return isError ? { ok: false, data: { hata: text } } : { ok: true, data: JSON.parse(text) };
}
