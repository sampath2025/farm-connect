"use client";

import { createContext, useContext, type ReactNode } from "react";
import { usePersistentState } from "@/hooks/use-persistent-state";
import { formatPaise } from "@/lib/pricing";

/** What the cart remembers about a listing. Prices here are for display; the server prices the order. */
export interface CartListing {
    listingId: string;
    title: string;
    unit: string;
    imageUrl: string | null;
    pricePaise: number;
    minOrder: number;
    quantityAvailable: number;
    /** The harvest day, YYYY-MM-DD. An order can't arrive before it. */
    availableFrom?: string;
}

/** What the server says about a listing now; see refreshCartAction. */
export interface CartRefresh {
    listingId: string;
    title: string;
    pricePaise: number;
    minOrder: number;
    quantityAvailable: number;
    availableFrom: string;
}

export interface CartItem extends CartListing {
    quantity: number;
}

interface CartContextType {
    items: CartItem[];
    addToCart: (listing: CartListing, quantity?: number) => void;
    removeFromCart: (listingId: string) => void;
    updateQuantity: (listingId: string, quantity: number) => void;
    clearCart: () => void;
    /** Brings the basket up to date with what's for sale now, and returns plain sentences about what changed. */
    refreshCart: (current: CartRefresh[]) => string[];
    totalItems: number;
    subtotalPaise: number;
}

const EMPTY_CART: CartItem[] = [];
const CartContext = createContext<CartContextType | undefined>(undefined);

function clamp(quantity: number, item: CartListing) {
    return Math.min(Math.max(quantity, item.minOrder), item.quantityAvailable);
}

/** One cart per buyer type, since restaurants and households see different prices and minimums. */
export function CartProvider({ storageKey, children }: { storageKey: string; children: ReactNode }) {
    const [items, setItems] = usePersistentState<CartItem[]>(storageKey, EMPTY_CART);

    const addToCart = (listing: CartListing, quantity = listing.minOrder) => {
        setItems((prev) => {
            const existing = prev.find((item) => item.listingId === listing.listingId);
            if (existing) {
                return prev.map((item) =>
                    item.listingId === listing.listingId ? { ...listing, quantity: clamp(item.quantity + quantity, listing) } : item
                );
            }
            return [...prev, { ...listing, quantity: clamp(quantity, listing) }];
        });
    };

    const removeFromCart = (listingId: string) => setItems((prev) => prev.filter((item) => item.listingId !== listingId));

    const updateQuantity = (listingId: string, quantity: number) =>
        setItems((prev) =>
            prev.map((item) => (item.listingId === listingId ? { ...item, quantity: clamp(quantity, item) } : item))
        );

    const clearCart = () => setItems([]);

    const refreshCart = (current: CartRefresh[]) => {
        const byId = new Map(current.map((row) => [row.listingId, row]));
        const changes: string[] = [];
        const next = items.flatMap((item) => {
            const now = byId.get(item.listingId);
            if (!now || now.quantityAvailable < now.minOrder) {
                changes.push(`${item.title} is no longer available, so it was taken out.`);
                return [];
            }
            const updated = { ...item, ...now };
            updated.quantity = clamp(item.quantity, updated);
            if (updated.quantity < item.quantity) changes.push(`Only ${updated.quantity} ${item.unit} of ${now.title} left.`);
            if (now.pricePaise !== item.pricePaise) changes.push(`${now.title} is now ${formatPaise(now.pricePaise)} per ${item.unit}.`);
            return [updated];
        });
        if (JSON.stringify(next) !== JSON.stringify(items)) setItems(next);
        return changes;
    };

    const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotalPaise = items.reduce((sum, item) => sum + item.pricePaise * item.quantity, 0);

    return (
        <CartContext.Provider value={{ items, addToCart, removeFromCart, updateQuantity, clearCart, refreshCart, totalItems, subtotalPaise }}>
            {children}
        </CartContext.Provider>
    );
}

export function useCart() {
    const context = useContext(CartContext);
    if (!context) throw new Error("useCart must be used within a CartProvider");
    return context;
}
