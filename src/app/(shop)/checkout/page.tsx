import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { SHIPPING, CARD_PAYMENTS_ENABLED } from "@/lib/env";
import { CheckoutForm } from "@/components/shop/CheckoutForm";

export const metadata = { title: "Thanh toán", robots: { index: false } };

export default async function CheckoutPage() {
  const user = await getCurrentUser();
  const addr = user ? await prisma.address.findFirst({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { id: "asc" }] }) : null;
  return (
    <CheckoutForm
      defaults={{ email: user?.email, fullName: addr?.fullName ?? user?.name, phone: addr?.phone ?? user?.phone ?? undefined, line1: addr?.line1, line2: addr?.line2 ?? undefined, city: addr?.city, postcode: addr?.postcode ?? undefined, country: addr?.country }}
      shipping={{ standard: SHIPPING.standardFeeMinor, express: SHIPPING.expressFeeMinor, freeOver: SHIPPING.freeOverMinor }}
      cardEnabled={CARD_PAYMENTS_ENABLED}
    />
  );
}
