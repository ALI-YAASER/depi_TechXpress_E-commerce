using System.ComponentModel.DataAnnotations;

namespace backend.DTOs.Ai;

public record AiChatMessageDto(
    [Required] string Role,
    [Required] string Text);

public class AiChatRequest
{
    [Required, MinLength(1)]
    public List<AiChatMessageDto> Messages { get; set; } = new();

    public string Language { get; set; } = "ar";
}

public record AiChatRecommendationDto(
    int ProductId,
    int MatchScore,
    string Reason,
    List<string> Highlights);

public record AiChatResponse(
    string Reply,
    List<string> QuickReplies,
    bool IsReady,
    List<AiChatRecommendationDto> Recommendations,
    bool UsedFallback = false);

public class AiCompareRequest
{
    [Required, MinLength(2), MaxLength(4)]
    public List<int> ProductIds { get; set; } = new();

    [MaxLength(500)]
    public string? UserFocus { get; set; }

    public string Language { get; set; } = "ar";
}

public record AiCompareDeviceVerdictDto(
    int ProductId,
    string BestFor,
    int Score,
    List<string> Pros,
    List<string> Cons);

public record AiCompareResponse(
    string Summary,
    int? WinnerProductId,
    string WinnerReason,
    List<AiCompareDeviceVerdictDto> DeviceVerdicts,
    List<string> KeyDifferences,
    string? AnswerToUserFocus = null,
    bool UsedFallback = false);
