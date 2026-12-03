using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace backend.Migrations.Auth
{
    /// <inheritdoc />
    public partial class BaselineDomainSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Idempotent baseline: creates existing domain tables/indexes only if absent,
            // preserving pre-existing TechXpressDB data while supporting fresh deployments.
            migrationBuilder.Sql(@"
IF OBJECT_ID(N'[Addresses]', N'U') IS NULL
BEGIN
    CREATE TABLE [Addresses] (
        [Id] int NOT NULL IDENTITY,
        [UserId] nvarchar(450) NULL,
        [RecipientName] nvarchar(200) NOT NULL,
        [PhoneNumber] nvarchar(30) NOT NULL,
        [City] nvarchar(100) NOT NULL,
        [Street] nvarchar(250) NOT NULL,
        [BuildingNumber] nvarchar(50) NULL,
        [AdditionalDetails] nvarchar(500) NULL,
        [IsDefault] bit NOT NULL,
        [CreatedAt] datetime2 NOT NULL DEFAULT ((sysutcdatetime())),
        CONSTRAINT [PK_Addresses] PRIMARY KEY ([Id])
    );
END;

IF OBJECT_ID(N'[Brands]', N'U') IS NULL
BEGIN
    CREATE TABLE [Brands] (
        [Id] int NOT NULL IDENTITY,
        [Name] nvarchar(150) NOT NULL,
        [LogoUrl] nvarchar(1000) NULL,
        [IsActive] bit NOT NULL DEFAULT CAST(1 AS bit),
        [CreatedAt] datetime2 NOT NULL DEFAULT ((sysutcdatetime())),
        CONSTRAINT [PK_Brands] PRIMARY KEY ([Id])
    );
END;

IF OBJECT_ID(N'[Carts]', N'U') IS NULL
BEGIN
    CREATE TABLE [Carts] (
        [Id] int NOT NULL IDENTITY,
        [UserId] nvarchar(450) NULL,
        [CreatedAt] datetime2 NOT NULL DEFAULT ((sysutcdatetime())),
        [UpdatedAt] datetime2 NULL,
        CONSTRAINT [PK_Carts] PRIMARY KEY ([Id])
    );
END;

IF OBJECT_ID(N'[Categories]', N'U') IS NULL
BEGIN
    CREATE TABLE [Categories] (
        [Id] int NOT NULL IDENTITY,
        [Name] nvarchar(150) NOT NULL,
        [Slug] nvarchar(180) NOT NULL,
        [ParentCategoryId] int NULL,
        [IsActive] bit NOT NULL DEFAULT CAST(1 AS bit),
        [CreatedAt] datetime2 NOT NULL DEFAULT ((sysutcdatetime())),
        CONSTRAINT [PK_Categories] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Categories_Parent] FOREIGN KEY ([ParentCategoryId]) REFERENCES [Categories] ([Id])
    );
END;

IF OBJECT_ID(N'[Orders]', N'U') IS NULL
BEGIN
    CREATE TABLE [Orders] (
        [Id] int NOT NULL IDENTITY,
        [OrderNumber] nvarchar(50) NOT NULL,
        [UserId] nvarchar(450) NOT NULL,
        [AddressId] int NULL,
        [Status] nvarchar(30) NOT NULL DEFAULT N'Pending',
        [PaymentStatus] nvarchar(30) NOT NULL DEFAULT N'Pending',
        [Subtotal] decimal(18,2) NOT NULL,
        [ShippingCost] decimal(18,2) NOT NULL,
        [DiscountAmount] decimal(18,2) NOT NULL,
        [TotalAmount] decimal(18,2) NOT NULL,
        [CreatedAt] datetime2 NOT NULL DEFAULT ((sysutcdatetime())),
        [UpdatedAt] datetime2 NULL,
        CONSTRAINT [PK_Orders] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Orders_Addresses] FOREIGN KEY ([AddressId]) REFERENCES [Addresses] ([Id])
    );
END;

IF OBJECT_ID(N'[Products]', N'U') IS NULL
BEGIN
    CREATE TABLE [Products] (
        [Id] int NOT NULL IDENTITY,
        [Name] nvarchar(250) NOT NULL,
        [Slug] nvarchar(280) NOT NULL,
        [Description] nvarchar(max) NULL,
        [SKU] nvarchar(100) NOT NULL,
        [Price] decimal(18,2) NOT NULL,
        [DiscountPrice] decimal(18,2) NULL,
        [StockQuantity] int NOT NULL,
        [CategoryId] int NOT NULL,
        [BrandId] int NOT NULL,
        [IsActive] bit NOT NULL DEFAULT CAST(1 AS bit),
        [CreatedAt] datetime2 NOT NULL DEFAULT ((sysutcdatetime())),
        [UpdatedAt] datetime2 NULL,
        CONSTRAINT [PK_Products] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Products_Brands] FOREIGN KEY ([BrandId]) REFERENCES [Brands] ([Id]),
        CONSTRAINT [FK_Products_Categories] FOREIGN KEY ([CategoryId]) REFERENCES [Categories] ([Id])
    );
