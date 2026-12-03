using backend.Helpers;
using backend.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace backend.Data;

public static class IdentitySeeder
{
    public static async Task SeedAsync(IServiceProvider sp)
    {
        var db = sp.GetRequiredService<TechXpressDbContext>();
        var logger = sp.GetRequiredService<ILoggerFactory>().CreateLogger("IdentitySeeder");
        var config = sp.GetRequiredService<IConfiguration>();

        await db.Database.MigrateAsync();

        var roles = sp.GetRequiredService<RoleManager<IdentityRole>>();
        foreach (var r in Roles.All)
        {
            if (!await roles.RoleExistsAsync(r))
                await roles.CreateAsync(new IdentityRole(r));
        }

        await SeedReferenceDataAsync(db);

        var email = config["Seed:AdminEmail"];
        var password = config["Seed:AdminPassword"];
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            logger.LogWarning("Seed:AdminEmail / Seed:AdminPassword not set; no admin account was created.");
            return;
        }

        var users = sp.GetRequiredService<UserManager<ApplicationUser>>();
        if (await users.FindByEmailAsync(email) is not null) return;

        var admin = new ApplicationUser
        {
            UserName = email,
            Email = email,
            FullName = "Store Super Admin",
            EmailConfirmed = true,
            IsActive = true
        };
        var result = await users.CreateAsync(admin, password);
        if (result.Succeeded)
        {
            await users.AddToRolesAsync(admin, new[] { Roles.SuperAdmin, Roles.Admin });
            logger.LogInformation("SuperAdmin account created for {Email}.", email);
        }
        else
        {
            logger.LogError("Admin seed failed: {Errors}",
                string.Join("; ", result.Errors.Select(e => e.Description)));
        }
    }

    private static async Task SeedReferenceDataAsync(TechXpressDbContext db)
    {
        if (!await db.ShippingZones.AnyAsync())
        {
            db.ShippingZones.AddRange(
                new ShippingZone { Code = "cairo", NameEn = "Cairo", NameAr = "القاهرة", Cost = 50m, FreeShippingThreshold = 5000m, EstimatedDays = "24-48 Hours", IsActive = true },
                new ShippingZone { Code = "giza", NameEn = "Giza", NameAr = "الجيزة", Cost = 50m, FreeShippingThreshold = 5000m, EstimatedDays = "24-48 Hours", IsActive = true },
                new ShippingZone { Code = "alex", NameEn = "Alexandria", NameAr = "الإسكندرية", Cost = 65m, FreeShippingThreshold = 5000m, EstimatedDays = "48 Hours", IsActive = true },
                new ShippingZone { Code = "delta", NameEn = "Delta Governorates", NameAr = "الدلتا", Cost = 75m, FreeShippingThreshold = 5000m, EstimatedDays = "48-72 Hours", IsActive = true },
                new ShippingZone { Code = "canal", NameEn = "Canal Cities", NameAr = "مدن القناة", Cost = 80m, FreeShippingThreshold = 5000m, EstimatedDays = "48-72 Hours", IsActive = true },
                new ShippingZone { Code = "upper", NameEn = "Upper Egypt", NameAr = "محافظات الصعيد", Cost = 90m, FreeShippingThreshold = 5000m, EstimatedDays = "3-4 Days", IsActive = true },
                new ShippingZone { Code = "remote", NameEn = "Red Sea & Border Cities", NameAr = "البحر الأحمر والمحافظات الحدودية", Cost = 110m, FreeShippingThreshold = 5000m, EstimatedDays = "4-5 Days", IsActive = true }
            );
            await db.SaveChangesAsync();
        }

        if (!await db.SystemSettings.AnyAsync())
        {
            db.SystemSettings.AddRange(
                new SystemSetting { Key = "TaxRatePercent", Value = "0", Description = "VAT / Sales Tax percentage applied at checkout (e.g. 14 for 14%)" },
                new SystemSetting { Key = "ReturnWindowDays", Value = "14", Description = "Days after delivery within which return/exchange requests are eligible" },
                new SystemSetting { Key = "DefaultLowStockThreshold", Value = "5", Description = "Default stock level triggering low-stock alerts" },
                new SystemSetting { Key = "SupportWhatsApp", Value = "201065712366", Description = "Official TechXpress support WhatsApp number" }
            );
            await db.SaveChangesAsync();
        }
    }
}
