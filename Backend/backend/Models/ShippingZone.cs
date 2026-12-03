namespace backend.Models;

public class ShippingZone
{
    public int Id { get; set; }
    public string Code { get; set; } = null!;
    public string NameEn { get; set; } = null!;
    public string NameAr { get; set; } = null!;
    public decimal Cost { get; set; }
    public decimal? FreeShippingThreshold { get; set; }
    public string EstimatedDays { get; set; } = null!;
    public bool IsActive { get; set; } = true;
}
