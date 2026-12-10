<?php
require_once __DIR__ . '/../config/config.php';
$auth = requireAuth(['owner']);
$pdo = getDB();

$msg = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verifyCsrf();
    if (isset($_POST['create_user'])) {
        $name = trim($_POST['full_name'] ?? '');
        $email = trim($_POST['email'] ?? '');
        $pass = $_POST['password'] ?? '';
        $role = ($_POST['role'] ?? 'staff') === 'owner' ? 'owner' : 'staff';

        if (strlen($name) >= 2 && filter_var($email, FILTER_VALIDATE_EMAIL) && strlen($pass) >= 6) {
            $hash = password_hash($pass, PASSWORD_DEFAULT);
            $stmt = $pdo->prepare("INSERT INTO admin_users (full_name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)");
            $stmt->execute([$name, $email, $hash, $role]);
            $msg = 'User created successfully.';
        } else {
            $msg = 'Please enter a valid name, email, and password (min 6 chars).';
        }
    } elseif (isset($_POST['toggle_active'])) {
        $uid = (int)$_POST['user_id'];
        if ($uid !== $auth['id']) {
            $pdo->prepare("UPDATE admin_users SET is_active = NOT is_active WHERE id = ?")->execute([$uid]);
            $msg = 'User status updated.';
        }
    }
}

$users = $pdo->query("SELECT id, full_name, email, role, is_active, created_at FROM admin_users ORDER BY id ASC")->fetchAll();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Staff &amp; Roles | <?= e(SHOP_NAME) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-50 text-slate-900">
  <header class="bg-blue-950 text-white px-6 py-4 flex items-center justify-between">
    <h1 class="font-bold text-lg"><?= e(SHOP_NAME) ?> — Staff &amp; Role Management</h1>
    <div class="flex items-center gap-4 text-sm">
      <a href="index.php" class="hover:underline">Dashboard</a>
      <a href="pos.php" class="hover:underline">POS Billing</a>
      <a href="logout.php" class="bg-orange-500 px-3 py-1 rounded font-semibold">Logout</a>
    </div>
  </header>

  <main class="max-w-5xl mx-auto px-4 py-8 space-y-6">
    <?php if ($msg): ?>
      <div class="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-sm font-medium"><?= e($msg) ?></div>
    <?php endif; ?>

    <form method="POST" class="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-5 gap-3">
      <?= csrfField() ?>
      <input type="text" name="full_name" required placeholder="Full Name *" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      <input type="email" name="email" required placeholder="Email *" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      <input type="password" name="password" required minlength="6" placeholder="Password (6+ chars)" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      <select name="role" class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
        <option value="staff">Staff / Cashier (POS only)</option>
        <option value="owner">Owner / Admin (Full access)</option>
      </select>
      <button type="submit" name="create_user" value="1" class="bg-blue-900 text-white font-semibold rounded-lg text-sm py-2">Create User</button>
    </form>

    <div class="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <table class="w-full text-sm text-left">
        <thead class="bg-slate-50 text-xs uppercase text-slate-500">
          <tr><th class="p-3">Name</th><th class="p-3">Email</th><th class="p-3">Role</th><th class="p-3">Status</th><th class="p-3">Action</th></tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <?php foreach ($users as $u): ?>
            <tr>
              <td class="p-3 font-medium"><?= e($u['full_name']) ?></td>
              <td class="p-3"><?= e($u['email']) ?></td>
              <td class="p-3 uppercase text-xs font-bold"><?= e($u['role']) ?></td>
              <td class="p-3">
                <span class="px-2 py-0.5 rounded-full text-xs font-semibold <?= $u['is_active'] ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700' ?>">
                  <?= $u['is_active'] ? 'Active' : 'Disabled' ?>
                </span>
              </td>
              <td class="p-3">
                <?php if ((int)$u['id'] !== $auth['id']): ?>
                  <form method="POST" class="inline">
                    <?= csrfField() ?>
                    <input type="hidden" name="user_id" value="<?= (int)$u['id'] ?>" />
                    <button type="submit" name="toggle_active" value="1" class="text-xs font-semibold text-blue-800 hover:underline">
                      <?= $u['is_active'] ? 'Disable' : 'Enable' ?>
                    </button>
                  </form>
                <?php else: ?>
                  <span class="text-xs text-slate-400">Current User</span>
                <?php endif; ?>
              </td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  </main>
</body>
</html>
