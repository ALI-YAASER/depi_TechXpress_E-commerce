import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
  useCallback,
} from "react";
import type { ProductDetailDto, ProductListItemDto, ProductVariantDto } from "../types/product";
import type { CartItem, GovernorateShipping } from "../types/cart";
import { EGYPT_GOVERNORATES } from "../types/cart";
import type { UserDto } from "../types/auth";
import { authService } from "../services/authService";
import { productService } from "../services/productService";
import { cartService } from "../services/cartService";
import { orderService } from "../services/orderService";
import { enterpriseService } from "../services/enterpriseService";
import { toast } from "sonner";

interface ShopContextType {
  products: ProductListItemDto[];
  isLoadingProducts: boolean;
  refreshProducts: () => Promise<void>;

  cart: CartItem[];
  addToCart: (
    product: ProductListItemDto | ProductDetailDto,
    qty?: number,
    color?: string,
    variant?: ProductVariantDto | null
  ) => void;
  updateCartQty: (productId: number, delta: number, productVariantId?: number | null) => void;
  removeFromCart: (productId: number, productVariantId?: number | null) => void;
  clearCart: () => void;
  syncCartToBackend: () => Promise<boolean>;
  totalCartCount: number;
  cartSubtotal: number;
  isFreeShipping: boolean;
  shippingFee: number;
  cartTotal: number;

  wishlist: number[];
  toggleWishlist: (productId: number) => void;
  isWishlisted: (productId: number) => boolean;

  compareList: number[];
  toggleCompare: (productId: number) => void;
  isComparing: (productId: number) => boolean;
  clearCompare: () => void;

  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isWishlistOpen: boolean;
  setIsWishlistOpen: (open: boolean) => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (open: boolean) => void;
  isCheckoutOpen: boolean;
  setIsCheckoutOpen: (open: boolean) => void;
  quickProduct: ProductDetailDto | null;
  setQuickProduct: (prod: ProductDetailDto | null) => void;
  openQuickViewById: (productId: number) => Promise<void>;
  openCheckoutWithProduct: (product: ProductListItemDto | ProductDetailDto) => void;

  shippingZones: GovernorateShipping[];
  selectedGov: GovernorateShipping;
  setSelectedGov: (gov: GovernorateShipping) => void;

  user: UserDto | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  hasPermission: (permission: string) => boolean;
  logout: () => void;
  refreshUser: () => Promise<void>;

  sendDirectWhatsApp: (product?: ProductListItemDto | ProductDetailDto | null) => void;
}

const ShopContext = createContext<ShopContextType | null>(null);

const CART_STORAGE_KEY = "techxpress_cart";
const WISHLIST_STORAGE_KEY = "techxpress_wishlist";
const COMPARE_STORAGE_KEY = "techxpress_compare";

function mapBackendCart(items: NonNullable<Awaited<ReturnType<typeof cartService.getCart>>>["items"]): CartItem[] {
  return items.map((i) => ({
    id: i.id,
    productId: i.productId,
    productVariantId: i.productVariantId,
    variantName: i.variantName,
    name: i.name,
    slug: i.slug,
    sku: i.sku,
    imageUrl: i.imageUrl,
    price: i.unitPrice,
    originalPrice: i.originalPrice,
    quantity: i.quantity,
    stockQuantity: i.stockQuantity,
    isAvailable: i.isAvailable,
  }));
}

