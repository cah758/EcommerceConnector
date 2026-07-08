import { EcommerceBase } from "../Base/EcommerceBase";
import { ShopifyApiService } from "./ShopifyApiService";
import { ShopifyStockGateway } from "./Gateway/ShopifyStockGateway";

/**
 * Implementación Shopify manteniendo la misma entrada pública que PrestaShop:
 * EcommerceConnector("shopify", shopDomain/baseUrl, accessToken, locationId)
 */
export class Shopify extends EcommerceBase {
    public readonly api: ShopifyApiService;
    public readonly stockGateway: ShopifyStockGateway;

    constructor(
        shopDomainOrBaseUrl: string,
        accessToken: string,
        locationId: string,
        apiVersion = process.env.SHOPIFY_API_VERSION ?? "2025-01"
    ) {
        super();
        this.api = new ShopifyApiService(shopDomainOrBaseUrl, accessToken, apiVersion);
        this.stockGateway = new ShopifyStockGateway(
            this.api,
            locationId,
            process.env.SHOPIFY_ACTIVATE_INVENTORY_IF_MISSING === "true"
        );
    }
}
