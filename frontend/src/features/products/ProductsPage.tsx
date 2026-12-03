import { useState, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search, Filter, RotateCcw, Cpu, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import ProductCard from "./ProductCard";
import { productService } from "../../services/productService";

const ITEMS_PER_PAGE = 20;

export default function ProductsPage() {
  const { t, isRTL, language } = useLanguage();
  const isAr = language === "ar";
  const [searchParams, setSearchParams] = useSearchParams();

  const categoryParam = searchParams.get("categoryId");
  const brandParam = searchParams.get("brandId");
  const searchParam = searchParams.get("search");
  const sortParam = searchParams.get("sortBy");

  const [activeCategory, setActiveCategory] = useState<number | null>(categoryParam ? Number(categoryParam) : null);
  const [activeBrand, setActiveBrand] = useState<number | null>(brandParam ? Number(brandParam) : null);
  const [searchQuery, setSearchQuery] = useState(searchParam || "");
  const [activeSort, setActiveSort] = useState(sortParam || "featured");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [conditionFilter, setConditionFilter] = useState<string>("");
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [selectedSpecs, setSelectedSpecs] = useState<string[]>([]);
  const [minPrice, setMinPrice] = useState<number | "">("");
  const [maxPrice, setMaxPrice] = useState<number | "">("");
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setActiveCategory(categoryParam ? Number(categoryParam) : null);
    setActiveBrand(brandParam ? Number(brandParam) : null);
    setSearchQuery(searchParam || "");
    if (sortParam) setActiveSort(sortParam);
    setCurrentPage(1);
  }, [categoryParam, brandParam, searchParam, sortParam]);

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: () => productService.getCategories(false),
    staleTime: 60_000,
  });

  const { data: brands = [] } = useQuery({
    queryKey: ["brands"],
    queryFn: () => productService.getBrands(false),
    staleTime: 60_000,
  });

  const { data: facets } = useQuery({
    queryKey: ["product-facets", activeCategory, activeBrand, searchQuery],
    queryFn: () =>
      productService.getFacets({
        categoryId: activeCategory ?? undefined,
        brandId: activeBrand ?? undefined,
        search: searchQuery.trim() || undefined,
      }),
    staleTime: 30_000,
  });

  const mappedSort = (() => {
    switch (activeSort) {
      case "price-low":
        return { sortBy: "price", sortDir: "asc" as const };
      case "price-high":
        return { sortBy: "price", sortDir: "desc" as const };
      case "popularity":
      case "bestseller":
        return { sortBy: "popularity", sortDir: "desc" as const };
      case "rating":
        return { sortBy: "rating", sortDir: "desc" as const };
      case "name":
        return { sortBy: "name", sortDir: "asc" as const };
      default:
        return { sortBy: "newest", sortDir: "desc" as const };
    }
  })();

  const {
    data: pagedResult,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: [
      "products-catalog",
      activeCategory,
      activeBrand,
      searchQuery,
      activeSort,
      inStockOnly,
      conditionFilter,
      featuredOnly,
      selectedSpecs,
      minPrice,
      maxPrice,
      currentPage,
    ],
    queryFn: () =>
      productService.getProducts({
        categoryId: activeCategory ?? undefined,
        brandId: activeBrand ?? undefined,
        search: searchQuery.trim() || undefined,
        minPrice: minPrice === "" ? undefined : Number(minPrice),
        maxPrice: maxPrice === "" ? undefined : Number(maxPrice),
        inStock: inStockOnly || undefined,
        condition: conditionFilter || undefined,
        isFeatured: featuredOnly || undefined,
        spec: selectedSpecs.length > 0 ? selectedSpecs : undefined,
        sortBy: mappedSort.sortBy,
        sortDir: mappedSort.sortDir,
        page: currentPage,
        pageSize: ITEMS_PER_PAGE,
      }),
  });

  const items = pagedResult?.items ?? [];
  const totalCount = pagedResult?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / ITEMS_PER_PAGE));

  const toggleSpec = (name: string, value: string) => {
    const key = `${name}:${value}`;
    setCurrentPage(1);
    setSelectedSpecs((prev) =>
      prev.includes(key) ? prev.filter((x) => x !== key) : prev.length < 10 ? [...prev, key] : prev
    );
  };

  const resetAllFilters = () => {
    setActiveCategory(null);
    setActiveBrand(null);
    setSearchQuery("");
    setActiveSort("featured");
    setInStockOnly(false);
    setConditionFilter("");
    setFeaturedOnly(false);
    setSelectedSpecs([]);
    setMinPrice("");
    setMaxPrice("");
    setCurrentPage(1);
    setSearchParams({});
  };

  const activeFilterCount =
    (activeCategory ? 1 : 0) +
    (activeBrand ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (conditionFilter ? 1 : 0) +
    (featuredOnly ? 1 : 0) +
    selectedSpecs.length +
    (minPrice !== "" ? 1 : 0) +
    (maxPrice !== "" ? 1 : 0);

  return (
    <div className="pb-24 bg-slate-50 dark:bg-slate-950 min-h-screen">
      {/* Header Banner */}
      <div className="bg-slate-950 text-white py-10 sm:py-14 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <nav className="flex items-center gap-2 text-xs text-slate-400 mb-3" aria-label="Breadcrumb">
                <Link to="/" className="hover:text-white transition-colors">{t("common.home")}</Link>
                <span>/</span>
                <span className="text-white font-semibold">{t("common.catalog")}</span>
              </nav>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight flex items-center gap-3">
                <Cpu className="w-7 h-7 sm:w-8 sm:h-8 text-cyan-400 shrink-0" />
                <span>{t("products.titleHighlight")}</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1.5 max-w-xl leading-relaxed">
                {t("products.subtitle")}
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-300 bg-white/5 border border-white/10 px-4 py-2 rounded-full self-start">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <span>{t("products.showingCount", { shown: items.length, total: totalCount })}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        {/* Search & Toolbar */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className={`w-4 h-4 text-slate-400 absolute ${isRTL ? "right-4" : "left-4"} top-1/2 -translate-y-1/2`} />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder={t("products.filterPlaceholder")}
              className={`w-full h-11 ${isRTL ? "pr-11 pl-4" : "pl-11 pr-4"} rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs sm:text-sm focus:outline-none focus:border-indigo-600 shadow-sm`}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowMobileFilters(!showMobileFilters)}
              className="lg:hidden h-11 px-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <Filter className="w-4 h-4 text-indigo-600" />
              <span>{t("products.filters")} {activeFilterCount > 0 ? `(${activeFilterCount})` : ""}</span>
            </button>

            <select
              value={activeSort}
              onChange={(e) => {
                setActiveSort(e.target.value);
                setCurrentPage(1);
              }}
              className="h-11 px-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold outline-none cursor-pointer shadow-sm"
            >
              <option value="featured">{t("products.sortFeatured")}</option>
              <option value="popularity">{t("products.sortPopularity")}</option>
              <option value="rating">{t("products.sortRating")}</option>
              <option value="price-low">{t("products.sortPriceLow")}</option>
              <option value="price-high">{t("products.sortPriceHigh")}</option>
              <option value="name">{t("products.sortName")}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sidebar Filters */}
          <aside className={`lg:col-span-3 space-y-5 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm ${showMobileFilters ? "block" : "hidden lg:block"}`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <span className="font-black text-sm flex items-center gap-2">
                <Filter className="w-4 h-4 text-indigo-600" /> {t("products.filters")}
              </span>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-[11px] font-bold text-rose-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> {t("products.reset")}
                </button>
              )}
            </div>

            {/* Quick Flags */}
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => {
                    setInStockOnly(e.target.checked);
                    setCurrentPage(1);
                  }}
                />
                <span>{t("products.inStockOnly")}</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={featuredOnly}
                  onChange={(e) => {
                    setFeaturedOnly(e.target.checked);
                    setCurrentPage(1);
                  }}
                />
                <span>{t("products.featuredOnly")}</span>
              </label>
            </div>

            {/* Condition */}
            {(facets?.conditions?.length ?? 0) > 0 && (
              <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs font-black uppercase text-slate-400 block">{t("products.condition")}</span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setConditionFilter("");
                      setCurrentPage(1);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      conditionFilter === "" ? "bg-indigo-600 text-white border-indigo-600" : "border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    All
                  </button>
                  {facets!.conditions.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setConditionFilter(c);
                        setCurrentPage(1);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        conditionFilter === c ? "bg-indigo-600 text-white border-indigo-600" : "border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Categories */}
            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs font-black uppercase text-slate-400 block">{t("products.categoriesLabel")}</span>
              <div className="space-y-1 max-h-48 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory(null);
                    setCurrentPage(1);
                  }}
                  className={`w-full text-start px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    activeCategory === null ? "bg-indigo-50 dark:bg-indigo-950 text-indigo-600 font-bold" : "hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  {t("products.allElectronics")}
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setActiveCategory(cat.id);
                      setCurrentPage(1);
                    }}
                    className={`w-full text-start px-2.5 py-1.5 rounded-lg text-xs font-semibold flex justify-between cursor-pointer ${
                      activeCategory === cat.id ? "bg-indigo-50 dark:bg-indigo-950 text-indigo-600 font-bold" : "hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    <span className="truncate">{cat.name}</span>
                    <span className="text-[11px] text-slate-400">{cat.productCount}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Brands */}
            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs font-black uppercase text-slate-400 block">{t("products.brandLabel")}</span>
              <div className="space-y-1 max-h-44 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    setActiveBrand(null);
                    setCurrentPage(1);
                  }}
                  className={`w-full text-start px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    activeBrand === null ? "bg-indigo-50 dark:bg-indigo-950 text-indigo-600 font-bold" : "hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  {t("products.allBrands")}
                </button>
                {brands.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setActiveBrand(b.id);
                      setCurrentPage(1);
                    }}
                    className={`w-full text-start px-2.5 py-1.5 rounded-lg text-xs font-semibold flex justify-between cursor-pointer ${
                      activeBrand === b.id ? "bg-indigo-50 dark:bg-indigo-950 text-indigo-600 font-bold" : "hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    <span className="truncate">{b.name}</span>
                    <span className="text-[11px] text-slate-400">{b.productCount}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Price Range */}
            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs font-black uppercase text-slate-400 block">{t("products.priceEgp")}</span>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  placeholder={facets?.minPrice ? String(facets.minPrice) : t("products.min")}
                  value={minPrice}
                  onChange={(e) => {
                    setMinPrice(e.target.value === "" ? "" : Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs bg-white dark:bg-slate-950"
                />
                <input
                  type="number"
                  placeholder={facets?.maxPrice ? String(facets.maxPrice) : t("products.max")}
                  value={maxPrice}
                  onChange={(e) => {
                    setMaxPrice(e.target.value === "" ? "" : Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            {/* Dynamic Specification Facets */}
            {facets?.specifications && Object.keys(facets.specifications).length > 0 && (
              <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs font-black uppercase text-slate-400 block">{t("products.specifications")}</span>
                {Object.entries(facets.specifications).map(([specName, values]) => (
                  <div key={specName} className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">{specName}</span>
                    <div className="flex flex-wrap gap-1">
                      {values.slice(0, 6).map((val) => {
                        const key = `${specName}:${val}`;
                        const active = selectedSpecs.includes(key);
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => toggleSpec(specName, val)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border cursor-pointer ${
                              active
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                            }`}
                          >
                            {val}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>

          {/* Product Grid */}
          <div className="lg:col-span-9 space-y-6">
            {isLoading ? (
              <div className="py-24 text-center space-y-3">
                <Cpu className="w-10 h-10 text-indigo-600 animate-spin mx-auto" />
                <p className="text-xs font-bold text-slate-500">{isAr ? "جاري تحميل المنتجات..." : "Loading electronics catalog..."}</p>
              </div>
            ) : isError ? (
              <div className="py-20 text-center bg-white dark:bg-slate-900 rounded-3xl border border-rose-200 p-8 space-y-3">
                <p className="text-sm font-bold text-rose-600">{t("products.loadFailed")}</p>
                <button
                  type="button"
                  onClick={() => void refetch()}
                  className="px-5 h-10 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="py-20 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 space-y-4">
                <h3 className="text-lg font-black">{t("products.noMatchesTitle")}</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">{t("products.noMatchesDesc")}</p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-5 h-10 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                >
                  {t("products.resetAllFilters")}
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
                  {items.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 pt-4">
                    <button
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className={`w-4 h-4 ${isRTL ? "rotate-180" : ""}`} />
                    </button>
                    <span className="text-xs font-bold px-3">
                      {currentPage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={currentPage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronRight className={`w-4 h-4 ${isRTL ? "rotate-180" : ""}`} />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
