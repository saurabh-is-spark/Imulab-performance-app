import type {
  AdminEmailBroadcastLog,
  AuditEvent,
  CarePlan,
  CoachProfile,
  PartnerDirectoryProfile,
  DataSharingConsent,
  Panel,
  PartnerClientInvite,
  PartnerKind,
  PartnerSubscription,
  PartnerSubscriptionPlan,
  PartnerCommissionEntry,
  PartnerNotification,
  Product,
  ProductOrder,
  User,
  WearableConnection,
  WearableMetricDay,
} from "./types";

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function uniqueStrings(values: Array<string | undefined>): string[] {
  const seen = new Set<string>();
  const next: string[] = [];
  for (const value of values) {
    const trimmed = value?.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    next.push(trimmed);
  }
  return next;
}

function deriveLocationFields(input?: string): {
  city?: string;
  region?: string;
  country?: string;
  searchableLocations: string[];
} {
  if (!input) {
    return { searchableLocations: [] };
  }

  const parts = input
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  const city = parts[parts.length >= 2 ? parts.length - 2 : 0];
  const region = parts.length >= 3 ? parts[parts.length - 3] : undefined;
  const country = parts.length ? parts[parts.length - 1] : undefined;

  return {
    city,
    region,
    country,
    searchableLocations: uniqueStrings([city, region, country, input]),
  };
}

function inferConsultationModes(profile: CoachProfile): Array<"online" | "in_person"> {
  const modes: Array<"online" | "in_person"> = [];
  if (profile.onlineCoursesUrl || /online/i.test(profile.bio)) {
    modes.push("online");
  }
  if (profile.businessAddress || profile.mapSearchQuery) {
    modes.push("in_person");
  }
  return modes.length ? modes : ["online"];
}

function buildPartnerDirectoryProfile(
  profile: CoachProfile,
  updatedAt: string
): PartnerDirectoryProfile {
  const linkedUser = users.find((entry) => entry.id === profile.partnerId);
  const location = deriveLocationFields(profile.businessAddress ?? profile.mapSearchQuery);

  const partnerKind: PartnerKind = profile.partnerKind ?? "coach";
  return {
    partnerId: profile.partnerId,
    slug: slugify(profile.displayName),
    displayName: profile.displayName,
    roleTitle: profile.roleTitle,
    partnerKind,
    companyName: profile.companyName,
    headline: profile.companyName
      ? `${profile.roleTitle} at ${profile.companyName}`
      : profile.roleTitle,
    bio: profile.bio,
    photoUrl: profile.photoUrl,
    city: location.city,
    region: location.region,
    country: location.country,
    searchableLocations: uniqueStrings([
      ...location.searchableLocations,
      profile.mapSearchQuery,
    ]),
    specialties: [...profile.specialties],
    consultationModes: inferConsultationModes(profile),
    socialLinks: { ...profile.socialLinks },
    websiteUrl: profile.socialLinks.website,
    onlineCoursesUrl: profile.onlineCoursesUrl,
    inviteCode: linkedUser?.inviteCode,
    appProfilePath: `/directory/${slugify(profile.displayName)}`,
    status: "ready_for_next_website_build",
    targetSite: "next_website_build",
    payloadVersion: 1,
    sourceProfileUpdatedAt: updatedAt,
    preparedAt: updatedAt,
  };
}

export const users: User[] = [
  {
    id: "1",
    name: "Admin User",
    email: "admin@imulab.com",
    password: "admin123",
    role: "admin",
  },
  {
    id: "2",
    name: "Cammy Duncan",
    email: "partner@imulab.com",
    password: "partner123",
    role: "partner",
    inviteCode: "PARTNER20",
  },
  {
    id: "4",
    name: "Dr Annabel Reed",
    email: "annabel@imulab.com",
    password: "partner123",
    role: "partner",
    inviteCode: "CLINICIAN10",
  },
  {
    id: "5",
    name: "Dr Michael Shah",
    email: "michael@imulab.com",
    password: "partner123",
    role: "partner",
    inviteCode: "HEALTHLAB5",
  },
  {
    id: "3",
    name: "Alex Morgan",
    email: "client@imulab.com",
    password: "client123",
    role: "client",
    linkedPartnerId: "2",
  },
  {
    id: "6",
    name: "Jane Doe",
    email: "jane@imulab.com",
    password: "client123",
    role: "client",
    linkedPartnerId: "2",
  },
  {
    id: "7",
    name: "Northside Strength Co",
    email: "gym@imulab.com",
    password: "partner123",
    role: "partner",
    inviteCode: "GYMNS10",
  },
  {
    id: "8",
    name: "Alex Member",
    email: "alex@imulab.com",
    password: "client123",
    role: "client",
    linkedPartnerId: "7",
  },
  {
    id: "9",
    name: "Riley Chen",
    email: "riley@imulab.com",
    password: "client123",
    role: "client",
    linkedPartnerId: "5",
  },
  {
    id: "10",
    name: "Alex Morgan (quick demo)",
    email: "skip@imulab.com",
    password: "skip123",
    role: "client",
    linkedPartnerId: "2",
  },
];

