export function log(level, message, fields = {}) {
  const entry = { ts: new Date().toISOString(), level, message, ...fields };
  process.stdout.write(JSON.stringify(entry) + "\n");
}

export const info = (message, fields) => log("info", message, fields);
export const warn = (message, fields) => log("warn", message, fields);
