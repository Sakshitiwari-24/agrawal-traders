module.exports = {
  apps: [
    {
      name: "agrawal-traders-pos",
      script: "node_modules/next/dist/bin/next",
      args: "start -H 127.0.0.1 -p 3000",
      cwd: "/var/www/agrawal-traders",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "700M",
      env: {
        NODE_ENV: "production",
        PORT: 3000,
      },
      out_file: "/var/log/agrawal-traders/out.log",
      error_file: "/var/log/agrawal-traders/error.log",
      merge_logs: true,
      time: true,
    },
  ],
};
