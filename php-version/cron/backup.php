<?php
declare(strict_types=1);
/**
 * Hostinger Pure-PHP Cron Daily Database Backup Script
 * Schedule via Hostinger hPanel -> Cron Jobs (daily at 2:00 AM):
 *   php /home/u123456/public_html/cron/backup.php
 */
require_once dirname(__DIR__) . '/config/config.php';

$backupDir = dirname(__DIR__) . '/backups';
if (!is_dir($backupDir)) {
    mkdir($backupDir, 0750, true);
}

$pdo = getDB();
$tables = ['settings', 'categories', 'brands', 'units', 'suppliers', 'products', 'product_units', 'customers', 'customer_payments', 'purchases', 'purchase_items', 'invoices', 'invoice_items', 'quotations', 'quotation_items', 'expenses', 'cash_closings', 'stock_movements', 'sales_returns', 'sales_return_items', 'audit_logs'];

$file = $backupDir . '/backup-' . date('Y-m-d_His') . '.sql';
$fp = fopen($file, 'w');
fwrite($fp, "-- Agrawal Traders Automated Backup " . date('Y-m-d H:i:s') . "\n\n");

foreach ($tables as $t) {
    try {
        foreach ($pdo->query("SELECT * FROM `$t`") as $row) {
            $cols = implode('`, `', array_keys($row));
            $vals = implode(', ', array_map(fn($v) => $v === null ? 'NULL' : $pdo->quote((string)$v), array_values($row)));
            fwrite($fp, "INSERT INTO `$t` (`$cols`) VALUES ($vals);\n");
        }
        fwrite($fp, "\n");
    } catch (Throwable $e) {
    }
}
fclose($fp);

// Keep only the latest 14 backups
$files = glob($backupDir . '/backup-*.sql') ?: [];
rsort($files);
foreach (array_slice($files, 14) as $old) {
    @unlink($old);
}

echo "Backup created: $file\n";
