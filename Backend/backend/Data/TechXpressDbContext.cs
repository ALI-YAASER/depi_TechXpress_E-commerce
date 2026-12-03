using System;
using System.Collections.Generic;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using backend.Models;

namespace backend.Data;

public partial class TechXpressDbContext : IdentityDbContext<ApplicationUser>
{
    public TechXpressDbContext(DbContextOptions<TechXpressDbContext> options)
        : base(options)
    {
    }

    public virtual DbSet<Address> Addresses { get; set; }
    public virtual DbSet<AuditLog> AuditLogs { get; set; }
    public virtual DbSet<Banner> Banners { get; set; }
    public virtual DbSet<Brand> Brands { get; set; }
    public virtual DbSet<Cart> Carts { get; set; }
    public virtual DbSet<CartItem> CartItems { get; set; }
    public virtual DbSet<Category> Categories { get; set; }
    public virtual DbSet<Coupon> Coupons { get; set; }
    public virtual DbSet<CouponUsage> CouponUsages { get; set; }
    public virtual DbSet<InventoryMovement> InventoryMovements { get; set; }
    public virtual DbSet<Notification> Notifications { get; set; }
    public virtual DbSet<Order> Orders { get; set; }
    public virtual DbSet<OrderItem> OrderItems { get; set; }
    public virtual DbSet<OrderStatusHistory> OrderStatusHistories { get; set; }
    public virtual DbSet<Payment> Payments { get; set; }
    public virtual DbSet<ProcessedWebhookEvent> ProcessedWebhookEvents { get; set; }
    public virtual DbSet<Product> Products { get; set; }
    public virtual DbSet<ProductImage> ProductImages { get; set; }
    public virtual DbSet<ProductRelation> ProductRelations { get; set; }
    public virtual DbSet<ProductReview> ProductReviews { get; set; }
    public virtual DbSet<ProductSpecification> ProductSpecifications { get; set; }
    public virtual DbSet<ProductVariant> ProductVariants { get; set; }
    public virtual DbSet<RefreshToken> RefreshTokens { get; set; }
    public virtual DbSet<Refund> Refunds { get; set; }
    public virtual DbSet<ReturnItem> ReturnItems { get; set; }
    public virtual DbSet<ReturnRequest> ReturnRequests { get; set; }
    public virtual DbSet<Shipment> Shipments { get; set; }
    public virtual DbSet<ShipmentEvent> ShipmentEvents { get; set; }
    public virtual DbSet<ShippingZone> ShippingZones { get; set; }
    public virtual DbSet<SupportMessage> SupportMessages { get; set; }
    public virtual DbSet<SupportTicket> SupportTickets { get; set; }
    public virtual DbSet<SystemSetting> SystemSettings { get; set; }
    public virtual DbSet<WishlistItem> WishlistItems { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<ApplicationUser>(entity =>
        {
            entity.Property(e => e.FullName).HasMaxLength(200);
            entity.Property(e => e.IsActive).HasDefaultValue(true);
            entity.Property(e => e.SuspendedReason).HasMaxLength(500);
        });

        modelBuilder.Entity<Address>(entity =>
        {
            entity.HasIndex(e => e.UserId, "IX_Addresses_UserId");

            entity.Property(e => e.AdditionalDetails).HasMaxLength(500);
            entity.Property(e => e.BuildingNumber).HasMaxLength(50);
            entity.Property(e => e.City).HasMaxLength(100);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");
            entity.Property(e => e.PhoneNumber).HasMaxLength(30);
            entity.Property(e => e.RecipientName).HasMaxLength(200);
            entity.Property(e => e.Street).HasMaxLength(250);

            entity.HasOne(d => d.User).WithMany()
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_Addresses_AspNetUsers");
        });

        modelBuilder.Entity<AuditLog>(entity =>
        {
            entity.HasIndex(e => e.CreatedAt, "IX_AuditLogs_CreatedAt").IsDescending();
            entity.HasIndex(e => e.ActorUserId, "IX_AuditLogs_ActorUserId");
            entity.HasIndex(e => new { e.EntityType, e.EntityId }, "IX_AuditLogs_Entity");

            entity.Property(e => e.ActorEmail).HasMaxLength(256);
            entity.Property(e => e.ActorRole).HasMaxLength(100);
            entity.Property(e => e.ActorUserId).HasMaxLength(450);
            entity.Property(e => e.Action).HasMaxLength(100);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");
            entity.Property(e => e.EntityId).HasMaxLength(100);
            entity.Property(e => e.EntityType).HasMaxLength(100);
            entity.Property(e => e.IpAddress).HasMaxLength(64);
            entity.Property(e => e.Reason).HasMaxLength(1000);
        });

        modelBuilder.Entity<Banner>(entity =>
        {
            entity.Property(e => e.TitleEn).HasMaxLength(200);
            entity.Property(e => e.TitleAr).HasMaxLength(200);
            entity.Property(e => e.SubtitleEn).HasMaxLength(500);
            entity.Property(e => e.SubtitleAr).HasMaxLength(500);
            entity.Property(e => e.ImageUrl).HasMaxLength(1000);
            entity.Property(e => e.LinkUrl).HasMaxLength(500);
            entity.Property(e => e.Placement).HasMaxLength(50);
            entity.Property(e => e.IsActive).HasDefaultValue(true);
        });

        modelBuilder.Entity<Brand>(entity =>
        {
            entity.HasIndex(e => e.Name, "UQ_Brands_Name").IsUnique();

            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");
            entity.Property(e => e.IsActive).HasDefaultValue(true);
            entity.Property(e => e.LogoUrl).HasMaxLength(1000);
            entity.Property(e => e.Name).HasMaxLength(150);
        });

        modelBuilder.Entity<Cart>(entity =>
        {
            entity.HasIndex(e => e.UserId, "IX_Carts_UserId");
            entity.HasIndex(e => e.UserId, "UX_Carts_UserId")
                .IsUnique()
                .HasFilter("([UserId] IS NOT NULL)");

            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");

            entity.HasOne(d => d.User).WithMany()
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_Carts_AspNetUsers");
        });

        modelBuilder.Entity<CartItem>(entity =>
        {
            entity.HasIndex(e => new { e.CartId, e.ProductId, e.ProductVariantId }, "UQ_CartItems_Cart_Product_Variant")
                .IsUnique()
                .HasFilter("([ProductVariantId] IS NOT NULL)");

            entity.HasIndex(e => new { e.CartId, e.ProductId }, "UQ_CartItems_Cart_Product_NoVariant")
                .IsUnique()
                .HasFilter("([ProductVariantId] IS NULL)");

            entity.Property(e => e.Quantity).HasDefaultValue(1);

            entity.HasOne(d => d.Cart).WithMany(p => p.CartItems)
                .HasForeignKey(d => d.CartId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_CartItems_Carts");

            entity.HasOne(d => d.Product).WithMany(p => p.CartItems)
                .HasForeignKey(d => d.ProductId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_CartItems_Products");

            entity.HasOne(d => d.ProductVariant).WithMany()
                .HasForeignKey(d => d.ProductVariantId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_CartItems_ProductVariants");
        });

        modelBuilder.Entity<Category>(entity =>
        {
            entity.HasIndex(e => e.Slug, "UQ_Categories_Slug").IsUnique();

            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");
            entity.Property(e => e.IsActive).HasDefaultValue(true);
            entity.Property(e => e.Name).HasMaxLength(150);
            entity.Property(e => e.Slug).HasMaxLength(180);

            entity.HasOne(d => d.ParentCategory).WithMany(p => p.InverseParentCategory)
                .HasForeignKey(d => d.ParentCategoryId)
                .HasConstraintName("FK_Categories_Parent");
        });

        modelBuilder.Entity<Coupon>(entity =>
        {
            entity.HasIndex(e => e.Code, "UQ_Coupons_Code").IsUnique();
            entity.Property(e => e.Code).HasMaxLength(50);
            entity.Property(e => e.Description).HasMaxLength(300);
            entity.Property(e => e.DiscountType).HasMaxLength(30);
            entity.Property(e => e.Value).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.MinOrderAmount).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.MaxDiscountAmount).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.IsActive).HasDefaultValue(true);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");
        });

        modelBuilder.Entity<CouponUsage>(entity =>
        {
            entity.HasIndex(e => new { e.CouponId, e.UserId }, "IX_CouponUsages_Coupon_User");
            entity.Property(e => e.UserId).HasMaxLength(450);
            entity.Property(e => e.DiscountApplied).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.UsedAt).HasDefaultValueSql("(sysutcdatetime())");

            entity.HasOne(d => d.Coupon).WithMany(c => c.Usages)
                .HasForeignKey(d => d.CouponId)
                .OnDelete(DeleteBehavior.Restrict)
                .HasConstraintName("FK_CouponUsages_Coupons");

            entity.HasOne(d => d.Order).WithMany()
                .HasForeignKey(d => d.OrderId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_CouponUsages_Orders");
        });

        modelBuilder.Entity<InventoryMovement>(entity =>
        {
            entity.HasIndex(e => new { e.ProductId, e.CreatedAt }, "IX_InventoryMovements_Product_CreatedAt").IsDescending(false, true);
            entity.Property(e => e.MovementType).HasMaxLength(40);
            entity.Property(e => e.ReferenceType).HasMaxLength(50);
            entity.Property(e => e.ReferenceId).HasMaxLength(100);
            entity.Property(e => e.Reason).HasMaxLength(500);
            entity.Property(e => e.ActorUserId).HasMaxLength(450);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");

            entity.HasOne(d => d.Product).WithMany()
                .HasForeignKey(d => d.ProductId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_InventoryMovements_Products");

            entity.HasOne(d => d.ProductVariant).WithMany()
                .HasForeignKey(d => d.ProductVariantId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_InventoryMovements_ProductVariants");
        });

        modelBuilder.Entity<Notification>(entity =>
        {
            entity.HasIndex(e => new { e.UserId, e.IsRead, e.CreatedAt }, "IX_Notifications_User_Read_CreatedAt").IsDescending(false, false, true);
            entity.Property(e => e.UserId).HasMaxLength(450);
            entity.Property(e => e.Type).HasMaxLength(50);
            entity.Property(e => e.Title).HasMaxLength(200);
            entity.Property(e => e.Message).HasMaxLength(1000);
            entity.Property(e => e.Link).HasMaxLength(500);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");

            entity.HasOne(d => d.User).WithMany()
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_Notifications_AspNetUsers");
        });

        modelBuilder.Entity<Order>(entity =>
        {
            entity.HasIndex(e => e.PaymentStatus, "IX_Orders_PaymentStatus");
            entity.HasIndex(e => e.Status, "IX_Orders_Status");
            entity.HasIndex(e => new { e.UserId, e.CreatedAt }, "IX_Orders_UserId_CreatedAt").IsDescending(false, true);
            entity.HasIndex(e => e.OrderNumber, "UQ_Orders_OrderNumber").IsUnique();
            entity.HasIndex(e => e.IdempotencyKey, "UX_Orders_IdempotencyKey")
                .IsUnique()
                .HasFilter("([IdempotencyKey] IS NOT NULL)");

            entity.Property(e => e.AssignedStaffUserId).HasMaxLength(450);
            entity.Property(e => e.CancellationReason).HasMaxLength(1000);
            entity.Property(e => e.CouponCode).HasMaxLength(50);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");
            entity.Property(e => e.DiscountAmount).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.GuestAccessTokenHash).HasMaxLength(128);
            entity.Property(e => e.GuestEmail).HasMaxLength(256);
            entity.Property(e => e.IdempotencyKey).HasMaxLength(100);
            entity.Property(e => e.InternalNotes).HasMaxLength(2000);
            entity.Property(e => e.OrderNumber).HasMaxLength(50);
            entity.Property(e => e.PaymentStatus).HasMaxLength(30).HasDefaultValue("Pending");
            entity.Property(e => e.RowVersion).IsRowVersion();
            entity.Property(e => e.ShippingBuilding).HasMaxLength(50);
            entity.Property(e => e.ShippingCity).HasMaxLength(100);
            entity.Property(e => e.ShippingCost).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.ShippingGovernorate).HasMaxLength(100);
            entity.Property(e => e.ShippingNotes).HasMaxLength(500);
            entity.Property(e => e.ShippingPhone).HasMaxLength(30);
            entity.Property(e => e.ShippingRecipientName).HasMaxLength(200);
            entity.Property(e => e.ShippingStreet).HasMaxLength(250);
            entity.Property(e => e.Status).HasMaxLength(30).HasDefaultValue("Pending");
            entity.Property(e => e.Subtotal).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.TaxAmount).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.TotalAmount).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.UserId).HasMaxLength(450);

