using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using backend.Data;
using backend.DTOs.Ai;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public class GeminiService
{
    private readonly TechXpressDbContext _db;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _config;
    private readonly ILogger<GeminiService> _logger;

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    public GeminiService(
        TechXpressDbContext db,
        IHttpClientFactory httpClientFactory,
        IConfiguration config,
        ILogger<GeminiService> logger)
    {
        _db = db;
        _httpClientFactory = httpClientFactory;
        _config = config;
        _logger = logger;
    }

    private string? GetApiKey()
    {
        var key = _config["Gemini:ApiKey"];
        if (string.IsNullOrWhiteSpace(key))
            key = Environment.GetEnvironmentVariable("GEMINI_API_KEY");
        return string.IsNullOrWhiteSpace(key) ? null : key.Trim();
    }

    private string GetModel() =>
        string.IsNullOrWhiteSpace(_config["Gemini:Model"]) ? "gemini-3-flash-preview" : _config["Gemini:Model"]!.Trim();

    private async Task<List<CatalogItemSnapshot>> LoadCatalogAsync(CancellationToken ct, IReadOnlyCollection<int>? specificIds = null)
    {
        var q = _db.Products.AsNoTracking().Where(p => p.IsActive);
        if (specificIds is { Count: > 0 })
        {
            q = q.Where(p => specificIds.Contains(p.Id));
        }

        return await q
            .OrderByDescending(p => p.StockQuantity > 0)
            .ThenByDescending(p => p.Id)
            .Take(specificIds is { Count: > 0 } ? 10 : 80)
            .Select(p => new CatalogItemSnapshot(
                p.Id,
                p.Name,
                p.Brand.Name,
                p.Category.Name,
                p.CategoryId,
                p.DiscountPrice ?? p.Price,
                p.Price,
                p.StockQuantity > 0,
                p.Description != null && p.Description.Length > 100 ? p.Description.Substring(0, 100) : p.Description,
                p.ProductSpecifications.Select(s => $"{s.Name}: {s.Value}").ToList()
            ))
            .ToListAsync(ct);
    }

    public async Task<AiChatResponse> ChatAsync(AiChatRequest request, CancellationToken ct)
    {
        var catalog = await LoadCatalogAsync(ct);
        var validIds = catalog.Select(c => c.Id).ToHashSet();
        var isAr = !string.Equals(request.Language, "en", StringComparison.OrdinalIgnoreCase);

        var apiKey = GetApiKey();
        if (string.IsNullOrWhiteSpace(apiKey))
        {
            _logger.LogWarning("Gemini:ApiKey is not configured. Using local smart fallback for AI chat.");
            return BuildFallbackChat(request, catalog, isAr);
        }

        try
        {
            var catalogJson = JsonSerializer.Serialize(catalog, JsonOpts);
            var systemInstruction = isAr
                ? $$"""
                   أنت مستشار أجهزة ذكي في متجر TechXpress للإلكترونيات في مصر (العملة: ج.م / EGP).
                   مهمتك: مساعدة العميل في اختيار أنسب جهاز من كتالوج المتجر فقط عبر حوار تفاعلي ذكي.

                   القواعد:
                   1. اسأل العميل سؤالاً واحداً واضحاً ومحدداً في كل رسالة لتصفية الخيارات (مثل: الاستخدام الأساسي، نوع الجهاز المطلوب، الميزانية بالجنيه المصري، أو أولوية مثل البطارية/الشاشة/الأداء).
                   2. لا تسأل كل الأسئلة مرة واحدة. تكيّف مع إجابات العميل السابقة (3 إلى 4 أسئلة كحد أقصى قبل التوصية، أو رشّح فوراً إذا أعطاك العميل تفاصيل كافية).
                   3. قدم دائماً 3 إلى 4 خيارات سريعة (quickReplies) قصيرة ومفيدة تناسب سؤالك الحالي.
                   4. عندما تتوفر لديك معلومات كافية (أو يطلب العميل النتائج)، اجعل isReady = true وأرجع أفضل 2 إلى 5 أجهزة مطابقة حصراً من الكتالوج التالي (باستخدام productId الصحيح فقط).
                   5. إذا طلب العميل تعديل الفلتر بعد التوصية (مثل ميزانية أقل أو فئة أخرى)، أعد التصفية وحدّث recommendations.
                   6. أجب دائماً بصيغة JSON مطابقة تماماً لهذا الهيكل بدون أي نص خارجه:
                   {
                     "reply": "رسالتك للعميل بالعربية",
                     "quickReplies": ["خيار 1", "خيار 2", "خيار 3"],
                     "isReady": false,
                     "recommendations": [
                       {
                         "productId": 1,
                         "matchScore": 95,
                         "reason": "سبب اختيار الجهاز بناءً على احتياج العميل",
                         "highlights": ["ميزة 1", "ميزة 2"]
                       }
                     ]
                   }

                   كتالوج المتجر المتاح:
                   {{catalogJson}}
                   """
                : $$"""
                   You are TechXpress AI Device Advisor, an expert electronics shopping assistant in Egypt (currency: EGP).
                   Your job: guide the customer through a short interactive conversation to narrow down and recommend the best matching devices strictly from the store catalog.

                   Rules:
                   1. Ask ONE clear, focused follow-up question per turn (e.g., primary use case, device category, budget in EGP, or top priority like portability/GPU/battery).
                   2. Adapt to previous answers (usually 3-4 questions total, or recommend immediately if the user already gave enough details).
                   3. Always provide 3-4 concise clickable `quickReplies` matching your current question.
                   4. Once you have enough context (or if the user asks for recommendations now), set `isReady` to `true` and return 2 to 5 best-matching products strictly from the catalog below using their exact `productId`.
                   5. If the user refines their request after seeing results (e.g. cheaper option, different category), re-filter and return updated `recommendations`.
                   6. Return ONLY valid JSON matching this exact schema:
                   {
                     "reply": "Your conversational message to the customer",
                     "quickReplies": ["Option 1", "Option 2", "Option 3"],
                     "isReady": false,
                     "recommendations": [
                       {
                         "productId": 1,
                         "matchScore": 95,
                         "reason": "Why this device fits their exact needs",
                         "highlights": ["Highlight 1", "Highlight 2"]
                       }
                     ]
                   }

                   Available Store Catalog:
                   {{catalogJson}}
                   """;

            var contents = request.Messages.Select(m => new
            {
                role = string.Equals(m.Role, "model", StringComparison.OrdinalIgnoreCase) ? "model" : "user",
                parts = new[] { new { text = m.Text } }
            }).ToList();

            var rawJson = await CallGeminiAsync(apiKey, systemInstruction, contents, ct);
            var parsed = JsonSerializer.Deserialize<AiChatResponse>(StripCodeFences(rawJson), JsonOpts);

            if (parsed is null || string.IsNullOrWhiteSpace(parsed.Reply))
                return BuildFallbackChat(request, catalog, isAr);

            var cleanRecs = (parsed.Recommendations ?? new())
                .Where(r => validIds.Contains(r.ProductId))
                .GroupBy(r => r.ProductId)
                .Select(g => g.First() with
                {
                    MatchScore = Math.Clamp(g.First().MatchScore, 50, 99),
                    Highlights = g.First().Highlights ?? new()
                })
                .Take(6)
                .ToList();

            return parsed with
            {
                QuickReplies = parsed.QuickReplies ?? new(),
                Recommendations = cleanRecs,
                UsedFallback = false
            };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Gemini chat request failed; falling back to local recommendation engine.");
            return BuildFallbackChat(request, catalog, isAr);
        }
    }

    public async Task<AiCompareResponse> CompareAsync(AiCompareRequest request, CancellationToken ct)
    {
        var distinctIds = request.ProductIds.Distinct().Take(4).ToList();
        var selected = await LoadCatalogAsync(ct, distinctIds);

        if (selected.Count < 2)
        {
            throw new ArgumentException("At least two valid active products are required for comparison.");
        }

        var isAr = !string.Equals(request.Language, "en", StringComparison.OrdinalIgnoreCase);
        var apiKey = GetApiKey();

        if (string.IsNullOrWhiteSpace(apiKey))
        {
            _logger.LogWarning("Gemini:ApiKey is not configured. Using local fallback for AI compare.");
            return BuildFallbackCompare(selected, request.UserFocus, isAr);
        }

        try
        {
            var devicesJson = JsonSerializer.Serialize(selected, JsonOpts);
            var focusLine = string.IsNullOrWhiteSpace(request.UserFocus)
                ? (isAr ? "لا يوجد تركيز مخصص من العميل؛ قدّم مقارنة شاملة ومتوازنة." : "No specific user focus; provide a balanced overall comparison.")
                : request.UserFocus.Trim();

            var systemInstruction = isAr
                ? $$"""
                   أنت خبير مقارنة أجهزة إلكترونية في متجر TechXpress.
                   قارن بين الأجهزة المحددة بدقة وموضوعية بناءً على مواصفاتها وأسعارها بالجنيه المصري (EGP).

                   متطلبات الرد:
                   1. حدد الفائز الأنسب (winnerProductId) أو اجعله null إذا كان الاختيار يعتمد على التفضيل الشخصي، مع ذكر السبب.
                   2. اكتب تقييماً لكل جهاز (bestFor, score من 60 إلى 99, pros, cons).
                   3. اذكر أهم الفروقات العملية (keyDifferences).
                   4. إذا كتب العميل سؤالاً أو أولوية مخصصة، أجب عنها مباشرة في answerToUserFocus.
                   5. أرجع JSON فقط مطابق تماماً لهذا الهيكل:
                   {
                     "summary": "ملخص تنفيذي للمقارنة بالعربية",
                     "winnerProductId": 1,
                     "winnerReason": "سبب ترشيح الجهاز الفائز",
                     "deviceVerdicts": [
                       {
                         "productId": 1,
                         "bestFor": "الأنسب لـ ...",
                         "score": 94,
                         "pros": ["ميزة 1", "ميزة 2"],
                         "cons": ["عيب أو ملاحظة 1"]
                       }
                     ],
                     "keyDifferences": ["فرق 1", "فرق 2", "فرق 3"],
                     "answerToUserFocus": "إجابة مباشرة على سؤال العميل أو null"
                   }

                   تركيز/سؤال العميل: {{focusLine}}
                   الأجهزة للمقارنة:
                   {{devicesJson}}
                   """
                : $$"""
                   You are TechXpress AI Hardware Comparison Expert.
                   Compare the selected devices accurately and objectively based on their specs and prices in EGP.

                   Requirements:
                   1. Pick the overall `winnerProductId` (or null if it depends on preference) with a clear `winnerReason`.
                   2. Provide per-device verdicts (`bestFor`, `score` 60-99, `pros`, `cons`) for every compared `productId`.
                   3. Highlight practical `keyDifferences`.
                   4. If the customer provided a focus/question, answer it directly in `answerToUserFocus`.
                   5. Return ONLY valid JSON matching this exact schema:
                   {
                     "summary": "Concise executive comparison summary",
                     "winnerProductId": 1,
                     "winnerReason": "Why this device wins overall",
                     "deviceVerdicts": [
                       {
                         "productId": 1,
                         "bestFor": "Best for ...",
                         "score": 94,
                         "pros": ["Pro 1", "Pro 2"],
                         "cons": ["Con 1"]
                       }
                     ],
                     "keyDifferences": ["Difference 1", "Difference 2", "Difference 3"],
                     "answerToUserFocus": "Direct answer to user question or null"
                   }

                   Customer focus/question: {{focusLine}}
                   Devices to compare:
                   {{devicesJson}}
                   """;

            var contents = new[]
            {
                new
                {
                    role = "user",
                    parts = new[] { new { text = isAr ? "قارن بين هذه الأجهزة وأعطني التوصية." : "Compare these devices and give me your verdict." } }
                }
            };

            var rawJson = await CallGeminiAsync(apiKey, systemInstruction, contents, ct);
            var parsed = JsonSerializer.Deserialize<AiCompareResponse>(StripCodeFences(rawJson), JsonOpts);

            if (parsed is null || string.IsNullOrWhiteSpace(parsed.Summary))
                return BuildFallbackCompare(selected, request.UserFocus, isAr);

            var validIds = selected.Select(s => s.Id).ToHashSet();
            var verdicts = (parsed.DeviceVerdicts ?? new())
                .Where(v => validIds.Contains(v.ProductId))
                .ToList();

            int? winnerId = parsed.WinnerProductId is int w && validIds.Contains(w) ? w : null;

            return parsed with
            {
                WinnerProductId = winnerId,
                DeviceVerdicts = verdicts,
                KeyDifferences = parsed.KeyDifferences ?? new(),
                UsedFallback = false
            };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Gemini compare request failed; falling back to local comparison engine.");
            return BuildFallbackCompare(selected, request.UserFocus, isAr);
        }
    }

    private async Task<string> CallGeminiAsync(string apiKey, string systemInstruction, object contents, CancellationToken ct)
    {
        var model = GetModel();
        var endpoint = $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(model)}:generateContent?key={Uri.EscapeDataString(apiKey)}";

        var payload = new
        {
            system_instruction = new
            {
                parts = new[] { new { text = systemInstruction } }
            },
            contents,
            generationConfig = new
            {
                temperature = 0.4,
                responseMimeType = "application/json"
            }
        };

        var client = _httpClientFactory.CreateClient("GeminiClient");

        using var content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
        using var response = await client.PostAsync(endpoint, content, ct);
        var body = await response.Content.ReadAsStringAsync(ct);

        if (!response.IsSuccessStatusCode)
        {
            throw new HttpRequestException($"Gemini API returned {(int)response.StatusCode}: {body}");
        }

        using var doc = JsonDocument.Parse(body);
        var text = doc.RootElement
            .GetProperty("candidates")[0]
            .GetProperty("content")
            .GetProperty("parts")[0]
            .GetProperty("text")
            .GetString();

        return text ?? throw new InvalidOperationException("Gemini returned an empty response.");
    }

    private static string StripCodeFences(string raw)
    {
        var trimmed = raw.Trim();
        if (trimmed.StartsWith("```"))
        {
            var firstNewLine = trimmed.IndexOf('\n');
            if (firstNewLine > -1) trimmed = trimmed[(firstNewLine + 1)..];
            if (trimmed.EndsWith("```")) trimmed = trimmed[..^3];
        }
        return trimmed.Trim();
    }

    private static AiChatResponse BuildFallbackChat(AiChatRequest request, List<CatalogItemSnapshot> catalog, bool isAr)
    {
        var userTurns = request.Messages.Count(m => string.Equals(m.Role, "user", StringComparison.OrdinalIgnoreCase));
        var combined = string.Join(" ", request.Messages.Where(m => m.Role == "user").Select(m => m.Text)).ToLowerInvariant();

        if (userTurns <= 1 && !combined.Contains("ميزانية") && !combined.Contains("budget") && !combined.Contains("ج.م") && !combined.Contains("egp"))
        {
            return new AiChatResponse(
                isAr
                    ? "ممتاز! علشان أقدر أرشح لك أنسب جهاز من المتجر، ما هي الميزانية التقريبية المناسبة لك؟"
                    : "Got it! To narrow down the best options from our catalog, what is your approximate budget?",
                isAr
                    ? new List<string> { "حتى 50,000 ج.م", "50,000 - 90,000 ج.م", "أكثر من 90,000 ج.م", "بدون حد أقصى" }
                    : new List<string> { "Under 50,000 EGP", "50,000 - 90,000 EGP", "Over 90,000 EGP", "No budget limit" },
                false,
                new(),
                true);
        }

        if (userTurns == 2)
        {
            return new AiChatResponse(
                isAr
                    ? "رائع! هل تفضل فئة معينة من الأجهزة أم أعرض لك أفضل الخيارات المتاحة؟"
                    : "Great! Do you have a specific device category in mind, or should I show the best overall matches?",
                isAr
                    ? new List<string> { "لابتوبات", "هواتف ذكية", "شاشات", "أفضل خيارات من كل الفئات" }
                    : new List<string> { "Laptops", "Smartphones", "Monitors", "Best across all categories" },
                false,
                new(),
                true);
        }

        var scored = catalog.Select(p =>
        {
            var score = 72;
            var text = $"{p.Name} {p.Category} {p.Brand} {p.Description} {string.Join(" ", p.Specs)}".ToLowerInvariant();

            if ((combined.Contains("لابتوب") || combined.Contains("laptop") || combined.Contains("برمج") || combined.Contains("code")) && text.Contains("laptop"))
                score += 15;
            if ((combined.Contains("هاتف") || combined.Contains("موبايل") || combined.Contains("phone") || combined.Contains("iphone") || combined.Contains("galaxy")) && (text.Contains("phone") || text.Contains("iphone") || text.Contains("galaxy")))
                score += 15;
            if ((combined.Contains("شاش") || combined.Contains("monitor") || combined.Contains("display")) && (text.Contains("monitor") || text.Contains("oled")))
                score += 15;
            if ((combined.Contains("ألعاب") || combined.Contains("gaming") || combined.Contains("rtx")) && (text.Contains("rtx") || text.Contains("rog") || text.Contains("240hz")))
                score += 15;
            if ((combined.Contains("تحت 50") || combined.Contains("under 50") || combined.Contains("حتى 50")) && p.FinalPrice <= 50000)
                score += 12;
            if ((combined.Contains("50,000 - 90") || combined.Contains("50k-90k")) && p.FinalPrice >= 45000 && p.FinalPrice <= 95000)
                score += 12;
            if ((combined.Contains("أكثر من 90") || combined.Contains("over 90") || combined.Contains("90,000+")) && p.FinalPrice >= 85000)
                score += 12;
            if (p.InStock) score += 3;

            return new AiChatRecommendationDto(
                p.Id,
                Math.Clamp(score, 65, 98),
                isAr ? $"يتوافق مع اختياراتك ضمن فئة {p.Category} بسعر {p.FinalPrice:N0} ج.م." : $"Matches your criteria in {p.Category} at {p.FinalPrice:N0} EGP.",
                p.Specs.Take(2).DefaultIfEmpty(p.Brand).ToList()
            );
        })
        .OrderByDescending(r => r.MatchScore)
        .Take(4)
        .ToList();

        return new AiChatResponse(
            isAr
                ? "بناءً على إجاباتك، هذه أفضل الأجهزة المرشحة لك من متجر TechXpress:"
                : "Based on your answers, here are the top matching devices from TechXpress:",
            isAr
                ? new List<string> { "عايز خيارات أرخص", "ركّز على الألعاب", "ابدأ من جديد" }
                : new List<string> { "Show cheaper options", "Focus on gaming", "Start over" },
            true,
            scored,
            true);
    }

    private static AiCompareResponse BuildFallbackCompare(List<CatalogItemSnapshot> selected, string? userFocus, bool isAr)
    {
        var bestValue = selected.OrderBy(s => s.FinalPrice).First();
        var topSpec = selected.OrderByDescending(s => s.FinalPrice).First();

        var verdicts = selected.Select(s => new AiCompareDeviceVerdictDto(
            s.Id,
            s.Id == topSpec.Id
                ? (isAr ? "أقوى أداء ومواصفات رائدة" : "Maximum Performance & Flagship Specs")
                : s.Id == bestValue.Id
                    ? (isAr ? "أفضل قيمة مقابل السعر" : "Best Value for Money")
                    : (isAr ? "توازن ممتاز بين الأداء والسعر" : "Balanced Performance & Price"),
            s.Id == topSpec.Id ? 94 : s.Id == bestValue.Id ? 90 : 88,
            s.Specs.Take(2).DefaultIfEmpty(isAr ? "جودة تصنيع عالية" : "Premium build quality").ToList(),
            new List<string>
            {
                s.FinalPrice > 80000
                    ? (isAr ? "سعر مرتفع نسبياً" : "Higher price tier")
                    : (isAr ? "مواصفات متوسطة مقارنة بالفئة الرائدة" : "Mid-tier compared to ultra-flagships")
            }
        )).ToList();

        return new AiCompareResponse(
            isAr
                ? $"مقارنة بين {selected.Count} أجهزة: يتفوق {topSpec.Name} في الأداء الأقصى، بينما يقدم {bestValue.Name} أفضل قيمة سعرية."
                : $"Comparing {selected.Count} devices: {topSpec.Name} leads in raw flagship performance, while {bestValue.Name} offers the strongest value.",
            topSpec.Id,
            isAr
                ? $"{topSpec.Name} يقدم أعلى إمكانيات في هذه المجموعة."
                : $"{topSpec.Name} delivers the highest capability tier in this lineup.",
            verdicts,
            new List<string>
            {
                isAr ? $"فارق السعر بين الأعلى والأقل: {(topSpec.FinalPrice - bestValue.FinalPrice):N0} ج.م" : $"Price spread: {(topSpec.FinalPrice - bestValue.FinalPrice):N0} EGP",
                isAr ? $"الفئات المشمولة: {string.Join(" / ", selected.Select(s => s.Category).Distinct())}" : $"Categories: {string.Join(" / ", selected.Select(s => s.Category).Distinct())}"
            },
            string.IsNullOrWhiteSpace(userFocus)
                ? null
                : (isAr ? $"بخصوص \"{userFocus}\": يُنصح بالتركيز على {topSpec.Name} للأداء الأعلى أو {bestValue.Name} للميزانية الأوفر." : $"Regarding \"{userFocus}\": consider {topSpec.Name} for maximum performance or {bestValue.Name} for budget efficiency."),
            true);
    }

    private sealed record CatalogItemSnapshot(
        int Id,
        string Name,
        string Brand,
        string Category,
        int CategoryId,
        decimal FinalPrice,
        decimal OriginalPrice,
        bool InStock,
        string? Description,
        List<string> Specs);
}
