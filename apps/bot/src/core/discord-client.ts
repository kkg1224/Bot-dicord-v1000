import { Client, GatewayIntentBits, Options, Partials } from 'discord.js';

/**
 * إنشاء عميل ديسكورد بأقل قدر من النوايا (Intents) اللازمة للميزات الحالية،
 * مع ضبط الكاش لتقليل استهلاك الذاكرة في الخوادم الكبيرة.
 */
export function createDiscordClient(): Client {
  return new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildModeration,
      GatewayIntentBits.GuildMessages,
    ],
    partials: [Partials.GuildMember, Partials.User],
    makeCache: Options.cacheWithLimits({
      ...Options.DefaultMakeCacheSettings,
      MessageManager: 50,
      PresenceManager: 0,
      ReactionManager: 0,
      GuildStickerManager: 0,
    }),
    sweepers: {
      ...Options.DefaultSweeperSettings,
      messages: { interval: 300, lifetime: 900 },
    },
    allowedMentions: { parse: ['users', 'roles'] },
  });
}
