/**
 * Seed cơ sở dữ liệu SQLite (prisma/dev.db) cho cửa hàng thời trang tối giản Atelier Mode (VNĐ).
 * Toàn bộ sản phẩm đều sử dụng ảnh chụp studio thực tế (.jpg) lưu nội bộ trong public/images/products/.
 * Chạy với cờ --reset để làm sạch dữ liệu cũ và nạp lại từ đầu.
 */
import "dotenv/config";
import { prisma } from "../../src/lib/db";
import { hashPassword } from "../../src/lib/auth/password";

const STORE_URL = "http://localhost:3000";

const CATEGORIES = [
  { slug: "ao", name: "Áo", description: "Áo thun cotton, sơ mi và trang phục thường ngày tối giản.", sortOrder: 1 },
  { slug: "quan-vay", name: "Quần & Váy", description: "Quần tây ống suông và chân váy midi thanh lịch.", sortOrder: 2 },
  { slug: "tui-xach", name: "Túi xách", description: "Túi tote canvas dày và túi đeo chéo da tối giản.", sortOrder: 3 },
  { slug: "phu-kien", name: "Phụ kiện", description: "Kính mát và phụ kiện hoàn thiện trang phục.", sortOrder: 4 },
];

const BRANDS = [
  { slug: "atelier-mode", name: "Atelier Mode" },
  { slug: "linen-form", name: "Linen & Form" },
  { slug: "nord-studio", name: "Nord Studio" },
  { slug: "maison-cuir", name: "Maison Cuir" },
];

