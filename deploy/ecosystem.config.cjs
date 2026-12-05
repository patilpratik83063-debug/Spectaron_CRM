// pm2 process for the billing API. Secrets live in /etc/spectraon-crm/api.env (chmod 600).
module.exports = {
  apps: [
    {
      name: "spectraon-crm-api",
      script: "/var/www/spectraon-crm/api/index.mjs",
      node_args: "--env-file=/etc/spectraon-crm/api.env",
      env: { DATA_DIR: "/var/lib/spectraon-crm" },
      max_memory_restart: "150M",
      time: true,
    },
  ],
};
