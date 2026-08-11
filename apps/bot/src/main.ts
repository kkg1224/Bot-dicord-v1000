import { Events } from 'discord.js';
import { loadBotConfig } from '@nexus/config';
import { createCacheStore, createLogger, toError } from '@nexus/core';
import { createPrismaClient, createRepositories } from '@nexus/database';
import { CommandRegistry } from './core/command-registry.js';
import { createDiscordClient } from './core/discord-client.js';
import { createServiceContainer } from './core/container.js';
import { registerEventListeners } from './core/event-loader.js';
import { InteractionRouter } from './core/interaction-router.js';
import { TaskScheduler } from './core/scheduler.js';
import { FEATURES, SCHEDULED_TASKS } from './features/index.js';

/** إقلاع البوت: بناء الاعتماديات، ربط الأحداث، ثم الاتصال بديسكورد. */
async function bootstrap(): Promise<void> {
  const config = loadBotConfig();
  const logger = createLogger({
    serviceName: 'nexus-bot',
    level: config.LOG_LEVEL,
    prettyPrint: config.NODE_ENV === 'development',
  });

  const cache = createCacheStore(config.REDIS_URL);
  const prisma = createPrismaClient({
    databaseUrl: config.DATABASE_URL,
    logQueries: config.NODE_ENV === 'development',
  });
  const repositories = createRepositories(prisma);

  const services = createServiceContainer({ config, logger, cache, prisma, repositories });
  const registry = new CommandRegistry(FEATURES);
  const client = createDiscordClient();
  const router = new InteractionRouter(services, registry);
  const scheduler = new TaskScheduler(services, client);

  registerEventListeners(client, services, registry);
  client.on(Events.InteractionCreate, (interaction) => {
    void router.route(interaction).catch((error: unknown) => {
      logger.error({ message: toError(error).message }, 'فشل توجيه التفاعل');
    });
  });
  client.on(Events.Error, (error) => {
    logger.error({ message: error.message }, 'خطأ في عميل ديسكورد');
  });
  client.once(Events.ClientReady, () => {
    scheduler.start(SCHEDULED_TASKS);
  });

  /** إغلاق منظّم لكل الموارد عند إيقاف العملية. */
  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, 'بدء الإغلاق المنظّم');
    scheduler.stop();
    client.removeAllListeners();
    await client.destroy();
    await cache.dispose();
    await prisma.$disconnect();
    logger.info('تم إغلاق كل الموارد بنجاح');
    process.exit(0);
  };

  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      void shutdown(signal);
    });
  }
  process.on('unhandledRejection', (reason: unknown) => {
    logger.error({ message: toError(reason).message }, 'وعد مرفوض دون معالجة');
  });
  process.on('uncaughtException', (error: Error) => {
    logger.fatal({ message: error.message, stack: error.stack }, 'استثناء غير معالَج');
    void shutdown('uncaughtException');
  });

  await client.login(config.DISCORD_TOKEN);
}

bootstrap().catch((error: unknown) => {
  const normalized = toError(error);
  process.stderr.write(`فشل إقلاع البوت: ${normalized.message}\n${normalized.stack ?? ''}\n`);
  process.exit(1);
});
