-- AlterTable
ALTER TABLE `Transaction` ADD COLUMN `feeOfId` INTEGER NULL;

-- AddForeignKey
ALTER TABLE `Transaction` ADD CONSTRAINT `Transaction_feeOfId_fkey` FOREIGN KEY (`feeOfId`) REFERENCES `Transaction`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
