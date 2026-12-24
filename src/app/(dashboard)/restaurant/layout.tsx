import { CartBar } from "@/components/cart-bar";
import { CartProvider } from "@/contexts/cart-context";
import { requireRole } from "@/server/session";

export default async function RestaurantLayout({ children }: { children: React.ReactNode }) {
    const user = await requireRole(["restaurant"], "/restaurant");
    return (
        // Each account keeps its own basket on a shared phone, and sample produce never lands in a real one.
        <CartProvider storageKey={`farmconnect-cart-restaurant-${user.id}`}>
            {children}
            <CartBar checkoutHref="/restaurant/checkout" />
        </CartProvider>
    );
}
