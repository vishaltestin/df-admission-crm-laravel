-- CreateTable
CREATE TABLE `web_form_submissions` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `organization_id` INTEGER NOT NULL DEFAULT 1,
    `web_form_id` INTEGER UNSIGNED NOT NULL,
    `form_code` VARCHAR(255) NOT NULL,
    `lead_id` BIGINT UNSIGNED NULL,
    `applicant_name` VARCHAR(255) NULL,
    `applicant_email` VARCHAR(255) NULL,
    `applicant_mobile` VARCHAR(50) NULL,
    `otp_verified` BOOLEAN NOT NULL DEFAULT false,
    `payload_json` LONGTEXT NOT NULL,
    `ip_address` VARCHAR(64) NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_wfs_web_form_id`(`web_form_id`),
    INDEX `idx_wfs_org_id`(`organization_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
