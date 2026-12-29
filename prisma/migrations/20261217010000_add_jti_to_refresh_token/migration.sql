-- Add jti column with default for existing rows
ALTER TABLE "refresh_tokens" ADD COLUMN "jti" UUID NOT NULL DEFAULT gen_random_uuid();

-- Make jti unique
CREATE UNIQUE INDEX "refresh_tokens_jti_key" ON "refresh_tokens"("jti");

-- Remove default after populating existing rows (optional, but good practice)
ALTER TABLE "refresh_tokens" ALTER COLUMN "jti" DROP DEFAULT;

-- Remove unique constraint from token_hash (we'll use jti for lookup)
-- Note: keeping token_hash for bcrypt verification, but not unique anymore