const PRODUCTS = [
  {
    slug: "ao-thun-cotton-basic-trang-nga",
    barcode: "8936000200011",
    name: "Áo thun Cotton Basic Trắng Ngà",
    description: "Áo thun form regular may từ cotton chải kỹ định lượng 240gsm, cổ bo tròn giữ phom tốt, thoáng mát suốt cả ngày.",
    ingredients: "100% Cotton chải kỹ 240gsm. Giặt máy nước lạnh, lộn trái khi ủi, không tẩy.",
    quantityLabel: "Size S / M / L / XL",
    origins: "Việt Nam",
    categorySlug: "ao",
    brandSlug: "atelier-mode",
    priceMinor: 290000,
    compareAtMinor: 350000,
    stock: 48,
    image: "/images/products/ao-thun-cotton-basic.jpg",
    detail: {
      material: "100% Cotton chải kỹ (Combed Cotton) 240gsm",
      color: "Trắng ngà (Off-White)",
      fit: "Regular fit, cổ tròn bo gân dày 2cm",
      sizeGuide: "S: 1m55–1m65 (48–56kg) · M: 1m65–1m72 (57–66kg) · L: 1m72–1m78 (67–76kg) · XL: 1m78–1m85 (77–88kg)",
      careInstructions: "Giặt máy nước lạnh chế độ nhẹ, lộn trái khi giặt và ủi, không sử dụng thuốc tẩy.",
      styleNotes: "Phối hoàn hảo cùng quần tây ống suông xám hoặc chân váy midi kem cho phong cách tối giản.",
      weight: "240 g/m²",
      season: "Quanh năm",
      warranty: "Đổi size/mẫu miễn phí trong 7 ngày còn nguyên tem mác.",
    },
  },
  {
    slug: "quan-tay-ong-suong-xam",
    barcode: "8936000200042",
    name: "Quần tây ống suông Màu Xám",
    description: "Quần tây cạp cao xếp ly trước, ống suông rủ nhẹ giúp tôn dáng và thoải mái khi di chuyển cả ngày.",
    ingredients: "70% Tuytsi mịn, 28% Viscose, 2% Spandex. Giặt nhẹ, ủi hơi nước.",
    quantityLabel: "Size S / M / L / XL",
    origins: "Việt Nam",
    categorySlug: "quan-vay",
    brandSlug: "nord-studio",
    priceMinor: 680000,
    compareAtMinor: null,
    stock: 25,
    image: "/images/products/quan-tay-ong-suong-xam.jpg",
    detail: {
      material: "70% Tuytsi mịn, 28% Viscose, 2% Spandex",
      color: "Xám than (Charcoal Gray)",
      fit: "Cạp cao, xếp ly trước, ống suông rộng (Wide-leg)",
      sizeGuide: "S: eo 66cm · M: eo 70cm · L: eo 74cm · XL: eo 78cm (chiều dài 101–104cm)",
      careInstructions: "Giặt tay hoặc giặt máy túi giặt ở 30°C, ủi hơi nước nhiệt độ thấp.",
      styleNotes: "Sơ vin cùng áo thun trắng ngà hoặc áo sơ mi be tạo tổng thể thanh lịch đi làm.",
      weight: "260 g/m²",
      season: "Quanh năm",
      warranty: "Hỗ trợ lên lai quần và đổi size trong 7 ngày.",
    },
  },
  {
    slug: "chan-vay-midi-dang-a-kem",
    barcode: "8936000200066",
    name: "Chân váy Midi Dáng A Màu Kem",
    description: "Chân váy dài qua gối dáng chữ A thanh lịch, chất cotton twill đứng phom, dễ kết hợp sơ mi hoặc áo thun.",
    ingredients: "97% Cotton twill, 3% Spandex. Giặt nhẹ bằng tay hoặc túi giặt.",
    quantityLabel: "Size S / M / L",
    origins: "Việt Nam",
    categorySlug: "quan-vay",
    brandSlug: "linen-form",
    priceMinor: 590000,
    compareAtMinor: null,
    stock: 20,
    image: "/images/products/chan-vay-midi-kem.jpg",
    detail: {
      material: "97% Cotton Twill dày dặn, 3% Spandex co giãn nhẹ",
      color: "Kem sáng (Cream)",
      fit: "Dáng chữ A xếp ly bản to, dài qua gối (Midi)",
      sizeGuide: "S: eo 65cm (dài 74cm) · M: eo 69cm (dài 75cm) · L: eo 73cm (dài 76cm)",
      careInstructions: "Giặt nhẹ với nước lạnh, không ngâm lâu, phơi phẳng nơi thoáng gió.",
      styleNotes: "Kết hợp cùng áo thun ôm hoặc sơ mi linen và túi đeo chéo da nâu.",
      weight: "280 g/m²",
      season: "Xuân · Hè · Thu",
      warranty: "Đổi size/mẫu trong 7 ngày còn nguyên tem mác.",
    },
  },
  {
    slug: "tui-tote-canvas-day-kem",
    barcode: "8936000200073",
    name: "Túi Tote Canvas Dày Màu Kem",
    description: "Túi tote vải bố dày 14oz có ngăn phụ khóa kéo bên trong, đựng vừa laptop 14 inch và đồ cá nhân hàng ngày.",
    ingredients: "100% Cotton canvas 14oz chống bám bụi nhẹ. Giặt tay nước lạnh.",
    quantityLabel: "38 × 34 × 10 cm",
    origins: "Việt Nam",
    categorySlug: "tui-xach",
    brandSlug: "atelier-mode",
    priceMinor: 350000,
    compareAtMinor: null,
    stock: 40,
    image: "/images/products/tui-tote-canvas-kem.jpg",
    detail: {
      material: "100% Cotton Canvas dệt dày 14oz chống bám bụi nhẹ",
      color: "Kem tự nhiên (Natural Ecru)",
      fit: "Form chữ nhật đứng đáy rộng, 1 ngăn lớn + 1 ngăn phụ khóa kéo",
      sizeGuide: "Rộng 38cm × Cao 34cm × Đáy 10cm · Chiều dài quai 26cm (vừa laptop 14 inch)",
      careInstructions: "Giặt tay nhẹ bằng xà phòng dịu, không vắt mạnh, phơi trong bóng râm.",
      styleNotes: "Phù hợp đi học, đi làm hoặc dạo phố cuối tuần cùng mọi trang phục trung tính.",
      weight: "420 g",
      season: "Quanh năm",
      warranty: "Bảo hành đường may & khóa kéo 6 tháng.",
    },
  },
  {
    slug: "tui-deo-cheo-da-nau",
    barcode: "8936000200080",
    name: "Túi đeo chéo da tối giản Màu Nâu",
    description: "Thiết kế hộp vuông gọn gàng, bề mặt da mịn màu nâu cognac sang trọng cùng khóa kim loại mờ tinh tế.",
    ingredients: "Da microfiber cao cấp, lót vải cotton. Lau nhẹ bằng khăn ẩm.",
    quantityLabel: "22 × 16 × 7 cm",
    origins: "Việt Nam",
    categorySlug: "tui-xach",
    brandSlug: "maison-cuir",
    priceMinor: 980000,
    compareAtMinor: 1150000,
    stock: 14,
    image: "/images/products/tui-deo-cheo-da-nau.jpg",
    detail: {
      material: "Da Microfiber cao cấp bề mặt mịn, lót vải cotton dệt chéo",
      color: "Nâu Cognac",
      fit: "Form hộp cứng cáp, dây đeo điều chỉnh độ dài, nắp khóa nam châm mờ",
      sizeGuide: "Rộng 22cm × Cao 16cm × Đáy 7cm · Dây đeo 95–120cm (vừa điện thoại, ví, sổ nhỏ)",
      careInstructions: "Lau sạch bằng khăn mềm ẩm, bảo quản trong túi vải chống bụi khi không dùng.",
      styleNotes: "Tạo điểm nhấn ấm áp khi phối với trang phục trắng ngà, kem hoặc đen.",
      weight: "380 g",
      season: "Quanh năm",
      warranty: "Bảo hành keo & khóa kim loại 12 tháng.",
    },
  },
  {
    slug: "kinh-mat-gong-chu-nhat-den",
    barcode: "8936000200110",
    name: "Kính mát gọng chữ nhật Đen",
    description: "Gọng acetate nhẹ bền, tròng kính chống tia UV400 bảo vệ mắt khi di chuyển ngoài trời.",
    ingredients: "Gọng Acetate cao cấp, tròng Polycarbonate UV400. Kèm hộp & khăn lau.",
    quantityLabel: "Freesize",
    origins: "Thiết kế Studio",
    categorySlug: "phu-kien",
    brandSlug: "nord-studio",
    priceMinor: 450000,
    compareAtMinor: 520000,
    stock: 5, // Sắp hết hàng (cảnh báo Low Stock trong Admin)
    image: "/images/products/kinh-mat-gong-den.jpg",
    detail: {
      material: "Gọng Acetate nguyên khối, tròng Polycarbonate chống tia UV400",
      color: "Đen bóng (Glossy Black) / Tròng khói tối",
      fit: "Gọng chữ nhật tối giản, phù hợp mặt tròn, trái xoan và vuông nhẹ",
      sizeGuide: "Chiều rộng tròng 52mm · Cầu mũi 19mm · Càng kính 145mm (Freesize)",
      careInstructions: "Lau bằng khăn microfiber kèm theo, cất vào hộp cứng khi không sử dụng.",
      styleNotes: "Phụ kiện nâng tầm mọi set đồ basic từ áo thun cotton đến blazer công sở.",
      weight: "28 g",
      season: "Quanh năm",
      warranty: "Bảo hành bản lề & đổi mới lỗi nhà sản xuất trong 30 ngày.",
    },
  },
];

