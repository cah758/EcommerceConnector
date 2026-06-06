export interface EOrder {
    id?: string;
    id_customer?: string;
    id_cart?: string;
    id_currency?: string;
    id_address_delivery?: string;
    id_address_invoice?: string;
    current_state?: string;
    payment?: string;
    total_paid?: string;
    total_products?: string;
    date_add?: string;
    date_upd?: string;
    associations?: OrderAssociations;
}

export interface OrderAssociations {
    order_rows?: OrderRow[];
}

export interface OrderRow {
    id?: string;
    product_id?: string;
    product_quantity?: string;
    product_name?: string;
}
