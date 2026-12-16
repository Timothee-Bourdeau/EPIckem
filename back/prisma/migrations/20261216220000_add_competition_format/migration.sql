CREATE TYPE "CompetitionFormat" AS ENUM ('SINGLE_ELIMINATION');

ALTER TABLE "Tournament"
ADD COLUMN "competitionFormat" "CompetitionFormat" NOT NULL DEFAULT 'SINGLE_ELIMINATION';
