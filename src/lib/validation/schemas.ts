import { z } from "zod";

const email = z.string().trim().toLowerCase().email("Email không hợp lệ").max(254);
export const passwordRule = z
  .string()
  .min(8, "Mật khẩu tối thiểu 8 ký tự")
  .max(128)
  .regex(/[A-Za-z]/, "Mật khẩu cần có chữ cái")
  .regex(/[0-9]/, "Mật khẩu cần có chữ số");
const phone = z
  .string()
  .trim()
  .regex(/^[+0-9][0-9 ().-]{6,18}$/, "Số điện thoại không hợp lệ");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Vui lòng nhập họ tên").max(80),
  email,
  password: passwordRule,
});
export const loginSchema = z.object({ email, password: z.string().min(1, "Vui lòng nhập mật khẩu").max(128) });
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ token: z.string().min(20).max(200), password: passwordRule });
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1), newPassword: passwordRule });
export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: phone.optional().or(z.literal("")),
});

export const addressSchema = z.object({
  fullName: z.string().trim().min(2, "Nhập họ tên người nhận").max(80),
  phone,
  line1: z.string().trim().min(3, "Nhập địa chỉ").max(160),
  line2: z.string().trim().max(160).optional().or(z.literal("")),
  city: z.string().trim().min(2, "Nhập tỉnh/thành phố").max(80),
  postcode: z.string().trim().max(12).optional().or(z.literal("")),
  country: z.string().trim().length(2).toUpperCase().default("VN"),
  isDefault: z.boolean().optional(),
});

export const cartAddSchema = z.object({
  variantId: z.string().min(1),
  quantity: z.number().int().min(1).max(99).default(1),
});
export const cartUpdateSchema = z.object({ quantity: z.number().int().min(0).max(99) });
export const couponApplySchema = z.object({ code: z.string().trim().min(2).max(40) });

export const checkoutSchema = z.object({
  email,
  fullName: z.string().trim().min(2, "Nhập họ tên").max(80),
  phone,
  line1: z.string().trim().min(3, "Nhập địa chỉ").max(160),
  line2: z.string().trim().max(160).optional().or(z.literal("")),
  city: z.string().trim().min(2, "Nhập tỉnh/thành phố").max(80),
  postcode: z.string().trim().max(12).optional().or(z.literal("")),
  country: z.string().trim().length(2).toUpperCase().default("VN"),
  shippingMethod: z.enum(["standard", "express"]),
  paymentMethod: z.literal("COD"),
  note: z.string().trim().max(500).optional().or(z.literal("")),
});

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(100).optional().or(z.literal("")),
  body: z.string().trim().min(10, "Đánh giá tối thiểu 10 ký tự").max(2000),
});

export const newsletterSchema = z.object({ email });

export const listingQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().optional(),
  brand: z.string().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  nutri: z.string().optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  inStock: z.enum(["1", "0"]).optional(),
  sort: z.enum(["newest", "price_asc", "price_desc", "rating", "bestseller"]).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(12),
});
export type ListingQuery = z.infer<typeof listingQuerySchema>;
