-- AlterTable
ALTER TABLE `Transaction` ADD COLUMN `clientId` VARCHAR(64) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `Transaction_clientId_key` ON `Transaction`(`clientId`);