export const panels: Panel[] = [
  {
    // Demo only: the fictional example from the knit design, for the skip account. Performance ranges are draft examples, not clinically validated.
    id: "p-skip-design",
    clientId: "10",
    name: "Performance blood panel",
    price: 0,
    date: "2026-10-12",
    markers: [
      { id: "skip-ferritin", key: "ferritin", name: "Ferritin", value: 24, unit: "µg/L", status: "low", referenceRange: "30-400 µg/L", optimalRange: "50-150 µg/L" },
      { id: "skip-vitd", key: "vitamin_d", name: "Vitamin D", value: 65, unit: "nmol/L", status: "borderline", referenceRange: "50-150 nmol/L", optimalRange: "90-120 nmol/L" },
      { id: "skip-folate", key: "folate", name: "Folate", value: 6.8, unit: "µg/L", status: "borderline", referenceRange: "3-25 µg/L", optimalRange: "10-20 µg/L" },
      { id: "skip-b12", key: "active_b12", name: "Active B12", value: 95.4, unit: "pmol/L", status: "optimal", referenceRange: "37-171 pmol/L" },
    ],
  },
  {
    id: "p1",
    name: "ProEdge",
    clientId: "3",
    price: 249,
    date: "2025-11-15",
    markers: [
      {
        id: "m1",
        name: "25 OH Vitamin D",
        value: 52,
        unit: "nmol/L",
        status: "low",
        referenceRange: "50-150 nmol/L",
        optimalRange: "75-125 nmol/L",
      },
      {
        id: "m2",
        name: "Ferritin",
        value: 35,
        unit: "µg/L",
        status: "low",
        referenceRange: "12-150 µg/L (F) / 30-400 µg/L (M)",
        optimalRange: "50-150 µg/L",
      },
    ],
  },
  {
    id: "p2",
    name: "ProEdge",
    clientId: "3",
    price: 249,
    date: "2026-01-10",
    markers: [
      {
        id: "m3",
        name: "25 OH Vitamin D",
        value: 68,
        unit: "nmol/L",
        status: "borderline",
        referenceRange: "50-150 nmol/L",
        optimalRange: "75-125 nmol/L",
      },
      {
        id: "m4",
        name: "Ferritin",
        value: 42,
        unit: "µg/L",
        status: "low",
        referenceRange: "12-150 µg/L (F) / 30-400 µg/L (M)",
        optimalRange: "50-150 µg/L",
      },
    ],
  },
  {
    id: "p3",
    name: "ProEdge",
    clientId: "3",
    price: 249,
    date: "2026-02-20",
    markers: [
      {
        id: "m5",
        name: "ALP",
        value: 87.1,
        unit: "U/L",
        status: "optimal",
        referenceRange: "35-104",
      },
      {
        id: "m6",
        name: "ALT",
        value: 26.61,
        unit: "U/L",
        status: "optimal",
        referenceRange: "<33",
      },
      {
        id: "m7",
        name: "AST",
        value: 18.87,
        unit: "U/L",
        status: "optimal",
        referenceRange: "<32",
      },
      {
        id: "m8",
        name: "Total Bilirubin",
        value: 5.5,
        unit: "umol/L",
        status: "optimal",
        referenceRange: "<22",
      },
      {
        id: "m9",
        name: "Gamma GT",
        value: 33.78,
        unit: "U/L",
        status: "optimal",
        referenceRange: "<40",
      },
      {
        id: "m10",
        name: "Globulin",
        value: 29.3,
        unit: "g/L",
        status: "optimal",
        referenceRange: "21-35",
      },
      {
        id: "m11",
        name: "Total Protein",
        value: 66.91,
        unit: "g/L",
        status: "optimal",
        referenceRange: "60-80",
      },
      {
        id: "m12",
        name: "Active B12",
        value: 95.4,
        unit: "pmol/L",
        status: "optimal",
        referenceRange: ">37.5",
      },
      {
        id: "m13",
        name: "Folate (B9)",
        value: 7.1,
        unit: "ug/L",
        status: "optimal",
        referenceRange: ">3.0",
      },
      {
        id: "m14",
        name: "25 OH Vitamin D",
        value: 89.4,
        unit: "nmol/L",
        status: "optimal",
        referenceRange: "50-200",
      },
      {
        id: "m15",
        name: "Cholesterol",
        value: 5.4,
        unit: "mmol/L",
        status: "optimal",
        referenceRange: "3.5-6.5",
      },
      {
        id: "m16",
        name: "HDL Cholesterol",
        value: 1.38,
        unit: "mmol/L",
        status: "optimal",
        referenceRange: "0.9-2.2",
      },
      {
        id: "m17",
        name: "LDL (Calculated)",
        value: 3.35,
        unit: "mmol/L",
        status: "high",
        referenceRange: "0.0-3.0",
      },
      {
        id: "m18",
        name: "Non-HDL cholesterol",
        value: 4.02,
        unit: "mmol/L",
        status: "high",
        referenceRange: "<4.0",
      },
      {
        id: "m19",
        name: "Triglycerides",
        value: 1.48,
        unit: "mmol/L",
        status: "optimal",
        referenceRange: "0.0-1.7",
      },
      {
        id: "m20",
        name: "Creatinine",
        value: 77,
        unit: "umol/L",
        status: "optimal",
        referenceRange: "45-84",
      },
      {
        id: "m21",
        name: "eGFR",
        value: 71.02,
        unit: "mL/min/1.73m2",
        status: "low",
        referenceRange: ">90",
      },
      {
        id: "m22",
        name: "Urea",
        value: 5.8,
        unit: "mmol/L",
        status: "optimal",
        referenceRange: "2.8-8.1",
      },
      {
        id: "m23",
        name: "HsCRP",
        value: 0.44,
        unit: "mg/L",
        status: "optimal",
        referenceRange: "<1.0",
      },
      {
        id: "m24",
        name: "Ferritin",
        value: 130,
        unit: "ug/L",
        status: "optimal",
        referenceRange: "13-150",
      },
      {
        id: "m25",
        name: "Iron",
        value: 23.14,
        unit: "umol/L",
        status: "optimal",
        referenceRange: "5.8-34.5",
      },
      {
        id: "m26",
        name: "Free T3",
        value: 4.43,
        unit: "pmol/L",
        status: "optimal",
        referenceRange: "3.1-6.8",
      },
      {
        id: "m27",
        name: "Free T4",
        value: 23.3,
        unit: "pmol/L",
        status: "high",
        referenceRange: "12-22",
      },
      {
        id: "m28",
        name: "TSH",
        value: 0.63,
        unit: "mIU/L",
        status: "optimal",
        referenceRange: "0.27-4.20",
      },
      {
        id: "m29",
        name: "White Cell Count",
        value: 4.8,
        unit: "x10^9/L",
        status: "optimal",
        referenceRange: "4.0-11.0",
      },
      {
        id: "m30",
        name: "HBA1c",
        value: 34,
        unit: "mmol/mol",
        status: "optimal",
        referenceRange: "<42",
      },
      {
        id: "m31",
        name: "Haemoglobin",
        value: 126,
        unit: "g/L",
        status: "optimal",
        referenceRange: "115-165",
      },
      {
        id: "m32",
        name: "RBC",
        value: 4.02,
        unit: "x10^12/L",
        status: "optimal",
        referenceRange: "3.8-5.8",
      },
      {
        id: "m33",
        name: "RDW",
        value: 11.9,
        unit: "%",
        status: "low",
        referenceRange: "12-15",
      },
    ],
  },
  {
    id: "p-performance-john",
    name: "ProEdge Performance",
    clientId: "3",
    price: 299,
    date: "2026-03-20",
    markers: [
      {
        id: "m-perf-1",
        name: "Testosterone",
        value: 22.4,
        unit: "nmol/L",
        status: "optimal",
        referenceRange: "9.0-32.0",
        optimalRange: "15-30 nmol/L",
      },
      {
        id: "m-perf-2",
        name: "Free Testosterone",
        value: 0.412,
        unit: "nmol/L",
        status: "optimal",
        referenceRange: "0.2-0.62",
        optimalRange: "0.30-0.55 nmol/L",
      },
      {
        id: "m-perf-3",
        name: "SHBG",
        value: 34,
        unit: "nmol/L",
        status: "optimal",
        referenceRange: "18-54",
        optimalRange: "25-45 nmol/L",
      },
      {
        id: "m-perf-4",
        name: "Luteinising Hormone",
        value: 5.6,
        unit: "IU/L",
        status: "optimal",
        referenceRange: "1.5-9.3",
      },
      {
        id: "m-perf-5",
        name: "IGF-1",
        value: 36.8,
        unit: "nmol/L",
        status: "optimal",
        referenceRange: "14.0-42.0",
        optimalRange: "mid-reference for age",
      },
      {
        id: "m-perf-6",
        name: "DHEA-S",
        value: 7.9,
        unit: "µmol/L",
        status: "optimal",
        referenceRange: "2.4-11.6",
      },
      {
        id: "m-perf-7",
        name: "Cortisol",
        value: 412,
        unit: "nmol/L",
        status: "optimal",
        referenceRange: "133-537 (morning sample)",
        optimalRange: "balanced morning curve",
      },
      {
        id: "m-perf-8",
        name: "Ferritin",
        value: 138,
        unit: "µg/L",
        status: "optimal",
        referenceRange: "30-400 (M)",
        optimalRange: "80-200 µg/L training",
      },
      {
        id: "m-perf-9",
        name: "Iron",
        value: 21.8,
        unit: "µmol/L",
        status: "optimal",
        referenceRange: "10.6-28.3",
      },
      {
        id: "m-perf-10",
        name: "Transferrin Saturation",
        value: 37,
        unit: "%",
        status: "optimal",
        referenceRange: "20-50",
        optimalRange: "30-45%",
      },
      {
        id: "m-perf-11",
        name: "25 OH Vitamin D",
        value: 112,
        unit: "nmol/L",
        status: "optimal",
        referenceRange: "50-200",
        optimalRange: "90-150 nmol/L",
      },
      {
        id: "m-perf-12",
        name: "Magnesium",
        value: 0.92,
        unit: "mmol/L",
        status: "optimal",
        referenceRange: "0.75-1.02",
      },
      {
        id: "m-perf-13",
        name: "Active B12",
        value: 118,
        unit: "pmol/L",
        status: "optimal",
        referenceRange: ">37.5",
      },
      {
        id: "m-perf-14",
        name: "Haemoglobin",
        value: 154,
        unit: "g/L",
        status: "optimal",
        referenceRange: "130-170",
        optimalRange: "140-165 g/L",
      },
      {
        id: "m-perf-15",
        name: "HBA1c",
        value: 32,
        unit: "mmol/mol",
        status: "optimal",
        referenceRange: "<42",
        optimalRange: "<37 mmol/mol",
      },
      {
        id: "m-perf-16",
        name: "Free T3",
        value: 5.1,
        unit: "pmol/L",
        status: "optimal",
        referenceRange: "3.1-6.8",
      },
      {
        id: "m-perf-17",
        name: "TSH",
        value: 1.05,
        unit: "mIU/L",
        status: "optimal",
        referenceRange: "0.27-4.20",
      },
      {
        id: "m-perf-18",
        name: "HsCRP",
        value: 0.62,
        unit: "mg/L",
        status: "optimal",
        referenceRange: "<3.0",
        optimalRange: "<1.0 mg/L",
      },
      {
        id: "m-perf-19",
        name: "Creatine Kinase (CK)",
        value: 214,
        unit: "U/L",
        status: "borderline",
        referenceRange: "40-320",
        optimalRange: "interpret with activity context",
      },
    ],
  },
  {
    id: "p4",
    name: "ProEdge",
    clientId: "6",
    price: 249,
    date: "2026-02-05",
    markers: [
      {
        id: "m34",
        name: "25 OH Vitamin D",
        value: 61.2,
        unit: "nmol/L",
        status: "borderline",
        referenceRange: "50-200",
      },
      {
        id: "m35",
        name: "Ferritin",
        value: 58.4,
        unit: "ug/L",
        status: "optimal",
        referenceRange: "13-150",
      },
      {
        id: "m36",
        name: "LDL (Calculated)",
        value: 3.1,
        unit: "mmol/L",
        status: "high",
        referenceRange: "0.0-3.0",
      },
    ],
  },
  {
    id: "p9-riley",
    name: "ProEdge",
    clientId: "9",
    price: 249,
    date: "2026-02-28",
    markers: [
      {
        id: "m-riley-1",
        name: "25 OH Vitamin D",
        value: 72,
        unit: "nmol/L",
        status: "optimal",
        referenceRange: "50-200",
        optimalRange: "75-125 nmol/L",
      },
      {
        id: "m-riley-2",
        name: "Ferritin",
        value: 95,
        unit: "µg/L",
        status: "optimal",
        referenceRange: "12-150 µg/L",
      },
    ],
  },
];