async function main() {
  const shouldReset = process.argv.includes("--reset");
  if (shouldReset) {
    console.log("Đang làm sạch dữ liệu cũ...");
    await prisma.$transaction([
      prisma.review.deleteMany(),
      prisma.wishlistItem.deleteMany(),
      prisma.wishlist.deleteMany(),
      prisma.cartItem.deleteMany(),
      prisma.cart.deleteMany(),
      prisma.payment.deleteMany(),
      prisma.orderItem.deleteMany(),
      prisma.order.deleteMany(),
      prisma.coupon.deleteMany(),
      prisma.inventory.deleteMany(),
      prisma.productVariant.deleteMany(),
      prisma.productImage.deleteMany(),
      prisma.product.deleteMany(),
      prisma.brand.deleteMany(),
      prisma.category.deleteMany(),
      prisma.banner.deleteMany(),
      prisma.setting.deleteMany(),
    ]);
  }

  console.log("Bắt đầu nạp dữ liệu Atelier Mode (Thời trang tối giản - VNĐ)...");

  // 1. Tài khoản Admin & Khách hàng
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@ateliermode.vn").toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "Admin#2026";
  await prisma.user.upsert({
    where: { email: adminEmail },
    create: {
      email: adminEmail,
      name: "Quản trị viên",
      phone: "0901234567",
      passwordHash: await hashPassword(adminPassword),
      role: "ADMIN",
      isDemo: false,
    },
    update: { role: "ADMIN", name: "Quản trị viên" },
  });

  const customer = await prisma.user.upsert({
    where: { email: "khach@ateliermode.vn" },
    create: {
      email: "khach@ateliermode.vn",
      name: "Trần Thu Hà",
      phone: "0909876543",
      passwordHash: await hashPassword("Customer#2026"),
      role: "CUSTOMER",
      isDemo: false,
    },
    update: {},
  });

  const existingAddr = await prisma.address.findFirst({ where: { userId: customer.id } });
  if (!existingAddr) {
    await prisma.address.create({
      data: {
        userId: customer.id,
        fullName: "Trần Thu Hà",
        phone: "0909876543",
        line1: "45 Lê Lợi, Phường Bến Nghé",
        city: "TP. Hồ Chí Minh",
        postcode: "700000",
        country: "VN",
        isDefault: true,
      },
    });
  }

  // 2. Danh mục & Thương hiệu
  const catMap = new Map<string, string>();
  for (const c of CATEGORIES) {
    const row = await prisma.category.upsert({
      where: { slug: c.slug },
      create: { ...c, dataStatus: "VERIFIED" },
      update: { name: c.name, description: c.description, sortOrder: c.sortOrder },
    });
    catMap.set(c.slug, row.id);
  }

  const brandMap = new Map<string, string>();
  for (const b of BRANDS) {
    const row = await prisma.brand.upsert({
      where: { slug: b.slug },
      create: { ...b, sourceName: "Atelier Mode", sourceUrl: STORE_URL, lastSyncedAt: new Date(), dataStatus: "VERIFIED" },
      update: { name: b.name },
    });
    brandMap.set(b.slug, row.id);
  }

  // 3. Sản phẩm, ảnh thực tế, biến thể & tồn kho
  const prodMap = new Map<string, { id: string; variantId: string; name: string; sku: string; label: string; priceMinor: number; image: string }>();
  for (const p of PRODUCTS) {
    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      create: {
        slug: p.slug,
        barcode: p.barcode,
        name: p.name,
        description: p.description,
        ingredients: p.ingredients,
        quantityLabel: p.quantityLabel,
        nutriScore: null,
        origins: p.origins,
        categoryId: catMap.get(p.categorySlug)!,
        brandId: brandMap.get(p.brandSlug)!,
        priceMinor: p.priceMinor,
        compareAtMinor: p.compareAtMinor,
        currency: "VND",
        priceObservedAt: new Date(),
        priceStore: "Atelier Mode",
        priceSourceUrl: STORE_URL,
        sourceName: "Atelier Mode",
        sourceUrl: STORE_URL,
        lastSyncedAt: new Date(),
        dataStatus: "VERIFIED",
        isActive: true,
        images: { create: { url: p.image, alt: p.name, position: 0, sourceUrl: STORE_URL } },
        variants: {
          create: {
            sku: p.barcode,
            label: p.quantityLabel,
            isDefault: true,
            inventory: { create: { quantity: p.stock } },
          },
        },
      },
      update: {
        name: p.name,
        description: p.description,
        ingredients: p.ingredients,
        priceMinor: p.priceMinor,
        compareAtMinor: p.compareAtMinor,
        currency: "VND",
      },
      include: { variants: true },
    });
    const v = product.variants[0];
    await prisma.productDetail.upsert({
      where: { productId: product.id },
      create: { productId: product.id, ...p.detail },
      update: { ...p.detail },
    });
    prodMap.set(p.slug, {
      id: product.id,
      variantId: v.id,
      name: product.name,
      sku: v.sku,
      label: v.label,
      priceMinor: p.priceMinor,
      image: p.image,
    });
  }

  // 4. Mã giảm giá (VNĐ)
  await prisma.coupon.upsert({
    where: { code: "WELCOME10" },
    create: { code: "WELCOME10", type: "PERCENT", value: 10, minSubtotal: 300000, maxUses: 100, isActive: true },
    update: { minSubtotal: 300000, isActive: true },
  });
  await prisma.coupon.upsert({
    where: { code: "MODE50K" },
    create: { code: "MODE50K", type: "FIXED", value: 50000, minSubtotal: 500000, maxUses: 50, isActive: true },
    update: { value: 50000, minSubtotal: 500000, isActive: true },
  });

  // 5. Banner trang chủ (hero để imageUrl: null để tự ghép 3 ảnh studio thật thành bố cục tạp chí)
  if ((await prisma.banner.count()) === 0) {
    await prisma.banner.createMany({
      data: [
        {
          placement: "announcement",
          title: "Miễn phí vận chuyển cho đơn từ 500.000₫ · Nhập mã WELCOME10 giảm 10%",
          ctaLabel: "Mua ngay",
          ctaHref: "/shop",
          sortOrder: 1,
          isActive: true,
        },
        {
          placement: "hero",
          eyebrow: "Bộ sưu tập 2026",
          title: "Thời trang tối giản cho nhịp sống tinh gọn",
          subtitle: "Áo cotton dày dặn, quần tây ống suông, túi da và phụ kiện trung tính dễ phối mỗi ngày.",
          ctaLabel: "Mua sắm ngay",
          ctaHref: "/shop",
          imageUrl: null,
          sortOrder: 1,
          isActive: true,
        },
        {
          placement: "promo",
          eyebrow: "Ưu đãi thành viên",
          title: "Giảm ngay 50.000₫ cho đơn hàng từ 500.000₫",
          subtitle: "Áp dụng mã MODE50K tại bước thanh toán. Hỗ trợ kiểm tra hàng khi nhận.",
          ctaLabel: "Khám phá ưu đãi",
          ctaHref: "/shop?sort=price_asc",
          sortOrder: 1,
          isActive: true,
        },
      ],
    });
  }

  // 6. Đơn hàng mẫu
  const p1 = prodMap.get("ao-thun-cotton-basic-trang-nga")!;
  const p2 = prodMap.get("quan-tay-ong-suong-xam")!;
  const p3 = prodMap.get("tui-deo-cheo-da-nau")!;
  const p4 = prodMap.get("tui-tote-canvas-day-kem")!;

  if (!(await prisma.order.findUnique({ where: { code: "AM-2026-0001" } }))) {
    const subtotal = p1.priceMinor * 2 + p2.priceMinor;
    await prisma.order.create({
      data: {
        code: "AM-2026-0001",
        accessToken: "seed-fashion-order-0001",
        userId: customer.id,
        email: customer.email,
        fullName: customer.name,
        phone: "0909876543",
        line1: "45 Lê Lợi, Phường Bến Nghé",
        city: "TP. Hồ Chí Minh",
        postcode: "700000",
        country: "VN",
        shippingMethod: "standard",
        currency: "VND",
        subtotalMinor: subtotal,
        discountMinor: 0,
        shippingMinor: 0,
        totalMinor: subtotal,
        status: "DELIVERED",
        isDemo: false,
        createdAt: new Date(Date.now() - 4 * 864e5),
        items: {
          create: [
            { variantId: p1.variantId, productName: p1.name, variantLabel: p1.label, sku: p1.sku, imageUrl: p1.image, unitMinor: p1.priceMinor, quantity: 2 },
            { variantId: p2.variantId, productName: p2.name, variantLabel: p2.label, sku: p2.sku, imageUrl: p2.image, unitMinor: p2.priceMinor, quantity: 1 },
          ],
        },
        payment: { create: { method: "COD", status: "PAID", amountMinor: subtotal, currency: "VND" } },
      },
    });
  }

  if (!(await prisma.order.findUnique({ where: { code: "AM-2026-0002" } }))) {
    const subtotal = p3.priceMinor + p4.priceMinor;
    await prisma.order.create({
      data: {
        code: "AM-2026-0002",
        accessToken: "seed-fashion-order-0002",
        userId: customer.id,
        email: customer.email,
        fullName: customer.name,
        phone: "0909876543",
        line1: "45 Lê Lợi, Phường Bến Nghé",
        city: "TP. Hồ Chí Minh",
        postcode: "700000",
        country: "VN",
        shippingMethod: "express",
        currency: "VND",
        subtotalMinor: subtotal,
        discountMinor: 0,
        shippingMinor: 50000,
        totalMinor: subtotal + 50000,
        status: "PENDING",
        isDemo: false,
        createdAt: new Date(Date.now() - 1 * 864e5),
        items: {
          create: [
            { variantId: p3.variantId, productName: p3.name, variantLabel: p3.label, sku: p3.sku, imageUrl: p3.image, unitMinor: p3.priceMinor, quantity: 1 },
            { variantId: p4.variantId, productName: p4.name, variantLabel: p4.label, sku: p4.sku, imageUrl: p4.image, unitMinor: p4.priceMinor, quantity: 1 },
          ],
        },
        payment: { create: { method: "COD", status: "PENDING", amountMinor: subtotal + 50000, currency: "VND" } },
      },
    });
  }

  // 7. Đánh giá
  const reviewsData = [
    { productId: p1.id, rating: 5, title: "Vải dày dặn, không nhăn", body: "Chất cotton mặc rất mát, cổ áo không bị giãn sau nhiều lần giặt." },
    { productId: p2.id, rating: 5, title: "Phom quần ống suông rất đẹp", body: "Đường may gọn gàng, cạp cao tôn dáng, mặc đi làm cả ngày thoải mái." },
    { productId: p3.id, rating: 4, title: "Túi gọn, màu nâu sang", body: "Da mềm, đựng vừa điện thoại, ví và đồ cá nhân. Giao hàng nhanh." },
  ];
  for (const r of reviewsData) {
    await prisma.review.upsert({
      where: { productId_userId: { productId: r.productId, userId: customer.id } },
      create: { ...r, userId: customer.id, isVisible: true },
      update: {},
    });
  }

  // 8. Wishlist
  const wishlist = await prisma.wishlist.upsert({
    where: { userId: customer.id },
    create: { userId: customer.id },
    update: {},
  });
  for (const slug of ["ao-thun-cotton-basic-trang-nga", "quan-tay-ong-suong-xam", "tui-deo-cheo-da-nau"]) {
    const prod = prodMap.get(slug)!;
    await prisma.wishlistItem.upsert({
      where: { wishlistId_productId: { wishlistId: wishlist.id, productId: prod.id } },
      create: { wishlistId: wishlist.id, productId: prod.id },
      update: {},
    });
  }

  // 9. Cấu hình cửa hàng
  const settings = [
    { key: "store_name", value: "Atelier Mode" },
    { key: "return_policy", value: "Đổi size/mẫu hoặc trả hàng trong 7 ngày nếu còn nguyên tem mác." },
    { key: "contact_email", value: "hello@ateliermode.vn" },
  ];
  for (const s of settings) {
    await prisma.setting.upsert({ where: { key: s.key }, create: s, update: { value: s.value } });
  }

  console.log("✅ Hoàn tất seed Atelier Mode (Thời trang tối giản - VNĐ):");
  console.log(`   - Admin: ${adminEmail} / ${adminPassword}`);
  console.log(`   - Khách: khach@ateliermode.vn / Customer#2026`);
  console.log(`   - Danh mục: ${CATEGORIES.length}, Thương hiệu: ${BRANDS.length}, Sản phẩm (ảnh thật): ${PRODUCTS.length}`);
  console.log(`   - Mã giảm giá: WELCOME10 (10% đơn >= 300k), MODE50K (50k đơn >= 500k)`);
}

main()
  .catch((e) => {
    console.error("Lỗi seed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
