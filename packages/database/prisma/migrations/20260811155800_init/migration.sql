-- CreateEnum
CREATE TYPE "Locale" AS ENUM ('ar', 'en');

-- CreateEnum
CREATE TYPE "ModerationActionType" AS ENUM ('WARN', 'KICK', 'BAN', 'TEMP_BAN', 'UNBAN', 'TIMEOUT', 'TIMEOUT_REMOVE', 'CLEAR');

-- CreateEnum
CREATE TYPE "AntiRaidAction" AS ENUM ('ALERT_ONLY', 'TIMEOUT', 'KICK', 'BAN');

-- CreateEnum
CREATE TYPE "AutoRoleTarget" AS ENUM ('ALL', 'HUMANS', 'BOTS');

-- CreateEnum
CREATE TYPE "StaffRoleKey" AS ENUM ('MODERATOR', 'PROTECTION_MANAGER', 'CONFIG_MANAGER');

-- CreateTable
CREATE TABLE "guilds" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "iconHash" TEXT,
    "locale" "Locale" NOT NULL DEFAULT 'ar',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "removedAt" TIMESTAMP(3),
    "caseCounter" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "guilds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guild_members" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "username" TEXT,
    "firstJoinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastJoinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMP(3),
    "joinCount" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "guild_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "welcome_settings" (
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "channelId" TEXT,
    "messageContent" TEXT NOT NULL DEFAULT 'مرحباً {user} في {server}! 🎉',
    "useEmbed" BOOLEAN NOT NULL DEFAULT true,
    "embedTitle" TEXT NOT NULL DEFAULT 'عضو جديد',
    "embedDescription" TEXT NOT NULL DEFAULT 'أهلاً بك {user} 👋 أنت العضو رقم {memberCount}.',
    "embedColor" TEXT NOT NULL DEFAULT '#5865F2',
    "cardEnabled" BOOLEAN NOT NULL DEFAULT false,
    "cardBackgroundUrl" TEXT,
    "dmEnabled" BOOLEAN NOT NULL DEFAULT false,
    "dmMessage" TEXT NOT NULL DEFAULT 'أهلاً بك في {server}! نتمنى لك إقامة ممتعة.',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "welcome_settings_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "leave_settings" (
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "channelId" TEXT,
    "messageContent" TEXT NOT NULL DEFAULT 'غادر {user} الخادم. 👋',
    "useEmbed" BOOLEAN NOT NULL DEFAULT true,
    "embedColor" TEXT NOT NULL DEFAULT '#ED4245',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_settings_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "auto_roles" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "target" "AutoRoleTarget" NOT NULL DEFAULT 'HUMANS',
    "delaySeconds" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auto_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anti_raid_settings" (
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "joinThreshold" INTEGER NOT NULL DEFAULT 8,
    "intervalSeconds" INTEGER NOT NULL DEFAULT 10,
    "action" "AntiRaidAction" NOT NULL DEFAULT 'KICK',
    "punishmentDurationMinutes" INTEGER NOT NULL DEFAULT 60,
    "minimumAccountAgeDays" INTEGER NOT NULL DEFAULT 0,
    "alertChannelId" TEXT,
    "lockdownEnabled" BOOLEAN NOT NULL DEFAULT false,
    "lockdownActive" BOOLEAN NOT NULL DEFAULT false,
    "lockdownUntil" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "anti_raid_settings_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "log_settings" (
    "guildId" TEXT NOT NULL,
    "moderationChannelId" TEXT,
    "protectionChannelId" TEXT,
    "memberChannelId" TEXT,
    "contentFreeMode" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "log_settings_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "staff_role_mappings" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "key" "StaffRoleKey" NOT NULL,
    "roleId" TEXT NOT NULL,

    CONSTRAINT "staff_role_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "moderation_cases" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "caseNumber" INTEGER NOT NULL,
    "type" "ModerationActionType" NOT NULL,
    "targetUserId" TEXT NOT NULL,
    "targetTag" TEXT,
    "moderatorId" TEXT NOT NULL,
    "moderatorTag" TEXT,
    "reason" TEXT NOT NULL DEFAULT 'لم يُذكر سبب',
    "expiresAt" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "moderation_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "protection_incidents" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "memberCount" INTEGER NOT NULL,
    "actionTaken" "AntiRaidAction" NOT NULL,
    "affectedUserIds" TEXT[],
    "notes" TEXT,

    CONSTRAINT "protection_incidents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "guilds_isActive_idx" ON "guilds"("isActive");

-- CreateIndex
CREATE INDEX "guild_members_guildId_leftAt_idx" ON "guild_members"("guildId", "leftAt");

-- CreateIndex
CREATE UNIQUE INDEX "guild_members_guildId_userId_key" ON "guild_members"("guildId", "userId");

-- CreateIndex
CREATE INDEX "auto_roles_guildId_idx" ON "auto_roles"("guildId");

-- CreateIndex
CREATE UNIQUE INDEX "auto_roles_guildId_roleId_key" ON "auto_roles"("guildId", "roleId");

-- CreateIndex
CREATE UNIQUE INDEX "staff_role_mappings_guildId_key_key" ON "staff_role_mappings"("guildId", "key");

-- CreateIndex
CREATE INDEX "moderation_cases_guildId_targetUserId_idx" ON "moderation_cases"("guildId", "targetUserId");

-- CreateIndex
CREATE INDEX "moderation_cases_guildId_type_idx" ON "moderation_cases"("guildId", "type");

-- CreateIndex
CREATE INDEX "moderation_cases_active_expiresAt_idx" ON "moderation_cases"("active", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "moderation_cases_guildId_caseNumber_key" ON "moderation_cases"("guildId", "caseNumber");

-- CreateIndex
CREATE INDEX "protection_incidents_guildId_detectedAt_idx" ON "protection_incidents"("guildId", "detectedAt");

-- AddForeignKey
ALTER TABLE "guild_members" ADD CONSTRAINT "guild_members_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "guilds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "welcome_settings" ADD CONSTRAINT "welcome_settings_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "guilds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_settings" ADD CONSTRAINT "leave_settings_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "guilds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auto_roles" ADD CONSTRAINT "auto_roles_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "guilds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anti_raid_settings" ADD CONSTRAINT "anti_raid_settings_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "guilds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "log_settings" ADD CONSTRAINT "log_settings_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "guilds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_role_mappings" ADD CONSTRAINT "staff_role_mappings_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "guilds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_cases" ADD CONSTRAINT "moderation_cases_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "guilds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "protection_incidents" ADD CONSTRAINT "protection_incidents_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "guilds"("id") ON DELETE CASCADE ON UPDATE CASCADE;
