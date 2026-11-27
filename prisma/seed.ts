import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const products = [
  // Chai & Beverages
  { name: "Masala Chai", nameHi: "मसाला चाय", price: 1500, category: "Beverages", available: true },
  { name: "Black Coffee", nameHi: "ब्लैक कॉफी", price: 2000, category: "Beverages", available: true },
  { name: "Cold Coffee", nameHi: "कोल्ड कॉफी", price: 4000, category: "Beverages", available: true },
  { name: "Lassi", nameHi: "लस्सी", price: 3000, category: "Beverages", available: true },
  { name: "Fresh Lime Soda", nameHi: "फ्रेश लाइम सोडा", price: 2500, category: "Beverages", available: true },
  { name: "Buttermilk", nameHi: "छाछ", price: 1500, category: "Beverages", available: true },

  // Snacks
  { name: "Samosa", nameHi: "समोसा", price: 1500, category: "Snacks", available: true },
  { name: "Vada Pav", nameHi: "वड़ा पाव", price: 2000, category: "Snacks", available: true },
  { name: "Pav Bhaji", nameHi: "पाव भाजी", price: 5000, category: "Snacks", available: true },
  { name: "Bread Pakora", nameHi: "ब्रेड पकोड़ा", price: 2000, category: "Snacks", available: true },
  { name: "Aloo Tikki", nameHi: "आलू टिक्की", price: 2500, category: "Snacks", available: true },
  { name: "Spring Roll", nameHi: "स्प्रिंग रोल", price: 3500, category: "Snacks", available: true },

  // Main Course
  { name: "Chole Bhature", nameHi: "छोले भटूरे", price: 6000, category: "Main Course", available: true },
  { name: "Rajma Chawal", nameHi: "राजमा चावल", price: 7000, category: "Main Course", available: true },
  { name: "Dal Makhani + Roti", nameHi: "दाल मखनी + रोटी", price: 8000, category: "Main Course", available: true },
  { name: "Paneer Butter Masala", nameHi: "पनीर बटर मसाला", price: 9000, category: "Main Course", available: true },
  { name: "Veg Biryani", nameHi: "वेज बिरयानी", price: 8000, category: "Main Course", available: true },
  { name: "Thali", nameHi: "थाली", price: 10000, category: "Main Course", available: true },

  // Desserts
  { name: "Gulab Jamun", nameHi: "गुलाब जामुन", price: 3000, category: "Desserts", available: true },
  { name: "Rasgulla", nameHi: "रसगुल्ला", price: 3000, category: "Desserts", available: true },
  { name: "Kulfi", nameHi: "कुल्फी", price: 3500, category: "Desserts", available: true },
  { name: "Jalebi", nameHi: "जलेबी", price: 2500, category: "Desserts", available: true },
];

async function main() {
  console.log("Seeding database...");

  await prisma.product.deleteMany();

  for (const product of products) {
    await prisma.product.create({ data: product });
  }

  console.log(`Seeded ${products.length} products`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
