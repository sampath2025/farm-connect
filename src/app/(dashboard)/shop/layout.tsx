import { CartBar } from "@/components/cart-bar";
import { CartProvider } from "@/contexts/cart-context";
import { requireRole } from "@/server/session";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
    await requireRole(["customer"], "/shop");
    return (
        <CartProvider storageKey="farmconnect-cart-household">
            {children}
            <CartBar checkoutHref="/shop/checkout" />
        </CartProvider>
    );
}
