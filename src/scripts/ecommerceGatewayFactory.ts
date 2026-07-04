import { EcommerceConnector } from "../EcommerceConnector";
import type { EcommerceStockGateway } from "../Ecommerce/Base/StockGateway";
import { PrestashopStockGateway } from "../Ecommerce/Prestashop/Gateway/PrestashopStockGateway";
import {
    getEcommercePlatform,
    getPrestashopCredentials,
    getShopifyCredentials,
    type EcommercePlatform,
} from "../Config/StructuredConfig";

export type { EcommercePlatform };

export type ConfiguredEcommerceGateway = {
    platform: EcommercePlatform;
    gateway: EcommerceStockGateway;
    ecommerceApi: any;
};

export function readEcommercePlatform(): EcommercePlatform {
    return getEcommercePlatform();
}

export function createConfiguredEcommerceGateway(): ConfiguredEcommerceGateway {
    const platform = readEcommercePlatform();

    if (platform === "prestashop") {
        const { baseUrl, apiKey, shopPassword } = getPrestashopCredentials();

        if (!baseUrl || !apiKey) {
            throw new Error("Faltan credenciales PrestaShop: config.ecommerce.baseUrl/apiKey o PRESTASHOP_BASE_URL/PRESTASHOP_API_KEY");
        }

        const ecommerce = new EcommerceConnector("prestashop", baseUrl, apiKey, shopPassword);
        const prestashop: any = ecommerce.getEcommerceApi();

        const gateway = new PrestashopStockGateway(
            prestashop.combinations,
            prestashop.stocks,
            prestashop.productOptions,
            prestashop.productValues
        );

        return { platform, gateway, ecommerceApi: prestashop };
    }

    const { shopDomainOrBaseUrl, accessToken, locationId } = getShopifyCredentials();

    if (!shopDomainOrBaseUrl || !accessToken || !locationId) {
        throw new Error(
            "Faltan credenciales Shopify: config.ecommerce.shopDomain/accessToken + locationId/warehouses[0].ecommerceLocationId"
        );
    }

    const ecommerce = new EcommerceConnector("shopify", shopDomainOrBaseUrl, accessToken, locationId);
    const shopify: any = ecommerce.getEcommerceApi();

    return { platform, gateway: shopify.stockGateway, ecommerceApi: shopify };
}
