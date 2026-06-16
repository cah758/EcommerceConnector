import { ShopifyApiService } from "../ShopifyApiService";
import type { EcommerceStockGateway } from "../../Base/StockGateway";

const normalizeBarcode = (s: string | null | undefined) => String(s ?? "").trim().replace(/\s+/g, "");

type VariantNode = {
    id: string;
    sku: string | null;
    displayName?: string;
    product?: { legacyResourceId?: string | null; title?: string | null } | null;
    inventoryItem?: { id: string } | null;
};

type VariantBySkuResponse = {
    productVariants: {
        nodes: VariantNode[];
    };
};

export type ShopifyStockVariant = VariantNode;

export type ShopifyStockVariantPage = {
    variants: ShopifyStockVariant[];
    pageInfo: {
        hasNextPage: boolean;
        endCursor: string | null;
    };
};

type VariantsPageResponse = {
    productVariants: {
        nodes: VariantNode[];
        pageInfo: {
            hasNextPage: boolean;
            endCursor: string | null;
        };
    };
};

type InventorySetQuantitiesResponse = {
    inventorySetQuantities: {
        inventoryAdjustmentGroup?: { createdAt: string; reason: string; changes: Array<{ name: string; delta: number }> } | null;
        userErrors: Array<{ field?: string[]; message: string }>;
    };
};

type InventoryActivateResponse = {
    inventoryActivate: {
        inventoryLevel?: { id: string } | null;
        userErrors: Array<{ field?: string[]; message: string }>;
    };
};

export class ShopifyStockGateway implements EcommerceStockGateway {
    public readonly platformName = "shopify";
    private variantCache = new Map<string, VariantNode | null>();

    constructor(
        private api: ShopifyApiService,
        /** Shopify location GID: gid://shopify/Location/123456789 */
        private locationId: string,
        private activateInventoryIfMissing = false
    ) {
        if (!locationId) throw new Error("Falta SHOPIFY_LOCATION_ID");
    }

    public async syncStockByBarcode(input: {
        productId: number;
        talla: string;
        color: string;
        barcode: string | null;
        quantity: number;
    }): Promise<boolean> {
        const sku = normalizeBarcode(input.barcode);
        if (!sku) {
            console.warn("⚠️ No se puede sincronizar Shopify sin CODBARRAS2/SKU", input);
            return false;
        }

        const variant = await this.findVariantBySku(sku, input.productId);
        if (!variant?.inventoryItem?.id) {
            console.warn("⚠️ No existe variante Shopify con SKU o no tiene inventoryItem", {
                productId: input.productId,
                talla: input.talla,
                color: input.color,
                sku,
            });
            return false;
        }

        await this.setInventoryQuantity(variant.inventoryItem.id, input.quantity, sku);

        console.log("✅ Stock actualizado en Shopify", {
            productId: input.productId,
            talla: input.talla,
            color: input.color,
            sku,
            variantId: variant.id,
            inventoryItemId: variant.inventoryItem.id,
            locationId: this.locationId,
            quantity: input.quantity,
        });

        return true;
    }

    public async listVariantsPage(first: number, after?: string | null): Promise<ShopifyStockVariantPage> {
        const query = `
            query VariantsPage($first: Int!, $after: String) {
                productVariants(first: $first, after: $after) {
                    nodes {
                        id
                        sku
                        displayName
                        product { legacyResourceId title }
                        inventoryItem { id }
                    }
                    pageInfo { hasNextPage endCursor }
                }
            }
        `;

        const data = await this.api.graphql<VariantsPageResponse>(query, {
            first: Math.max(1, Math.min(250, Math.trunc(first))),
            after: after ?? null,
        });

        return {
            variants: data.productVariants.nodes ?? [],
            pageInfo: data.productVariants.pageInfo,
        };
    }

    public async syncStockForVariant(variant: ShopifyStockVariant, quantity: number): Promise<boolean> {
        const sku = normalizeBarcode(variant.sku);

        if (!sku) {
            console.warn("⚠️ Variante Shopify omitida sin SKU", {
                variantId: variant.id,
                displayName: variant.displayName,
            });
            return false;
        }

        if (!variant.inventoryItem?.id) {
            console.warn("⚠️ Variante Shopify sin inventoryItem", {
                variantId: variant.id,
                sku,
                displayName: variant.displayName,
            });
            return false;
        }

        await this.setInventoryQuantity(variant.inventoryItem.id, quantity, sku);

        console.log("✅ Stock actualizado en Shopify", {
            sku,
            variantId: variant.id,
            inventoryItemId: variant.inventoryItem.id,
            productId: variant.product?.legacyResourceId,
            locationId: this.locationId,
            quantity,
        });

        return true;
    }