export function ShopProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<ProductListItemDto[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState<boolean>(true);
  const [shippingZones, setShippingZones] = useState<GovernorateShipping[]>(EGYPT_GOVERNORATES);
  const [selectedGov, setSelectedGov] = useState<GovernorateShipping>(EGYPT_GOVERNORATES[0]);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [compareList, setCompareList] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(COMPARE_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [quickProduct, setQuickProduct] = useState<ProductDetailDto | null>(null);
  const [user, setUser] = useState<UserDto | null>(() => authService.getStoredUser());

  const refreshUser = useCallback(async () => {
    if (!authService.isAuthenticated()) {
      setUser(null);
      return;
    }

    const me = await authService.getMe();
    setUser(me);
    if (!me) return;

    // Merge guest local cart + load authoritative server cart
    try {
      let currentLocal: CartItem[] = [];
      try {
        const raw = localStorage.getItem(CART_STORAGE_KEY);
        currentLocal = raw ? JSON.parse(raw) : [];
      } catch {
        currentLocal = [];
      }
      const unlinked = currentLocal.filter((c) => !c.id);
      if (unlinked.length > 0) {
        const merged = await cartService.mergeCart(
          unlinked.map((c) => ({
            productId: c.productId,
            productVariantId: c.productVariantId ?? null,
            quantity: c.quantity,
          }))
        );
        if (merged?.items) {
          setCart(mapBackendCart(merged.items));
        }
      } else {
        const backendCart = await cartService.getCart();
        if (backendCart?.items) {
          setCart(mapBackendCart(backendCart.items));
        }
      }
    } catch {
      // preserve local cart on temporary error
    }

    // Merge local wishlist + load authoritative server wishlist
    try {
      let localWishlist: number[] = [];
      try {
        const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
        localWishlist = raw ? JSON.parse(raw) : [];
      } catch {
        localWishlist = [];
      }
      const serverWishlist = localWishlist.length > 0
        ? await enterpriseService.mergeWishlist(localWishlist)
        : await enterpriseService.getWishlist();
      setWishlist(serverWishlist.map((p) => p.id));
    } catch {
      // ignore wishlist sync failure
    }
  }, []);

  const refreshProducts = useCallback(async () => {
    setIsLoadingProducts(true);
    try {
      const firstPage = await productService.getProducts({ page: 1, pageSize: 50 });
      let allItems = [...firstPage.items];
      const totalPages = Math.ceil(firstPage.totalCount / 50);
      if (totalPages > 1) {
        const rest = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, idx) =>
            productService.getProducts({ page: idx + 2, pageSize: 50 })
          )
        );
        rest.forEach((r) => {
          allItems = allItems.concat(r.items);
        });
      }
      setProducts(allItems);
    } catch {
      setProducts([]);
    } finally {
      setIsLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null);
    };
    window.addEventListener("techxpress:unauthorized", onUnauthorized);
    return () => window.removeEventListener("techxpress:unauthorized", onUnauthorized);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (!active) return;
      void refreshProducts();
      void refreshUser();
      try {
        const zones = await orderService.getShippingZones();
        if (active && zones.length > 0) {
          const mapped: GovernorateShipping[] = zones.map((z) => ({
            id: z.code.toLowerCase(),
            zoneId: z.id,
            name: z.nameEn,
            nameAr: z.nameAr,
            shipping: z.cost,
            freeShippingThreshold: z.freeShippingThreshold,
            days: z.estimatedDays,
          }));
          setShippingZones(mapped);
          setSelectedGov(mapped[0]);
        }
      } catch {
        // fallback to default EGYPT_GOVERNORATES until API is up
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshProducts, refreshUser]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // storage error
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // storage error
    }
  }, [wishlist]);

  useEffect(() => {
    try {
      localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(compareList));
    } catch {
      // storage error
    }
  }, [compareList]);

  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const threshold = selectedGov.freeShippingThreshold ?? 5000;
  const isFreeShipping = threshold > 0 && cartSubtotal >= threshold;
  const shippingFee = cart.length === 0 ? 0 : isFreeShipping ? 0 : selectedGov.shipping;
  const cartTotal = cartSubtotal + shippingFee;

  const addToCart = (
    product: ProductListItemDto | ProductDetailDto,
    qty = 1,
    color = "",
    variant: ProductVariantDto | null = null
  ) => {
    const availableStock = variant
      ? (variant.availableQuantity ?? variant.stockQuantity)
      : (product.availableQuantity ?? product.stockQuantity);
    const inStock = variant ? variant.inStock : product.inStock;

    if (!inStock || availableStock <= 0) {
      toast.error("This product is currently out of stock.");
      return;
    }

    const img =
      product.primaryImageUrl ||
      product.images?.find((i) => i.isPrimary)?.imageUrl ||
      product.images?.[0]?.imageUrl ||
      "";

    const price = variant
      ? (variant.finalPrice || variant.discountPrice || variant.price)
      : (product.finalPrice || product.discountPrice || product.price);
    const originalPrice = variant ? variant.price : product.price;
    const sku = variant ? variant.sku : product.sku;
    const variantId = variant?.id ?? null;
    const variantName = variant?.name ?? (color || null);

    const existing = cart.find(
      (item) => item.productId === product.id && (item.productVariantId ?? null) === variantId
    );
    const nextQty = (existing?.quantity ?? 0) + qty;
    if (nextQty > 10) {
      toast.error("You can order at most 10 of the same product.");
      return;
    }
    if (nextQty > availableStock) {
      toast.error(`Only ${availableStock} left in stock.`);
      return;
    }

    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.productId === product.id && (item.productVariantId ?? null) === variantId
      );
      if (existingIndex > -1) {
        const next = [...prev];
        next[existingIndex] = {
          ...next[existingIndex],
          quantity: next[existingIndex].quantity + qty,
        };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.id,
          productVariantId: variantId,
          variantName,
          name: product.name,
          slug: product.slug,
          sku,
          imageUrl: img || undefined,
          price,
          originalPrice,
          quantity: qty,
          stockQuantity: availableStock,
          isAvailable: inStock,
          selectedColor: color,
        },
      ];
    });

    if (authService.isAuthenticated()) {
      cartService.addItem(product.id, qty, variantId).then((res) => {
        if (res?.items) {
          setCart(mapBackendCart(res.items));
        }
      });
    }

    toast.success(`Added "${product.name.slice(0, 32)}..." to cart`);
    setIsCartOpen(true);
  };

  const updateCartQty = (productId: number, delta: number, productVariantId?: number | null) => {
    const item = cart.find(
      (i) => i.productId === productId && (productVariantId === undefined || (i.productVariantId ?? null) === (productVariantId ?? null))
    );
    if (!item) return;

    const nextQty = item.quantity + delta;
    if (nextQty > 10) {
      toast.error("You can order at most 10 of the same product.");
      return;
    }
    if (item.stockQuantity !== undefined && nextQty > item.stockQuantity) {
      toast.error(`Only ${item.stockQuantity} left in stock.`);
      return;
    }

    if (authService.isAuthenticated() && item.id) {
      if (nextQty > 0) {
        void cartService.updateItem(item.id, nextQty);
      } else {
        void cartService.removeItem(item.id);
      }
    }

    setCart((prev) =>
      prev
        .map((it) => {
          const match =
            it.productId === productId &&
            (productVariantId === undefined || (it.productVariantId ?? null) === (productVariantId ?? null));
          if (match) {
            return nextQty > 0 ? { ...it, quantity: nextQty } : null;
          }
          return it;
        })
        .filter((it): it is CartItem => it !== null)
    );
  };

  const removeFromCart = (productId: number, productVariantId?: number | null) => {
    const item = cart.find(
      (i) => i.productId === productId && (productVariantId === undefined || (i.productVariantId ?? null) === (productVariantId ?? null))
    );
    if (item && authService.isAuthenticated() && item.id) {
      void cartService.removeItem(item.id);
    }
    setCart((prev) =>
      prev.filter(
        (it) =>
          !(
            it.productId === productId &&
            (productVariantId === undefined || (it.productVariantId ?? null) === (productVariantId ?? null))
          )
      )
    );
    toast.info("Item removed from cart");
  };

  const clearCart = () => {
    if (authService.isAuthenticated()) {
      void cartService.clearCart();
    }
    setCart([]);
  };

  const syncCartToBackend = async (): Promise<boolean> => {
    if (!authService.isAuthenticated() || cart.length === 0) return true;
    try {
      const unlinked = cart.filter((c) => !c.id);
      if (unlinked.length > 0) {
        const merged = await cartService.mergeCart(
          unlinked.map((i) => ({
            productId: i.productId,
            productVariantId: i.productVariantId ?? null,
            quantity: i.quantity,
          }))
        );
        if (merged?.items) {
          setCart(mapBackendCart(merged.items));
          return true;
        }
      }
      const updated = await cartService.getCart();
      if (updated?.items) {
        setCart(mapBackendCart(updated.items));
      }
      return true;
    } catch {
      return false;
    }
  };

  const toggleWishlist = (productId: number) => {
    const exists = wishlist.includes(productId);
    setWishlist((prev) => (exists ? prev.filter((id) => id !== productId) : [...prev, productId]));
    if (authService.isAuthenticated()) {
      if (exists) void enterpriseService.removeFromWishlist(productId).catch(() => {});
      else void enterpriseService.addToWishlist(productId).catch(() => {});
    }
    if (exists) toast.info("Removed from Wishlist");
    else toast.success("Saved to Wishlist");
  };

  const isWishlisted = (productId: number) => wishlist.includes(productId);

  const toggleCompare = (productId: number) => {
    setCompareList((prev) => {
      if (prev.includes(productId)) {
        toast.info("Removed from Compare list");
        return prev.filter((id) => id !== productId);
      }
      if (prev.length >= 4) {
        toast.error("You can compare up to 4 devices at a time.");
        return prev;
      }
      toast.success("Added to Device Comparison");
      return [...prev, productId];
    });
  };

  const isComparing = (productId: number) => compareList.includes(productId);
  const clearCompare = () => setCompareList([]);

  const openQuickViewById = async (productId: number) => {
    try {
      const full = await productService.getProductById(productId);
      setQuickProduct(full);
    } catch {
      toast.error("Failed to load product details");
    }
  };

  const openCheckoutWithProduct = (product: ProductListItemDto | ProductDetailDto) => {
    const inCart = cart.some((i) => i.productId === product.id);
    if (!inCart) {
      addToCart(product, 1);
    }
    setIsCheckoutOpen(true);
  };

  const logout = () => {
    authService.logout();
    setUser(null);
    toast.info("You have logged out.");
  };

  const sendDirectWhatsApp = (product?: ProductListItemDto | ProductDetailDto | null) => {
    const text = product
      ? `Hello TechXpress Support, I would like to inquire about *${product.name}* (SKU: ${product.sku}) priced at *${product.finalPrice.toLocaleString()} EGP*. Please confirm availability and delivery.`
      : `Hello TechXpress Support, I would like technical guidance regarding choosing electronics from your store.`;
    const url = `https://wa.me/201065712366?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank");
  };

  const isAuthenticated = Boolean(user) || authService.isAuthenticated();
  const isAdmin = Boolean(user?.roles?.some((r) => r !== "Customer"));
  const hasPermission = (permission: string) => authService.hasPermission(user, permission);

  return (
    <ShopContext.Provider
      value={{
        products,
        isLoadingProducts,
        refreshProducts,
        cart,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        syncCartToBackend,
        totalCartCount,
        cartSubtotal,
        isFreeShipping,
        shippingFee,
        cartTotal,
        wishlist,
        toggleWishlist,
        isWishlisted,
        compareList,
        toggleCompare,
        isComparing,
        clearCompare,
        isCartOpen,
        setIsCartOpen,
        isWishlistOpen,
        setIsWishlistOpen,
        isSearchOpen,
        setIsSearchOpen,
        isMobileMenuOpen,
        setIsMobileMenuOpen,
        isCheckoutOpen,
        setIsCheckoutOpen,
        quickProduct,
        setQuickProduct,
        openQuickViewById,
        openCheckoutWithProduct,
        shippingZones,
        selectedGov,
        setSelectedGov,
        user,
        isAuthenticated,
        isAdmin,
        hasPermission,
        logout,
        refreshUser,
        sendDirectWhatsApp,
      }}
    >
      {children}
    </ShopContext.Provider>
  );
}

export function useShop() {
  const context = useContext(ShopContext);
  if (!context) {
    throw new Error("useShop must be used within a ShopProvider");
  }
  return context;
}
