-- AlterTable
ALTER TABLE "PracticeSettings" DROP COLUMN "address",
ADD COLUMN     "addressLine" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "city" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "state" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "zip" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Staff" ADD COLUMN     "totpLastStep" INTEGER;

