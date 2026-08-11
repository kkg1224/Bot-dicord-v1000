import { REST, Routes } from 'discord.js';
import { loadBotConfig } from '@nexus/config';
import { createLogger, toError } from '@nexus/core';
import { CommandRegistry } from '../core/command-registry.js';
import { FEATURES } from '../features/index.js';

/**
 * تسجيل أوامر Slash لدى ديسكورد.
 * يُسجَّل في خادم التطوير عند تحديد DISCORD_DEV_GUILD_ID (تحديث فوري)،
 * وإلّا فتُسجَّل عالمياً.
 */
async function deployCommands(): Promise<void> {
  const config = loadBotConfig();
  const logger = createLogger({
    serviceName: 'nexus-deploy-commands',
    level: config.LOG_LEVEL,
    prettyPrint: config.NODE_ENV === 'development',
  });

  const registry = new CommandRegistry(FEATURES);
  const body = registry.toApplicationCommands();
  const rest = new REST({ version: '10' }).setToken(config.DISCORD_TOKEN);

  const route =
    config.DISCORD_DEV_GUILD_ID === undefined
      ? Routes.applicationCommands(config.DISCORD_CLIENT_ID)
      : Routes.applicationGuildCommands(config.DISCORD_CLIENT_ID, config.DISCORD_DEV_GUILD_ID);

  await rest.put(route, { body });
  logger.info(
    { count: body.length, scope: config.DISCORD_DEV_GUILD_ID === undefined ? 'global' : 'guild' },
    'تم تسجيل أوامر Slash لدى ديسكورد',
  );
}

deployCommands().catch((error: unknown) => {
  const normalized = toError(error);
  process.stderr.write(`فشل تسجيل الأوامر: ${normalized.message}\n`);
  process.exit(1);
});
