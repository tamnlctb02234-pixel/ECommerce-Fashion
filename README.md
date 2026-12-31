# Atelier Mode — Minimalist Fashion E-Commerce (Full-stack + AI Native Admin)

Website thương mại điện tử **thời trang tối giản** xây dựng theo kiến trúc **Full-stack Next.js 15 + React 19 + TypeScript + Prisma + SQLite**, tích hợp **AI Admin Copilot** (Gemini Function Calling) thao tác trực tiếp trên cơ sở dữ liệu và **Trợ lý mua sắm AI** cho khách hàng.

---

## 1. Tổng hợp dự án

### Công nghệ sử dụng
| Lớp | Công nghệ |
|---|---|
| Frontend | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Motion, Lucide Icons |
| Phông chữ | `Be Vietnam Pro` & `Playfair Display` (hỗ trợ đầy đủ tiếng Việt qua `next/font/google`) |
| Backend | Next.js Route Handlers (REST API), Zod validation |
| Database | SQLite (`prisma/dev.db`) + Prisma ORM v6 (22 bảng dữ liệu) |
| Xác thực | Cookie phiên JWT (`jose`, HttpOnly, SameSite=Lax), mật khẩu băm `bcryptjs`, phân quyền `CUSTOMER` / `ADMIN` |
| Biểu đồ | Recharts (doanh thu & đơn hàng 30 ngày) |
| AI Native | Google Gemini API (Function Calling, tự dò model khả dụng qua `ListModels`, fallback Smart DB) |
| Kiểm thử | Vitest (unit/integration), Playwright (API/E2E) |

### Tính năng chính

**1. Cửa hàng khách hàng (`/`, `/shop`, `/product/[slug]`, `/cart`, `/checkout`, `/account`)**
- Trang chủ editorial tối giản: thanh thông báo, Hero ghép ảnh studio thật, thanh lọc nhanh theo danh mục, hàng mới về, xu hướng, bán chạy, đánh giá thực tế.
- Danh sách sản phẩm: tìm kiếm trực tiếp, lọc theo danh mục / thương hiệu / khoảng giá (VNĐ) / đánh giá / còn hàng, sắp xếp, phân trang, Quick View.
- Chi tiết sản phẩm: gallery ảnh, giá niêm yết & giảm giá, bảng thông số chi tiết từ `ProductDetail` (chất liệu, màu sắc, phom dáng, hướng dẫn chọn size, bảo quản, gợi ý phối đồ, bảo hành), đánh giá từ khách đã nhận hàng, sản phẩm liên quan.
- Giỏ hàng & Thanh toán: lưu giỏ trong database, áp dụng mã giảm giá (`WELCOME10`, `MODE50K`), kiểm tra tồn kho nguyên tử trong transaction, đặt hàng COD.
- Tài khoản: đăng ký, đăng nhập (kèm nút **Đăng nhập nhanh** cho môi trường dev/demo), quản lý hồ sơ, địa chỉ, lịch sử đơn hàng, yêu thích (Wishlist), đổi mật khẩu.
- **Trợ lý mua sắm nổi (góc dưới phải)**: tư vấn theo ngân sách, chất liệu, size, mã giảm giá, phí ship & đổi trả; trả về thẻ sản phẩm gợi ý kèm nút **Thêm vào giỏ** trực tiếp.

