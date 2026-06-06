import { Language } from './ECommon';

export interface EManufacturer {
    id?: string;
    name?: string;
    active?: string;
    date_add?: string;
    date_upd?: string;
    description?: Language;
    short_description?: Language;
    meta_title?: Language;
    meta_description?: Language;
    meta_keywords?: Language;
    associations?: ManufacturerAssociations;
}

export interface ManufacturerAssociations {
    addresses?: string;
}
