-- AlterTable
ALTER TABLE "Account" ALTER COLUMN "currency" DROP DEFAULT;

-- AlterTable
ALTER TABLE "LedgerEntry" ADD COLUMN     "baseAmount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "currency" "currency" NOT NULL DEFAULT 'USD',
ADD COLUMN     "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 1.0;
