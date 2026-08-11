import type { RESTPostAPIChatInputApplicationCommandsJSONBody } from 'discord.js';
import { ConfigurationError } from '@nexus/core';
import type { FeatureModule } from './feature.js';
import type { SlashCommand } from './command.js';
import type { EventListener } from './event.js';

/** سجلّ مركزي للأوامر والأحداث القادمة من كل الميزات. */
export class CommandRegistry {
  private readonly commands = new Map<string, SlashCommand>();
  private readonly listeners: EventListener[] = [];

  public constructor(features: readonly FeatureModule[]) {
    for (const feature of features) {
      for (const command of feature.commands) {
        const name = command.builder.name;
        if (this.commands.has(name)) {
          throw new ConfigurationError(`تكرار في اسم الأمر «${name}» بين الميزات`, {
            context: { feature: feature.key, command: name },
          });
        }
        this.commands.set(name, command);
      }
      this.listeners.push(...feature.listeners);
    }
    // ترتيب المستمعين حسب الأولوية ليعمل نظام الحماية قبل بقية الميزات
    this.listeners.sort((first, second) => first.priority - second.priority);
  }

  public getCommand(name: string): SlashCommand | undefined {
    return this.commands.get(name);
  }

  public getCommands(): readonly SlashCommand[] {
    return [...this.commands.values()];
  }

  public getListeners(): readonly EventListener[] {
    return this.listeners;
  }

  /** تحويل الأوامر إلى الصيغة التي تقبلها واجهة ديسكورد للتسجيل. */
  public toApplicationCommands(): RESTPostAPIChatInputApplicationCommandsJSONBody[] {
    return this.getCommands().map(
      (command) => command.builder.toJSON() as RESTPostAPIChatInputApplicationCommandsJSONBody,
    );
  }
}
