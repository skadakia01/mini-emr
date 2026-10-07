-- DropForeignKey
ALTER TABLE "Claim" DROP CONSTRAINT "Claim_policyId_fkey";

-- AddForeignKey
ALTER TABLE "Claim" ADD CONSTRAINT "Claim_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "InsurancePolicy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

