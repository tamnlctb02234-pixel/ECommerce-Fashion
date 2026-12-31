"use client";
import { ResourceManager, type Column, type Field } from "./ResourceManager";
import { formatMoney } from "@/lib/money";
import { currencyDigits } from "@/lib/env";

type Opt = { value: string; label: string };
const badge = (t: string, tone: "ok" | "warn" | "bad" | "mute" = "mute") => <span className={`inline-block px-2 py-0.5 text-[0.68rem] uppercase tracking-wider ${tone === "ok" ? "bg-olive text-paper" : tone === "warn" ? "bg-clay/90 text-paper" : tone === "bad" ? "bg-ink text-paper" : "bg-paper-2"}`}>{t}</span>;

export function ProductsAdmin({ brands, categories, currency }: { brands: Opt[]; categories: Opt[]; currency: string }) {
  const fields: Field[] = [
    { key: "name", label: "Tên sản phẩm", required: true },
    { key: "barcode", label: "Mã vạch (EAN/UPC)" },
    { key: "brandId", label: "Thương hiệu", type: "select", options: brands },
    { key: "categoryId", label: "Danh mục", type: "select", options: categories },
    { key: "priceMajor", label: `Giá bán (${currency})`, type: "number", hint: "Để trống nếu chưa có giá xác thực — sản phẩm sẽ không thể mua." },
    { key: "compareAtMajor", label: "Giá gốc (chỉ khi có nguồn)", type: "number" },
    { key: "quantityLabel", label: "Kích cỡ / Quy cách (vd Freesize, S/M/L)" },
    { key: "imageUrl", label: "URL ảnh sản phẩm", type: "url", hint: "Chỉ dùng ảnh bạn có quyền sử dụng." },
    { key: "stock", label: "Tồn kho", type: "number", hint: "Số lượng thực tế bạn đang có." },
    { key: "description", label: "Mô tả", type: "textarea" },
    { key: "sourceName", label: "Tên nguồn dữ liệu", required: true },
    { key: "sourceUrl", label: "URL nguồn dữ liệu", type: "url", required: true },
    { key: "dataStatus", label: "Trạng thái dữ liệu", type: "select", options: [{ value: "VERIFIED", label: "Verified" }, { value: "DEMO", label: "Demo" }, { value: "UNAVAILABLE", label: "Unavailable" }] },
    { key: "isActive", label: "Hiển thị trên cửa hàng", type: "checkbox" },
  ];
  const columns: Column[] = [
    { key: "name", label: "Sản phẩm" }, { key: "brandName", label: "Thương hiệu" }, { key: "categoryName", label: "Danh mục" },
    { key: "priceMajor", label: "Giá", render: (r) => (r.priceMajor == null ? "—" : formatMoney(Math.round(Number(r.priceMajor) * 10 ** currencyDigits(currency)), currency)) },
    { key: "stock", label: "Kho" },
    { key: "dataStatus", label: "Dữ liệu", render: (r) => badge(String(r.dataStatus), r.dataStatus === "VERIFIED" ? "ok" : r.dataStatus === "DEMO" ? "warn" : "mute") },
    { key: "isActive", label: "Hiện", render: (r) => (r.isActive ? "Có" : "Ẩn") },
  ];
  return <ResourceManager resource="products" title="Sản phẩm" columns={columns} fields={fields} defaults={{ dataStatus: "VERIFIED", isActive: true, stock: 0 }} />;
}

export const ProductDetailsAdmin = () => (
  <ResourceManager
    resource="details"
    title="Chi tiết sản phẩm"
    canCreate={false}
    canDelete={false}
    columns={[
      { key: "productName", label: "Sản phẩm" },
      { key: "categoryName", label: "Danh mục" },
      { key: "material", label: "Chất liệu" },
      { key: "color", label: "Màu sắc" },
      { key: "fit", label: "Phom dáng" },
      { key: "season", label: "Mùa" },
    ]}
    fields={[
      { key: "material", label: "Chất liệu chính", type: "text" },
      { key: "color", label: "Màu sắc", type: "text" },
      { key: "fit", label: "Phom dáng / Thiết kế", type: "text" },
      { key: "weight", label: "Trọng lượng / Định lượng", type: "text" },
      { key: "season", label: "Mùa phù hợp", type: "text" },
      { key: "sizeGuide", label: "Hướng dẫn chọn size / Kích thước", type: "textarea" },
      { key: "careInstructions", label: "Hướng dẫn bảo quản & giặt ủi", type: "textarea" },
      { key: "styleNotes", label: "Gợi ý phối đồ", type: "textarea" },
      { key: "warranty", label: "Bảo hành & đổi trả riêng", type: "textarea" },
    ]}
  />
);

