import { useState, useEffect, useCallback } from "react";
import { Megaphone, Trash2, Check, X } from "lucide-react";
import {
  adminService,
  type CouponDto,
  type BannerDto,
  type SystemSettingDto,
} from "../../services/adminService";
import type { ShippingZoneDto } from "../../types/cart";
import type { ProductReviewDto } from "../../types/product";
import { useShop } from "../../context/ShopContext";
import { toast } from "sonner";

export default function AdminMarketingPage() {
  const { hasPermission } = useShop();
  const canContent = hasPermission("content.manage");
  const canSettings = hasPermission("settings.manage");

  const [tab, setTab] = useState<"coupons" | "zones" | "banners" | "reviews" | "settings">("coupons");
  const [coupons, setCoupons] = useState<CouponDto[]>([]);
  const [zones, setZones] = useState<ShippingZoneDto[]>([]);
  const [banners, setBanners] = useState<BannerDto[]>([]);
  const [reviews, setReviews] = useState<ProductReviewDto[]>([]);
  const [settings, setSettings] = useState<SystemSettingDto[]>([]);

  const [couponCode, setCouponCode] = useState("");
  const [couponType, setCouponType] = useState("Percentage");
  const [couponValue, setCouponValue] = useState(10);
  const [couponMinOrder, setCouponMinOrder] = useState("");

  const [bannerTitleEn, setBannerTitleEn] = useState("");
  const [bannerTitleAr, setBannerTitleAr] = useState("");
  const [bannerImg, setBannerImg] = useState("");
  const [bannerLink, setBannerLink] = useState("/products");

  const load = useCallback(async () => {
    try {
      if (tab === "coupons") setCoupons(await adminService.getCoupons());
      else if (tab === "zones") setZones(await adminService.getShippingZones(true));
      else if (tab === "banners" && canContent) setBanners(await adminService.getBanners(true));
      else if (tab === "reviews" && canContent) setReviews((await adminService.getAdminReviews({ pageSize: 40 })).items);
      else if (tab === "settings" && canSettings) setSettings(await adminService.getAllSettings());
    } catch {
      toast.error("Failed to load section data.");
    }
  }, [tab, canContent, canSettings]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminService.createCoupon({
        code: couponCode.trim().toUpperCase(),
        discountType: couponType,
        value: Number(couponValue),
        minOrderAmount: couponMinOrder ? Number(couponMinOrder) : null,
        isActive: true,
      });
      toast.success("Coupon created.");
      setCouponCode("");
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to create coupon.");
    }
  };

  const handleCreateBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminService.saveBanner(null, {
        titleEn: bannerTitleEn,
        titleAr: bannerTitleAr || bannerTitleEn,
        imageUrl: bannerImg || null,
        linkUrl: bannerLink || null,
        placement: "HomeHero",
        sortOrder: banners.length + 1,
        isActive: true,
      });
      toast.success("Banner published.");
      setBannerTitleEn("");
      setBannerTitleAr("");
      setBannerImg("");
      await load();
    } catch {
      toast.error("Failed to create banner.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black flex items-center gap-2">
          <Megaphone className="w-6 h-6 text-indigo-600" /> Marketing, Content & Store Rules
        </h1>
        <p className="text-xs text-slate-500 mt-1">Manage promo coupons, shipping zones, promotional banners, review moderation & tax settings.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => setTab("coupons")} className={`px-4 h-9 rounded-xl text-xs font-bold cursor-pointer ${tab === "coupons" ? "bg-indigo-600 text-white" : "bg-white dark:bg-slate-900 border"}`}>Coupons</button>
        {canSettings && <button onClick={() => setTab("zones")} className={`px-4 h-9 rounded-xl text-xs font-bold cursor-pointer ${tab === "zones" ? "bg-indigo-600 text-white" : "bg-white dark:bg-slate-900 border"}`}>Shipping Zones</button>}
        {canContent && <button onClick={() => setTab("banners")} className={`px-4 h-9 rounded-xl text-xs font-bold cursor-pointer ${tab === "banners" ? "bg-indigo-600 text-white" : "bg-white dark:bg-slate-900 border"}`}>Banners</button>}
        {canContent && <button onClick={() => setTab("reviews")} className={`px-4 h-9 rounded-xl text-xs font-bold cursor-pointer ${tab === "reviews" ? "bg-indigo-600 text-white" : "bg-white dark:bg-slate-900 border"}`}>Reviews Moderation</button>}
        {canSettings && <button onClick={() => setTab("settings")} className={`px-4 h-9 rounded-xl text-xs font-bold cursor-pointer ${tab === "settings" ? "bg-indigo-600 text-white" : "bg-white dark:bg-slate-900 border"}`}>System Settings</button>}
      </div>

      {tab === "coupons" && (
        <div className="space-y-4">
          <form onSubmit={handleCreateCoupon} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border flex flex-wrap gap-2 text-xs items-end">
            <div>
              <label className="font-bold block mb-1">Code *</label>
              <input required placeholder="TECH15" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} className="h-9 px-3 rounded-lg border font-mono uppercase bg-white dark:bg-slate-950" />
            </div>
            <div>
              <label className="font-bold block mb-1">Type</label>
              <select value={couponType} onChange={(e) => setCouponType(e.target.value)} className="h-9 px-3 rounded-lg border bg-white dark:bg-slate-950">
                <option value="Percentage">Percentage (%)</option>
                <option value="Fixed">Fixed (EGP)</option>
                <option value="FreeShipping">Free Shipping</option>
              </select>
            </div>
            <div>
              <label className="font-bold block mb-1">Value</label>
              <input type="number" step="0.01" required value={couponValue} onChange={(e) => setCouponValue(Number(e.target.value))} className="h-9 w-24 px-3 rounded-lg border bg-white dark:bg-slate-950" />
            </div>
            <div>
              <label className="font-bold block mb-1">Min Order (EGP)</label>
              <input type="number" value={couponMinOrder} onChange={(e) => setCouponMinOrder(e.target.value)} className="h-9 w-28 px-3 rounded-lg border bg-white dark:bg-slate-950" />
            </div>
            <button type="submit" className="px-4 h-9 rounded-lg bg-indigo-600 text-white font-bold cursor-pointer">Create Coupon</button>
          </form>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 border-b text-slate-500 uppercase">
                <tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Discount</th><th className="px-4 py-3">Used</th><th className="px-4 py-3">Active</th><th className="px-4 py-3 text-right">Delete</th></tr>
              </thead>
              <tbody className="divide-y">
                {coupons.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-mono font-bold">{c.code}</td>
                    <td className="px-4 py-3">{c.discountType === "Percentage" ? `${c.value}%` : c.discountType === "FreeShipping" ? "Free Shipping" : `${c.value} EGP`}</td>
                    <td className="px-4 py-3">{c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ""}</td>
                    <td className="px-4 py-3">{c.isActive ? "Active" : "Inactive"}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={async () => { await adminService.deleteCoupon(c.id); void load(); }} className="text-rose-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "zones" && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b text-slate-500 uppercase">
              <tr><th className="px-4 py-3">Zone</th><th className="px-4 py-3">Cost (EGP)</th><th className="px-4 py-3">Free Threshold</th><th className="px-4 py-3">ETA</th><th className="px-4 py-3 text-right">Edit</th></tr>
            </thead>
            <tbody className="divide-y">
              {zones.map((z) => (
                <tr key={z.id}>
                  <td className="px-4 py-3 font-bold">{z.nameEn} ({z.nameAr})</td>
                  <td className="px-4 py-3 font-bold">{z.cost} EGP</td>
                  <td className="px-4 py-3">{z.freeShippingThreshold ? `${z.freeShippingThreshold} EGP` : "—"}</td>
                  <td className="px-4 py-3">{z.estimatedDays}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={async () => {
                        const val = Number(window.prompt(`New shipping fee for ${z.nameEn}:`, String(z.cost)));
                        if (!isNaN(val) && val >= 0) {
                          await adminService.saveShippingZone(z.id, { ...z, cost: val });
                          toast.success("Shipping zone updated.");
                          void load();
                        }
                      }}
                      className="px-3 py-1 rounded border font-bold cursor-pointer"
                    >
                      Update Cost
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "banners" && (
        <div className="space-y-4">
          <form onSubmit={handleCreateBanner} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs">
            <input required placeholder="Headline (EN) *" value={bannerTitleEn} onChange={(e) => setBannerTitleEn(e.target.value)} className="h-9 px-3 rounded-lg border bg-white dark:bg-slate-950" />
            <input placeholder="Headline (AR)" value={bannerTitleAr} onChange={(e) => setBannerTitleAr(e.target.value)} className="h-9 px-3 rounded-lg border bg-white dark:bg-slate-950" />
            <input placeholder="Image URL" value={bannerImg} onChange={(e) => setBannerImg(e.target.value)} className="h-9 px-3 rounded-lg border bg-white dark:bg-slate-950" />
            <input placeholder="Target URL (/products)" value={bannerLink} onChange={(e) => setBannerLink(e.target.value)} className="h-9 px-3 rounded-lg border bg-white dark:bg-slate-950" />
            <button type="submit" className="h-9 rounded-lg bg-indigo-600 text-white font-bold cursor-pointer">Add Banner</button>
          </form>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {banners.map((b) => (
              <div key={b.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border flex justify-between items-center">
                <div>
                  <div className="font-bold">{b.titleEn} / {b.titleAr}</div>
                  <div className="text-[11px] text-slate-400">{b.placement} • {b.linkUrl || bannerLink}</div>
                </div>
                <button onClick={async () => { await adminService.deleteBanner(b.id); void load(); }} className="text-rose-500 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "reviews" && (
        <div className="space-y-2 text-xs">
          {reviews.map((r) => (
            <div key={r.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border flex flex-wrap justify-between items-center gap-3">
              <div>
                <div className="font-bold">{r.productName} — {r.rating} ★ ({r.status})</div>
                <div className="text-slate-500">By {r.authorName} {r.isVerifiedPurchase ? "• Verified Buyer" : ""} — "{r.comment}"</div>
              </div>
              <div className="flex gap-1">
                <button onClick={async () => { await adminService.moderateReview(r.id, "Approved"); void load(); }} className="px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 font-bold inline-flex items-center gap-1 cursor-pointer"><Check className="w-3.5 h-3.5" /> Approve</button>
                <button onClick={async () => { await adminService.moderateReview(r.id, "Rejected"); void load(); }} className="px-2.5 py-1 rounded bg-rose-50 text-rose-600 font-bold inline-flex items-center gap-1 cursor-pointer"><X className="w-3.5 h-3.5" /> Reject</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "settings" && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border divide-y text-xs">
          {settings.map((s) => (
            <div key={s.key} className="p-4 flex items-center justify-between gap-4">
              <div>
                <div className="font-mono font-bold">{s.key}</div>
                <div className="text-slate-400">{s.description}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-black text-indigo-600">{s.value}</span>
                <button
                  onClick={async () => {
                    const nextVal = window.prompt(`Update ${s.key}:`, s.value);
                    if (nextVal !== null) {
                      await adminService.upsertSetting(s.key, nextVal);
                      toast.success("Setting updated.");
                      void load();
                    }
                  }}
                  className="px-3 py-1 rounded border font-bold cursor-pointer"
                >
                  Edit
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
