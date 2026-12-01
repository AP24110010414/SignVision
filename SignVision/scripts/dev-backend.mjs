import { existsSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, "..");
const isWindows = process.platform === "win32";

function findPythonExecutable() {
  const venvCandidates = isWindows
    ? [resolve(projectRoot, ".venv", "Scripts", "python.exe"), resolve(projectRoot, "venv", "Scripts", "python.exe")]
    : [resolve(projectRoot, ".venv", "bin", "python"), resolve(projectRoot, "venv", "bin", "python")];

  for (const candidate of venvCandidates) {
    if (existsSync(candidate)) {
      return { cmd: candidate, baseArgs: [] };
    }
  }

  for (const fallback of isWindows ? ["python", "py"] : ["python3", "python"]) {
    const check = spawnSync(fallback, ["--version"], { stdio: "ignore" });
    if (check.status === 0) {
      return { cmd: fallback, baseArgs: fallback === "py" ? ["-3"] : [] };
    }
  }

  console.error(
    "[SignVision Backend] Could not find a Python interpreter. Create .venv or install Python 3.10+ and run: pip install -r backend/requirements.txt",
  );
  process.exit(1);
}

const { cmd, baseArgs } = findPythonExecutable();
const uvicornCheck = spawnSync(cmd, [...baseArgs, "-c", "import uvicorn, fastapi, httpx, dotenv"], {
  cwd: projectRoot,
  stdio: "pipe",
});

if (uvicornCheck.status !== 0) {
  console.error(`[SignVision Backend] Missing Python dependencies in ${cmd}.`);
  console.error(uvicornCheck.stderr?.toString() || "");
  console.error("Install them with: .venv\\Scripts\\python.exe -m pip install -r backend\\requirements.txt");
  process.exit(1);
}

console.log(`[SignVision Backend] Starting FastAPI via ${cmd} on http://127.0.0.1:8000`);
const child = spawn(
  cmd,
  [
    ...baseArgs,
    "-m",
    "uvicorn",
    "main:app",
    "--app-dir",
    "backend",
    "--reload",
    "--reload-dir",
    "backend",
    "--reload-exclude",
    "data/*",
    "--host",
    "127.0.0.1",
    "--port",
    "8000",
  ],
  {
    cwd: projectRoot,
    stdio: "inherit",
  },
);

const shutdown = (signal) => {
  if (!child.killed) {
    child.kill(signal);
  }
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

child.on("exit", (code, signal) => {
  if (signal) {
    process.exit(0);
  }
  process.exit(code ?? 0);
});
