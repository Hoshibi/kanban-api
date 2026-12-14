-- CreateEnum
CREATE TYPE "RelationshipType" AS ENUM ('lead', 'prospect', 'client', 'inactive');

-- CreateEnum
CREATE TYPE "ClientPriority" AS ENUM ('Low', 'Normal', 'High', 'Critical');

-- CreateTable
CREATE TABLE "clients" (
    "id" SERIAL NOT NULL,
    "advisor_id" INTEGER NOT NULL,
    "stage_id" INTEGER NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "relationship_type" "RelationshipType" NOT NULL DEFAULT 'lead',
    "email" VARCHAR(150),
    "phone" VARCHAR(30),
    "preferred_contact_channel" VARCHAR(50),
    "lead_source" VARCHAR(100),
    "lead_source_detail" VARCHAR(255),
    "priority" "ClientPriority" NOT NULL DEFAULT 'Normal',
    "primary_goal_summary" TEXT,
    "notes" TEXT,
    "conversion_probability" DECIMAL(5,2),
    "last_contact_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "archived_at" TIMESTAMPTZ(3),

    CONSTRAINT "clients_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "clients_advisor_id_stage_id_idx" ON "clients"("advisor_id", "stage_id");

-- CreateIndex
CREATE INDEX "clients_advisor_id_priority_idx" ON "clients"("advisor_id", "priority");

-- CreateIndex
CREATE INDEX "clients_advisor_id_relationship_type_idx" ON "clients"("advisor_id", "relationship_type");

-- CreateIndex
CREATE INDEX "clients_advisor_id_last_contact_at_idx" ON "clients"("advisor_id", "last_contact_at");

-- AddForeignKey
ALTER TABLE "clients" ADD CONSTRAINT "clients_advisor_id_fkey" FOREIGN KEY ("advisor_id") REFERENCES "advisors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clients" ADD CONSTRAINT "clients_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "kanban_stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
