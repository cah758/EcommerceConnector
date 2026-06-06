import {Language} from "./ECommon";
import {CategoryAssociation} from "./ECategory";

export interface EProduct {
    id?: number;
    id_manufacturer?: string;
    id_supplier?: string;
    id_category_default: string;
    new?: string;
    cache_default_attribute?: string;
    id_default_image?: string;
    id_default_combination?: string;
    id_tax_rules_group: string;
    position_in_category?: string;
    type?: string;
    id_shop_default?: string;
    reference: string;
    supplier_reference?: string;
    location?: string;
    width?: string;
    height?: string;
    depth?: string;
    weight?: string;
    quantity_discount?: string;
    ean13?: string;
    isbn?: string;
    upc?: string;
    mpn?: string;
    cache_is_pack?: string;
    cache_has_attachments?: string;
    is_virtual?: string;
    state: string;
    additional_delivery_times?: string;
    delivery_in_stock?: Language[];
    delivery_out_stock?: Language[];
    on_sale?: string;
    online_only?: string;
    ecotax?: string;
    minimal_quantity?: string;
    low_stock_threshold?: string;
    low_stock_alert?: string;
    price: string;
    wholesale_price?: string;
    unity?: string;
    unit_price_ratio?: string;
    additional_shipping_cost?: string;
    customizable?: string;
    text_fields?: string;
    uploadable_files?: string;
    active: string;
    redirect_type?: string;
    id_type_redirected?: string;
    available_for_order?: string;
    available_date?: string;
    show_condition?: string;
    condition?: string;
    show_price?: string;
    indexed?: string;
    visibility?: string;
    advanced_stock_management?: string;
    date_add?: string;
    date_upd?: string;
    pack_stock_type?: string;
    meta_description?: Language[];
    meta_keywords?: Language[];
    meta_title?: Language[];
    link_rewrite?: Language[];
    name: Language[];
    description?: Language[];
    description_short?: Language[];
    available_now?: Language[];
    available_later?: Language[];
    associations?: ProductAssociations;
}


// Modelo de asociaciones
export interface ProductAssociations {
    categories?: CategoryAssociation[];
    images?: ImageAssociation[];
    combinations?: CombinationAssociation[];
    product_option_values?: OptionValueAssociation[];
    product_features?: FeatureAssociation[];
    tags?: TagAssociation[];
    stock_availables?: StockAvailableAssociation[];
    attachments?: AttachmentAssociation[];
    accessories?: ProductAssociation[];
    product_bundle?: ProductBundleAssociation[];
}



interface ImageAssociation {
    image: { id: string };
}

interface CombinationAssociation {
    combination: { id: string };
}

interface OptionValueAssociation {
    product_option_value: { id: string };
}

interface FeatureAssociation {
    product_feature: {
        id: string;
        id_feature_value: string;
    };
}

interface TagAssociation {
    tag: { id: string };
}

interface StockAvailableAssociation {
    stock_available: {
        id: string;
        id_product_attribute: string;
    };
}

interface AttachmentAssociation {
    attachment: { id: string };
}

interface ProductAssociation {
    product: { id: string };
}

interface ProductBundleAssociation {
    product: {
        id: string;
        id_product_attribute: string;
        quantity: string;
    };
}


export interface ProductOption {
    id?: number;
    is_color_group?: number; // Indica si el grupo de opciones está relacionado con colores.
    group_type: string; // Tipo de grupo (podría ser una enumeración si es fijo).
    position?: number; // Posición del grupo.
    name: Language[];
    public_name: Language[];
    associations?: {
        product_option_values?: {
            product_option_value: {
                id: number;
            }[];
        };
    };
}

export interface ProductOptionValue {
    id?: number;
    id_attribute_group?: number;
    color?: string; // Representa el color en formato hexadecimal si se usa, o puede ser nulo.
    position?: number;
    name?: Language[];
}
