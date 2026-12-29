#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const OUTPUT_DIR = path.join(PROJECT_ROOT, 'public', 'textures');
const DEFAULT_MODEL = 'gemini-2.5-flash-image';
const PLACEHOLDER_KEY = 'COLE_SUA_CHAVE_AQUI';

function printUsage() {
  console.log(`Uso:
  node --env-file=.env scripts/generate-asset.mjs --name <nome> --prompt "<prompt>" [opções]
  node scripts/generate-asset.mjs <nome> "<prompt>" [opções]

Opções:
  --name, -n <nome>           Nome do arquivo de saída em public/textures/<nome>.png
  --prompt, -p <texto>        Prompt de geração da imagem
  --prompt-file, -f <arquivo> Caminho para um arquivo de texto contendo o prompt
  --model, -m <modelo>        Modelo Gemini/Nano Banana (padrão: GEMINI_IMAGE_MODEL ou ${DEFAULT_MODEL})
  --aspect, -a <proporção>    Proporção da imagem (ex: 1:1, 16:9, 4:3, 3:4; padrão: 1:1)
  --help, -h                  Exibe esta ajuda

Exemplos:
  node --env-file=.env scripts/generate-asset.mjs \\
    --name pillars-of-creation \\
    --prompt "JWST astronomical photograph of the Pillars of Creation on pure black space" \\
    --aspect 1:1
`);
}

function parseArgs(argv) {
  const opts = {
    name: '',
    prompt: '',
    promptFile: '',
    model: '',
    aspect: '1:1',
    help: false,
  };
  const positional = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--name' || arg === '-n') {
      opts.name = argv[++i] ?? '';
    } else if (arg === '--prompt' || arg === '-p') {
      opts.prompt = argv[++i] ?? '';
    } else if (arg === '--prompt-file' || arg === '-f') {
      opts.promptFile = argv[++i] ?? '';
    } else if (arg === '--model' || arg === '-m') {
      opts.model = argv[++i] ?? '';
    } else if (arg === '--aspect' || arg === '-a') {
      opts.aspect = argv[++i] ?? '1:1';
    } else if (!arg.startsWith('-')) {
      positional.push(arg);
    } else {
      throw new Error(`Opção desconhecida: ${arg}`);
    }
  }

  if (!opts.name && positional[0]) opts.name = positional[0];
  if (!opts.prompt && !opts.promptFile && positional[1]) opts.prompt = positional[1];

  return opts;
}

/**
 * Carrega variáveis de .env na raiz do projeto caso o script tenha sido chamado
 * sem --env-file=.env, sem sobrescrever variáveis já presentes em process.env.
 */
async function loadDotEnvIfNeeded() {
  const envPath = path.join(PROJECT_ROOT, '.env');
  let raw;
  try {
    raw = await fs.readFile(envPath, 'utf8');
  } catch {
    return;
  }

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;

    const key = trimmed.slice(0, eqIndex).trim();
    let val = trimmed.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }

    const existing = process.env[key];
    if (!existing || existing === PLACEHOLDER_KEY) {
      process.env[key] = val;
    }
  }
}

function sanitizeOutputPath(rawName) {
  const cleaned = rawName.trim().replace(/\\/g, '/').replace(/^\/+/, '');
  const withoutExt = cleaned.replace(/\.png$/i, '');
  if (!withoutExt || withoutExt.includes('..')) {
    throw new Error(`Nome de saída inválido: "${rawName}"`);
  }
  const fullPath = path.resolve(OUTPUT_DIR, `${withoutExt}.png`);
  if (!fullPath.startsWith(OUTPUT_DIR + path.sep)) {
    throw new Error(`O arquivo de saída deve ficar dentro de public/textures/`);
  }
  return fullPath;
}

async function generateImage({ apiKey, model, prompt, aspectRatio }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent`;

  const body = {
    contents: [
      {
        parts: [{ text: prompt }],
      },
    ],
    generationConfig: {
      responseModalities: ['IMAGE'],
      imageConfig: {
        aspectRatio,
      },
    },
  };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Falha na API Gemini (HTTP ${response.status}): ${errText.slice(0, 600)}`,
    );
  }

  const data = await response.json();
  const candidates = data?.candidates ?? [];
  for (const candidate of candidates) {
    const parts = candidate?.content?.parts ?? [];
    for (const part of parts) {
      const inline = part?.inlineData ?? part?.inline_data;
      if (inline?.data) {
        return {
          buffer: Buffer.from(inline.data, 'base64'),
          mimeType: inline.mimeType ?? inline.mime_type ?? 'image/png',
        };
      }
    }
  }

  const blockReason = data?.promptFeedback?.blockReason ?? candidates[0]?.finishReason;
  throw new Error(
    `A API respondeu sem dados de imagem (motivo: ${blockReason || 'desconhecido'}).`,
  );
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printUsage();
    return;
  }

  await loadDotEnvIfNeeded();

  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey || apiKey === PLACEHOLDER_KEY) {
    console.error(
      'Erro: GEMINI_API_KEY não configurada. Preencha sua chave no arquivo .env (ou via variável de ambiente GEMINI_API_KEY) antes de gerar assets.',
    );
    process.exit(1);
  }

  if (!opts.name) {
    console.error('Erro: informe o nome do arquivo com --name <nome>.');
    printUsage();
    process.exit(1);
  }

  let promptText = opts.prompt.trim();
  if (opts.promptFile) {
    const filePath = path.resolve(process.cwd(), opts.promptFile);
    promptText = (await fs.readFile(filePath, 'utf8')).trim();
  }
  if (!promptText) {
    console.error('Erro: informe o prompt com --prompt "<texto>" ou --prompt-file <arquivo>.');
    printUsage();
    process.exit(1);
  }

  const model = (opts.model || process.env.GEMINI_IMAGE_MODEL || DEFAULT_MODEL).trim();
  const outputPath = sanitizeOutputPath(opts.name);

  console.log(`Gerando textura com modelo "${model}" (aspect ${opts.aspect})...`);
  const { buffer, mimeType } = await generateImage({
    apiKey,
    model,
    prompt: promptText,
    aspectRatio: opts.aspect,
  });

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, buffer);

  const relOut = path.relative(PROJECT_ROOT, outputPath);
  console.log(`Textura salva em ${relOut} (${(buffer.length / 1024).toFixed(1)} KB, ${mimeType}).`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
