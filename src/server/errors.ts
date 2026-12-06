export type DomainErrorCode =
    | "not_found"
    | "forbidden"
    | "invalid_input"
    | "out_of_stock"
    | "below_minimum"
    | "listing_unavailable"
    | "slot_full"
    | "slot_wrong_zone"
    | "slot_passed"
    | "invalid_transition"
    | "credit_unavailable"
    | "wrong_delivery_code"
    | "account_in_use";

/** An expected business-rule failure that can be shown to the user. */
export class DomainError extends Error {
    constructor(
        public readonly code: DomainErrorCode,
        message: string
    ) {
        super(message);
        this.name = "DomainError";
    }
}