END;

IF OBJECT_ID(N'[OrderStatusHistory]', N'U') IS NULL
BEGIN
    CREATE TABLE [OrderStatusHistory] (
        [Id] int NOT NULL IDENTITY,
        [OrderId] int NOT NULL,
        [OldStatus] nvarchar(30) NULL,
        [NewStatus] nvarchar(30) NOT NULL,
        [ChangedAt] datetime2 NOT NULL DEFAULT ((sysutcdatetime())),
        [ChangedByUserId] nvarchar(450) NULL,
        [Note] nvarchar(1000) NULL,
        CONSTRAINT [PK_OrderStatusHistory] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_OrderStatusHistory_Orders] FOREIGN KEY ([OrderId]) REFERENCES [Orders] ([Id])
    );
END;

IF OBJECT_ID(N'[Payments]', N'U') IS NULL
BEGIN
    CREATE TABLE [Payments] (
        [Id] int NOT NULL IDENTITY,
        [OrderId] int NOT NULL,
        [Provider] nvarchar(30) NOT NULL,
        [ProviderPaymentId] nvarchar(250) NULL,
        [Amount] decimal(18,2) NOT NULL,
        [Currency] char(3) NOT NULL DEFAULT 'EGP',
        [Status] nvarchar(30) NOT NULL DEFAULT N'Pending',
        [CreatedAt] datetime2 NOT NULL DEFAULT ((sysutcdatetime())),
        [PaidAt] datetime2 NULL,
        CONSTRAINT [PK_Payments] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Payments_Orders] FOREIGN KEY ([OrderId]) REFERENCES [Orders] ([Id])
    );
END;

IF OBJECT_ID(N'[CartItems]', N'U') IS NULL
BEGIN
    CREATE TABLE [CartItems] (
        [Id] int NOT NULL IDENTITY,
        [CartId] int NOT NULL,
        [ProductId] int NOT NULL,
        [Quantity] int NOT NULL DEFAULT 1,
        CONSTRAINT [PK_CartItems] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_CartItems_Carts] FOREIGN KEY ([CartId]) REFERENCES [Carts] ([Id]),
        CONSTRAINT [FK_CartItems_Products] FOREIGN KEY ([ProductId]) REFERENCES [Products] ([Id])
    );
END;

IF OBJECT_ID(N'[OrderItems]', N'U') IS NULL
BEGIN
    CREATE TABLE [OrderItems] (
        [Id] int NOT NULL IDENTITY,
        [OrderId] int NOT NULL,
        [ProductId] int NULL,
        [ProductNameSnapshot] nvarchar(250) NOT NULL,
        [SKUSnapshot] nvarchar(100) NULL,
        [UnitPrice] decimal(18,2) NOT NULL,
        [Quantity] int NOT NULL,
        [LineTotal] decimal(18,2) NOT NULL,
        CONSTRAINT [PK_OrderItems] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_OrderItems_Orders] FOREIGN KEY ([OrderId]) REFERENCES [Orders] ([Id]),
        CONSTRAINT [FK_OrderItems_Products] FOREIGN KEY ([ProductId]) REFERENCES [Products] ([Id]) ON DELETE SET NULL
    );
END;

IF OBJECT_ID(N'[ProductImages]', N'U') IS NULL
BEGIN
    CREATE TABLE [ProductImages] (
        [Id] int NOT NULL IDENTITY,
        [ProductId] int NOT NULL,
        [ImageUrl] nvarchar(1000) NOT NULL,
        [IsPrimary] bit NOT NULL,
        [SortOrder] int NOT NULL,
        CONSTRAINT [PK_ProductImages] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_ProductImages_Products] FOREIGN KEY ([ProductId]) REFERENCES [Products] ([Id])
    );
END;

