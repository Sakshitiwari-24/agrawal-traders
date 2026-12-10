<?php
declare(strict_types=1);

/**
 * Audit Log, Login Rate Limiting, HTTPS Enforcement, and Pure-PHP TOTP 2FA.
 */
function logAudit(
    PDO $pdo,
    string $action,
    string $tableName,
    int|string|null $recordId,
    ?array $oldValues = null,
    ?array $newValues = null
): void {
    try {
        $stmt = $pdo->prepare(
            "INSERT INTO audit_logs (user_id, user_email, action, table_name, record_id, old_values, new_values, ip_address)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        );
        $stmt->execute([
            $_SESSION['admin_id'] ?? null,
            $_SESSION['admin_email'] ?? null,
            $action,
            $tableName,
            $recordId !== null ? (string)$recordId : null,
            $oldValues !== null ? json_encode($oldValues) : null,
            $newValues !== null ? json_encode($newValues) : null,
            $_SERVER['REMOTE_ADDR'] ?? 'cli',
        ]);
    } catch (Throwable $e) {
        // Do not break business transactions if audit_logs table is not yet migrated
    }
}

function enforceHttpsIfEnabled(array $settings): void
{
    if (PHP_SAPI === 'cli') return;
    $enabled = !empty($settings['enforce_https']) || (getenv('APP_ENV') === 'production' && str_starts_with((string)getenv('APP_URL'), 'https://'));
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['SERVER_PORT'] ?? '') === '443');
    if ($enabled && !$isHttps && !in_array($_SERVER['HTTP_HOST'] ?? '', ['localhost', '127.0.0.1'], true)) {
        header('Location: https://' . $_SERVER['HTTP_HOST'] . $_SERVER['REQUEST_URI'], true, 301);
        exit;
    }
}

function checkLoginRateLimit(PDO $pdo, string $ip, string $email): ?string
{
    try {
        $stmt = $pdo->prepare("SELECT attempts, locked_until FROM login_attempts WHERE ip_address = ? AND email = ? LIMIT 1");
        $stmt->execute([$ip, $email]);
        $row = $stmt->fetch();
        if ($row && !empty($row['locked_until']) && strtotime($row['locked_until']) > time()) {
            $mins = ceil((strtotime($row['locked_until']) - time()) / 60);
            return "Too many failed login attempts. Try again in $mins minute(s).";
        }
    } catch (Throwable $e) {
        // Ignore if table not yet migrated
    }
    return null;
}

function recordFailedLogin(PDO $pdo, string $ip, string $email): void
{
    try {
        $stmt = $pdo->prepare("SELECT attempts FROM login_attempts WHERE ip_address = ? AND email = ? LIMIT 1");
        $stmt->execute([$ip, $email]);
        $attempts = (int)$stmt->fetchColumn() + 1;
        $lockedUntil = $attempts >= 5 ? date('Y-m-d H:i:s', time() + 900) : null;
        $pdo->prepare(
            "INSERT INTO login_attempts (ip_address, email, attempts, locked_until)
             VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE attempts = VALUES(attempts), locked_until = VALUES(locked_until)"
        )->execute([$ip, $email, $attempts, $lockedUntil]);
    } catch (Throwable $e) {
    }
}

function clearLoginAttempts(PDO $pdo, string $ip, string $email): void
{
    try {
        $pdo->prepare("DELETE FROM login_attempts WHERE ip_address = ? AND email = ?")->execute([$ip, $email]);
    } catch (Throwable $e) {
    }
}

function generateTotpSecret(int $length = 16): string
{
    $chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    $secret = '';
    for ($i = 0; $i < $length; $i++) {
        $secret .= $chars[random_int(0, 31)];
    }
    return $secret;
}

function base32Decode(string $secret): string
{
    $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    $secret = strtoupper(preg_replace('/[^A-Z2-7]/', '', $secret));
    $binary = '';
    foreach (str_split($secret) as $char) {
        $binary .= str_pad(decbin(strpos($alphabet, $char)), 5, '0', STR_PAD_LEFT);
    }
    $bytes = '';
    foreach (str_split($binary, 8) as $chunk) {
        if (strlen($chunk) === 8) $bytes .= chr(bindec($chunk));
    }
    return $bytes;
}

function verifyTotp(string $secret, string $code, int $window = 1): bool
{
    $code = trim($code);
    if (!preg_match('/^\d{6}$/', $code)) return false;
    $key = base32Decode($secret);
    $timeSlice = (int)floor(time() / 30);

    for ($i = -$window; $i <= $window; $i++) {
        $time = pack('N*', 0) . pack('N*', $timeSlice + $i);
        $hm = hash_hmac('sha1', $time, $key, true);
        $offset = ord(substr($hm, -1)) & 0x0F;
        $hashPart = substr($hm, $offset, 4);
        $value = unpack('N', $hashPart)[1] & 0x7FFFFFFF;
        $modulo = str_pad((string)($value % 1000000), 6, '0', STR_PAD_LEFT);
        if (hash_equals($modulo, $code)) return true;
    }
    return false;
}
