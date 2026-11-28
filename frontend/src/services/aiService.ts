import { api } from "../lib/axios";
import type { ProductListItemDto } from "../types/product";
import type {
  AiChatMessage,
  AiChatResponse,
  AiCompareResponse,
} from "../types/ai";

export const aiService = {
  async chat(
    messages: AiChatMessage[],
    language: "ar" | "en",
    fallbackCatalog: ProductListItemDto[] = []
  ): Promise<AiChatResponse> {
    try {
      const res = await api.post<AiChatResponse>(
        "/ai/chat",
        { messages, language },
        { timeout: 60000 }
      );
      if (res.data && typeof res.data.reply === "string") {
        return res.data;
      }
    } catch {
      // Backend offline -> client-side local fallback
    }

    return buildClientFallbackChat(messages, language, fallbackCatalog);
  },

  async compare(
    productIds: number[],
    language: "ar" | "en",
    userFocus?: string,
    fallbackProducts: ProductListItemDto[] = []
  ): Promise<AiCompareResponse> {
    try {
      const res = await api.post<AiCompareResponse>(
        "/ai/compare",
        {
          productIds,
          language,
          userFocus: userFocus?.trim() || undefined,
        },
        { timeout: 60000 }
      );
      if (res.data && typeof res.data.summary === "string") {
        return res.data;
      }
    } catch {
      // Backend offline -> client-side local fallback
    }

    return buildClientFallbackCompare(fallbackProducts, language, userFocus);
  },
};

