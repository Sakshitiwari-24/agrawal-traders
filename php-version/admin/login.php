<?php
require_once __DIR__ . '/../config/config.php';

if (!empty($_SESSION['admin_id'])) {
    header('Location: ' . (isOwner() ? 'index.php' : 'pos.php'));
    exit;
}

$error = '';
if (!empty($_GET['timeout'])) {
    $error = 'Your session expired due to inactivity. Please sign in again.';
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verifyCsrf();
    $email = trim($_POST['email'] ?? '');
    $pass = $_POST['password'] ?? '';
    $totpCode = trim($_POST['totp_code'] ?? '');
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';

    $pdo = getDB();
    $lockMsg = checkLoginRateLimit($pdo, $ip, $email);
    if ($lockMsg !== null) {
        $error = $lockMsg;
    } else {
        $stmt = $pdo->prepare("SELECT * FROM admin_users WHERE email = ? LIMIT 1");
        $stmt->execute([$email]);
        $user = $stmt->fetch();

        if ($user && ($user['is_active'] ?? 1) && password_verify($pass, $user['password_hash'])) {
            $totpOk = true;
            if (!empty($user['totp_enabled']) && !empty($user['totp_secret'])) {
                $totpOk = verifyTotp((string)$user['totp_secret'], $totpCode);
            }

            if ($totpOk) {
                clearLoginAttempts($pdo, $ip, $email);
                session_regenerate_id(true);
                $_SESSION['admin_id'] = (int)$user['id'];
                $_SESSION['admin_email'] = $user['email'];
                $_SESSION['admin_name'] = $user['full_name'] ?? $user['email'];
                $_SESSION['admin_role'] = $user['role'] ?? 'staff';
                $_SESSION['last_activity'] = time();
                logAudit($pdo, 'login', 'admin_users', $user['id'], null, ['email' => $user['email']]);

                header('Location: ' . ($user['role'] === 'owner' ? 'index.php' : 'pos.php'));
                exit;
            }
            $error = 'Invalid 2FA authenticator code.';
        } else {
            recordFailedLogin($pdo, $ip, $email);
            $error = 'Invalid credentials or inactive account.';
        }
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Staff &amp; Admin Login | <?= e(SHOP_NAME) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-100 min-h-screen flex items-center justify-center p-4">
  <div class="bg-white border border-slate-200 rounded-2xl p-8 max-w-md w-full shadow-sm space-y-5">
    <div>
      <h1 class="text-2xl font-bold text-slate-900"><?= e(SHOP_NAME) ?></h1>
      <p class="text-sm text-slate-500">Sign in as Owner/Admin or Counter Cashier.</p>
    </div>
    <?php if ($error): ?>
      <div class="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm"><?= e($error) ?></div>
    <?php endif; ?>
    <form method="POST" class="space-y-4">
      <?= csrfField() ?>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Email</label>
        <input type="email" name="email" required class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Password</label>
        <input type="password" name="password" required class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">2FA Code (Only if enabled)</label>
        <input type="text" name="totp_code" maxlength="6" placeholder="6-digit code" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      </div>
      <button type="submit" class="w-full bg-blue-900 hover:bg-blue-950 text-white font-semibold py-2.5 rounded-xl">Sign In</button>
    </form>
    <a href="../index.php" class="block text-center text-xs text-slate-500 hover:underline">&larr; Back to Public Catalogue</a>
  </div>
</body>
</html>
