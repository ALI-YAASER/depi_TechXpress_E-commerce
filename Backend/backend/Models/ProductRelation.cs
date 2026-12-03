namespace backend.Models;

public class ProductRelation
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public int RelatedProductId { get; set; }
    public string RelationType { get; set; } = "Accessory";

    public virtual Product Product { get; set; } = null!;
    public virtual Product RelatedProduct { get; set; } = null!;
}