export const esnProducts: Product[] = [
  {
    id: "esn-p1",
    brand: "ESN",
    name: "Designer Whey",
    category: "protein",
    description:
      "High-quality whey concentrate/isolate blend designed for daily protein targets and recovery.",
    price: 36.9,
    subscriptionEligible: true,
    imageUrl:
      "https://www.esn.com/cdn/shop/files/ESN_DesignerWheyProtein4000g_Variety_1_2000x.png?v=1727107668",
    sourceUrl: "https://www.esn.com/products/designer-whey-protein-powder",
    currency: "GBP",
    details: ["26 g protein per serving", "Low sugar profile", "Multi-flavour range"],
    badges: ["Best Seller", "Protein Core"],
  },
  {
    id: "esn-p2",
    brand: "ESN",
    name: "Magnesium Bisglycinate Caps",
    category: "micronutrient",
    description:
      "Chelated magnesium bisglycinate for recovery, muscle function, and sleep quality support.",
    price: 11.95,
    subscriptionEligible: true,
    imageUrl:
      "https://www.esn.com/cdn/shop/files/ESN_MagnesiumBisglycinate90Capsules_1_2000x.png?v=1736781337",
    sourceUrl:
      "https://www.esn.com/products/esn-magnesium-bisglycinate-capsules",
    currency: "GBP",
    details: ["Chelated form for tolerance", "90 capsules per bottle", "Daily recovery support"],
    badges: ["Micronutrient", "Recovery"],
  },
  {
    id: "esn-p3",
    brand: "ESN",
    name: "Electrolytes Zero",
    category: "recovery",
    description:
      "Sugar-free electrolyte hydration formula to support fluid balance and training performance.",
    price: 23.15,
    subscriptionEligible: true,
    imageUrl:
      "https://www.esn.com/cdn/shop/files/ESN_ElectrolytesZero390g_Blueberry_1_2000x.png?v=1747738896",
    sourceUrl: "https://www.esn.com/products/electrolytes-zero",
    currency: "GBP",
    details: ["Sugar free", "Training hydration support", "Easy mixing formula"],
    badges: ["Hydration", "Performance"],
  },
  {
    id: "esn-p4",
    brand: "ESN",
    name: "Ultrapure Creatine Monohydrate",
    category: "performance",
    description:
      "Micronized creatine monohydrate to support power output, repeated effort, and strength progression.",
    price: 25.7,
    subscriptionEligible: true,
    imageUrl:
      "https://www.esn.com/cdn/shop/files/ESN_UltrapureCreatineMonohydrate500g_2000x.png?v=1736432738",
    sourceUrl:
      "https://www.esn.com/products/esn-ultrapure-creatine-monohydrate",
    currency: "GBP",
    details: ["3-5 g daily", "Micronized texture", "Batch-tested quality"],
    badges: ["Foundational", "Strength"],
  },
];

