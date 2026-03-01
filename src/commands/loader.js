import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export function registerCommands(bot) {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);

  const commandFiles = fs
    .readdirSync(__dirname)
    .filter((file) => file.endsWith(".js") && file !== "loader.js" && !file.startsWith("_"));

  for (const file of commandFiles) {
    const abs = path.join(__dirname, file);
    const u = pathToFileURL(abs).href;

    // Fire-and-forget import; command modules register handlers synchronously.
    import(u)
      .then((mod) => {
        const handler = mod?.default || mod?.register;
        if (typeof handler === "function") handler(bot);
        else console.warn("[commands] skipped", { file });
      })
      .catch((e) => {
        console.error("[commands] load failed", { file, err: String(e?.message || e) });
      });
  }
}
