/*
  Warnings:

  - Added the required column `gameId` to the `Tournament` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "BestOfMode" AS ENUM ('BO3', 'BO5', 'BO7');

-- CreateEnum
CREATE TYPE "MatchStatus" AS ENUM ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "StageMode" AS ENUM ('KNOCKOUT', 'GROUP');

-- AlterTable
ALTER TABLE "Tournament" ADD COLUMN     "gameId" UUID NOT NULL;

-- CreateTable
CREATE TABLE "Game" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,

    CONSTRAINT "Game_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Match" (
    "id" UUID NOT NULL,
    "team1Id" UUID,
    "team2Id" UUID,
    "winnerTeamId" UUID,
    "scoreTeam1" INTEGER,
    "scoreTeam2" INTEGER,
    "bestOf" "BestOfMode" NOT NULL DEFAULT 'BO3',
    "status" "MatchStatus" NOT NULL DEFAULT 'SCHEDULED',
    "startsAt" TIMESTAMP(3),
    "stageId" UUID NOT NULL,
    "stageGroupId" UUID,
    "roundNumber" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "Match_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Stage" (
    "id" UUID NOT NULL,
    "tournamentId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "mode" "StageMode" NOT NULL DEFAULT 'KNOCKOUT',

    CONSTRAINT "Stage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StageGroup" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "stageId" UUID NOT NULL,

    CONSTRAINT "StageGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StageGroupEntry" (
    "stageGroupId" UUID NOT NULL,
    "teamId" UUID NOT NULL,

    CONSTRAINT "StageGroupEntry_pkey" PRIMARY KEY ("stageGroupId","teamId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Match_stageId_roundNumber_position_key" ON "Match"("stageId", "roundNumber", "position");

-- CreateIndex
CREATE UNIQUE INDEX "Stage_tournamentId_position_key" ON "Stage"("tournamentId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "StageGroup_stageId_name_key" ON "StageGroup"("stageId", "name");

-- AddForeignKey
ALTER TABLE "Tournament" ADD CONSTRAINT "Tournament_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_team1Id_fkey" FOREIGN KEY ("team1Id") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_team2Id_fkey" FOREIGN KEY ("team2Id") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_winnerTeamId_fkey" FOREIGN KEY ("winnerTeamId") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "Stage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_stageGroupId_fkey" FOREIGN KEY ("stageGroupId") REFERENCES "StageGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Stage" ADD CONSTRAINT "Stage_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageGroup" ADD CONSTRAINT "StageGroup_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "Stage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageGroupEntry" ADD CONSTRAINT "StageGroupEntry_stageGroupId_fkey" FOREIGN KEY ("stageGroupId") REFERENCES "StageGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageGroupEntry" ADD CONSTRAINT "StageGroupEntry_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
