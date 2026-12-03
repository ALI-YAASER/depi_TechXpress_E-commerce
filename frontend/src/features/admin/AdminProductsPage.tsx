import { useState, useEffect, useCallback } from "react";
import { Package, Plus, Edit3, Archive, Search, X, Trash2 } from "lucide-react";
import { productService, type ProductUpsertPayload, type ProductVariantPayload } from "../../services/productService";
import type { ProductListItemDto, CategoryDto, BrandDto } from "../../types/product";
import { useShop } from "../../context/ShopContext";
import { useLanguage } from "../../context/LanguageContext";
import { toast } from "sonner";

export default function AdminProductsPage() {
  const { t } = useLanguage();
  const { hasPermission } = useShop();
  const canManage = hasPermission("products.manage");

  const [products, setProducts] = useState<ProductListItemDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [brands, setBrands] = useState<BrandDto[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    sku: "",
    description: "",
    price: 0,
    discountPrice: "" as string | number,
    stockQuantity: 10,
    categoryId: 0,
    brandId: 0,
    warrantyMonths: 12,
    condition: "New",
    lowStockThreshold: "" as string | number,
    isFeatured: false,
    isActive: true,
    imageUrls: [""],
    specs: [{ name: "", value: "" }],
    variants: [] as ProductVariantPayload[],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, cats, brs] = await Promise.all([
        productService.getProducts({ search: search || undefined, page, pageSize: 20, includeInactive: true }),
        productService.getCategories(true),
        productService.getBrands(true),
      ]);
      setProducts(prodRes.items);
      setTotalCount(prodRes.totalCount);
      setCategories(cats);
      setBrands(brs);
    } catch {
      toast.error(t("adminProd.failedLoad"));
    } finally {
      setLoading(false);
    }
  }, [search, page, t]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      name: "",
      sku: "",
      description: "",
      price: 0,
      discountPrice: "",
      stockQuantity: 10,
      categoryId: categories[0]?.id || 0,
      brandId: brands[0]?.id || 0,
      warrantyMonths: 12,
      condition: "New",
      lowStockThreshold: "",
      isFeatured: false,
      isActive: true,
      imageUrls: [""],
      specs: [{ name: "Processor", value: "" }],
      variants: [],
    });
    setModalOpen(true);
  };

  const openEdit = async (id: number) => {
    try {
      const detail = await productService.getProductById(id);
      if (!detail) return;
      setEditingId(id);
      setForm({
        name: detail.name,
        sku: detail.sku,
        description: detail.description || "",
        price: detail.price,
        discountPrice: detail.discountPrice ?? "",
        stockQuantity: detail.stockQuantity,
        categoryId: detail.categoryId,
        brandId: detail.brandId,
        warrantyMonths: detail.warrantyMonths ?? 12,
        condition: detail.condition || "New",
        lowStockThreshold: detail.lowStockThreshold ?? "",
        isFeatured: Boolean(detail.isFeatured),
        isActive: detail.isActive,
        imageUrls: detail.images.length > 0 ? detail.images.map((i) => i.imageUrl) : [""],
        specs: detail.specifications.length > 0 ? detail.specifications : [{ name: "", value: "" }],
        variants: (detail.variants || []).map((v) => ({
          id: v.id,
          sku: v.sku,
          name: v.name,
          color: v.color || undefined,
          storage: v.storage || undefined,
          memory: v.memory || undefined,
          condition: v.condition,
          warrantyMonths: v.warrantyMonths,
          price: v.price,
          discountPrice: v.discountPrice,
          stockQuantity: v.stockQuantity,
          isDefault: v.isDefault,
          isActive: v.isActive,
        })),
      });
      setModalOpen(true);
    } catch {
      toast.error(t("adminProd.failedDetails"));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const images = form.imageUrls
        .map((u) => u.trim())
        .filter(Boolean)
        .map((url, idx) => ({ imageUrl: url, isPrimary: idx === 0, sortOrder: idx }));
      const specifications = form.specs
        .filter((s) => s.name.trim() && s.value.trim())
        .map((s) => ({ name: s.name.trim(), value: s.value.trim() }));

      const payload: ProductUpsertPayload = {
        name: form.name.trim(),
        sku: form.sku.trim() || undefined,
        description: form.description.trim() || undefined,
        price: Number(form.price),
        discountPrice: form.discountPrice === "" ? null : Number(form.discountPrice),
        stockQuantity: Number(form.stockQuantity),
        categoryId: Number(form.categoryId),
        brandId: Number(form.brandId),
        warrantyMonths: Number(form.warrantyMonths),
        condition: form.condition,
        lowStockThreshold: form.lowStockThreshold === "" ? null : Number(form.lowStockThreshold),
        isFeatured: form.isFeatured,
        isActive: form.isActive,
        images,
        specifications,
        variants: form.variants.filter((v) => v.name.trim()),
      };

      if (editingId) {
        await productService.updateProduct(editingId, payload);
        toast.success(t("adminProd.updated"));
      } else {
        await productService.createProduct(payload);
        toast.success(t("adminProd.created"));
      }
      setModalOpen(false);
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("adminProd.failedSave"));
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveOrDelete = async (p: ProductListItemDto) => {
    if (!window.confirm(t("adminProd.archiveConfirm", { name: p.name }))) return;
    try {
      await productService.deleteProduct(p.id);
      toast.success(t("adminProd.archivedDeleted"));
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("adminProd.failedDelete"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Package className="w-6 h-6 text-indigo-600" /> {t("adminProd.heading")}
          </h1>
          <p className="text-xs text-slate-500 mt-1">{t("adminProd.subheading")}</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              placeholder={t("adminProd.searchPlaceholder")}
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              className="h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs w-60"
            />
          </div>
          {canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> {t("adminProd.addProduct")}
            </button>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-bold">{t("adminProd.product")}</th>
              <th className="px-4 py-3 font-bold">{t("adminProd.categoryBrand")}</th>
              <th className="px-4 py-3 font-bold">{t("adminProd.price")}</th>
              <th className="px-4 py-3 font-bold">{t("adminProd.available")}</th>
              <th className="px-4 py-3 font-bold">{t("adminProd.warrantyCond")}</th>
              <th className="px-4 py-3 font-bold">{t("adminProd.status")}</th>
              <th className="px-4 py-3 font-bold text-right">{t("adminProd.actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">{t("adminProd.loadingCatalog")}</td></tr>
            ) : products.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">{t("adminProd.noProducts")}</td></tr>
            ) : (
              products.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900 dark:text-white">{p.name}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{p.sku}</div>
                  </td>
                  <td className="px-4 py-3">{p.categoryName} / {p.brandName}</td>
                  <td className="px-4 py-3 font-bold">{p.finalPrice.toLocaleString()} EGP</td>
                  <td className="px-4 py-3 font-bold">{p.availableQuantity ?? p.stockQuantity}</td>
                  <td className="px-4 py-3">{p.warrantyMonths ?? 12}m • {t(`condition.${p.condition ?? "New"}`)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.isActive !== false ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                      {p.isActive !== false ? t("adminProd.active") : t("adminProd.archived")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {canManage && (
                      <>
                        <button onClick={() => openEdit(p.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold cursor-pointer">
                          <Edit3 className="w-3.5 h-3.5" /> {t("adminProd.edit")}
                        </button>
                        <button onClick={() => handleArchiveOrDelete(p)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 font-bold cursor-pointer">
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalCount > 20 && (
        <div className="flex justify-between items-center text-xs text-slate-500">
          <span>{t("adminProd.showingPage", { page, pages: Math.ceil(totalCount / 20), total: totalCount })}</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1 rounded-lg border disabled:opacity-40 cursor-pointer">{t("adminProd.prev")}</button>
            <button disabled={page * 20 >= totalCount} onClick={() => setPage((p) => p + 1)} className="px-3 py-1 rounded-lg border disabled:opacity-40 cursor-pointer">{t("adminProd.next")}</button>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 border border-slate-200 dark:border-slate-800">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="font-black text-base">{editingId ? t("adminProd.editProduct") : t("adminProd.createProduct")}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold block mb-1">{t("adminProd.name")}</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="font-bold block mb-1">{t("adminProd.skuAuto")}</label>
                <input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono" />
              </div>
              <div>
                <label className="font-bold block mb-1">{t("adminProd.category")}</label>
                <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: Number(e.target.value) })} className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">{t("adminProd.brand")}</label>
                <select value={form.brandId} onChange={(e) => setForm({ ...form, brandId: Number(e.target.value) })} className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                  {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">{t("adminProd.priceEgp")}</label>
                <input type="number" step="0.01" required min={0.01} value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="font-bold block mb-1">{t("adminProd.discountPriceOptional")}</label>
                <input type="number" step="0.01" value={form.discountPrice} onChange={(e) => setForm({ ...form, discountPrice: e.target.value })} className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="font-bold block mb-1">{t("adminProd.stockQuantity")}</label>
                <input type="number" min={0} required value={form.stockQuantity} onChange={(e) => setForm({ ...form, stockQuantity: Number(e.target.value) })} className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold block mb-1">{t("adminProd.warrantyMonths")}</label>
                  <input type="number" min={0} max={120} value={form.warrantyMonths} onChange={(e) => setForm({ ...form, warrantyMonths: Number(e.target.value) })} className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950" />
                </div>
                <div>
                  <label className="font-bold block mb-1">{t("adminProd.condition")}</label>
                  <select value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })} className="w-full h-9 px-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                    <option value="New">{t("condition.New")}</option>
                    <option value="OpenBox">{t("condition.OpenBox")}</option>
                    <option value="Refurbished">{t("condition.Refurbished")}</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="text-xs">
              <label className="font-bold block mb-1">{t("adminProd.description")}</label>
              <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950" />
            </div>

            <div className="flex gap-4 text-xs">
              <label className="flex items-center gap-2 font-bold cursor-pointer">
                <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> {t("adminProd.activeCheckbox")}
              </label>
              <label className="flex items-center gap-2 font-bold cursor-pointer">
                <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} /> {t("adminProd.featuredCheckbox")}
              </label>
            </div>

            {/* Images */}
            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="font-bold">{t("adminProd.productImages")}</span>
                <button type="button" onClick={() => setForm({ ...form, imageUrls: [...form.imageUrls, ""] })} className="text-indigo-600 font-bold cursor-pointer">{t("adminProd.addImage")}</button>
              </div>
              {form.imageUrls.map((url, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    value={url}
                    placeholder={t("adminProd.imagePlaceholder")}
                    onChange={(e) => {
                      const next = [...form.imageUrls];
                      next[idx] = e.target.value;
                      setForm({ ...form, imageUrls: next });
                    }}
                    className="flex-1 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                  />
                  {form.imageUrls.length > 1 && (
                    <button type="button" onClick={() => setForm({ ...form, imageUrls: form.imageUrls.filter((_, i) => i !== idx) })} className="text-rose-500 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  )}
                </div>
              ))}
            </div>

            {/* Specifications */}
            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="font-bold">{t("adminProd.technicalSpecs")}</span>
                <button type="button" onClick={() => setForm({ ...form, specs: [...form.specs, { name: "", value: "" }] })} className="text-indigo-600 font-bold cursor-pointer">{t("adminProd.addSpec")}</button>
              </div>
              {form.specs.map((s, idx) => (
                <div key={idx} className="flex gap-2">
                  <input placeholder={t("adminProd.specNamePlaceholder")} value={s.name} onChange={(e) => { const next = [...form.specs]; next[idx] = { ...s, name: e.target.value }; setForm({ ...form, specs: next }); }} className="w-1/3 h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950" />
                  <input placeholder={t("adminProd.valuePlaceholder")} value={s.value} onChange={(e) => { const next = [...form.specs]; next[idx] = { ...s, value: e.target.value }; setForm({ ...form, specs: next }); }} className="flex-1 h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950" />
                  <button type="button" onClick={() => setForm({ ...form, specs: form.specs.filter((_, i) => i !== idx) })} className="text-rose-500 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
            </div>

            {/* Variants */}
            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="font-bold">{t("adminProd.hardwareVariants")}</span>
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      variants: [
                        ...form.variants,
                        { name: "", condition: form.condition, warrantyMonths: form.warrantyMonths, price: form.price, stockQuantity: 5, isDefault: form.variants.length === 0, isActive: true },
                      ],
                    })
                  }
                  className="text-indigo-600 font-bold cursor-pointer"
                >
                  {t("adminProd.addVariant")}
                </button>
              </div>
              {form.variants.map((v, idx) => (
                <div key={idx} className="grid grid-cols-5 gap-2 items-center">
                  <input placeholder={t("adminProd.variantNamePlaceholder")} value={v.name} onChange={(e) => { const next = [...form.variants]; next[idx] = { ...v, name: e.target.value }; setForm({ ...form, variants: next }); }} className="col-span-2 h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950" />
                  <input type="number" placeholder={t("adminProd.pricePlaceholder")} value={v.price} onChange={(e) => { const next = [...form.variants]; next[idx] = { ...v, price: Number(e.target.value) }; setForm({ ...form, variants: next }); }} className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950" />
                  <input type="number" placeholder={t("adminProd.stockPlaceholder")} value={v.stockQuantity} onChange={(e) => { const next = [...form.variants]; next[idx] = { ...v, stockQuantity: Number(e.target.value) }; setForm({ ...form, variants: next }); }} className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950" />
                  <button type="button" onClick={() => setForm({ ...form, variants: form.variants.filter((_, i) => i !== idx) })} className="text-rose-500 justify-self-end cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer">{t("adminProd.cancel")}</button>
              <button type="submit" disabled={saving} className="px-5 h-9 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50">
                {saving ? t("adminProd.saving") : t("adminProd.saveProduct")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
