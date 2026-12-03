using System;

namespace backend.Models;

public class Banner
{
    public int Id { get; set; }
    public string TitleEn { get; set; } = null!;
    public string TitleAr { get; set; } = null!;
    public string? SubtitleEn { get; set; }
    public string? SubtitleAr { get; set; }
    public string? ImageUrl { get; set; }
    public string? LinkUrl { get; set; }
    public string Placement { get; set; } = "HomeHero";
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime? StartsAt { get; set; }
    public DateTime? EndsAt { get; set; }
}

public class SystemSetting
{
    public string Key { get; set; } = null!;
    public string Value { get; set; } = null!;
    public string? Description { get; set; }
    public DateTime UpdatedAt { get; set; }
}
