import type { PrismaClient, Ticket, TicketSettings, TicketStatus } from '@prisma/client';

/** الحقول القابلة للتعديل في إعدادات التذاكر. */
export type TicketSettingsUpdate = Partial<
  Pick<
    TicketSettings,
    | 'enabled'
    | 'categoryId'
    | 'supportRoleId'
    | 'transcriptChannelId'
    | 'maxOpenPerUser'
    | 'panelTitle'
    | 'panelDescription'
    | 'panelButtonLabel'
    | 'welcomeMessage'
  >
>;

/** بيانات إنشاء تذكرة جديدة. */
export interface TicketInput {
  readonly guildId: string;
  readonly channelId: string;
  readonly ownerId: string;
  readonly ownerTag: string | null;
  readonly subject: string;
}

/** إحصاءات التذاكر لكل خادم. */
export interface TicketStatistics {
  readonly open: number;
  readonly claimed: number;
  readonly closed: number;
}

/** مستودع نظام التذاكر. */
export class TicketRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async getSettings(guildId: string): Promise<TicketSettings> {
    return this.prisma.ticketSettings.upsert({
      where: { guildId },
      create: { guildId },
      update: {},
    });
  }

  public async updateSettings(
    guildId: string,
    data: TicketSettingsUpdate,
  ): Promise<TicketSettings> {
    return this.prisma.ticketSettings.upsert({
      where: { guildId },
      create: { guildId, ...data },
      update: data,
    });
  }

  /** إنشاء تذكرة برقم متسلسل داخل معاملة لتفادي تكرار الأرقام. */
  public async create(input: TicketInput): Promise<Ticket> {
    return this.prisma.$transaction(async (transaction) => {
      const guild = await transaction.guild.update({
        where: { id: input.guildId },
        data: { ticketCounter: { increment: 1 } },
        select: { ticketCounter: true },
      });

      return transaction.ticket.create({
        data: {
          guildId: input.guildId,
          number: guild.ticketCounter,
          channelId: input.channelId,
          ownerId: input.ownerId,
          ownerTag: input.ownerTag,
          subject: input.subject,
        },
      });
    });
  }

  public async findByChannel(channelId: string): Promise<Ticket | null> {
    return this.prisma.ticket.findUnique({ where: { channelId } });
  }

  public async countOpenForUser(guildId: string, ownerId: string): Promise<number> {
    return this.prisma.ticket.count({
      where: { guildId, ownerId, status: { in: ['OPEN', 'CLAIMED'] } },
    });
  }

  public async claim(ticketId: string, staffId: string): Promise<Ticket> {
    return this.prisma.ticket.update({
      where: { id: ticketId },
      data: { status: 'CLAIMED', claimedById: staffId },
    });
  }

  public async close(ticketId: string, staffId: string, reason: string): Promise<Ticket> {
    return this.prisma.ticket.update({
      where: { id: ticketId },
      data: { status: 'CLOSED', closedById: staffId, closeReason: reason, closedAt: new Date() },
    });
  }

  public async listRecent(guildId: string, limit: number): Promise<Ticket[]> {
    return this.prisma.ticket.findMany({
      where: { guildId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  public async getStatistics(guildId: string): Promise<TicketStatistics> {
    const grouped = await this.prisma.ticket.groupBy({
      by: ['status'],
      where: { guildId },
      _count: { _all: true },
    });
    const countOf = (status: TicketStatus): number =>
      grouped.find((row) => row.status === status)?._count._all ?? 0;

    return {
      open: countOf('OPEN'),
      claimed: countOf('CLAIMED'),
      closed: countOf('CLOSED'),
    };
  }
}
