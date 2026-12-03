using backend.Data;
using backend.DTOs.Admin;
using backend.Helpers;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public class DashboardService
{
    private readonly TechXpressDbContext _db;
    private readonly IConfiguration _config;

    public DashboardService(TechXpressDbContext db, IConfiguration config)
    {
        _db = db;
        _config = config;
    }

    public int LowStockThreshold => _config.GetValue("Shop:LowStockThreshold", 5);

    private IQueryable<Models.Order> InRange(DateTime? from, DateTime? to)
    {
        var q = _db.Orders.AsNoTracking().AsQueryable();
        if (from is DateTime f) q = q.Where(o => o.CreatedAt >= f.Date);
        if (to is DateTime t) q = q.Where(o => o.CreatedAt < t.Date.AddDays(1));
        return q;
    }

    private static IQueryable<Models.Order> Revenue(IQueryable<Models.Order> q) =>
        q.Where(o => (o.PaymentStatus == PaymentStatuses.Paid || o.PaymentStatus == PaymentStatuses.PartiallyRefunded) &&
                     o.Status != OrderStatuses.Cancelled &&
                     o.Status != OrderStatuses.Refunded &&
                     o.Status != OrderStatuses.Failed);

    public async Task<DashboardStatsDto> GetStatsAsync(DateTime? from, DateTime? to)
    {
        var orders = InRange(from, to);

        var totalOrders = await orders.CountAsync();
        var statusCounts = await orders.GroupBy(o => o.Status)
            .Select(g => new { Status = g.Key, Count = g.Count() }).ToListAsync();

        var revenueOrders = Revenue(orders);
        var grossRevenue = await revenueOrders.SumAsync(o => (decimal?)o.TotalAmount) ?? 0m;
        var paidOrders = await revenueOrders.CountAsync();

        var refundQ = _db.Refunds.AsNoTracking().Where(r => r.Status == "Succeeded");
        if (from is DateTime rf) refundQ = refundQ.Where(r => r.CreatedAt >= rf.Date);
        if (to is DateTime rt) refundQ = refundQ.Where(r => r.CreatedAt < rt.Date.AddDays(1));
        var totalRefunded = await refundQ.SumAsync(r => (decimal?)r.Amount) ?? 0m;
        var netRevenue = Math.Max(0m, grossRevenue - totalRefunded);

        var threshold = LowStockThreshold;
        var activeProducts = _db.Products.AsNoTracking().Where(p => p.IsActive);
        var totalProducts = await activeProducts.CountAsync();
        var lowStock = await activeProducts.CountAsync(p => (p.StockQuantity - p.ReservedQuantity) <= (p.LowStockThreshold ?? threshold));
        var outOfStock = await activeProducts.CountAsync(p => (p.StockQuantity - p.ReservedQuantity) <= 0);

        var customerRoleId = await _db.Roles.AsNoTracking()
            .Where(r => r.Name == Roles.Customer).Select(r => r.Id).FirstOrDefaultAsync();
        var customers = customerRoleId is null
            ? 0
            : await _db.UserRoles.AsNoTracking().CountAsync(ur => ur.RoleId == customerRoleId);

        var pendingTasks = new PendingTaskSummaryDto(
            PendingOrdersCount: await _db.Orders.AsNoTracking().CountAsync(o => o.Status == OrderStatuses.Pending || o.Status == OrderStatuses.Confirmed),
            CancellationRequestsCount: await _db.Orders.AsNoTracking().CountAsync(o => o.Status == OrderStatuses.CancellationRequested),
            OpenReturnsCount: await _db.ReturnRequests.AsNoTracking().CountAsync(r => r.Status == "Requested" || r.Status == "Approved" || r.Status == "ItemReceived"),
            PendingPaymentProofsCount: await _db.Payments.AsNoTracking().CountAsync(p => p.Status == "VerificationPending"),
            OpenSupportTicketsCount: await _db.SupportTickets.AsNoTracking().CountAsync(t => t.Status == "Open" || t.Status == "InProgress"),
            LowStockCount: lowStock);

        var byStatus = OrderStatuses.All
            .Select(s => new OrderStatusCountDto(s, statusCounts.FirstOrDefault(c => c.Status == s)?.Count ?? 0))
            .ToList();

        return new DashboardStatsDto(
            netRevenue, paidOrders, paidOrders == 0 ? 0m : Math.Round(netRevenue / paidOrders, 2),
            totalOrders, byStatus.First(s => s.Status == OrderStatuses.Cancelled).Count,
            customers, totalProducts, lowStock, outOfStock, byStatus,
            totalRefunded, pendingTasks);
    }

    public async Task<List<SalesPointDto>> GetSalesAsync(DateTime start, DateTime end, bool byMonth)
    {
        var q = Revenue(InRange(start, end));

        if (!byMonth)
        {
            var rows = await q.GroupBy(o => o.CreatedAt.Date)
                .Select(g => new { Date = g.Key, Revenue = g.Sum(o => o.TotalAmount), Orders = g.Count() })
                .ToListAsync();
            var map = rows.ToDictionary(r => r.Date.Date);

            var list = new List<SalesPointDto>();
            for (var d = start.Date; d <= end.Date; d = d.AddDays(1))
                list.Add(map.TryGetValue(d, out var r)
                    ? new SalesPointDto(d.ToString("yyyy-MM-dd"), r.Revenue, r.Orders)
                    : new SalesPointDto(d.ToString("yyyy-MM-dd"), 0m, 0));
            return list;
        }

        var monthRows = await q.GroupBy(o => new { o.CreatedAt.Year, o.CreatedAt.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Revenue = g.Sum(o => o.TotalAmount), Orders = g.Count() })
            .ToListAsync();
        var monthMap = monthRows.ToDictionary(r => (r.Year, r.Month));

        var months = new List<SalesPointDto>();
        for (var m = new DateTime(start.Year, start.Month, 1); m <= new DateTime(end.Year, end.Month, 1); m = m.AddMonths(1))
            months.Add(monthMap.TryGetValue((m.Year, m.Month), out var r)
                ? new SalesPointDto(m.ToString("yyyy-MM"), r.Revenue, r.Orders)
                : new SalesPointDto(m.ToString("yyyy-MM"), 0m, 0));
        return months;
    }

    public async Task<List<BestSellerDto>> GetBestSellersAsync(int take, DateTime? from, DateTime? to)
    {
        var q = _db.OrderItems.AsNoTracking()
            .Where(i => i.ProductId != null &&
                        i.Order.Status != OrderStatuses.Cancelled &&
                        i.Order.Status != OrderStatuses.Refunded &&
                        i.Order.Status != OrderStatuses.Failed);
        if (from is DateTime f) q = q.Where(i => i.Order.CreatedAt >= f.Date);
        if (to is DateTime t) q = q.Where(i => i.Order.CreatedAt < t.Date.AddDays(1));

        var rows = await q.GroupBy(i => i.ProductId)
            .Select(g => new
            {
                ProductId = g.Key,
                Name = g.Max(i => i.ProductNameSnapshot),
                Units = g.Sum(i => i.Quantity),
                Revenue = g.Sum(i => i.LineTotal)
            })
            .OrderByDescending(x => x.Units).ThenByDescending(x => x.Revenue)
            .Take(take)
            .ToListAsync();

        return rows.Select(r => new BestSellerDto(r.ProductId!.Value, r.Name ?? string.Empty, r.Units, r.Revenue)).ToList();
    }

    public async Task<List<LowStockProductDto>> GetLowStockAsync(int take)
    {
        var threshold = LowStockThreshold;
        return await _db.Products.AsNoTracking()
            .Where(p => p.IsActive && (p.StockQuantity - p.ReservedQuantity) <= (p.LowStockThreshold ?? threshold))
            .OrderBy(p => p.StockQuantity - p.ReservedQuantity).ThenBy(p => p.Name)
            .Take(take)
            .Select(p => new LowStockProductDto(
                p.Id, p.Name, p.Sku, p.StockQuantity,
                p.ReservedQuantity,
                p.StockQuantity > p.ReservedQuantity ? p.StockQuantity - p.ReservedQuantity : 0))
            .ToListAsync();
    }
}
