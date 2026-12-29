-- AlterEnum
ALTER TYPE "AuthTokenType" ADD VALUE 'email_change';

-- AlterTable
ALTER TABLE "auth_tokens" ADD COLUMN     "newEmail" TEXT;
