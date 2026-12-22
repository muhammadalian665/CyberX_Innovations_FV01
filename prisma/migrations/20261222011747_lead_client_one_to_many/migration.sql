-- A returning client can send new enquiries, so several leads may now convert
-- to one client: the unique index on leads.convertedClientId becomes a plain one.
-- MySQL needs the foreign key dropped while the index it relies on is replaced.

-- DropForeignKey
ALTER TABLE `leads` DROP FOREIGN KEY `leads_convertedClientId_fkey`;

-- DropIndex
DROP INDEX `leads_convertedClientId_key` ON `leads`;

-- CreateIndex
CREATE INDEX `leads_convertedClientId_idx` ON `leads`(`convertedClientId`);

-- AddForeignKey
ALTER TABLE `leads` ADD CONSTRAINT `leads_convertedClientId_fkey` FOREIGN KEY (`convertedClientId`) REFERENCES `clients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
