-- AlterTable
ALTER TABLE `Account` ADD COLUMN `minimumBalance` DECIMAL(12, 2) NOT NULL DEFAULT 0;

-- Saldo mengendap BRI
UPDATE `Account` SET `minimumBalance` = 25000 WHERE `name` = 'BRI';
