import {EcommerceBase} from "./Ecommerce/Base/EcommerceBase";
import {Prestashop} from "./Ecommerce/Prestashop/Prestashop";
import {ApiService} from "./Core/ApiService";
import * as console from "node:console";


export class Ecomerce {

    api: ApiService;
    ecommerce: EcommerceBase;

    constructor(platform: string, url: string, user: string, password: string) {
        switch (platform.toLowerCase()) {
            case "prestashop":
                this.ecommerce = new Prestashop(url, user);
                break;
            default:
                throw new Error("Plataforma no soportada");
        }

    }


    getECommerceAPI(): EcommerceBase {
        return this.ecommerce;
    }

}
