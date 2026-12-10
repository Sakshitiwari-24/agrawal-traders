import { prisma } from "../lib/prisma";
import { runDailyPointExpiry } from "../lib/rewards-server";

async function main() {
  const result = await runDailyPointExpiry(new Date(), {
    userName: "Daily Cron Expiry",
  });
  console.log(
    `Expiry job finished: ${result.totalPointsExpired} points expired across ${result.customersProcessed} customers.`
  );
}

main()
  .catch((err) => {
    console.error("Expiry job failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
