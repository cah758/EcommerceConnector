export interface ECombination {
    id?: number;
    id_product: number;
    location?: string;
    ean13?: string;
    isbn?: string;
    upc?: string;
    mpn?: string;
    quantity?: number;
    reference?: string;
    supplier_reference?: string;
    wholesale_price?: number;
    price?: number;
    ecotax?: number;
    weight?: number;
    unit_price_impact?: number;
    minimal_quantity?: number;
    low_stock_threshold?: number;
    low_stock_alert?: boolean;
    default_on?: boolean;
    available_date?: string;
    associations?: {
        product_option_values?: {
            product_option_value: {
                id: number;
            }[];
        };
        images?: {
            image: {
                id: number;
            }[];
        };
    };
}
