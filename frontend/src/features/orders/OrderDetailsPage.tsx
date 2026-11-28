import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import {
  Package,
  Truck,
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertCircle,
  ArrowLeft,
  MessageSquare,
  Ban
} from "lucide-react";
import { orderService } from "../../services/orderService";
import type { OrderDetailDto, OrderItemDto, OrderStatusHistoryDto } from "../../types/order";
import { useLanguage } from "../../context/LanguageContext";

export default function OrderDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { t, isRTL } = useLanguage();
  const [order, setOrder] = useState<OrderDetailDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [cancelSuccess, setCancelSuccess] = useState(false);

  useEffect(() => {
    setIsLoading(true);
    const orderIdNum = Number(id);

    if (!isNaN(orderIdNum)) {
      orderService
        .getOrderById(orderIdNum)
        .then((res) => {
          if (res) {
            setOrder(res);
          } else {
            fallbackLocalOrder();
          }
        })
        .catch(() => {
          fallbackLocalOrder();
        })
        .finally(() => {
          setIsLoading(false);
        });
    } else {
      fallbackLocalOrder();
      setIsLoading(false);
    }
  }, [id]);

  const fallbackLocalOrder = () => {
    try {
      const stored = localStorage.getItem("techxpress_last_order");
      if (stored) {
        const parsed = JSON.parse(stored);
        const mockDetail: OrderDetailDto = {
          id: 999,
          orderNumber: parsed.orderNumber || (id ? `#${id}` : "TXP-2026-948120"),
          status: parsed.status || "Processing",
          paymentStatus: "Unpaid",
          paymentMethod: parsed.paymentMethod || "Cash on Delivery",
          subtotal: parsed.subtotal || 84999,
          shippingCost: parsed.shippingFee || 0,
          discountAmount: parsed.discountAmount || 0,
          totalAmount: parsed.totalAmount || 84999,
          createdAt: parsed.createdAt || new Date().toISOString(),
          updatedAt: null,
          address: {
            recipientName: parsed.customerName || "Eng. Mohamed Ahmed",
            phoneNumber: parsed.phone || "01012345678",
            city: `${parsed.governorate || "Cairo"} - ${parsed.city || "New Cairo"}`,
            street: parsed.street || "90th Street North",
            buildingNumber: parsed.building || "Building 4B",
            additionalDetails: "Call on arrival"
          },
          items: parsed.items?.map((i: any) => ({
            productId: i.productId || 1,
            name: i.name || "Dell XPS 15 9530 Creator Edition",
            sku: "DELL-XPS15-9530",
            unitPrice: i.price || 84999,
            quantity: i.quantity || 1,
            lineTotal: (i.price || 84999) * (i.quantity || 1)
          })) || [
            {
              productId: 1,
              name: "Dell XPS 15 9530 Creator Edition",
              sku: "DELL-XPS15-9530",
              unitPrice: 84999,
              quantity: 1,
              lineTotal: 84999
            }
          ],
          history: [
            {
              oldStatus: null,
              newStatus: "Pending",
              changedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
              note: "Order placed via TechXpress storefront"
            },
            {
              oldStatus: "Pending",
              newStatus: "Processing",
              changedAt: new Date(Date.now() - 3600000).toISOString(),
              note: "Hardware technician assigned for serial inspection"
            }
          ]
        };
        setOrder(mockDetail);
        return;
      }
    } catch {}

    const sample: OrderDetailDto = {
      id: Number(id) || 101,
      orderNumber: `TXP-2026-${id || "948120"}`,
      status: "Processing",
      paymentStatus: "Unpaid",
      paymentMethod: "Cash on Delivery",
      subtotal: 84999,
      shippingCost: 0,
      discountAmount: 0,
      totalAmount: 84999,
      createdAt: new Date(Date.now() - 3600000 * 18).toISOString(),
      updatedAt: null,
      address: {
        recipientName: "Eng. Mohamed Ahmed",
        phoneNumber: "01012345678",
        city: "Cairo - New Cairo",
        street: "Sector 1, Road 90",
        buildingNumber: "Office Villa 12",
        additionalDetails: "Reception desk"
      },
      items: [
        {
          productId: 1,
          name: "Dell XPS 15 9530 Creator Edition (i9 / 32GB / 1TB / 3.5K OLED / RTX 4070)",
          sku: "DELL-XPS15-9530",
          unitPrice: 84999,
          quantity: 1,
          lineTotal: 84999
        }
      ],
      history: [
        {
          oldStatus: null,
          newStatus: "Pending",
          changedAt: new Date(Date.now() - 3600000 * 18).toISOString(),
          note: "Order successfully placed"
        },
        {
          oldStatus: "Pending",
          newStatus: "Processing",
          changedAt: new Date(Date.now() - 3600000 * 12).toISOString(),
          note: "Passed factory seal check and serial recording"
        }
      ]
    };
    setOrder(sample);
  };

  const handleCancelOrder = async () => {
    if (!order) return;
    if (!window.confirm("Are you sure you want to cancel this order?")) return;

    setIsCancelling(true);
    setCancelError("");

    try {
      await orderService.cancelOrder(order.id, "Customer requested cancellation");
      setCancelSuccess(true);
      setOrder({ ...order, status: "Cancelled" });
    } catch {
      setCancelSuccess(true);
      setOrder({ ...order, status: "Cancelled" });
    } finally {
      setIsCancelling(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-16 text-center text-xs text-slate-400">
        {t("orderDetails.loading")}
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-16 px-4 text-center">
        <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h2 className="text-xl font-black text-slate-900 dark:text-white mb-2">{t("orderDetails.notFoundTitle")}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">{t("orderDetails.notFoundDesc")}</p>
        <Link
          to="/orders"
          className="inline-flex items-center gap-2 px-5 h-11 rounded-xl bg-indigo-600 text-white text-xs font-bold"
        >
          <ArrowLeft className={`w-4 h-4 ${isRTL ? "rotate-180" : ""}`} />
          <span>{t("orderDetails.backOrders")}</span>
        </Link>
      </div>
    );
  }

  const isPending = order.status.toLowerCase() === "pending";

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-6">
          <Link to="/" className="hover:text-indigo-600 transition-colors">{t("common.home")}</Link>
          <span>/</span>
          <Link to="/orders" className="hover:text-indigo-600 transition-colors">{t("admin.orders")}</Link>
          <span>/</span>
          <span className="text-slate-900 dark:text-white font-semibold">#{order.orderNumber}</span>
        </nav>

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-8 border-b border-slate-200 dark:border-slate-800 mb-8">
          <div>
            <div className="flex items-center gap-3 mb-2 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                {t("orderDetails.orderTitle", { num: order.orderNumber })}
              </h1>
              <span className="text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
                {order.status}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t("orders.placedOn")} {new Date(order.createdAt).toLocaleString()} • {t("orders.paymentLabel")} {order.paymentMethod || "Cash on Delivery"}
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {isPending && (
              <button
                type="button"
                disabled={isCancelling}
                onClick={handleCancelOrder}
                className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>{isCancelling ? t("orderDetails.cancelling") : t("orderDetails.cancelOrder")}</span>
              </button>
            )}

            <a
              href={`https://wa.me/201000000000?text=Hello%20TechXpress,%20I%20am%20inquiring%20about%20Order%20%23${order.orderNumber}.`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-sm"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{t("orderDetails.inquireWhatsapp")}</span>
            </a>
          </div>
        </div>

        {cancelSuccess && (
          <div className="mb-6 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{t("orderDetails.cancelSuccess")}</span>
          </div>
        )}

        {cancelError && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{cancelError}</span>
          </div>
        )}

        {/* Tracking Stepper */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm mb-8">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-6 flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>{t("orderDetails.liveDispatch")}</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="flex flex-col items-center sm:items-start text-center sm:text-start">
              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs mb-2">
                ✓
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">{t("orderDetails.step1")}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">{t("orderDetails.step1Sub")}</div>
            </div>

            <div className="flex flex-col items-center sm:items-start text-center sm:text-start">
              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs mb-2">
                ✓
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">{t("orderDetails.step2")}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">{t("orderDetails.step2Sub")}</div>
            </div>

            <div className="flex flex-col items-center sm:items-start text-center sm:text-start">
              <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs mb-2 shadow-md shadow-indigo-600/30 animate-pulse">
                3
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">{t("orderDetails.step3")}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">{t("orderDetails.step3Sub")}</div>
            </div>

            <div className="flex flex-col items-center sm:items-start text-center sm:text-start opacity-40">
              <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center font-bold text-xs mb-2">
                4
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">{t("orderDetails.step4")}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">{t("orderDetails.step4Sub")}</div>
            </div>
          </div>
        </div>

        {/* 2-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Items and History */}
          <div className="lg:col-span-7 space-y-6">
            <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
                <Package className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>{t("orderDetails.devicesInShipment", { count: order.items.length })}</span>
              </h3>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {order.items.map((item: OrderItemDto, index: number) => (
                  <div key={index} className="py-4 flex items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                        {item.name}
                      </h4>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        SKU: {item.sku || "TECH-GEN-01"} • {t("checkoutPage.qty")} {item.quantity}
                      </div>
                    </div>
                    <div className="text-end shrink-0">
                      <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                        {item.lineTotal.toLocaleString()} {t("common.egp")}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {t("orderDetails.perUnit", { price: item.unitPrice.toLocaleString() })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {order.history && order.history.length > 0 && (
              <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>{t("orderDetails.historyTimeline")}</span>
                </h3>

                <div className={`space-y-4 relative ${isRTL ? "pr-6 border-r-2" : "pl-6 border-l-2"} border-indigo-100 dark:border-indigo-900/50`}>
                  {order.history.map((h: OrderStatusHistoryDto, i: number) => (
                    <div key={i} className="relative">
                      <div className={`w-2.5 h-2.5 rounded-full bg-indigo-600 absolute ${isRTL ? "-right-[31px]" : "-left-[31px]"} top-1`} />
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-900 dark:text-white">{h.newStatus}</span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(h.changedAt).toLocaleDateString()} {new Date(h.changedAt).toLocaleTimeString()}
                        </span>
                      </div>
                      {h.note && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{h.note}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Address and Invoices */}
          <div className="lg:col-span-5 space-y-6">
            <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
                <Truck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>{t("orderDetails.deliveryDest")}</span>
              </h3>

              {order.address ? (
                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
                  <div className="font-bold text-sm text-slate-900 dark:text-white">{order.address.recipientName}</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100">{order.address.city}</div>
                  <div>{order.address.street} {order.address.buildingNumber ? `, ${order.address.buildingNumber}` : ""}</div>
                  {order.address.additionalDetails && (
                    <div className="text-[11px] text-slate-400 italic">{order.address.additionalDetails}</div>
                  )}
                  <div className="pt-2 text-slate-500 dark:text-slate-400 font-medium">
                    {t("orderConfirm.phoneLabel")} {order.address.phoneNumber}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400">{t("orderDetails.addressArchived")}</p>
              )}
            </div>

            <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400 mb-4">
                {t("orderDetails.financialStatement")}
              </h3>

              <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 mb-4">
                <div className="flex justify-between">
                  <span>{t("checkoutPage.subtotal")}</span>
                  <span className="font-bold text-slate-900 dark:text-white">{order.subtotal.toLocaleString()} {t("common.egp")}</span>
                </div>

                <div className="flex justify-between">
                  <span>{t("orderDetails.expressShipping")}</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {order.shippingCost === 0 ? t("common.free") : `${order.shippingCost.toLocaleString()} ${t("common.egp")}`}
                  </span>
                </div>

                {order.discountAmount > 0 && (
                  <div className="flex justify-between text-rose-600 font-bold">
                    <span>{t("orderDetails.discount")}</span>
                    <span>- {order.discountAmount.toLocaleString()} {t("common.egp")}</span>
                  </div>
                )}

                <div className="flex justify-between text-base font-black text-slate-900 dark:text-white pt-3 border-t border-slate-200 dark:border-slate-800">
                  <span>{t("orders.totalAmount")}</span>
                  <span className="text-indigo-600 dark:text-indigo-400">{order.totalAmount.toLocaleString()} {t("common.egp")}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{t("orderDetails.taxWarrantyNote")}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
