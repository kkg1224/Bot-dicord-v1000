import type { RESTPostAPIChatInputApplicationCommandsJSONBody } from 'discord.js';
import { ConfigurationError } from '@nexus/core';
import type { FeatureModule } from './feature.js';
import type { SlashCommand } from './command.js';
import type { EventListener } from './event.js';
import type { ButtonHandler, ModalHandler } from './component.js';

/** سجلّ مركزي للأوامر والأحداث والمكوّنات القادمة من كل الميزات. */
export class CommandRegistry {
  private readonly commands = new Map<string, SlashCommand>();
  private readonly listeners: EventListener[] = [];
  private readonly buttons = new Map<string, ButtonHandler>();
  private readonly modals = new Map<string, ModalHandler>();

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
      for (const button of feature.buttons ?? []) {
        if (this.buttons.has(button.customIdPrefix)) {
          throw new ConfigurationError(
            `تكرار في بادئة الزر «${button.customIdPrefix}» بين الميزات`,
            { context: { feature: feature.key, prefix: button.customIdPrefix } },
          );
        }
        this.buttons.set(button.customIdPrefix, button);
      }
      for (const modal of feature.modals ?? []) {
        if (this.modals.has(modal.customIdPrefix)) {
          throw new ConfigurationError(
            `تكرار في بادئة النافذة «${modal.customIdPrefix}» بين الميزات`,
            { context: { feature: feature.key, prefix: modal.customIdPrefix } },
          );
        }
        this.modals.set(modal.customIdPrefix, modal);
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

  public getButton(prefix: string): ButtonHandler | undefined {
    return this.buttons.get(prefix);
  }

  public getModal(prefix: string): ModalHandler | undefined {
    return this.modals.get(prefix);
  }

  /** تحويل الأوامر إلى الصيغة التي تقبلها واجهة ديسكورد للتسجيل. */
  public toApplicationCommands(): RESTPostAPIChatInputApplicationCommandsJSONBody[] {
    return this.getCommands().map(
      (command) => command.builder.toJSON() as RESTPostAPIChatInputApplicationCommandsJSONBody,
    );
  }
}
