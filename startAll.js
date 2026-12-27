const { spawn } = require("child_process");

const procs = [
  spawn(process.execPath, ["user-panel/server.js"], { stdio: "inherit" }),
  spawn(process.execPath, ["admin-panel/server.js"], { stdio: "inherit" }),
];

const shutdown = () => {
  procs.forEach((p) => {
    try {
      p.kill();
    } catch {}
  });
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
