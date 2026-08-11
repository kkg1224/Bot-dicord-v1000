import type { PrismaClient } from '@prisma/client';
import {
  AntiRaidRepository,
  AutoRoleRepository,
  GuildRepository,
  LevelRepository,
  MemberRepository,
  ModerationRepository,
  SettingsRepository,
  TicketRepository,
  VerificationRepository,
  WelcomeRepository,
} from './repositories/index.js';

export { createPrismaClient, getSharedPrismaClient } from './client.js';
export type { PrismaClientOptions } from './client.js';
export * from './repositories/index.js';
export type {
  AntiRaidAction,
  AntiRaidSettings,
  AutoRole,
  AutoRoleTarget,
  Guild,
  GuildMember,
  LeaveSettings,
  LevelAnnouncementMode,
  LevelReward,
  LevelSettings,
  Locale,
  LogSettings,
  MemberLevel,
  ModerationActionType,
  ModerationCase,
  PrismaClient,
  ProtectionIncident,
  StaffRoleKey,
  StaffRoleMapping,
  Ticket,
  TicketSettings,
  TicketStatus,
  VerificationMethod,
  VerificationRecord,
  VerificationSettings,
  WelcomeSettings,
} from '@prisma/client';

/** حزمة المستودعات الجاهزة للاستخدام في التطبيقات. */
export interface RepositoryBundle {
  readonly guilds: GuildRepository;
  readonly members: MemberRepository;
  readonly welcome: WelcomeRepository;
  readonly autoRoles: AutoRoleRepository;
  readonly antiRaid: AntiRaidRepository;
  readonly moderation: ModerationRepository;
  readonly settings: SettingsRepository;
  readonly levels: LevelRepository;
  readonly tickets: TicketRepository;
  readonly verification: VerificationRepository;
}

/** إنشاء كل المستودعات فوق نسخة واحدة من عميل Prisma. */
export function createRepositories(prisma: PrismaClient): RepositoryBundle {
  return {
    guilds: new GuildRepository(prisma),
    members: new MemberRepository(prisma),
    welcome: new WelcomeRepository(prisma),
    autoRoles: new AutoRoleRepository(prisma),
    antiRaid: new AntiRaidRepository(prisma),
    moderation: new ModerationRepository(prisma),
    settings: new SettingsRepository(prisma),
    levels: new LevelRepository(prisma),
    tickets: new TicketRepository(prisma),
    verification: new VerificationRepository(prisma),
  };
}
