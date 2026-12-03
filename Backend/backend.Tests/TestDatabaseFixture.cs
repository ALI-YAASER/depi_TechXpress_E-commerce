using backend.Data;
using backend.Helpers;
using backend.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

namespace backend.Tests;

public class TestDatabaseFixture : IAsyncLifetime
{
    public const string ConnectionString =
        "Server=.;Database=TechXpressDB_Tests;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=True";

    public IConfiguration Config { get; }

    public TestDatabaseFixture()
    {
        Config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = ConnectionString,
                ["Shop:ShippingCost"] = "50",
                ["Shop:LowStockThreshold"] = "5",
                ["Stripe:Currency"] = "egp",
                ["Stripe:WebhookSecret"] = "whsec_test_secret_1234567890",
                ["Stripe:AllowUnsignedWebhooksInDev"] = "false",
                ["Cors:AllowedOrigins:0"] = "http://localhost:5173"
            })
            .Build();
    }

    public TechXpressDbContext CreateDbContext()
    {
        var opts = new DbContextOptionsBuilder<TechXpressDbContext>()
            .UseSqlServer(ConnectionString)
            .Options;
        return new TechXpressDbContext(opts);
    }

    public ServiceProvider BuildServiceProvider()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSingleton(Config);
        services.AddDbContext<TechXpressDbContext>(o => o.UseSqlServer(ConnectionString));
        services.AddIdentityCore<ApplicationUser>(o =>
        {
            o.Password.RequiredLength = 8;
            o.Password.RequireDigit = true;
            o.Password.RequireNonAlphanumeric = false;
            o.User.RequireUniqueEmail = true;
        })
        .AddRoles<IdentityRole>()
        .AddEntityFrameworkStores<TechXpressDbContext>();
        return services.BuildServiceProvider();
    }

    public async Task InitializeAsync()
    {
        await using var db = CreateDbContext();
        await db.Database.EnsureDeletedAsync();
        await db.Database.MigrateAsync();

        await using var sp = BuildServiceProvider();
        using var scope = sp.CreateScope();
        await IdentitySeeder.SeedAsync(scope.ServiceProvider);
    }

    public async Task DisposeAsync()
    {
        await using var db = CreateDbContext();
        await db.Database.EnsureDeletedAsync();
    }

    public async Task<(ApplicationUser User, Address Address)> SeedCustomerAsync(string suffix)
    {
        await using var sp = BuildServiceProvider();
        using var scope = sp.CreateScope();
        var userMgr = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var db = scope.ServiceProvider.GetRequiredService<TechXpressDbContext>();

        var user = new ApplicationUser
        {
            UserName = $"cust_{suffix}@test.local",
            Email = $"cust_{suffix}@test.local",
            FullName = $"Test Customer {suffix}",
            IsActive = true,
            EmailConfirmed = true,
            CreatedAt = DateTime.UtcNow
        };
        var res = await userMgr.CreateAsync(user, "TestPass123!");
        Assert.True(res.Succeeded, string.Join(";", res.Errors.Select(e => e.Description)));
        await userMgr.AddToRoleAsync(user, Roles.Customer);

        var addr = new Address
        {
            UserId = user.Id,
            RecipientName = user.FullName,
            PhoneNumber = "01012345678",
            City = "Cairo",
            Street = "10 Tahrir St",
            IsDefault = true,
            CreatedAt = DateTime.UtcNow
        };
        db.Addresses.Add(addr);
        await db.SaveChangesAsync();

        return (user, addr);
    }

    public async Task<Product> SeedProductAsync(string suffix, int stock = 10, decimal price = 2000m)
    {
        await using var db = CreateDbContext();
        var cat = await db.Categories.FirstOrDefaultAsync()
            ?? new Category { Name = $"Cat-{suffix}", Slug = $"cat-{suffix}", IsActive = true, CreatedAt = DateTime.UtcNow };
        if (cat.Id == 0) db.Categories.Add(cat);

        var brand = await db.Brands.FirstOrDefaultAsync()
            ?? new Brand { Name = $"Brand-{suffix}", IsActive = true, CreatedAt = DateTime.UtcNow };
        if (brand.Id == 0) db.Brands.Add(brand);

        await db.SaveChangesAsync();

        var product = new Product
        {
            Name = $"Device {suffix}",
            Slug = $"device-{suffix.ToLowerInvariant()}",
            Sku = $"SKU-{suffix.ToUpperInvariant()}",
            Price = price,
            StockQuantity = stock,
            ReservedQuantity = 0,
            CategoryId = cat.Id,
            BrandId = brand.Id,
            WarrantyMonths = 24,
            Condition = "New",
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };
        db.Products.Add(product);
        await db.SaveChangesAsync();
        return product;
    }
}

[CollectionDefinition("SqlServerIntegration")]
public class SqlServerIntegrationCollection : ICollectionFixture<TestDatabaseFixture>
{
}