**2. Trang quản trị AI-Native (`/admin`)**
- **Bố cục 3 cột**: Menu trái chia 4 nhóm rõ ràng (*Tổng quan*, *Catalog*, *Bán hàng*, *Nội dung*) · Khu vực dữ liệu chính · **AI Admin Copilot** cố định bên phải.
- **Quản lý đầy đủ**: Dashboard thống kê doanh thu/đơn/khách/tồn kho thấp, Sản phẩm, **Chi tiết SP (`ProductDetail`)**, Danh mục, Thương hiệu, Tồn kho, Đơn hàng (luồng trạng thái hợp lệ, tự hoàn kho khi hủy), Khách hàng, Mã giảm giá, Đánh giá, Banner.
- **AI Admin Copilot (tự động hóa trực tiếp DB)**:
  - Hỗ trợ gắn **Gemini API Key** trực tiếp trong giao diện cài đặt (⚙️) hoặc biến `GEMINI_API_KEY` trong `.env`.
  - Tự động phát hiện model khả dụng (`ListModels`) và fallback an toàn sang chế độ **Smart DB** khi chưa có key.
  - **Tool thao tác DB**: thống kê doanh thu, lọc sản phẩm (theo giá bằng/dưới/trên, tồn kho thấp, thiếu ảnh), tự động thêm sản phẩm đầy đủ thông tin + `ProductDetail`, cập nhật giá/kho/ẩn/hiện/xóa sản phẩm, xem/gán/xóa ảnh (`ProductImage`), quản lý danh mục, duyệt đơn hàng, tạo/bật/tắt mã giảm giá.
  - *Giới hạn hiện tại*: AI chưa tự vẽ/tạo file ảnh chụp mới từ đầu, nhưng có thể liệt kê, gán ảnh có sẵn từ `public/images/products/`, gán URL ảnh và xóa/ẩn sản phẩm thiếu ảnh.

### Cấu trúc thư mục
```text
atelier-larder/
├── prisma/
│   ├── schema.prisma          # 22 bảng dữ liệu SQLite (gồm ProductDetail, ProductImage...)
│   └── seed/
│       └── seed.ts            # Dữ liệu mẫu Atelier Mode (VNĐ, ảnh thật)
├── public/images/products/    # Ảnh chụp studio sản phẩm
├── src/
│   ├── app/
│   │   ├── (shop)/            # Giao diện cửa hàng khách hàng
│   │   ├── (admin)/admin/     # Trang quản trị & AI-Native layout
│   │   └── api/               # REST API (auth, cart, checkout, admin, ai, assistant...)
│   ├── components/
│   │   ├── admin/             # AdminNav, AdminAiChat, Dashboard, ResourceManager, Pages
│   │   ├── shop/              # Header, Footer, CustomerAssistant, ProductCard, Cart...
│   │   ├── home/              # Hero, Section
│   │   ├── account/           # AuthForm (có đăng nhập nhanh), AccountClient
│   │   └── ui/ & motion/      # Price, Img, Stars, Reveal
│   └── lib/
│       ├── admin/             # ai-config.ts, resources.ts
│       ├── auth/              # session.ts, password.ts
│       ├── services/          # catalog, cart, checkout, orders, stats, account
│       └── validation/        # Zod schemas dùng chung client/server
├── next.config.mjs
├── package.json
└── .env.example
```

### Cơ sở dữ liệu (22 bảng SQLite)
- **Người dùng & Bảo mật**: `User`, `PasswordResetToken`, `Address`
- **Catalog & Ảnh**: `Category`, `Brand`, `Product`, `ProductDetail`, `ProductImage`, `ProductVariant`, `Inventory`
- **Giỏ hàng & Ưu đãi**: `Cart`, `CartItem`, `Coupon`
- **Đơn hàng & Thanh toán**: `Order`, `OrderItem`, `Payment`
- **Tương tác & Cấu hình**: `Review`, `Wishlist`, `WishlistItem`, `Banner`, `Setting`, `Subscriber`

---

## 2. Hướng dẫn cài đặt và chạy dự án

### Yêu cầu
- **Node.js** `>= 20.9` (khuyên dùng bản LTS)
- **Git**

### Bước 1: Clone dự án và cài đặt thư viện
```bash
git clone https://github.com/tamnlctb02234-pixel/ECommerce-Fashion.git
cd ECommerce-Fashion
npm install
```

