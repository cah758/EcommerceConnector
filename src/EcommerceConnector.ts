import {EcommerceBase} from "./Ecommerce/Base/EcommerceBase";
import {Prestashop} from "./Ecommerce/Prestashop/Prestashop";
import {Shopify} from "./Ecommerce/Shopify/Shopify";
import {ApiService} from "./Core/ApiService";
import * as console from "node:console";


export class EcommerceConnector {

    api: ApiService;
    ecommerce: EcommerceBase;

    constructor(platform: string, url: string, user: string, password: string) {
        switch (platform.toLowerCase()) {
            case "prestashop":
                this.ecommerce = new Prestashop(url, user);
                break;
            case "shopify":
                // user = SHOPIFY_ACCESS_TOKEN, password = SHOPIFY_LOCATION_ID
                this.ecommerce = new Shopify(url, user, password);
                break;
            default:
                throw new Error(`Plataforma no soportada: ${platform}`);
        }

    }


    getEcommerceApi(): EcommerceBase {
        return this.ecommerce;
    }

}