export const carePlans: CarePlan[] = [];
export const productOrders: ProductOrder[] = [
  {
    id: "order-seed-1",
    clientId: "3",
    partnerId: "2",
    carePlanId: "cp-seed-1",
    mode: "subscription",
    items: [
      { productId: "esn-p1", quantity: 1, unitPrice: 52.5 },
      { productId: "esn-p2", quantity: 1, unitPrice: 42.2 },
    ],
    total: 94.7,
    createdAt: "2026-02-18T10:45:00.000Z",
  },
  {
    id: "order-seed-2",
    clientId: "6",
    partnerId: "2",
    carePlanId: "cp-seed-2",
    mode: "one_time",
    items: [
      { productId: "esn-p3", quantity: 1, unitPrice: 23.15 },
      { productId: "esn-p4", quantity: 1, unitPrice: 40.7 },
    ],
    total: 63.85,
    createdAt: "2026-02-10T09:15:00.000Z",
  },
];
export const partnerCommissions: PartnerCommissionEntry[] = [
  {
    id: "comm-seed-1",
    partnerId: "2",
    clientId: "3",
    orderId: "order-seed-1",
    source: "esn",
    purchaseMode: "subscription",
    grossRevenue: 94.7,
    partnerRate: 0.05,
    partnerCommission: 4.74,
    platformCommission: 14.21,
    createdAt: "2026-02-18T10:45:00.000Z",
  },
  {
    id: "comm-seed-2",
    partnerId: "2",
    clientId: "6",
    orderId: "order-seed-2",
    source: "esn",
    purchaseMode: "one_time",
    grossRevenue: 63.85,
    partnerRate: 0.05,
    partnerCommission: 3.19,
    platformCommission: 9.58,
    createdAt: "2026-02-10T09:15:00.000Z",
  },
  {
    id: "comm-blood-riley-seller",
    partnerId: "5",
    clientId: "9",
    orderId: "blood-p9-riley",
    source: "blood_test",
    grossRevenue: 249,
    partnerRate: 0.2,
    partnerCommission: 49.8,
    platformCommission: 37.35,
    createdAt: "2026-02-28T14:00:00.000Z",
    panelId: "p9-riley",
  },
  {
    id: "comm-blood-riley-referrer",
    partnerId: "2",
    clientId: "9",
    orderId: "blood-p9-riley",
    source: "coach_referral_blood_test",
    grossRevenue: 249,
    partnerRate: 0.03,
    partnerCommission: 7.47,
    platformCommission: 0,
    createdAt: "2026-02-28T14:00:00.000Z",
    panelId: "p9-riley",
    sellingPartnerId: "5",
  },
];

