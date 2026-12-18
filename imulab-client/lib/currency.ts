import type { Product } from "./types";

const GBP_FROM_EUR = Number(process.env.EXPO_PUBLIC_EUR_GBP_RATE ?? "0.86");

function toMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export function convertToGbp(amount: number, currency: Product["currency"]): number {
  if (currency === "GBP") return toMoney(amount);
  return toMoney(amount * GBP_FROM_EUR);
}

export function formatGbp(amount: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(toMoney(amount));
}

export function formatProductPriceGbp(product: Pick<Product, "price" | "currency">): string {
  return formatGbp(convertToGbp(product.price, product.currency));
}