IF OBJECT_ID(N'[ProductSpecifications]', N'U') IS NULL
BEGIN
    CREATE TABLE [ProductSpecifications] (
        [Id] int NOT NULL IDENTITY,
        [ProductId] int NOT NULL,
        [Name] nvarchar(150) NOT NULL,
        [Value] nvarchar(500) NOT NULL,
        CONSTRAINT [PK_ProductSpecifications] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_ProductSpecifications_Products] FOREIGN KEY ([ProductId]) REFERENCES [Products] ([Id])
    );
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Addresses_UserId' AND object_id = OBJECT_ID(N'[Addresses]'))
    CREATE INDEX [IX_Addresses_UserId] ON [Addresses] ([UserId]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UQ_Brands_Name' AND object_id = OBJECT_ID(N'[Brands]'))
    CREATE UNIQUE INDEX [UQ_Brands_Name] ON [Brands] ([Name]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_CartItems_ProductId' AND object_id = OBJECT_ID(N'[CartItems]'))
    CREATE INDEX [IX_CartItems_ProductId] ON [CartItems] ([ProductId]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UQ_CartItems_Cart_Product' AND object_id = OBJECT_ID(N'[CartItems]'))
    CREATE UNIQUE INDEX [UQ_CartItems_Cart_Product] ON [CartItems] ([CartId], [ProductId]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Carts_UserId' AND object_id = OBJECT_ID(N'[Carts]'))
    CREATE INDEX [IX_Carts_UserId] ON [Carts] ([UserId]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Categories_ParentCategoryId' AND object_id = OBJECT_ID(N'[Categories]'))
    CREATE INDEX [IX_Categories_ParentCategoryId] ON [Categories] ([ParentCategoryId]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UQ_Categories_Slug' AND object_id = OBJECT_ID(N'[Categories]'))
    CREATE UNIQUE INDEX [UQ_Categories_Slug] ON [Categories] ([Slug]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_OrderItems_OrderId' AND object_id = OBJECT_ID(N'[OrderItems]'))
    CREATE INDEX [IX_OrderItems_OrderId] ON [OrderItems] ([OrderId]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_OrderItems_ProductId' AND object_id = OBJECT_ID(N'[OrderItems]'))
    CREATE INDEX [IX_OrderItems_ProductId] ON [OrderItems] ([ProductId]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Orders_AddressId' AND object_id = OBJECT_ID(N'[Orders]'))
    CREATE INDEX [IX_Orders_AddressId] ON [Orders] ([AddressId]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Orders_PaymentStatus' AND object_id = OBJECT_ID(N'[Orders]'))
    CREATE INDEX [IX_Orders_PaymentStatus] ON [Orders] ([PaymentStatus]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Orders_Status' AND object_id = OBJECT_ID(N'[Orders]'))
    CREATE INDEX [IX_Orders_Status] ON [Orders] ([Status]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Orders_UserId_CreatedAt' AND object_id = OBJECT_ID(N'[Orders]'))
    CREATE INDEX [IX_Orders_UserId_CreatedAt] ON [Orders] ([UserId], [CreatedAt] DESC);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UQ_Orders_OrderNumber' AND object_id = OBJECT_ID(N'[Orders]'))
    CREATE UNIQUE INDEX [UQ_Orders_OrderNumber] ON [Orders] ([OrderNumber]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_OrderStatusHistory_OrderId_ChangedAt' AND object_id = OBJECT_ID(N'[OrderStatusHistory]'))
    CREATE INDEX [IX_OrderStatusHistory_OrderId_ChangedAt] ON [OrderStatusHistory] ([OrderId], [ChangedAt] DESC);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Payments_OrderId' AND object_id = OBJECT_ID(N'[Payments]'))
    CREATE INDEX [IX_Payments_OrderId] ON [Payments] ([OrderId]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_Payments_ProviderPaymentId' AND object_id = OBJECT_ID(N'[Payments]'))
    CREATE UNIQUE INDEX [UX_Payments_ProviderPaymentId] ON [Payments] ([Provider], [ProviderPaymentId]) WHERE ([ProviderPaymentId] IS NOT NULL);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_ProductImages_ProductId' AND object_id = OBJECT_ID(N'[ProductImages]'))
    CREATE INDEX [IX_ProductImages_ProductId] ON [ProductImages] ([ProductId]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Products_BrandId' AND object_id = OBJECT_ID(N'[Products]'))
    CREATE INDEX [IX_Products_BrandId] ON [Products] ([BrandId]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Products_CategoryId' AND object_id = OBJECT_ID(N'[Products]'))
    CREATE INDEX [IX_Products_CategoryId] ON [Products] ([CategoryId]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Products_IsActive' AND object_id = OBJECT_ID(N'[Products]'))
    CREATE INDEX [IX_Products_IsActive] ON [Products] ([IsActive]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Products_Price' AND object_id = OBJECT_ID(N'[Products]'))
    CREATE INDEX [IX_Products_Price] ON [Products] ([Price]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UQ_Products_SKU' AND object_id = OBJECT_ID(N'[Products]'))
    CREATE UNIQUE INDEX [UQ_Products_SKU] ON [Products] ([SKU]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UQ_Products_Slug' AND object_id = OBJECT_ID(N'[Products]'))
    CREATE UNIQUE INDEX [UQ_Products_Slug] ON [Products] ([Slug]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UQ_ProductSpecifications_Product_Name' AND object_id = OBJECT_ID(N'[ProductSpecifications]'))
    CREATE UNIQUE INDEX [UQ_ProductSpecifications_Product_Name] ON [ProductSpecifications] ([ProductId], [Name]);
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "CartItems");

            migrationBuilder.DropTable(
                name: "OrderItems");

            migrationBuilder.DropTable(
                name: "OrderStatusHistory");

            migrationBuilder.DropTable(
                name: "Payments");

            migrationBuilder.DropTable(
                name: "ProductImages");

            migrationBuilder.DropTable(
                name: "ProductSpecifications");

            migrationBuilder.DropTable(
                name: "Carts");

            migrationBuilder.DropTable(
                name: "Orders");

            migrationBuilder.DropTable(
                name: "Products");

            migrationBuilder.DropTable(
                name: "Addresses");

            migrationBuilder.DropTable(
                name: "Brands");

            migrationBuilder.DropTable(
                name: "Categories");
        }
    }
}