export const partnerNotifications: PartnerNotification[] = [];

export const adminEmailBroadcasts: AdminEmailBroadcastLog[] = [];

export const partnerClientInvites: PartnerClientInvite[] = [
  {
    id: "invite-seed-1",
    partnerId: "2",
    clientFirstName: "Reece",
    clientLastName: "Henderson",
    clientEmail: "reece.henderson@example.com",
    clientGoal: "Performance and recovery",
    consentToEmailMarketing: true,
    gdprConsentConfirmedAt: "2026-02-22T10:05:00.000Z",
    inviteCode: "PARTNER20",
    appDownloadUrl: "https://www.imulab.co",
    qrCodeUrl:
      "https://api.qrserver.com/v1/create-qr-code/?size=420x420&data=https%3A%2F%2Fwww.imulab.co%2F%3Finvite%3DPARTNER20",
    status: "pending",
    createdAt: "2026-02-22T10:05:00.000Z",
  },
];

export const dataSharingConsents: DataSharingConsent[] = [
  {
    id: "consent-1",
    clientId: "3",
    partnerId: "2",
    scope: {
      mode: "full_panel",
      panelId: "p-performance-john",
    },
    grantedAt: "2026-02-15T09:30:00.000Z",
    updatedAt: "2026-03-20T11:00:00.000Z",
  },
  {
    id: "consent-gym-demo",
    clientId: "8",
    partnerId: "7",
    scope: { mode: "none" },
    grantedAt: "2026-02-20T12:00:00.000Z",
    updatedAt: "2026-02-20T12:00:00.000Z",
  },
  {
    id: "consent-riley-michael",
    clientId: "9",
    partnerId: "5",
    scope: {
      mode: "full_panel",
      panelId: "p9-riley",
    },
    grantedAt: "2026-02-28T10:00:00.000Z",
    updatedAt: "2026-02-28T10:00:00.000Z",
  },
];

