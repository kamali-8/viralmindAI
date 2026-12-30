import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const backendDir = path.join(rootDir, "backend");
const frontendDir = path.join(rootDir, "frontend");

const isWin = process.platform === "win32";
const venvPython = isWin
  ? path.join(backendDir, ".venv", "Scripts", "python.exe")
  : path.join(backendDir, ".venv", "bin", "python");

const children = [];
let shuttingDown = false;

function prefixLog(label, colorCode, chunk, stream) {
  const text = chunk.toString();
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.length === 0 && i === lines.length - 1) continue;
    stream.write(`\x1b[${colorCode}m[${label}]\x1b[0m ${line}\n`);
  }
}

function startProcess(label, colorCode, command, args, cwd, extraOptions = {}) {
  const child = spawn(command, args, {
    cwd,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PYTHONUNBUFFERED: "1" },
    ...extraOptions,
  });

  child.stdout?.on("data", (d) => prefixLog(label, colorCode, d, process.stdout));
  child.stderr?.on("data", (d) => prefixLog(label, colorCode, d, process.stderr));

  child.on("error", (err) => {
    console.error(`\x1b[31m[${label}] Failed to start: ${err.message}\x1b[0m`);
  });

  child.on("exit", (code, signal) => {
    if (!shuttingDown && label !== "ollama") {
      console.log(
        `\x1b[${colorCode}m[${label}]\x1b[0m exited (code=${code ?? "null"}, signal=${signal ?? "null"}).`
      );
    }
  });

  children.push({ label, child });
  return child;
}

async function isOllamaRunning(url = "http://127.0.0.1:11434/api/tags") {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

function killChild(entry) {
  const { child } = entry;
  if (!child || child.exitCode !== null || child.killed) return;
  if (isWin && child.pid) {
    spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
    });
  } else {
    try {
      child.kill("SIGTERM");
    } catch {
      // Ignore already exited processes.
    }
  }
}

function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log("\nShutting down VIRALMIND AI services...");
  for (const entry of children) {
    killChild(entry);
  }
  setTimeout(() => process.exit(0), 600);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

async function main() {
  console.log("\x1b[35mStarting VIRALMIND AI (Ollama + Backend + Frontend)...\x1b[0m");

  if (!fs.existsSync(venvPython)) {
    console.error(
      `\x1b[31m[backend] Virtual environment Python not found at:\n  ${venvPython}\n` +
        `Create it first with: py -3.12 -m venv backend\\.venv && backend\\.venv\\Scripts\\python.exe -m pip install -r backend\\requirements.txt\x1b[0m`
    );
    process.exit(1);
  }

  // 1. Check Ollama; start it only if not already running.
  const ollamaUp = await isOllamaRunning();
  if (ollamaUp) {
    console.log("\x1b[33m[ollama]\x1b[0m Already running at http://127.0.0.1:11434");
  } else {
    console.log("\x1b[33m[ollama]\x1b[0m Not running — starting 'ollama serve'...");
    startProcess("ollama", "33", "ollama", ["serve"], rootDir, { shell: isWin });
  }

  // 2. Start FastAPI backend.
  startProcess("backend", "36", venvPython, ["run.py"], backendDir);

  // 3. Start Next.js frontend.
  const npmCmd = isWin ? "npm.cmd" : "npm";
  startProcess("frontend", "35", npmCmd, ["run", "dev"], frontendDir, { shell: isWin });

  console.log(
    "\n\x1b[32mVIRALMIND AI is launching on a single port:\x1b[0m\n" +
      "  App & API: http://localhost:3000  (proxies /api/* to FastAPI internally)\n" +
      "  Press Ctrl+C to stop.\n"
  );
}

main();
