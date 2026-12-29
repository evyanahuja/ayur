import type { Metadata } from "next";
import { SuvarnaOrderExperience } from "@/components/SuvarnaOrderExperience";
import { DEFAULT_PRODUCT } from "@/content/suvarna";
import { getProduct } from "@/lib/suvarna/store";
import { canonical } from "@/seo/config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Order Suvarnaprashan Drops Online | Regular & Customized | Dr. Priyanka Likhar" },
  description:
    "Order regular or doctor-customized Suvarnaprashan drops from Prakriti Ayurveda Clinic, Indore. Apply coupons (₹100/₹200/10% off), pay securely by UPI and get an email confirmation after verification. Home delivery across India.",
  alternates: { canonical: canonical("/suvarnaprashan") },
  openGraph: {
    title: "Order Suvarnaprashan Drops Online | Dr. Priyanka Likhar",
    description:
      "Regular monthly course or customized Suvarnaprashan made specifically for your child. Coupon discounts, UPI payment and email order confirmation.",
    url: canonical("/suvarnaprashan"),
    type: "website",
  },
};

async function loadProduct() {
  try {
    return await getProduct();
  } catch {
    return DEFAULT_PRODUCT;
  }
}

export default async function SuvarnaprashanOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { ref } = await searchParams;
  const product = await loadProduct();
  const initialReference = ref && /^SUV-[A-Z0-9]{6,12}$/.test(ref) ? ref : undefined;

  return <SuvarnaOrderExperience initialReference={initialReference} product={product} />;
}
