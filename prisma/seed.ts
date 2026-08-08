
import {prisma} from "../lib/prisma"

async function main() {
  const vault = await prisma.account.upsert({
    where: { accountNumber: "VAULT-001" },
    update: {},
    create: {
      accountNumber: "VAULT-001",
      holderName: "System Mint & Reserve",
      type: "SYSTEM_VAULT", // Special Enum Type
      currency: "USD",
    },
  });
  console.log("System Vault ready:", vault.id);
}

main();