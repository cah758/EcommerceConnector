export interface EStock {
    id?: string;
    id_warehouse?: string;
    id_product?: string;
    id_product_attribute?: string;
    physical_quantity?: string;
    usable_quantity?: string;
    price_te?: string;
}

export interface StockAvailable {
    id?: number;
    id_product?: number;
    id_product_attribute?: number;
    id_shop?: number;
    id_shop_group?: number;
    quantity?: number;
    depends_on_stock?: string;
    out_of_stock?: string;
    location?: string;
}
