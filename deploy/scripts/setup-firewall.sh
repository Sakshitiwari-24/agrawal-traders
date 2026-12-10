#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Ubuntu VPS Firewall (UFW) & Fail2ban Setup
# Run as root or with sudo:
#   sudo bash deploy/scripts/setup-firewall.sh
# IMPORTANT: Make sure SSH key login works BEFORE disabling PasswordAuthentication!
# ==============================================================================

if [ "${EUID:-$(id -u)}" -ne 0 ]; then
  echo "Please run as root (use: sudo bash $0)"
  exit 1
fi

echo "[1/3] Configuring UFW firewall (allow only SSH 22, HTTP 80, HTTPS 443)..."
apt-get update -y
apt-get install -y ufw fail2ban

ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp comment 'SSH'
ufw allow 80/tcp comment 'HTTP (Certbot & HTTPS redirect)'
ufw allow 443/tcp comment 'HTTPS'
ufw --force enable
ufw status verbose

echo "[2/3] Configuring Fail2ban for SSH brute-force protection..."
cat > /etc/fail2ban/jail.local << 'EOF'
[DEFAULT]
bantime  = 1h
findtime = 10m
maxretry = 5
ignoreip = 127.0.0.1/8 ::1

[sshd]
enabled = true
port    = ssh
logpath = %(sshd_log)s
backend = systemd
EOF

systemctl enable fail2ban
systemctl restart fail2ban
fail2ban-client status sshd

echo "[3/3] Firewall & Fail2ban active."
echo ""
echo "NEXT MANUAL STEP (after verifying SSH key login works):"
echo "  1. Copy your public key from your laptop: ssh-copy-id deploy@<YOUR_VPS_IP>"
echo "  2. Edit /etc/ssh/sshd_config and set:"
echo "       PermitRootLogin no"
echo "       PasswordAuthentication no"
echo "       PubkeyAuthentication yes"
echo "  3. Validate and restart SSH: sudo sshd -t && sudo systemctl reload ssh"
