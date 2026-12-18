export interface RetestCatalogItem {
  id: string;
  name: string;
  summary: string;
  imageUrl: string;
  priceLabel: string;
  checkoutUrl: string;
  purchaseUrl: string;
}

export const IMULAB_RETEST_CATALOG: RetestCatalogItem[] = [
  {
    id: "test-proedge",
    name: "ProEdge Performance Panel",
    summary: "Comprehensive marker set for performance, recovery, and resilience tracking.",
    imageUrl:
      "https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=1200&q=80",
    priceLabel: "From GBP 249",
    checkoutUrl: "https://www.imulab.co/products/proedge",
    purchaseUrl: "https://www.imulab.co/products/proedge",
  },
  {
    id: "test-strongstate-drive",
    name: "StrongState: Drive",
    summary: "Performance and recovery context for active training blocks.",
    imageUrl:
      "https://images.unsplash.com/photo-1600959907703-125ba1374a12?auto=format&fit=crop&w=1200&q=80",
    priceLabel: "From GBP 199",
    checkoutUrl: "https://www.imulab.co/products/strongstate-drive",
    purchaseUrl: "https://www.imulab.co/products/strongstate-drive",
  },
  {
    id: "test-strongstate-max",
    name: "StrongState: Max",
    summary: "Expanded blood-test profile for deeper performance optimisation.",
    imageUrl:
      "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80",
    priceLabel: "From GBP 239",
    checkoutUrl: "https://www.imulab.co/products/strongstatemax",
    purchaseUrl: "https://www.imulab.co/products/strongstatemax",
  },
  {
    id: "test-powerform-core",
    name: "PowerForm: Core",
    summary: "Comprehensive core panel for training, recovery, and performance readiness.",
    imageUrl:
      "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1200&q=80",
    priceLabel: "From GBP 169",
    checkoutUrl: "https://www.imulab.co/products/powerform-core",
    purchaseUrl: "https://www.imulab.co/products/powerform-core",
  },
  {
    id: "test-powerform-prestige",
    name: "PowerForm: Prestige",
    summary: "Highest-depth panel for advanced athletes and competition preparation.",
    imageUrl:
      "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1200&q=80",
    priceLabel: "From GBP 189",
    checkoutUrl: "https://www.imulab.co/products/powerform-prestige",
    purchaseUrl: "https://www.imulab.co/products/powerform-prestige",
  },
];