export const CategoriesAdmin = () => (
  <ResourceManager resource="categories" title="Danh mục" columns={[{ key: "name", label: "Tên" }, { key: "slug", label: "Slug" }, { key: "productCount", label: "Sản phẩm" }, { key: "sortOrder", label: "Thứ tự" }]}
    fields={[{ key: "name", label: "Tên danh mục", required: true }, { key: "description", label: "Mô tả", type: "textarea" }, { key: "sortOrder", label: "Thứ tự", type: "number" }]} defaults={{ sortOrder: 0 }} />
);
export const BrandsAdmin = () => (
  <ResourceManager resource="brands" title="Thương hiệu" columns={[{ key: "name", label: "Tên" }, { key: "slug", label: "Slug" }, { key: "productCount", label: "Sản phẩm" }]} fields={[{ key: "name", label: "Tên thương hiệu", required: true }]} />
);
export const CustomersAdmin = () => (
  <ResourceManager resource="customers" title="Khách hàng" canCreate={false} canDelete={false} canEdit={false}
    columns={[{ key: "name", label: "Họ tên" }, { key: "email", label: "Email" }, { key: "phone", label: "Điện thoại" }, { key: "role", label: "Vai trò" }, { key: "orderCount", label: "Đơn" }, { key: "createdAt", label: "Ngày tạo", render: (r) => new Date(String(r.createdAt)).toLocaleDateString("vi-VN") }]} />
);
export const CouponsAdmin = ({ currency }: { currency: string }) => (
  <ResourceManager resource="coupons" title="Mã giảm giá" defaults={{ type: "PERCENT", isActive: true, minSubtotalMajor: 0 }}
    columns={[{ key: "code", label: "Mã" }, { key: "type", label: "Loại" }, { key: "value", label: "Giá trị", render: (r) => (r.type === "PERCENT" ? `${r.value}%` : formatMoney(Math.round(Number(r.value) * 10 ** currencyDigits(currency)), currency)) }, { key: "usedCount", label: "Đã dùng", render: (r) => `${r.usedCount}${r.maxUses ? `/${r.maxUses}` : ""}` }, { key: "isActive", label: "Bật", render: (r) => (r.isActive ? "Có" : "Tắt") }]}
    fields={[{ key: "code", label: "Mã", required: true }, { key: "type", label: "Loại", type: "select", options: [{ value: "PERCENT", label: "Phần trăm" }, { value: "FIXED", label: "Số tiền cố định" }] }, { key: "value", label: "Giá trị (% hoặc số tiền)", type: "number", required: true }, { key: "minSubtotalMajor", label: "Đơn tối thiểu", type: "number" }, { key: "maxUses", label: "Số lượt tối đa", type: "number" }, { key: "startsAt", label: "Bắt đầu", type: "datetime-local" }, { key: "expiresAt", label: "Hết hạn", type: "datetime-local" }, { key: "isActive", label: "Đang bật", type: "checkbox" }]} />
);
export const InventoryAdmin = () => (
  <ResourceManager resource="inventory" title="Tồn kho" canCreate={false} canDelete={false}
    columns={[{ key: "productName", label: "Sản phẩm" }, { key: "sku", label: "SKU" }, { key: "label", label: "Biến thể" }, { key: "quantity", label: "Số lượng", render: (r) => <b className={Number(r.quantity) <= 5 ? "text-clay" : ""}>{String(r.quantity)}</b> }]}
    fields={[{ key: "quantity", label: "Số lượng trong kho", type: "number", required: true }]} />
);
export const ReviewsAdmin = () => (
  <ResourceManager resource="reviews" title="Đánh giá" canCreate={false}
    columns={[{ key: "productName", label: "Sản phẩm" }, { key: "userName", label: "Khách" }, { key: "rating", label: "Sao" }, { key: "body", label: "Nội dung" }, { key: "isVisible", label: "Hiện", render: (r) => (r.isVisible ? "Có" : "Ẩn") }]}
    fields={[{ key: "isVisible", label: "Hiển thị", type: "checkbox" }]} />
);
export const BannersAdmin = () => (
  <ResourceManager resource="banners" title="Banner & nội dung trang chủ" defaults={{ placement: "hero", isActive: true, sortOrder: 0 }}
    columns={[{ key: "placement", label: "Vị trí" }, { key: "title", label: "Tiêu đề" }, { key: "ctaHref", label: "Liên kết" }, { key: "isActive", label: "Bật", render: (r) => (r.isActive ? "Có" : "Tắt") }]}
    fields={[{ key: "placement", label: "Vị trí", type: "select", options: [{ value: "hero", label: "Hero (đầu trang)" }, { value: "promo", label: "Banner khuyến mãi" }, { value: "announcement", label: "Thanh thông báo" }] }, { key: "eyebrow", label: "Dòng nhỏ phía trên" }, { key: "title", label: "Tiêu đề", required: true }, { key: "subtitle", label: "Mô tả", type: "textarea" }, { key: "ctaLabel", label: "Nhãn nút" }, { key: "ctaHref", label: "Liên kết nút (vd /shop)" }, { key: "imageUrl", label: "URL ảnh (chỉ ảnh bạn có quyền dùng)", type: "url" }, { key: "sortOrder", label: "Thứ tự", type: "number" }, { key: "isActive", label: "Đang bật", type: "checkbox" }]} />
);