            entity.HasOne(d => d.Address).WithMany(p => p.Orders)
                .HasForeignKey(d => d.AddressId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("FK_Orders_Addresses");

            entity.HasOne(d => d.User).WithMany()
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.Restrict)
                .HasConstraintName("FK_Orders_AspNetUsers");
        });

        modelBuilder.Entity<OrderItem>(entity =>
        {
            entity.HasIndex(e => e.OrderId, "IX_OrderItems_OrderId");
            entity.HasIndex(e => e.ProductId, "IX_OrderItems_ProductId");

            entity.Property(e => e.BrandSnapshot).HasMaxLength(150);
            entity.Property(e => e.ImageUrlSnapshot).HasMaxLength(1000);
            entity.Property(e => e.LineTotal).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.OriginalUnitPrice).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.ProductNameSnapshot).HasMaxLength(250);
            entity.Property(e => e.Skusnapshot).HasMaxLength(100).HasColumnName("SKUSnapshot");
            entity.Property(e => e.UnitPrice).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.VariantSnapshot).HasMaxLength(150);

            entity.HasOne(d => d.Order).WithMany(p => p.OrderItems)
                .HasForeignKey(d => d.OrderId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_OrderItems_Orders");

            entity.HasOne(d => d.Product).WithMany(p => p.OrderItems)
                .HasForeignKey(d => d.ProductId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("FK_OrderItems_Products");
        });

        modelBuilder.Entity<OrderStatusHistory>(entity =>
        {
            entity.ToTable("OrderStatusHistory");
            entity.HasIndex(e => new { e.OrderId, e.ChangedAt }, "IX_OrderStatusHistory_OrderId_ChangedAt").IsDescending(false, true);

            entity.Property(e => e.ActorNameSnapshot).HasMaxLength(200);
            entity.Property(e => e.ActorRole).HasMaxLength(100);
            entity.Property(e => e.ChangedAt).HasDefaultValueSql("(sysutcdatetime())");
            entity.Property(e => e.ChangedByUserId).HasMaxLength(450);
            entity.Property(e => e.NewStatus).HasMaxLength(30);
            entity.Property(e => e.Note).HasMaxLength(1000);
            entity.Property(e => e.OldStatus).HasMaxLength(30);

            entity.HasOne(d => d.Order).WithMany(p => p.OrderStatusHistories)
                .HasForeignKey(d => d.OrderId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_OrderStatusHistory_Orders");
        });

        modelBuilder.Entity<Payment>(entity =>
        {
            entity.HasIndex(e => e.OrderId, "IX_Payments_OrderId");
            entity.HasIndex(e => new { e.Provider, e.ProviderPaymentId }, "UX_Payments_ProviderPaymentId")
                .IsUnique()
                .HasFilter("([ProviderPaymentId] IS NOT NULL)");

            entity.Property(e => e.Amount).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");
            entity.Property(e => e.Currency).HasMaxLength(3).IsUnicode(false).HasDefaultValue("EGP").IsFixedLength();
            entity.Property(e => e.ExternalReference).HasMaxLength(200);
            entity.Property(e => e.FailureReason).HasMaxLength(500);
            entity.Property(e => e.ProofNote).HasMaxLength(1000);
            entity.Property(e => e.Provider).HasMaxLength(30);
            entity.Property(e => e.ProviderPaymentId).HasMaxLength(250);
            entity.Property(e => e.Status).HasMaxLength(30).HasDefaultValue("Pending");
            entity.Property(e => e.VerifiedByUserId).HasMaxLength(450);

            entity.HasOne(d => d.Order).WithMany(p => p.Payments)
                .HasForeignKey(d => d.OrderId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Payments_Orders");
        });

        modelBuilder.Entity<ProcessedWebhookEvent>(entity =>
        {
            entity.HasKey(e => e.EventId);
            entity.Property(e => e.EventId).HasMaxLength(200);
            entity.Property(e => e.Provider).HasMaxLength(30);
            entity.Property(e => e.EventType).HasMaxLength(100);
            entity.Property(e => e.ProcessedAt).HasDefaultValueSql("(sysutcdatetime())");
        });

        modelBuilder.Entity<Product>(entity =>
        {
            entity.HasIndex(e => e.BrandId, "IX_Products_BrandId");
            entity.HasIndex(e => e.CategoryId, "IX_Products_CategoryId");
            entity.HasIndex(e => e.IsActive, "IX_Products_IsActive");
            entity.HasIndex(e => e.Price, "IX_Products_Price");
            entity.HasIndex(e => e.Sku, "UQ_Products_SKU").IsUnique();
            entity.HasIndex(e => e.Slug, "UQ_Products_Slug").IsUnique();

            entity.Property(e => e.AverageRating).HasColumnType("decimal(3, 2)").HasDefaultValue(0m);
            entity.Property(e => e.Condition).HasMaxLength(30).HasDefaultValue("New");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");
            entity.Property(e => e.DiscountPrice).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.IsActive).HasDefaultValue(true);
            entity.Property(e => e.Name).HasMaxLength(250);
            entity.Property(e => e.Price).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.RowVersion).IsRowVersion();
            entity.Property(e => e.Sku).HasMaxLength(100).HasColumnName("SKU");
            entity.Property(e => e.Slug).HasMaxLength(280);
            entity.Property(e => e.WarrantyMonths).HasDefaultValue(12);

            entity.HasOne(d => d.Brand).WithMany(p => p.Products)
                .HasForeignKey(d => d.BrandId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Products_Brands");

            entity.HasOne(d => d.Category).WithMany(p => p.Products)
                .HasForeignKey(d => d.CategoryId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Products_Categories");
        });

        modelBuilder.Entity<ProductImage>(entity =>
        {
            entity.HasIndex(e => e.ProductId, "IX_ProductImages_ProductId");
            entity.Property(e => e.ImageUrl).HasMaxLength(1000);

            entity.HasOne(d => d.Product).WithMany(p => p.ProductImages)
                .HasForeignKey(d => d.ProductId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_ProductImages_Products");
        });

        modelBuilder.Entity<ProductRelation>(entity =>
        {
            entity.HasIndex(e => new { e.ProductId, e.RelatedProductId, e.RelationType }, "UQ_ProductRelations").IsUnique();
            entity.Property(e => e.RelationType).HasMaxLength(30);

            entity.HasOne(d => d.Product).WithMany()
                .HasForeignKey(d => d.ProductId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_ProductRelations_Product");

            entity.HasOne(d => d.RelatedProduct).WithMany()
                .HasForeignKey(d => d.RelatedProductId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_ProductRelations_RelatedProduct");
        });

        modelBuilder.Entity<ProductReview>(entity =>
        {
            entity.HasIndex(e => new { e.ProductId, e.Status, e.CreatedAt }, "IX_ProductReviews_Product_Status").IsDescending(false, false, true);
            entity.Property(e => e.UserId).HasMaxLength(450);
            entity.Property(e => e.Title).HasMaxLength(200);
            entity.Property(e => e.Comment).HasMaxLength(2000);
            entity.Property(e => e.Status).HasMaxLength(30).HasDefaultValue("Approved");
            entity.Property(e => e.ModeratedByUserId).HasMaxLength(450);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");

            entity.HasOne(d => d.Product).WithMany(p => p.Reviews)
                .HasForeignKey(d => d.ProductId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_ProductReviews_Products");

            entity.HasOne(d => d.User).WithMany()
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_ProductReviews_AspNetUsers");
        });

        modelBuilder.Entity<ProductSpecification>(entity =>
        {
            entity.HasIndex(e => new { e.ProductId, e.Name }, "UQ_ProductSpecifications_Product_Name").IsUnique();
            entity.Property(e => e.Name).HasMaxLength(150);
            entity.Property(e => e.Value).HasMaxLength(500);

            entity.HasOne(d => d.Product).WithMany(p => p.ProductSpecifications)
                .HasForeignKey(d => d.ProductId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_ProductSpecifications_Products");
        });

        modelBuilder.Entity<ProductVariant>(entity =>
        {
            entity.HasIndex(e => e.ProductId, "IX_ProductVariants_ProductId");
            entity.HasIndex(e => e.Sku, "UQ_ProductVariants_SKU").IsUnique();

            entity.Property(e => e.Barcode).HasMaxLength(100);
            entity.Property(e => e.Color).HasMaxLength(60);
            entity.Property(e => e.Condition).HasMaxLength(30).HasDefaultValue("New");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");
            entity.Property(e => e.DiscountPrice).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.IsActive).HasDefaultValue(true);
            entity.Property(e => e.Memory).HasMaxLength(60);
            entity.Property(e => e.Name).HasMaxLength(150);
            entity.Property(e => e.Price).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.RowVersion).IsRowVersion();
            entity.Property(e => e.Sku).HasMaxLength(100).HasColumnName("SKU");
            entity.Property(e => e.Storage).HasMaxLength(60);
            entity.Property(e => e.WarrantyMonths).HasDefaultValue(12);

            entity.HasOne(d => d.Product).WithMany(p => p.Variants)
                .HasForeignKey(d => d.ProductId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_ProductVariants_Products");
        });

        modelBuilder.Entity<RefreshToken>(entity =>
        {
            entity.HasIndex(e => e.TokenHash, "UQ_RefreshTokens_TokenHash").IsUnique();
            entity.HasIndex(e => e.UserId, "IX_RefreshTokens_UserId");

            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");
            entity.Property(e => e.ReplacedByTokenHash).HasMaxLength(128);
            entity.Property(e => e.TokenHash).HasMaxLength(128);
            entity.Property(e => e.UserId).HasMaxLength(450);

            entity.HasOne(d => d.User).WithMany()
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_RefreshTokens_AspNetUsers");
        });

        modelBuilder.Entity<Refund>(entity =>
        {
            entity.HasIndex(e => e.OrderId, "IX_Refunds_OrderId");
            entity.Property(e => e.Amount).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.Currency).HasMaxLength(3).IsUnicode(false).IsFixedLength().HasDefaultValue("EGP");
            entity.Property(e => e.Provider).HasMaxLength(30);
            entity.Property(e => e.ProviderRefundId).HasMaxLength(250);
            entity.Property(e => e.Status).HasMaxLength(30).HasDefaultValue("Pending");
            entity.Property(e => e.Reason).HasMaxLength(1000);
            entity.Property(e => e.ProcessedByUserId).HasMaxLength(450);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");

            entity.HasOne(d => d.Order).WithMany(o => o.Refunds)
                .HasForeignKey(d => d.OrderId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_Refunds_Orders");

            entity.HasOne(d => d.Payment).WithMany()
                .HasForeignKey(d => d.PaymentId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_Refunds_Payments");
        });

        modelBuilder.Entity<ReturnRequest>(entity =>
        {
            entity.HasIndex(e => e.RmaNumber, "UQ_ReturnRequests_RmaNumber").IsUnique();
            entity.HasIndex(e => e.OrderId, "IX_ReturnRequests_OrderId");
            entity.Property(e => e.RmaNumber).HasMaxLength(50);
            entity.Property(e => e.UserId).HasMaxLength(450);
            entity.Property(e => e.GuestEmail).HasMaxLength(256);
            entity.Property(e => e.Type).HasMaxLength(30);
            entity.Property(e => e.Status).HasMaxLength(30).HasDefaultValue("Requested");
            entity.Property(e => e.Reason).HasMaxLength(1000);
            entity.Property(e => e.CustomerNotes).HasMaxLength(1000);
            entity.Property(e => e.AdminNotes).HasMaxLength(1000);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");

            entity.HasOne(d => d.Order).WithMany(o => o.ReturnRequests)
                .HasForeignKey(d => d.OrderId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_ReturnRequests_Orders");
        });

        modelBuilder.Entity<ReturnItem>(entity =>
        {
            entity.Property(e => e.ConditionNotes).HasMaxLength(500);

            entity.HasOne(d => d.ReturnRequest).WithMany(r => r.Items)
                .HasForeignKey(d => d.ReturnRequestId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_ReturnItems_ReturnRequests");

            entity.HasOne(d => d.OrderItem).WithMany()
                .HasForeignKey(d => d.OrderItemId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("FK_ReturnItems_OrderItems");
        });

        modelBuilder.Entity<Shipment>(entity =>
        {
            entity.HasIndex(e => e.OrderId, "IX_Shipments_OrderId");
            entity.Property(e => e.Carrier).HasMaxLength(100);
            entity.Property(e => e.TrackingNumber).HasMaxLength(150);
            entity.Property(e => e.Status).HasMaxLength(30).HasDefaultValue("Pending");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");

            entity.HasOne(d => d.Order).WithMany(o => o.Shipments)
                .HasForeignKey(d => d.OrderId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_Shipments_Orders");
        });

        modelBuilder.Entity<ShipmentEvent>(entity =>
        {
            entity.Property(e => e.Status).HasMaxLength(30);
            entity.Property(e => e.Location).HasMaxLength(200);
            entity.Property(e => e.Description).HasMaxLength(500);
            entity.Property(e => e.OccurredAt).HasDefaultValueSql("(sysutcdatetime())");

            entity.HasOne(d => d.Shipment).WithMany(s => s.Events)
                .HasForeignKey(d => d.ShipmentId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_ShipmentEvents_Shipments");
        });

        modelBuilder.Entity<ShippingZone>(entity =>
        {
            entity.HasIndex(e => e.Code, "UQ_ShippingZones_Code").IsUnique();
            entity.Property(e => e.Code).HasMaxLength(40);
            entity.Property(e => e.NameEn).HasMaxLength(150);
            entity.Property(e => e.NameAr).HasMaxLength(150);
            entity.Property(e => e.Cost).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.FreeShippingThreshold).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.EstimatedDays).HasMaxLength(60);
            entity.Property(e => e.IsActive).HasDefaultValue(true);
        });

        modelBuilder.Entity<SupportTicket>(entity =>
        {
            entity.HasIndex(e => e.TicketNumber, "UQ_SupportTickets_TicketNumber").IsUnique();
            entity.HasIndex(e => e.UserId, "IX_SupportTickets_UserId");
            entity.Property(e => e.TicketNumber).HasMaxLength(50);
            entity.Property(e => e.UserId).HasMaxLength(450);
            entity.Property(e => e.GuestEmail).HasMaxLength(256);
            entity.Property(e => e.Subject).HasMaxLength(200);
            entity.Property(e => e.Category).HasMaxLength(50);
            entity.Property(e => e.Status).HasMaxLength(30).HasDefaultValue("Open");
            entity.Property(e => e.Priority).HasMaxLength(20).HasDefaultValue("Normal");
            entity.Property(e => e.AssignedToUserId).HasMaxLength(450);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");
        });

        modelBuilder.Entity<SupportMessage>(entity =>
        {
            entity.Property(e => e.SenderUserId).HasMaxLength(450);
            entity.Property(e => e.SenderName).HasMaxLength(200);
            entity.Property(e => e.Body).HasMaxLength(4000);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");

            entity.HasOne(d => d.Ticket).WithMany(t => t.Messages)
                .HasForeignKey(d => d.TicketId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_SupportMessages_SupportTickets");
        });

        modelBuilder.Entity<SystemSetting>(entity =>
        {
            entity.HasKey(e => e.Key);
            entity.Property(e => e.Key).HasMaxLength(100);
            entity.Property(e => e.Value).HasMaxLength(2000);
            entity.Property(e => e.Description).HasMaxLength(500);
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("(sysutcdatetime())");
        });

        modelBuilder.Entity<WishlistItem>(entity =>
        {
            entity.HasIndex(e => new { e.UserId, e.ProductId }, "UQ_WishlistItems_User_Product").IsUnique();
            entity.Property(e => e.UserId).HasMaxLength(450);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysutcdatetime())");

            entity.HasOne(d => d.User).WithMany()
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_WishlistItems_AspNetUsers");

            entity.HasOne(d => d.Product).WithMany()
                .HasForeignKey(d => d.ProductId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_WishlistItems_Products");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
