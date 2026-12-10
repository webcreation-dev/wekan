-- Paiement en deux temps : avance puis montant restant
ALTER TABLE "Request" ADD COLUMN "advance" INTEGER;
ALTER TABLE "Request" ADD COLUMN "balance" INTEGER;
ALTER TABLE "Payment" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'advance';

-- Données existantes : le prix déjà fixé devient l'avance à payer
UPDATE "Request" SET "advance" = "price" WHERE "price" IS NOT NULL AND "advance" IS NULL;
