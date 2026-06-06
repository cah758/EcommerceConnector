import {Language} from "./ECommon";

export interface ECategory {
    id?: number;
    id_parent?: number;
    active: number;
    id_shop_default?: number;
    is_root_category?: number;
    position?: number;
    date_add?: string;
    date_upd?: string;
    name: Language[];
    link_rewrite: Language[];
    description?: Language[];
    meta_title?: Language[];
    meta_description?: Language[];
    meta_keywords?: Language[];
    associations?: {
        categories?: CategoryAssociation[];
        products?: ProductAssociation[],
    };
}


export interface CategoryAssociation {
    category: { id: number };
}
export interface ProductAssociation {
    product: { id: number };
}
