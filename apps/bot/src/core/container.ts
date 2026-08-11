import type { BotConfig } from '@nexus/config';
import {
  CooldownManager,
  createTranslator,
  type CacheStore,
  type Logger,
  type SupportedLocale,
  type Translator,
} from '@nexus/core';
import type { PrismaClient, RepositoryBundle } from '@nexus/database';
import { PermissionManager } from './permission-manager.js';
import { GuildContextService } from './guild-context.js';
import { JoinGateService } from './join-gate.js';
import { AuditLogService } from './audit-log-service.js';

/**
 * حاوية الخدمات: نقطة الوصول الوحيدة للاعتماديات المشتركة،
 * تُمرَّر إلى الأوامر والأحداث بدل استخدام حالة عامة (حقن الاعتماديات).
 */
export interface ServiceContainer {
  readonly config: BotConfig;
  readonly logger: Logger;
  readonly cache: CacheStore;
  readonly prisma: PrismaClient;
  readonly repositories: RepositoryBundle;
  readonly cooldowns: CooldownManager;
  readonly permissions: PermissionManager;
  readonly guildContext: GuildContextService;
  readonly joinGate: JoinGateService;
  readonly auditLog: AuditLogService;
  /** إنشاء (أو استرجاع) مترجم للغة محدّدة. */
  translatorFor(locale: SupportedLocale): Translator;
}

export interface ServiceContainerInput {
  readonly config: BotConfig;
  readonly logger: Logger;
  readonly cache: CacheStore;
  readonly prisma: PrismaClient;
  readonly repositories: RepositoryBundle;
}

/** بناء حاوية الخدمات مرّة واحدة عند إقلاع البوت. */
export function createServiceContainer(input: ServiceContainerInput): ServiceContainer {
  const translators = new Map<SupportedLocale, Translator>();
  const permissions = new PermissionManager(input.repositories.settings, input.cache);
  const guildContext = new GuildContextService(
    input.repositories.guilds,
    input.cache,
    input.config.DEFAULT_LOCALE,
  );
  const auditLog = new AuditLogService(input.repositories.settings, input.cache, input.logger);

  return {
    config: input.config,
    logger: input.logger,
    cache: input.cache,
    prisma: input.prisma,
    repositories: input.repositories,
    cooldowns: new CooldownManager(input.cache),
    permissions,
    guildContext,
    joinGate: new JoinGateService(input.cache),
    auditLog,
    translatorFor(locale: SupportedLocale): Translator {
      const cached = translators.get(locale);
      if (cached !== undefined) {
        return cached;
      }
      const translator = createTranslator(locale);
      translators.set(locale, translator);
      return translator;
    },
  };
}