    private async findVariantBySku(sku: string, productId?: number): Promise<VariantNode | null> {
        const normalizedSku = normalizeBarcode(sku);
        const cacheKey = `${productId ?? "*"}|${normalizedSku}`;
        if (this.variantCache.has(cacheKey)) return this.variantCache.get(cacheKey)!;

        const query = `
            query VariantBySku($query: String!) {
                productVariants(first: 10, query: $query) {
                    nodes {
                        id
                        sku
                        displayName
                        product { legacyResourceId title }
                        inventoryItem { id }
                    }
                }
            }
        `;

        const data = await this.api.graphql<VariantBySkuResponse>(query, {
            query: `sku:${this.escapeSearchValue(normalizedSku)}`,
        });

        const exactMatches = (data.productVariants.nodes ?? []).filter(
            (variant) => normalizeBarcode(variant.sku) === normalizedSku
        );

        const productScoped = productId
            ? exactMatches.filter((variant) => Number(variant.product?.legacyResourceId) === Number(productId))
            : exactMatches;

        const matches = productScoped.length ? productScoped : exactMatches;

        if (matches.length === 1) {
            this.variantCache.set(cacheKey, matches[0]);
            return matches[0];
        }

        if (matches.length === 0) {
            console.warn("⚠️ No se encontró variante Shopify por SKU", { productId, sku: normalizedSku });
        } else {
            console.warn("⚠️ SKU ambiguo en Shopify: varias variantes coinciden", {
                productId,
                sku: normalizedSku,
                matches: matches.map((variant) => ({
                    id: variant.id,
                    sku: variant.sku,
                    productId: variant.product?.legacyResourceId,
                    displayName: variant.displayName,
                })),
            });
        }

        this.variantCache.set(cacheKey, null);
        return null;
    }

    private async setInventoryQuantity(inventoryItemId: string, quantity: number, sku: string): Promise<void> {
        const mutation = `
            mutation SetInventory($input: InventorySetQuantitiesInput!) {
                inventorySetQuantities(input: $input) {
                    inventoryAdjustmentGroup { createdAt reason changes { name delta } }
                    userErrors { field message }
                }
            }
        `;

        const input = {
            name: "available",
            reason: "correction",
            ignoreCompareQuantity: true,
            quantities: [
                {
                    inventoryItemId,
                    locationId: this.locationId,
                    quantity,
                },
            ],
        };

        const data = await this.api.graphql<InventorySetQuantitiesResponse>(mutation, { input });
        const errors = data.inventorySetQuantities.userErrors ?? [];

        if (!errors.length) return;

        const message = errors.map((e) => e.message).join(" | ");

        if (this.activateInventoryIfMissing && /inventory item is not stocked at the location|not stocked/i.test(message)) {
            await this.activateInventoryAtLocation(inventoryItemId);
            const retry = await this.api.graphql<InventorySetQuantitiesResponse>(mutation, { input });
            const retryErrors = retry.inventorySetQuantities.userErrors ?? [];
            if (!retryErrors.length) return;
            throw new Error(`Shopify inventorySetQuantities userErrors tras activar SKU ${sku}: ${JSON.stringify(retryErrors)}`);
        }

        throw new Error(`Shopify inventorySetQuantities userErrors para SKU ${sku}: ${JSON.stringify(errors)}`);
    }

    private async activateInventoryAtLocation(inventoryItemId: string): Promise<void> {
        const mutation = `
            mutation InventoryActivate($inventoryItemId: ID!, $locationId: ID!) {
                inventoryActivate(inventoryItemId: $inventoryItemId, locationId: $locationId) {
                    inventoryLevel { id }
                    userErrors { field message }
                }
            }
        `;

        const data = await this.api.graphql<InventoryActivateResponse>(mutation, {
            inventoryItemId,
            locationId: this.locationId,
        });

        const errors = data.inventoryActivate.userErrors ?? [];
        if (errors.length) {
            throw new Error(`Shopify inventoryActivate userErrors: ${JSON.stringify(errors)}`);
        }
    }

    private escapeSearchValue(value: string): string {
        return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    }
}
