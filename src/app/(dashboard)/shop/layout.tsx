import { CartBar } from "@/components/cart-bar";
import { CartProvider } from "@/contexts/cart-context";
import { requireRole } from "@/server/session";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
    const user = await requireRole(["customer"], "/shop");
    return (
        // Each account keeps its own basket on a shared phone, and sample produce never lands in a real one.
        <CartProvider storageKey={`farmconnect-cart-household-${user.id}`}>
            {children}
            <CartBar checkoutHref="/shop/checkout" />
        </CartProvider>
    );
}
