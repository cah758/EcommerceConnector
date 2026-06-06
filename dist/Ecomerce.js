"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Ecomerce = void 0;
const Prestashop_1 = require("./Ecommerce/Prestashop/Prestashop");
class Ecomerce {
    api;
    ecommerce;
    constructor(platform, url, user, password) {
        switch (platform.toLowerCase()) {
            case "prestashop":
                this.ecommerce = new Prestashop_1.Prestashop(url, user);
                break;
            default:
                throw new Error("Plataforma no soportada");
        }
    }
    getECommerceAPI() {
        return this.ecommerce;
    }
}
exports.Ecomerce = Ecomerce;
//# sourceMappingURL=Ecomerce.js.map