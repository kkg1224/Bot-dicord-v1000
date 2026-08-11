-- CreateEnum
CREATE TYPE "LevelAnnouncementMode" AS ENUM ('DISABLED', 'CURRENT_CHANNEL', 'DEDICATED_CHANNEL', 'DIRECT_MESSAGE');

-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'CLAIMED', 'CLOSED');

-- CreateEnum
CREATE TYPE "VerificationMethod" AS ENUM ('BUTTON', 'CAPTCHA');

-- AlterEnum
ALTER TYPE "StaffRoleKey" ADD VALUE 'SUPPORT_AGENT';

-- AlterTable
ALTER TABLE "guilds" ADD COLUMN     "ticketCounter" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "log_settings" ADD COLUMN     "logMemberEvents" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "logMessageEvents" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "logServerEvents" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "logVoiceEvents" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "messageChannelId" TEXT,
ADD COLUMN     "serverChannelId" TEXT,
ADD COLUMN     "voiceChannelId" TEXT;

-- CreateTable
CREATE TABLE "level_settings" (
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "minXpPerMessage" INTEGER NOT NULL DEFAULT 15,
    "maxXpPerMessage" INTEGER NOT NULL DEFAULT 25,
    "messageCooldownSeconds" INTEGER NOT NULL DEFAULT 60,
    "voiceXpPerMinute" INTEGER NOT NULL DEFAULT 0,
    "multiplierPercent" INTEGER NOT NULL DEFAULT 100,
    "announcementMode" "LevelAnnouncementMode" NOT NULL DEFAULT 'CURRENT_CHANNEL',
    "announcementChannelId" TEXT,
    "announcementTemplate" TEXT NOT NULL DEFAULT '🎉 مبروك {user}! وصلت إلى المستوى {level}.',
    "stackRewards" BOOLEAN NOT NULL DEFAULT true,
    "ignoredChannelIds" TEXT[],
    "ignoredRoleIds" TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "level_settings_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "member_levels" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 0,
    "messageCount" INTEGER NOT NULL DEFAULT 0,
    "voiceMinutes" INTEGER NOT NULL DEFAULT 0,
    "lastAwardedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "member_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "level_rewards" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "roleId" TEXT NOT NULL,

    CONSTRAINT "level_rewards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_settings" (
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "categoryId" TEXT,
    "supportRoleId" TEXT,
    "transcriptChannelId" TEXT,
    "maxOpenPerUser" INTEGER NOT NULL DEFAULT 1,
    "panelTitle" TEXT NOT NULL DEFAULT 'مركز الدعم',
    "panelDescription" TEXT NOT NULL DEFAULT 'اضغط الزر بالأسفل لفتح تذكرة دعم خاصة بك.',
    "panelButtonLabel" TEXT NOT NULL DEFAULT 'فتح تذكرة',
    "welcomeMessage" TEXT NOT NULL DEFAULT 'أهلاً {user}، اشرح مشكلتك وسيردّ عليك فريق الدعم قريباً.',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ticket_settings_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "tickets" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "channelId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "ownerTag" TEXT,
    "subject" TEXT NOT NULL DEFAULT 'بلا عنوان',
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    "claimedById" TEXT,
    "closedById" TEXT,
    "closedAt" TIMESTAMP(3),
    "closeReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_settings" (
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "method" "VerificationMethod" NOT NULL DEFAULT 'BUTTON',
    "verifiedRoleId" TEXT,
    "unverifiedRoleId" TEXT,
    "channelId" TEXT,
    "panelTitle" TEXT NOT NULL DEFAULT 'التحقّق من العضوية',
    "panelDescription" TEXT NOT NULL DEFAULT 'اضغط الزر بالأسفل لإثبات أنك عضو حقيقي والوصول إلى بقية القنوات.',
    "timeoutMinutes" INTEGER NOT NULL DEFAULT 0,
    "kickOnTimeout" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verification_settings_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "verification_records" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "member_levels_guildId_xp_idx" ON "member_levels"("guildId", "xp" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "member_levels_guildId_userId_key" ON "member_levels"("guildId", "userId");

-- CreateIndex
CREATE INDEX "level_rewards_guildId_idx" ON "level_rewards"("guildId");

-- CreateIndex
CREATE UNIQUE INDEX "level_rewards_guildId_level_key" ON "level_rewards"("guildId", "level");

-- CreateIndex
CREATE INDEX "tickets_guildId_ownerId_status_idx" ON "tickets"("guildId", "ownerId", "status");

-- CreateIndex
CREATE INDEX "tickets_guildId_status_idx" ON "tickets"("guildId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "tickets_guildId_number_key" ON "tickets"("guildId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "tickets_channelId_key" ON "tickets"("channelId");

-- CreateIndex
CREATE INDEX "verification_records_guildId_verifiedAt_idx" ON "verification_records"("guildId", "verifiedAt");

-- CreateIndex
CREATE UNIQUE INDEX "verification_records_guildId_userId_key" ON "verification_records"("guildId", "userId");

-- AddForeignKey
ALTER TABLE "level_settings" ADD CONSTRAINT "level_settings_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "guilds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_levels" ADD CONSTRAINT "member_levels_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "guilds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "level_rewards" ADD CONSTRAINT "level_rewards_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "guilds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_settings" ADD CONSTRAINT "ticket_settings_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "guilds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "guilds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_settings" ADD CONSTRAINT "verification_settings_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "guilds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_records" ADD CONSTRAINT "verification_records_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "guilds"("id") ON DELETE CASCADE ON UPDATE CASCADE;
