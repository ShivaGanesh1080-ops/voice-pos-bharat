import { PrismaClient } from "@prisma/client";
import { DEFAULT_BHARAT_PRODUCTS } from "../src/lib/seed-data";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  await prisma.product.deleteMany();
  await prisma.product.createMany({ data: DEFAULT_BHARAT_PRODUCTS });

  console.log(`Seeded ${DEFAULT_BHARAT_PRODUCTS.length} products`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