export const auditEvents: AuditEvent[] = [
  {
    id: "audit-1",
    type: "consent_granted",
    createdAt: "2026-02-15T09:30:00.000Z",
    clientId: "3",
    partnerId: "2",
    panelId: "p-performance-john",
    actorRole: "client",
    actorId: "3",
    summary: "Client granted practitioner access for panel sharing.",
    metadata: {
      scopeMode: "full_panel",
      markerCount: 19,
      systemCount: 8,
    },
  },
];

export const partnerSubscriptionPlans: PartnerSubscriptionPlan[] = [
  {
    id: "starter",
    name: "Starter",
    monthlyPrice: 0,
    description: "Core panel workflow with IMULAB + ESN recommendation support.",
    featureBullets: [
      "Create care plans linked to panel results",
      "Recommend IMULAB marketplace products",
      "Track blood test and supplement commission",
    ],
  },
  {
    id: "coach_pro",
    name: "Coach Pro",
    monthlyPrice: 79,
    description:
      "Monthly subscription for premium coach tools, own supplier stacks, and plan sales.",
    featureBullets: [
      "Add your own supplement suppliers and products",
      "Sell online coaching programs and memberships",
      "Custom branded checkout and recurring plan templates",
      "Advanced workflow automation for retests and care plans",
    ],
  },
];

