import { Bot } from "grammy";
import { registerCommands } from "./commands/loader.js";
import { registerAgent } from "./features/agent.js";

export function createBot(token) {
  const bot = new Bot(token);

  // Commands must be registered before any catch-all handlers.
  registerCommands(bot);

  // Features after commands
  registerAgent(bot);

  return bot;
}
