-- CreateTable
CREATE TABLE "client_personal_data" (
    "client_id" INTEGER NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "email" VARCHAR(255),
    "phone" VARCHAR(30),

    CONSTRAINT "client_personal_data_pkey" PRIMARY KEY ("client_id")
);

-- Migrate existing personal data from clients to client_personal_data
INSERT INTO "client_personal_data" ("client_id", "name", "email", "phone")
SELECT "id", "name", "email", "phone" FROM "clients";

-- AddForeignKey
ALTER TABLE "client_personal_data" ADD CONSTRAINT "client_personal_data_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable: widen lead_source_detail to text
ALTER TABLE "clients" ALTER COLUMN "lead_source_detail" TYPE TEXT;

-- AlterTable: add estimated capture potential
ALTER TABLE "clients" ADD COLUMN "capture_potential" DECIMAL(18,2);

-- AlterTable: move personal data out of clients into client_personal_data
ALTER TABLE "clients" DROP COLUMN "name";
ALTER TABLE "clients" DROP COLUMN "email";
ALTER TABLE "clients" DROP COLUMN "phone";