export const partnerSubscriptions: PartnerSubscription[] = [
  {
    partnerId: "2",
    planId: "starter",
    status: "active",
    startedAt: "2025-12-01T08:00:00.000Z",
    renewsAt: "2026-03-01T08:00:00.000Z",
  },
  {
    partnerId: "5",
    planId: "starter",
    status: "active",
    startedAt: "2025-06-10T09:00:00.000Z",
    renewsAt: "2026-03-10T09:00:00.000Z",
  },
];

export const coachProfiles: CoachProfile[] = [
  {
    partnerId: "2",
    displayName: "Cammy Duncan",
    roleTitle: "Performance Coach",
    companyName: "IMULAB Performance",
    businessAddress: "23 Regent Street, London, UK",
    mapSearchQuery: "23 Regent Street London",
    onlineCoursesUrl: "https://www.imulab.co",
    discountPercent: 10,
    bio: "High-performance coach focused on blood-led training, recovery, and long-term resilience. Cammy translates biomarker insights into practical weekly actions clients can stick to.",
    photoUrl:
      "https://images.unsplash.com/photo-1600180758890-6b94519a8ba6?auto=format&fit=crop&w=900&q=80",
    specialties: [
      "Performance & physique",
      "Biomarker-led nutrition",
      "Recovery and stress load management",
      "Habit-based coaching systems",
    ],
    socialLinks: {
      instagram: "https://www.instagram.com/cammyduncan",
      tiktok: "https://www.tiktok.com/@cammyduncan",
      youtube: "https://www.youtube.com/@cammyduncan",
      website: "https://www.imulab.co",
    },
  },
  {
    partnerId: "4",
    displayName: "Dr Annabel Reed",
    roleTitle: "Functional Medicine Clinician",
    companyName: "Reed Functional Clinic",
    businessAddress: "Marylebone, London, UK",
    mapSearchQuery: "Marylebone London",
    onlineCoursesUrl: "https://www.imulab.co",
    discountPercent: 5,
    bio: "Clinician focused on advanced blood-test interpretation with one-to-one consultation plans and targeted interventions.",
    photoUrl:
      "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=900&q=80",
    specialties: [
      "Hormone health",
      "Cardiometabolic risk interpretation",
      "Thyroid and fatigue diagnostics",
      "One-to-one clinical review",
    ],
    socialLinks: {
      instagram: "https://www.instagram.com/imulab",
      website: "https://www.imulab.co",
    },
  },
  {
    partnerId: "5",
    displayName: "Dr Michael Shah",
    roleTitle: "Performance Clinician",
    /** Recruited by Cammy (partner 2), demo: referrer earns % on Michael's blood tests for 1 year. */
    referredByPartnerId: "2",
    partnerJoinedAt: "2025-06-10T09:00:00.000Z",
    companyName: "Shah Performance Medicine",
    businessAddress: "Manchester, UK",
    mapSearchQuery: "Manchester UK",
    onlineCoursesUrl: "https://www.imulab.co",
    discountPercent: 5,
    bio: "Performance-focused clinician helping clients align blood biomarkers with training, recovery, and lifestyle outputs.",
    photoUrl:
      "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=900&q=80",
    specialties: [
      "Athletic performance medicine",
      "Inflammation and recovery management",
      "Blood sugar and metabolic resilience",
      "One-to-one programme design",
    ],
    socialLinks: {
      instagram: "https://www.instagram.com/imulab",
      website: "https://www.imulab.co",
    },
  },
  {
    partnerId: "7",
    partnerKind: "gym",
    displayName: "Northside Strength",
    roleTitle: "Gym partner",
    companyName: "Northside Strength Co",
    businessAddress: "Leeds, UK",
    mapSearchQuery: "Leeds UK",
    onlineCoursesUrl: "https://www.imulab.co",
    discountPercent: 10,
    bio: "Independent gym, member perks on IMULAB supplements and optional blood testing. We don’t see your labs unless you choose to share them.",
    photoUrl:
      "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=900&q=80",
    specialties: ["Strength & conditioning", "Member wellness perks", "Supplement stacks"],
    socialLinks: {
      instagram: "https://www.instagram.com/imulab",
      website: "https://www.imulab.co",
    },
  },
];

