import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  ZoomIn,
  ShieldCheck,
  Truck,
  Eye,
  ShoppingBag,
  Scale,
  MessageSquare,
  Star,
  ArrowRight,
  Cpu,
  X,
  CheckCircle2,
  PackageCheck,
} from "lucide-react";
import { useShop } from "../../context/ShopContext";
import { useLanguage } from "../../context/LanguageContext";
import { productService } from "../../services/productService";
import type { ProductDetailDto, ProductReviewDto, ProductVariantDto } from "../../types/product";
import ProductCard from "./ProductCard";
import { toast } from "sonner";

export default function ProductDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const {
    products,
    addToCart,
    openCheckoutWithProduct,
    sendDirectWhatsApp,
    isWishlisted,
    toggleWishlist,
    isComparing,
    toggleCompare,
    shippingZones,
    selectedGov,
    setSelectedGov,
    isAuthenticated,
  } = useShop();

  const { t, language, isRTL } = useLanguage();
  const [product, setProduct] = useState<ProductDetailDto | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariantDto | null>(null);
  const [reviews, setReviews] = useState<ProductReviewDto[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const [loading, setLoading] = useState(true);
  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    const numericId = Number(id);
    const fetcher = !isNaN(numericId)
      ? productService.getProductById(numericId)
      : productService.getProductBySlug(id);

    fetcher
      .then(async (data) => {
        setProduct(data);
        if (data?.variants && data.variants.length > 0) {
          setSelectedVariant(data.variants.find((v) => v.isDefault) || data.variants[0]);
        } else {
          setSelectedVariant(null);
        }
        if (data?.id) {
          try {
            const rev = await productService.getReviews(data.id);
            setReviews(rev.items);
          } catch {
            setReviews([]);
          }
        }
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [id]);

  const images =
    product?.images && product.images.length > 0
      ? product.images.map((img) => img.imageUrl)
      : ["https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=1000&auto=format&fit=crop&q=80"];

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    if (reviewComment.trim().length < 5) {
      toast.error(t("productDetails.reviewTooShort"));
      return;
    }
    setSubmittingReview(true);
    try {
      const saved = await productService.submitReview({
        productId: product.id,
        rating: reviewRating,
        title: reviewTitle.trim() || undefined,
        comment: reviewComment.trim(),
      });
      setReviews((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
      setReviewTitle("");
      setReviewComment("");
      toast.success(t("productDetails.reviewPublished"));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("productDetails.reviewFailed"));
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="py-28 text-center space-y-4">
        <Cpu className="w-12 h-12 text-indigo-600 animate-spin mx-auto" />
        <h3 className="font-bold text-lg">{t("productDetails.loading")}</h3>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="py-28 text-center max-w-md mx-auto px-4 space-y-4">
        <h2 className="text-2xl font-black">{t("productDetails.notFoundTitle")}</h2>
        <p className="text-xs text-slate-500">{t("productDetails.notFoundDesc")}</p>
        <Link to="/products" className="inline-flex items-center gap-2 bg-indigo-600 text-white font-bold rounded-full px-6 py-3 text-xs">
          <span>{t("productDetails.returnCatalog")}</span>
          <ArrowRight className={`w-4 h-4 ${isRTL ? "rotate-180" : ""}`} />
        </Link>
      </div>
    );
  }

  const activePrice = selectedVariant ? selectedVariant.finalPrice : product.finalPrice;
  const originalPrice = selectedVariant ? selectedVariant.price : product.price;
  const activeSku = selectedVariant ? selectedVariant.sku : product.sku;
  const activeStock = selectedVariant
    ? (selectedVariant.availableQuantity ?? selectedVariant.stockQuantity)
    : (product.availableQuantity ?? product.stockQuantity);
  const activeInStock = selectedVariant ? selectedVariant.inStock : product.inStock;
  const activeWarranty = selectedVariant ? selectedVariant.warrantyMonths : (product.warrantyMonths ?? 12);
  const activeCondition = selectedVariant ? selectedVariant.condition : (product.condition || "New");
  const discount = originalPrice > activePrice ? Math.round(((originalPrice - activePrice) / originalPrice) * 100) : 0;

  const isFav = isWishlisted(product.id);
  const isComp = isComparing(product.id);

  const fallbackRelated = products
    .filter((p) => p.id !== product.id && (p.categoryId === product.categoryId || p.brandId === product.brandId))
    .slice(0, 4);

  return (
    <div className="pb-24 bg-slate-50 dark:bg-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <nav className="flex items-center gap-2 text-xs font-semibold text-slate-400 flex-wrap" aria-label={t("productDetails.breadcrumbAria")}>
          <Link to="/" className="hover:text-indigo-600">{t("common.home")}</Link>
          <span>/</span>
          <Link to="/products" className="hover:text-indigo-600">{t("common.catalog")}</Link>
          <span>/</span>
          <Link to={`/products?categoryId=${product.categoryId}`} className="hover:text-indigo-600">{product.categoryName}</Link>
          <span>/</span>
          <span className="text-slate-900 dark:text-white font-bold truncate max-w-xs">{product.name}</span>
        </nav>
      </div>

      <section className="pt-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Gallery Column */}
            <div className="lg:col-span-6 space-y-4">
              <div className="relative aspect-square w-full rounded-3xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex items-center justify-center shadow-sm">
                <img
                  key={activeImgIndex}
                  src={images[activeImgIndex]}
                  alt={product.name}
                  className="max-h-full max-w-full object-contain cursor-zoom-in"
                  onClick={() => setIsLightboxOpen(true)}
                />
                <div className={`absolute top-4 ${isRTL ? "right-4" : "left-4"} flex flex-col gap-1.5`}>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-900/80 text-white">
                    {activeCondition}
                  </span>
                  {discount > 0 && (
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-600 text-white">
                      {discount}% OFF
                    </span>
                  )}
                </div>
                <div className={`absolute top-4 ${isRTL ? "left-4" : "right-4"} flex items-center gap-2`}>
                  <button
                    type="button"
                    className={`w-10 h-10 rounded-full bg-white/90 dark:bg-slate-800 shadow border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer ${
                      isFav ? "text-rose-500" : "text-slate-400"
                    }`}
                    onClick={() => toggleWishlist(product.id)}
                  >
                    <Heart className={`w-5 h-5 ${isFav ? "fill-current" : ""}`} />
                  </button>
                  <button
                    type="button"
                    className="w-10 h-10 rounded-full bg-white/90 dark:bg-slate-800 shadow border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"
                    onClick={() => setIsLightboxOpen(true)}
                  >
                    <ZoomIn className="w-5 h-5" />
                  </button>
                </div>

                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 dark:bg-slate-800 shadow flex items-center justify-center cursor-pointer"
                      onClick={() => setActiveImgIndex((p) => (p - 1 + images.length) % images.length)}
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 dark:bg-slate-800 shadow flex items-center justify-center cursor-pointer"
                      onClick={() => setActiveImgIndex((p) => (p + 1) % images.length)}
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>

              {images.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto py-1">
                  {images.map((imgUrl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveImgIndex(idx)}
                      className={`w-16 h-16 rounded-xl border-2 p-1 bg-white dark:bg-slate-900 shrink-0 cursor-pointer ${
                        activeImgIndex === idx ? "border-indigo-600" : "border-slate-200 dark:border-slate-800 opacity-60"
                      }`}
                    >
                      <img src={imgUrl} alt="" className="w-full h-full object-contain" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Purchase Column */}
            <div className="lg:col-span-6 space-y-5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800">{product.categoryName}</span>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 dark:bg-indigo-950 text-indigo-600">{product.brandName}</span>
                {activeInStock ? (
                  <span className="text-xs text-emerald-600 font-extrabold flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    {t("productDetails.activeStock", { count: activeStock })}
                  </span>
                ) : (
                  <span className="text-xs text-rose-600 font-extrabold">{t("productDetails.outOfStock")}</span>
                )}
              </div>

              <div>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white leading-tight">{product.name}</h1>
                <div className="flex items-center gap-3 text-xs text-slate-400 mt-2 font-mono">
                  <span>SKU: {activeSku}</span>
                  <span>•</span>
                  <span>{activeWarranty > 0 ? t("productDetails.warrantyMonths", { count: activeWarranty }) : t("productDetails.noWarranty")}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <div className="flex items-center text-amber-400">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${
                        i < Math.round(product.averageRating || 0) ? "fill-amber-400 text-amber-400" : "text-slate-300"
                      }`}
                    />
                  ))}
                </div>
                <span className="font-bold">{(product.averageRating ?? 0).toFixed(1)} / 5.0</span>
                <span className="text-slate-400">{t("productDetails.reviewCount", { count: product.reviewCount ?? reviews.length })}</span>
              </div>

              {/* Variants Selector */}
              {product.variants && product.variants.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase text-slate-500 block">{t("productDetails.configuration")}</span>
                  <div className="flex flex-wrap gap-2">
                    {product.variants.map((v) => {
                      const active = selectedVariant?.id === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setSelectedVariant(v);
                            setQuantity(1);
                          }}
                          className={`px-3 py-2 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                            active
                              ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200 ring-1 ring-indigo-500"
                              : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300"
                          }`}
                        >
                          <div className="font-bold">{v.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {v.finalPrice.toLocaleString()} EGP {!v.inStock ? "• Out of Stock" : ""}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Price Box */}
              <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-800">
                <div className="flex items-baseline gap-3">
                  <span className="text-3xl font-black">
                    {activePrice.toLocaleString()} <span className="text-sm text-slate-500">{t("common.egp")}</span>
                  </span>
                  {originalPrice > activePrice && (
                    <s className="text-sm text-slate-400">{originalPrice.toLocaleString()} EGP</s>
                  )}
                </div>
                {discount > 0 && (
                  <div className="text-xs font-bold text-emerald-600 mt-1">
                    Save {(originalPrice - activePrice).toLocaleString()} EGP today
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-200/60 text-xs">
                <div className="flex items-start gap-2">
                  <Eye className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block">{t("productDetails.inspectTitle")}</strong>
                    <span className="text-[11px] text-slate-600 dark:text-slate-300">{t("productDetails.inspectDesc")}</span>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block">{activeWarranty} Months Warranty</strong>
                    <span className="text-[11px] text-slate-600 dark:text-slate-300">{t("productDetails.warrantyDesc")}</span>
                  </div>
                </div>
              </div>

              {/* Quantity & Actions */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="flex items-center border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 h-12">
                    <button
                      type="button"
                      className="w-10 h-full font-bold cursor-pointer"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    >
                      -
                    </button>
                    <span className="w-10 text-center text-sm font-extrabold">{quantity}</span>
                    <button
                      type="button"
                      className="w-10 h-full font-bold cursor-pointer"
                      onClick={() => setQuantity((q) => Math.min(10, activeStock, q + 1))}
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={!activeInStock}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold h-12 rounded-xl flex items-center justify-center gap-2 cursor-pointer disabled:bg-slate-400"
                    onClick={() => addToCart(product, quantity, "", selectedVariant)}
                  >
                    <ShoppingBag className="w-5 h-5" />
                    <span>{activeInStock ? t("productDetails.addToCartQty", { qty: quantity }) : t("productDetails.outOfStock")}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => sendDirectWhatsApp(product)}
                    className="bg-[#25D366] text-white font-bold h-10 rounded-xl flex items-center justify-center gap-1.5 text-xs cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4" /> {t("productDetails.whatsappOrder")}
                  </button>
                  <button
                    type="button"
                    disabled={!activeInStock}
                    onClick={() => openCheckoutWithProduct(product)}
                    className="bg-slate-900 text-white font-bold h-10 rounded-xl text-xs cursor-pointer disabled:opacity-40"
                  >
                    {t("productDetails.instantCod")}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCompare(product.id)}
                    className={`h-10 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                      isComp ? "bg-indigo-50 border-indigo-400 text-indigo-700" : "border-slate-300 dark:border-slate-700"
                    }`}
                  >
                    <Scale className="w-4 h-4" />
                    <span>{isComp ? t("quickView.inComparison") : t("quickView.compareSpecs")}</span>
                  </button>
                </div>
              </div>

              {/* Shipping Estimator */}
              <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold flex items-center gap-1.5">
                    <Truck className="w-4 h-4 text-indigo-600" /> {t("productDetails.shippingCalc")}
                  </span>
                  <select
                    className="h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                    value={selectedGov.id}
                    onChange={(e) => {
                      const g = shippingZones.find((z) => z.id === e.target.value);
                      if (g) setSelectedGov(g);
                    }}
                  >
                    {shippingZones.map((gov) => (
                      <option key={gov.id} value={gov.id}>{language === "ar" ? gov.nameAr : gov.name}</option>
                    ))}
                  </select>
                </div>
                <p className="text-slate-500">
                  Estimated delivery to {language === "ar" ? selectedGov.nameAr : selectedGov.name}: {selectedGov.days} • Fee:{" "}
                  {selectedGov.shipping === 0 || (selectedGov.freeShippingThreshold && activePrice >= selectedGov.freeShippingThreshold)
                    ? t("common.free")
                    : `${selectedGov.shipping} ${t("common.egp")}`}
                </p>
              </div>
            </div>
          </div>

          {/* Specifications */}
          <div className="mt-14 pt-10 border-t border-slate-200 dark:border-slate-800 space-y-6">
            <h2 className="text-xl font-black flex items-center gap-2">
              <Cpu className="w-5 h-5 text-indigo-600" /> {t("productDetails.fullSpecsTitle")}
            </h2>
            {product.specifications.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {product.specifications.map((s, i) => (
                  <div key={i} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="text-[11px] font-bold text-indigo-600 uppercase block">{s.name}</span>
                    <span className="text-xs font-extrabold">{s.value}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">{t("productDetails.specsPending")}</p>
            )}
            {product.description && (
              <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                <h3 className="font-bold text-sm">{t("productDetails.overviewTitle")}</h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {product.description}
                </p>
              </div>
            )}
          </div>

          {/* Compatible Accessories */}
          {product.relatedProducts && product.relatedProducts.length > 0 && (
            <div className="mt-12 pt-8 border-t border-slate-200 dark:border-slate-800">
              <h2 className="text-xl font-black mb-4 flex items-center gap-2">
                <PackageCheck className="w-5 h-5 text-indigo-600" /> Compatible Accessories & Bundles
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {product.relatedProducts.map((rp) => (
                  <Link
                    key={rp.id}
                    to={`/products/${rp.id}`}
                    className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 transition-colors"
                  >
                    <span className="text-[10px] font-bold uppercase text-indigo-600">{rp.relationType}</span>
                    {rp.primaryImageUrl && (
                      <img src={rp.primaryImageUrl} alt={rp.name} className="h-24 mx-auto object-contain my-2" />
                    )}
                    <div className="font-bold text-xs line-clamp-2">{rp.name}</div>
                    <div className="text-sm font-black mt-1">{rp.finalPrice.toLocaleString()} EGP</div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Customer Reviews */}
          <div className="mt-14 pt-10 border-t border-slate-200 dark:border-slate-800 space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-xl font-black">{t("productDetails.customerReviews", { count: reviews.length })}</h2>
              <div className="text-xs text-slate-500">{t("productDetails.verifiedBuyerBadge")}</div>
            </div>

            {isAuthenticated && (
              <form onSubmit={handleSubmitReview} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="font-bold text-xs">{t("productDetails.writeReview")}</div>
                <div className="flex items-center gap-3 flex-wrap">
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-bold bg-white dark:bg-slate-950"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>{t("productDetails.stars", { count: n })}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder={t("productDetails.reviewHeadlinePlaceholder")}
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    className="flex-1 min-w-[200px] h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs bg-white dark:bg-slate-950"
                  />
                </div>
                <textarea
                  required
                  rows={3}
                  placeholder={t("productDetails.reviewBodyPlaceholder")}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs bg-white dark:bg-slate-950"
                />
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="px-5 h-9 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {submittingReview ? t("common.submitting") : t("productDetails.publishReview")}
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reviews.length === 0 ? (
                <p className="text-xs text-slate-400">{t("productDetails.noReviews")}</p>
              ) : (
                reviews.map((rev) => (
                  <div key={rev.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{rev.authorName}</span>
                        {rev.isVerifiedPurchase && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3" /> Verified Purchase
                          </span>
                        )}
                      </div>
                      <span className="text-amber-500 font-bold">{rev.rating} ★</span>
                    </div>
                    {rev.title && <div className="font-bold text-xs">{rev.title}</div>}
                    <p className="text-xs text-slate-600 dark:text-slate-300">{rev.comment}</p>
                    <div className="text-[10px] text-slate-400">{new Date(rev.createdAt).toLocaleDateString()}</div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Similar Hardware */}
          {fallbackRelated.length > 0 && (
            <div className="mt-14 pt-10 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-black">{t("productDetails.relatedTitle")}</h2>
                <Link to="/products" className="text-xs font-bold text-indigo-600 hover:underline">
                  {t("productDetails.browseAll")} →
                </Link>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {fallbackRelated.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {isLightboxOpen && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col justify-between p-4 sm:p-6">
          <div className="flex justify-between items-center text-white">
            <span className="font-bold text-sm">{product.name}</span>
            <button onClick={() => setIsLightboxOpen(false)} className="p-2 rounded-full bg-white/10 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center">
            <img src={images[activeImgIndex]} alt={product.name} className="max-h-[75vh] max-w-[90vw] object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
