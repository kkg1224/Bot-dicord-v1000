import { ChannelType, EmbedBuilder } from 'discord.js';
import { toError } from '@nexus/core';
import { defineEventListener, EVENT_PRIORITY } from '../../../core/event.js';
import { EMBED_COLORS } from '../../../core/embeds.js';

/** سجل إنشاء القنوات. */
export const channelCreateLogListener = defineEventListener({
  event: 'channelCreate',
  once: false,
  priority: EVENT_PRIORITY.FEATURE,

  async handle(services, channel): Promise<void> {
    try {
      const embed = new EmbedBuilder()
        .setColor(EMBED_COLORS.SUCCESS)
        .setTitle('إنشاء قناة')
        .setDescription(`${channel.toString()} (${ChannelType[channel.type]})`)
        .setTimestamp(new Date());
      await services.auditLog.dispatch(channel.guild, 'server', embed);
    } catch (error) {
      services.logger.warn(
        { guildId: channel.guild.id, message: toError(error).message },
        'تعذّر تسجيل إنشاء القناة',
      );
    }
  },
});

/** سجل حذف القنوات. */
export const channelDeleteLogListener = defineEventListener({
  event: 'channelDelete',
  once: false,
  priority: EVENT_PRIORITY.FEATURE,

  async handle(services, channel): Promise<void> {
    if (channel.type === ChannelType.DM) {
      return;
    }
    try {
      const embed = new EmbedBuilder()
        .setColor(EMBED_COLORS.ERROR)
        .setTitle('حذف قناة')
        .setDescription(`#${channel.name}`)
        .setTimestamp(new Date());
      await services.auditLog.dispatch(channel.guild, 'server', embed);
    } catch (error) {
      services.logger.warn(
        { guildId: channel.guild.id, message: toError(error).message },
        'تعذّر تسجيل حذف القناة',
      );
    }
  },
});

/** سجل إنشاء الرتب. */
export const roleCreateLogListener = defineEventListener({
  event: 'roleCreate',
  once: false,
  priority: EVENT_PRIORITY.FEATURE,

  async handle(services, role): Promise<void> {
    try {
      const embed = new EmbedBuilder()
        .setColor(EMBED_COLORS.SUCCESS)
        .setTitle('إنشاء رتبة')
        .setDescription(`${role.toString()} (${role.name})`)
        .setTimestamp(new Date());
      await services.auditLog.dispatch(role.guild, 'server', embed);
    } catch (error) {
      services.logger.warn(
        { guildId: role.guild.id, message: toError(error).message },
        'تعذّر تسجيل إنشاء الرتبة',
      );
    }
  },
});

/** سجل حذف الرتب. */
export const roleDeleteLogListener = defineEventListener({
  event: 'roleDelete',
  once: false,
  priority: EVENT_PRIORITY.FEATURE,

  async handle(services, role): Promise<void> {
    try {
      const embed = new EmbedBuilder()
        .setColor(EMBED_COLORS.ERROR)
        .setTitle('حذف رتبة')
        .setDescription(role.name)
        .setTimestamp(new Date());
      await services.auditLog.dispatch(role.guild, 'server', embed);
    } catch (error) {
      services.logger.warn(
        { guildId: role.guild.id, message: toError(error).message },
        'تعذّر تسجيل حذف الرتبة',
      );
    }
  },
});

/** سجل تغيّر رتب الأعضاء وأسمائهم المستعارة. */
export const memberUpdateLogListener = defineEventListener({
  event: 'guildMemberUpdate',
  once: false,
  priority: EVENT_PRIORITY.FEATURE,

  async handle(services, oldMember, newMember): Promise<void> {
    try {
      const addedRoles = newMember.roles.cache.filter(
        (role) => !oldMember.roles.cache.has(role.id),
      );
      const removedRoles = oldMember.roles.cache.filter(
        (role) => !newMember.roles.cache.has(role.id),
      );
      const changes: string[] = [];
      if (addedRoles.size > 0) {
        changes.push(`إضافة رتبة لعضو: ${addedRoles.map((role) => role.toString()).join('، ')}`);
      }
      if (removedRoles.size > 0) {
        changes.push(`سحب رتبة من عضو: ${removedRoles.map((role) => role.toString()).join('، ')}`);
      }
      if (oldMember.nickname !== newMember.nickname) {
        changes.push(
          `تغيير اسم مستعار: ${oldMember.nickname ?? '«بلا»'} ← ${newMember.nickname ?? '«بلا»'}`,
        );
      }
      if (changes.length === 0) {
        return;
      }

      const embed = new EmbedBuilder()
        .setColor(EMBED_COLORS.INFO)
        .setTitle('تحديث عضو')
        .setDescription(`${newMember.toString()}\n${changes.join('\n')}`)
        .setTimestamp(new Date());
      await services.auditLog.dispatch(newMember.guild, 'member', embed);
    } catch (error) {
      services.logger.warn(
        { guildId: newMember.guild.id, message: toError(error).message },
        'تعذّر تسجيل تحديث العضو',
      );
    }
  },
});