export const partnerDirectoryProfiles: PartnerDirectoryProfile[] = coachProfiles.map((profile) =>
  buildPartnerDirectoryProfile(profile, "2026-02-27T09:00:00.000Z")
);

export const wearableConnections: WearableConnection[] = [
  {
    id: "wearable-conn-1",
    clientId: "3",
    provider: "apple_health",
    status: "connected",
    connectionMode: "native_permissions",
    connectedAt: "2026-02-12T08:10:00.000Z",
    lastSyncedAt: "2026-02-26T06:45:00.000Z",
  },
];

export const wearableMetrics: WearableMetricDay[] = [
  {
    id: "wearable-day-1",
    clientId: "3",
    provider: "apple_health",
    date: "2026-02-20",
    sleepHours: 6.9,
    restingHr: 57,
    hrv: 71,
    steps: 8740,
    workoutMinutes: 58,
    oxygenSaturation: 98,
  },
  {
    id: "wearable-day-2",
    clientId: "3",
    provider: "apple_health",
    date: "2026-02-21",
    sleepHours: 7.4,
    restingHr: 56,
    hrv: 73,
    steps: 10220,
    workoutMinutes: 42,
    oxygenSaturation: 98,
  },
  {
    id: "wearable-day-3",
    clientId: "3",
    provider: "apple_health",
    date: "2026-02-22",
    sleepHours: 7.7,
    restingHr: 55,
    hrv: 75,
    steps: 11340,
    workoutMinutes: 38,
    oxygenSaturation: 99,
  },
  {
    id: "wearable-day-4",
    clientId: "3",
    provider: "apple_health",
    date: "2026-02-23",
    sleepHours: 7.2,
    restingHr: 56,
    hrv: 70,
    steps: 9650,
    workoutMinutes: 66,
    oxygenSaturation: 98,
  },
  {
    id: "wearable-day-5",
    clientId: "3",
    provider: "apple_health",
    date: "2026-02-24",
    sleepHours: 8.1,
    restingHr: 54,
    hrv: 79,
    steps: 12110,
    workoutMinutes: 34,
    oxygenSaturation: 99,
  },
  {
    id: "wearable-day-6",
    clientId: "3",
    provider: "apple_health",
    date: "2026-02-25",
    sleepHours: 7.8,
    restingHr: 55,
    hrv: 78,
    steps: 11870,
    workoutMinutes: 46,
    oxygenSaturation: 99,
  },
  {
    id: "wearable-day-7",
    clientId: "3",
    provider: "apple_health",
    date: "2026-02-26",
    sleepHours: 7.5,
    restingHr: 55,
    hrv: 76,
    steps: 10960,
    workoutMinutes: 51,
    oxygenSaturation: 98,
  },
];
