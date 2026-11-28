import { prisma } from "@/lib/prisma";

export const DEFAULT_BHARAT_PRODUCTS = [
  // Chai & Beverages
  { name: "Masala Chai", nameHi: "मसाला चाय / మసాలా చాయ్ / చాయ్ / టీ", price: 1500, category: "Beverages", available: true },
  { name: "Black Coffee", nameHi: "ब्लैक कॉफी / బ్లాక్ కాఫీ / నల్ల కాఫీ", price: 2000, category: "Beverages", available: true },
  { name: "Cold Coffee", nameHi: "कोल्ड कॉफी / కోల్డ్ కాఫీ", price: 4000, category: "Beverages", available: true },
  { name: "Lassi", nameHi: "लस्सी / లస్సీ", price: 3000, category: "Beverages", available: true },
  { name: "Fresh Lime Soda", nameHi: "फ्रेश लाइम सोडा / ఫ్రెష్ లైమ్ సోడా / నిమ్మ సోడా", price: 2500, category: "Beverages", available: true },
  { name: "Buttermilk", nameHi: "छाछ / మజ్జిగ / బటర్ మిల్క్", price: 1500, category: "Beverages", available: true },

  // Snacks
  { name: "Samosa", nameHi: "समोसा / సమోసా", price: 1500, category: "Snacks", available: true },
  { name: "Vada Pav", nameHi: "वड़ा पाव / వడ పావ్", price: 2000, category: "Snacks", available: true },
  { name: "Pav Bhaji", nameHi: "पाव भाजी / పావ్ భాజీ", price: 5000, category: "Snacks", available: true },
  { name: "Bread Pakora", nameHi: "ब्रेड पकोड़ा / బ్రెడ్ పకోడా / బ్రెడ్ పకోడీ", price: 2000, category: "Snacks", available: true },
  { name: "Aloo Tikki", nameHi: "आलू टिक्की / ఆలూ టిక్కీ", price: 2500, category: "Snacks", available: true },
  { name: "Spring Roll", nameHi: "स्प्रिंग रोल / స్ప్రింగ్ రోల్", price: 3500, category: "Snacks", available: true },

  // Kirana & Daily Essentials (proves pack-size/weight normalization)
  { name: "Milk Packet 500ml", nameHi: "दूध पैकेट / పాలు / మిల్క్", price: 3000, category: "Kirana & Dairy", available: true },
  { name: "Curd Packet 400g", nameHi: "दही पैकेट / పెరుగు", price: 3500, category: "Kirana & Dairy", available: true },
  { name: "Tata Salt 1kg", nameHi: "टाटा नमक / ఉప్పు / సాల్ట్", price: 2800, category: "Kirana & Dairy", available: true },
  { name: "Parle-G 250g", nameHi: "पारले-जी बिस्कुट / పార్లే జీ బిస్కెట్", price: 3000, category: "Kirana & Dairy", available: true },
  { name: "Maggi 2-Minute Noodles", nameHi: "मैगी नूडल्स / మ్యాగీ నూడుల్స్", price: 2800, category: "Kirana & Dairy", available: true },
  { name: "Coca-Cola 750ml", nameHi: "कोका कोला / కోకా కోలా / కోక్", price: 4500, category: "Kirana & Dairy", available: true },

  // Main Course
  { name: "Chole Bhature", nameHi: "छोले भटूरे / చోలే భటూరే", price: 6000, category: "Main Course", available: true },
  { name: "Rajma Chawal", nameHi: "राजमा चावल / రాజ్మా చావల్", price: 7000, category: "Main Course", available: true },
  { name: "Paneer Butter Masala", nameHi: "पनीर बटर मसाला / పనీర్ బటర్ మసాలా", price: 9000, category: "Main Course", available: true },
  { name: "Veg Biryani", nameHi: "वेज बिरयानी / వెజ్ బిర్యానీ / బిర్యానీ", price: 8000, category: "Main Course", available: true },

  // Desserts
  { name: "Gulab Jamun", nameHi: "गुलाब जामुन / గులాబ్ జామూన్ / గులాబ్ జామున్", price: 3000, category: "Desserts", available: true },
  { name: "Jalebi", nameHi: "जलेबी / జిలేబీ", price: 2500, category: "Desserts", available: true },
];

let _seedPromise: Promise<void> | null = null;

/**
 * Ensures a fresh Docker Compose database automatically contains Bharat sample SKUs
 * on the first request without requiring manual seed CLI steps.
 */
export async function ensureProductsSeeded(): Promise<void> {
  if (_seedPromise) return _seedPromise;
  _seedPromise = (async () => {
    try {
      const count = await prisma.product.count();
      if (count === 0) {
        await prisma.product.createMany({ data: DEFAULT_BHARAT_PRODUCTS });
      }
    } finally {
      _seedPromise = null;
    }
  })();
  return _seedPromise;
}
