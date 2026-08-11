import type {
  ChatInputCommandInteraction,
  SlashCommandOptionsOnlyBuilder,
  SlashCommandSubcommandsOnlyBuilder,
} from 'discord.js';
import type { SlashCommandBuilder } from 'discord.js';
import type { DiscordPermissionName, StaffRoleKey, Translator } from '@nexus/core';
import type { ServiceContainer } from './container.js';

/** أنواع البنّاء المقبولة لتعريف الأوامر. */
export type CommandBuilder =
  | SlashCommandBuilder
  | SlashCommandOptionsOnlyBuilder
  | SlashCommandSubcommandsOnlyBuilder;

/** سياق تنفيذ الأمر داخل خادم. */
export interface CommandContext {
  readonly interaction: ChatInputCommandInteraction<'cached'>;
  readonly services: ServiceContainer;
  readonly translator: Translator;
  readonly guildId: string;
}

/** تعريف أمر Slash معياري. */
export interface SlashCommand {
  /** بنية الأمر كما تُسجَّل لدى ديسكورد. */
  readonly builder: CommandBuilder;
  /** فترة الانتظار بين الاستخدامات لكل مستخدم بالمللي ثانية. */
  readonly cooldownMs: number;
  /** الصلاحيات المطلوبة من المستخدم. */
  readonly requiredUserPermissions: readonly DiscordPermissionName[];
  /** الصلاحيات المطلوبة للبوت لتنفيذ الأمر. */
  readonly requiredBotPermissions: readonly DiscordPermissionName[];
  /** رتبة وظيفية بديلة تُغني عن صلاحية ديسكورد عند ربطها. */
  readonly staffRole?: StaffRoleKey;
  /** إخفاء الرد عن بقية الأعضاء. */
  readonly ephemeralReply: boolean;
  execute(context: CommandContext): Promise<void>;
}

/** اسم الأمر كما يظهر في ديسكورد. */
export function getCommandName(command: SlashCommand): string {
  return command.builder.name;
}
