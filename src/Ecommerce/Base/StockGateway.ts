/**
 * Contrato común para actualizar stock de una plataforma ecommerce.
 *
 * La clave estable de sincronización es ERP ARTICULOSLIN.CODBARRAS2.
 * - PrestaShop: se compara contra combination.ean13.
 * - Shopify: se compara contra variant.barcode.
 */
export interface EcommerceStockGateway {
    readonly platformName: string;

    syncStockByBarcode(input: {
        productId: number;
        talla: string;
        color: string;
        barcode: string | null;
        quantity: number;
    }): Promise<boolean>;
}