function buildClientFallbackChat(
  messages: AiChatMessage[],
  language: "ar" | "en",
  catalog: ProductListItemDto[]
): AiChatResponse {
  const isAr = language === "ar";
  const userMessages = messages.filter((m) => m.role === "user");
  const combined = userMessages.map((m) => m.text).join(" ").toLowerCase();

  if (
    userMessages.length <= 1 &&
    !combined.includes("ميزانية") &&
    !combined.includes("budget") &&
    !combined.includes("ج.م") &&
    !combined.includes("egp")
  ) {
    return {
      reply: isAr
        ? "ممتاز! علشان أصفي لك أنسب الخيارات، ما هي الميزانية التقريبية المناسبة لك؟"
        : "Got it! To narrow down the best options, what is your approximate budget?",
      quickReplies: isAr
        ? ["حتى 50,000 ج.م", "50,000 - 90,000 ج.م", "أكثر من 90,000 ج.م", "بدون حد أقصى"]
        : ["Under 50,000 EGP", "50,000 - 90,000 EGP", "Over 90,000 EGP", "No budget limit"],
      isReady: false,
      recommendations: [],
      usedFallback: true,
    };
  }

  if (userMessages.length === 2) {
    return {
      reply: isAr
        ? "رائع! هل تفضل فئة معينة من الأجهزة أم أعرض لك أفضل الخيارات المتاحة؟"
        : "Great! Do you prefer a specific device category or best overall matches?",
      quickReplies: isAr
        ? ["لابتوبات", "هواتف ذكية", "شاشات", "أفضل خيارات من كل الفئات"]
        : ["Laptops", "Smartphones", "Monitors", "Best across all categories"],
      isReady: false,
      recommendations: [],
      usedFallback: true,
    };
  }

  const recommendations = catalog
    .map((p) => {
      let score = 72;
      const text = `${p.name} ${p.categoryName} ${p.brandName}`.toLowerCase();

      if (
        (combined.includes("لابتوب") || combined.includes("laptop") || combined.includes("برمج")) &&
        text.includes("laptop")
      ) {
        score += 15;
      }
      if (
        (combined.includes("هاتف") || combined.includes("موبايل") || combined.includes("phone")) &&
        (text.includes("phone") || text.includes("iphone") || text.includes("galaxy"))
      ) {
        score += 15;
      }
      if (
        (combined.includes("شاش") || combined.includes("monitor")) &&
        (text.includes("monitor") || text.includes("oled"))
      ) {
        score += 15;
      }
      if ((combined.includes("ألعاب") || combined.includes("gaming")) && (text.includes("rog") || text.includes("oled"))) {
        score += 14;
      }
      if ((combined.includes("50,000") || combined.includes("under 50") || combined.includes("حتى 50")) && p.finalPrice <= 50000) {
        score += 12;
      }
      if ((combined.includes("90,000") || combined.includes("over 90") || combined.includes("أكثر من 90")) && p.finalPrice >= 85000) {
        score += 12;
      }

      return {
        productId: p.id,
        matchScore: Math.min(98, score),
        reason: isAr
          ? `مرشح لك من فئة ${p.categoryName} بسعر ${p.finalPrice.toLocaleString()} ج.م.`
          : `Matched from ${p.categoryName} at ${p.finalPrice.toLocaleString()} EGP.`,
        highlights: [p.brandName, p.categoryName],
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 4);

  return {
    reply: isAr
      ? "بناءً على إجاباتك، هذه أفضل الأجهزة المتاحة لك في المتجر:"
      : "Based on your answers, here are the best matching devices in our store:",
    quickReplies: isAr
      ? ["عايز خيارات أرخص", "ركّز على الألعاب", "ابدأ من جديد"]
      : ["Show cheaper options", "Focus on gaming", "Start over"],
    isReady: true,
    recommendations,
    usedFallback: true,
  };
}

function buildClientFallbackCompare(
  products: ProductListItemDto[],
  language: "ar" | "en",
  userFocus?: string
): AiCompareResponse {
  const isAr = language === "ar";
  if (products.length < 2) {
    return {
      summary: isAr ? "اختر جهازين على الأقل للمقارنة." : "Select at least two devices to compare.",
      winnerProductId: null,
      winnerReason: "",
      deviceVerdicts: [],
      keyDifferences: [],
      usedFallback: true,
    };
  }

  const sortedByPrice = [...products].sort((a, b) => b.finalPrice - a.finalPrice);
  const topSpec = sortedByPrice[0];
  const bestValue = sortedByPrice[sortedByPrice.length - 1];

  return {
    summary: isAr
      ? `يتفوق ${topSpec.name} في الفئة الأعلى أداءً، بينما يقدم ${bestValue.name} أفضل قيمة مقابل السعر.`
      : `${topSpec.name} leads in the flagship tier, while ${bestValue.name} delivers the strongest value for money.`,
    winnerProductId: topSpec.id,
    winnerReason: isAr
      ? `${topSpec.name} يقدم أعلى مواصفات في هذه المقارنة.`
      : `${topSpec.name} offers the highest overall capability in this comparison.`,
    deviceVerdicts: products.map((p) => ({
      productId: p.id,
      bestFor:
        p.id === topSpec.id
          ? isAr ? "الأداء الأقصى والمهام الثقيلة" : "Maximum Performance"
          : p.id === bestValue.id
          ? isAr ? "أفضل قيمة مقابل السعر" : "Best Value"
          : isAr ? "توازن ممتاز" : "Balanced Choice",
      score: p.id === topSpec.id ? 94 : p.id === bestValue.id ? 90 : 88,
      pros: [p.brandName, p.inStock ? (isAr ? "متوفر للشحن الفوري" : "In stock") : (isAr ? "طلب مسبق" : "Pre-order")],
      cons: [p.finalPrice > 80000 ? (isAr ? "فئة سعرية مرتفعة" : "Premium price tier") : (isAr ? "مواصفات متوسطة مقارنة بالرائد" : "Mid-tier vs flagship")],
    })),
    keyDifferences: [
      isAr
        ? `فارق السعر بين الأعلى والأقل: ${(topSpec.finalPrice - bestValue.finalPrice).toLocaleString()} ج.م`
        : `Price difference: ${(topSpec.finalPrice - bestValue.finalPrice).toLocaleString()} EGP`,
    ],
    answerToUserFocus: userFocus?.trim()
      ? isAr
        ? `بخصوص "${userFocus}": ننصح بـ ${topSpec.name} للأداء الأعلى أو ${bestValue.name} للتوفير.`
        : `Regarding "${userFocus}": consider ${topSpec.name} for peak performance or ${bestValue.name} for value.`
      : null,
    usedFallback: true,
  };
}
