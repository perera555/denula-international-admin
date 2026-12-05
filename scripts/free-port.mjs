// Runs before `npm run dev` / `npm start` (the "predev" / "prestart" scripts).
// If an old dev server of THIS project is still holding the port (for example
// one started from another terminal), it is stopped so the new one can start
// instead of failing with EADDRINUSE. A port held by any other program is left
// alone and reported.
import { execSync } from "node:child_process";
import path from "node:path";

const PORT = Number(process.argv[2] ?? 3201);
const projectDir = path.resolve(import.meta.dirname, "..").toLowerCase();
const isWindows = process.platform === "win32";

function run(command) {
  try {
    return execSync(command, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return "";
  }
}

function pidsOnPort() {
  if (isWindows) {
    const pids = new Set();
    for (const line of run("netstat -ano -p tcp").split(/\r?\n/)) {
      const parts = line.trim().split(/\s+/);
      // Proto  Local Address  Foreign Address  State  PID
      if (parts.length >= 5 && parts[3] === "LISTENING" && parts[1].endsWith(`:${PORT}`)) {
        pids.add(Number(parts[4]));
      }
    }
    return [...pids].filter((pid) => pid > 0);
  }
  return run(`lsof -nP -iTCP:${PORT} -sTCP:LISTEN -t`)
    .split(/\s+/)
    .filter(Boolean)
    .map(Number);
}

function commandLine(pid) {
  if (isWindows) {
    return run(
      `powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}').CommandLine"`,
    ).trim();
  }
  return run(`ps -o command= -p ${pid}`).trim();
}

function stop(pid) {
  if (isWindows) run(`taskkill /PID ${pid} /T /F`);
  else run(`kill ${pid}`);
}

const pids = pidsOnPort();
if (pids.length === 0) process.exit(0);

let blocked = false;
for (const pid of pids) {
  const cmd = commandLine(pid);
  // Normalise slashes so Windows and Git Bash style paths both match
  const ours = cmd.toLowerCase().replaceAll("\\", "/").includes(projectDir.replaceAll("\\", "/"));
  if (ours) {
    console.log(`Port ${PORT}: stopping an old dev server of this project (PID ${pid}).`);
    stop(pid);
  } else {
    blocked = true;
    console.error(`Port ${PORT} is used by another program (PID ${pid}): ${cmd || "unknown"}`);
  }
}

if (blocked) {
  console.error(`Stop that program, or free port ${PORT}, then run the command again.`);
  process.exit(1);
}

// Give Windows a moment to release the port
await new Promise((resolve) => setTimeout(resolve, 1000));