type OrderRow = { id: string; code: string; status: string; fullName: string; email: string; phone: string; address: string; totalMinor: number; currency: string; paymentMethod?: string; paymentStatus?: string; createdAt: string; isDemo: boolean; nextStatuses: string[]; items: { name: string; qty: number }[] };
const LABEL: Record<string, string> = { PENDING: "Chờ xác nhận", CONFIRMED: "Đã xác nhận", SHIPPING: "Đang giao", DELIVERED: "Đã giao", CANCELLED: "Đã hủy" };
export const OrdersAdmin = () => (
  <ResourceManager resource="orders" title="Đơn hàng" canCreate={false} canDelete={false} canEdit={false}
    filters={Object.entries(LABEL).map(([value, label]) => ({ value, label }))}
    columns={[
      { key: "code", label: "Mã", render: (r) => <span>{String(r.code)} {(r as unknown as OrderRow).isDemo && badge("demo", "warn")}</span> },
      { key: "fullName", label: "Khách", render: (r) => { const o = r as unknown as OrderRow; return <span>{o.fullName}<br /><span className="text-mute">{o.email} · {o.phone}</span><br /><span className="text-mute">{o.address}</span></span>; } },
      { key: "items", label: "Mặt hàng", render: (r) => (r as unknown as OrderRow).items.map((i) => `${i.name} ×${i.qty}`).join(", ") },
      { key: "totalMinor", label: "Tổng", render: (r) => formatMoney(Number(r.totalMinor), String(r.currency)) },
      { key: "status", label: "Trạng thái", render: (r) => badge(LABEL[String(r.status)] ?? String(r.status), r.status === "DELIVERED" ? "ok" : r.status === "CANCELLED" ? "bad" : "warn") },
    ]}
    extraActions={(row, reload) => (
      <select aria-label={`Đổi trạng thái đơn ${row.code}`} className="border border-line bg-paper px-2 py-1 text-xs" value="" onChange={async (e) => {
        if (!e.target.value) return;
        const r = await fetch(`/api/admin/orders/${row.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: e.target.value }) });
        if (!r.ok) alert((await r.json()).error); reload();
      }}>
        <option value="">Đổi trạng thái…</option>
        {(row as unknown as OrderRow).nextStatuses.map((s) => <option key={s} value={s}>{LABEL[s]}</option>)}
      </select>
    )} />
);