### Bước 2: Tạo file biến môi trường `.env`
Sao chép từ `.env.example`:
```powershell
# Windows PowerShell
Copy-Item .env.example .env
```
```bash
# macOS / Linux
cp .env.example .env
```

Tạo chuỗi `AUTH_SECRET` ngẫu nhiên (≥ 32 ký tự):
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Mở `.env` và dán vào `AUTH_SECRET`. Các biến mặc định đã cấu hình sẵn SQLite & VNĐ:
```ini
DATABASE_URL="file:./dev.db"
AUTH_SECRET="<chuỗi-ngẫu-nhiên-vừa-tạo>"
NEXT_PUBLIC_SITE_URL="http://localhost:3000"
NEXT_PUBLIC_SITE_NAME="Atelier Mode"
NEXT_PUBLIC_CURRENCY="VND"
SHIPPING_STANDARD_FEE="30000"
SHIPPING_EXPRESS_FEE="50000"
FREE_SHIPPING_OVER="500000"
SHOW_DEMO_DATA="false"
ADMIN_EMAIL="admin@ateliermode.vn"
ADMIN_PASSWORD="Admin#2026"
GEMINI_API_KEY=""   # Tùy chọn - có thể nhập trực tiếp trong Admin UI (⚙️)
```

### Bước 3: Khởi tạo database & nạp dữ liệu mẫu
```bash
npm run db:generate
npm run db:setup
```
*(Nếu muốn làm sạch dữ liệu cũ và nạp lại từ đầu: `npx tsx prisma/seed/seed.ts --reset`)*

### Bước 4: Chạy dự án

**Chế độ phát triển (nhanh với Turbopack):**
```bash
npm run dev:turbo
```
*(Hoặc `npm run dev` dùng Webpack mặc định)*

**Chế độ production (mượt nhất khi demo):**
```bash
npm run build
npm run start
```

Mở trình duyệt tại:
- **Cửa hàng**: `http://localhost:3000`
- **Trang quản trị AI-Native**: `http://localhost:3000/admin`
- **Đăng nhập**: `http://localhost:3000/login`
- **Kiểm tra API & DB**: `http://localhost:3000/api/health`

### Tài khoản & Mã giảm giá mặc định (từ `seed.ts`)
- **Admin**: `admin@ateliermode.vn` / `Admin#2026` *(hoặc bấm nút **Vào nhanh Admin** tại `/login`)*
- **Khách hàng**: `khach@ateliermode.vn` / `Customer#2026` *(hoặc bấm nút **Vào nhanh Khách** tại `/login`)*
- **Mã giảm giá**:
  - `WELCOME10`: Giảm 10% cho đơn từ `300.000₫`
  - `MODE50K`: Giảm `50.000₫` cho đơn từ `500.000₫`

### Lệnh hữu ích khác
| Lệnh | Chức năng |
|---|---|
| `npm run db:studio` | Mở giao diện web xem/sửa trực tiếp SQLite |
| `npm run db:push` | Đồng bộ thay đổi `schema.prisma` vào `dev.db` |
| `npm run db:seed` | Nạp dữ liệu mẫu Atelier Mode |
| `npx tsc --noEmit` | Kiểm tra lỗi TypeScript |
| `npm run test:unit` | Chạy unit test với Vitest |

---

## 3. Cấu hình AI Admin Copilot (Tùy chọn)
1. Đăng nhập `/admin`.
2. Bấm biểu tượng **⚙️** ở góc trên bên phải hộp chat **AI Admin Copilot**.
3. Dán **Gemini API Key** (lấy tại Google AI Studio) và bấm **Lưu API Key**.
4. Hệ thống tự động dò model khả dụng (ưu tiên `gemini-3.5-flash-lite`) và lưu cấu hình trong bảng `Setting`.

> **Lưu ý bảo mật:** File `.env`, `prisma/*.db`, `node_modules` và `.next` đã được loại khỏi Git trong `.gitignore`. Không commit API key thật lên repository công khai.
