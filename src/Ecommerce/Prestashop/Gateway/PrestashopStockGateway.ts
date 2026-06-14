import { CombinationService } from "../CombinationService";
import { StockService } from "../StockService";
import { ProductOptionService } from "../ProductOptionService";
import { ProductOptionValueService } from "../ProductOptionValueService";

import type { ProductOption, ProductOptionValue } from "../../../Models/EProduct";
import type { ECombination } from "../../../Models/ECombination";
import type { StockAvailable } from "../../../Models/EStock";
import type { EcommerceStockGateway } from "../../Base/StockGateway";
import console from "node:console";

const normalize = (s: string) => (s ?? "").trim();
const normalizeBarcode = (s: string) => normalize(s).replace(/\s+/g, "");

function getMultilangText(nameField: any): string[] {
    if (!nameField) return [];
    if (typeof nameField === "string") return [nameField];

    const lang = nameField.language;
    if (Array.isArray(lang)) return lang.map((x) => String(x.value ?? x));
    if (lang?.value) return [String(lang.value)];

    return [];
}

function equalsText(a: string, b: string) {
    return normalize(a).toLowerCase() === normalize(b).toLowerCase();
}

type CombCacheEntry = { ts: number; combs: ECombination[] };

export class PrestashopStockGateway implements EcommerceStockGateway {
    public readonly platformName = "prestashop";
    // Cachés para rendimiento
    private groupIdCache = new Map<string, number>();      // "Talla" -> id_product_option
    private valueIdCache = new Map<string, number>();      // `${groupId}|${value}` -> id_product_option_value
    private combCache = new Map<number, CombCacheEntry>(); // productId -> combinaciones full
    private combTtlMs = 10 * 60 * 1000;                    // 10 min

    constructor(
        private combinationService: CombinationService,
        private stockService: StockService,
        private productOptionService: ProductOptionService,
        private productOptionValueService: ProductOptionValueService
    ) {}

    /**
     * Resuelve id_product_attribute (combinación) para un producto + (talla, color)
     * - Si no existe -> null
     * - Si es ambiguo (hay más atributos) -> log y null
     */
    public async resolveCombinationId(
        productId: number,
        talla: string,
        color: string
    ): Promise<number | null> {
        talla = normalize(talla);
        color = normalize(color);

        // 1) Resolver grupos
        const tallaGroupId = await this.getGroupIdByName("Talla");
        const colorGroupId = await this.getGroupIdByName("Color");

        if (!tallaGroupId || !colorGroupId) {
            console.warn("⚠️ No se pudieron resolver grupos de atributos", {
                productId,
                tallaGroupId,
                colorGroupId,
            });
            return null;
        }

        // 2) Resolver valores
        const tallaValueId = await this.getValueIdByGroupAndValue(tallaGroupId, talla);
        const colorValueId = await this.getValueIdByGroupAndValue(colorGroupId, color);

        if (!tallaValueId || !colorValueId) {
            console.warn("⚠️ No se pudieron resolver valores de atributo", {
                productId,
                talla,
                color,
                tallaValueId,
                colorValueId,
            });
            return null;
        }

        // 3) Resolver combinación
        const combId = await this.findCombinationIdByValueIds(productId, tallaValueId, colorValueId);
        return combId ?? null;
    }

    /**
     * Resuelve id_product_attribute por EAN13/CODBARRAS2.
     * Este es el camino preferente porque evita depender de nombres de color/talla
     * que pueden no coincidir entre ERP y PrestaShop.
     */
    public async resolveCombinationIdByEan13(
        productId: number,
        ean13: string
    ): Promise<number | null> {
        const normalizedEan13 = normalizeBarcode(ean13);

        if (!normalizedEan13) return null;

        const combs = await this.getCombinationsByProduct(productId);
        const matches = combs
            .filter((comb: any) => normalizeBarcode(String(comb?.ean13 ?? "")) === normalizedEan13)
            .map((comb: any) => Number(comb.id))
            .filter((id) => Number.isFinite(id));

        if (matches.length === 1) return matches[0];
        if (matches.length === 0) {
            console.warn("⚠️ No existe combinación PrestaShop con EAN13", {
                productId,
                ean13: normalizedEan13,
            });
            return null;
        }

        console.warn("⚠️ Resolución ambigua: varias combinaciones coinciden con EAN13", {
            productId,
            ean13: normalizedEan13,
            matches,
        });

        return null;
    }

    public async syncStockByBarcode(input: {
        productId: number;
        talla: string;
        color: string;
        barcode: string | null;
        quantity: number;
    }): Promise<boolean> {
        let combinationId: number | null = null;

        if (input.barcode) {
            combinationId = await this.resolveCombinationIdByEan13(
                input.productId,
                input.barcode
            );
        }

        // Fallback de compatibilidad: si no hay EAN13 o no se encuentra la combinación,
        // usamos la lógica anterior por Talla/Color.
        if (!combinationId) {
            combinationId = await this.resolveCombinationId(
                input.productId,
                input.talla,
                input.color
            );
        }

        if (!combinationId) {
            console.warn("⚠️ Combinación NO existe en PrestaShop (fase 1: solo log)", {
                productId: input.productId,
                talla: input.talla,
                color: input.color,
                barcode: input.barcode,
                qty: input.quantity,
            });
            return false;
        }

        await this.updateCombinationStock(input.productId, combinationId, input.quantity);
        return true;
    }

    /**
     * Actualiza quantity para la combinación (stock_availables)
     * MVP:
     * - Si no existe stock_available -> solo log
     */
    public async updateCombinationStock(
        productId: number,
        combinationId: number,
        quantity: number
    ): Promise<void> {
        const rows = await this.stockService.getByFilter({
            id_product: productId,
            id_product_attribute: combinationId,
        });

        if (!rows || rows.length === 0 || !rows[0]?.id) {
            console.warn("⚠️ No existe stock_available para esa combinación (fase MVP: solo log)", {
                productId,
                combinationId,
                quantity,
            });
            return;
        }

        const current = rows[0] as StockAvailable;

        console.log("🧪 [DEBUG] Stock row encontrado:", {
            id: current?.id,
            id_product: current?.id_product,
            id_product_attribute: current?.id_product_attribute,
            id_shop: current?.id_shop,
            id_shop_group: current?.id_shop_group,
            quantity_old: current?.quantity,
        });

        // ✅ TU PRESTASHOP EXIGE id_product (y normalmente id_product_attribute) en PUT.
        // Mandamos payload completo/seguro.
        const updatePayload: StockAvailable = {
            id: current.id,
            id_product: current.id_product ?? productId,
            id_product_attribute: current.id_product_attribute ?? combinationId,
            id_shop: current.id_shop ?? 1,
            id_shop_group: current.id_shop_group ?? 0,
            quantity,
            depends_on_stock: "0",
            out_of_stock: current.out_of_stock ?? "2",
            location: current.location ?? "",
        };

        console.log("🧪 [DEBUG] Stock update payload:", updatePayload);

        await this.stockService.update(current.id!, updatePayload);

        console.log("✅ Stock actualizado en PrestaShop", {
            productId,
            combinationId,
            quantity,
        });
    }

    // ============================================================
    // Helpers: grupos y valores
    // ============================================================

    private async getGroupIdByName(groupName: string): Promise<number | null> {
        if (this.groupIdCache.has(groupName)) return this.groupIdCache.get(groupName)!;

        // Intento 1: filtro directo
        const filtered = await this.productOptionService.getByFilter({ name: groupName });
        const f0 = filtered?.[0] as any;
        if (f0?.id) {
            const id = Number(f0.id);
            this.groupIdCache.set(groupName, id);
            return id;
        }

        // Intento 2: robusto
        const all = await this.productOptionService.getAll();
        const found = all?.find((opt: ProductOption) => {
            const names = getMultilangText((opt as any).name);
            return names.some((n) => equalsText(n, groupName));
        }) as any;

        const id = found?.id ? Number(found.id) : null;
        if (id) this.groupIdCache.set(groupName, id);
        return id;
    }

    private async getValueIdByGroupAndValue(groupId: number, valueName: string): Promise<number | null> {
        const cacheKey = `${groupId}|${valueName}`;
        if (this.valueIdCache.has(cacheKey)) return this.valueIdCache.get(cacheKey)!;

        // Intento 1: filtro directo
        const filtered = await this.productOptionValueService.getByFilter({
            id_attribute_group: groupId,
            name: valueName,
        });

        const f0 = filtered?.[0] as any;
        if (f0?.id) {
            const id = Number(f0.id);
            this.valueIdCache.set(cacheKey, id);
            return id;
        }

        // Intento 2: robusto
        const all = await this.productOptionValueService.getAll();
        const found = all?.find((v: ProductOptionValue) => {
            const gid = Number((v as any).id_attribute_group ?? 0);
            if (gid !== groupId) return false;

            const names = getMultilangText((v as any).name);
            return names.some((n) => equalsText(n, valueName));
        }) as any;

        const id = found?.id ? Number(found.id) : null;
        if (id) this.valueIdCache.set(cacheKey, id);
        return id;
    }

    // ============================================================
    // Helpers: combinaciones
    // ============================================================

    private async getCombinationsByProduct(productId: number): Promise<ECombination[]> {
        const now = Date.now();
        const cached = this.combCache.get(productId);

        if (cached && now - cached.ts < this.combTtlMs) return cached.combs;

        const combs = await this.combinationService.getByFilter({ id_product: productId });
        const arr = combs ?? [];

        this.combCache.set(productId, { ts: now, combs: arr });
        return arr;
    }

    private extractValueIdsFromCombination(comb: any): number[] {
        const pov = comb.associations?.product_option_values?.product_option_value;

        const ids: number[] = Array.isArray(pov)
            ? pov.map((x: any) => Number(x.id))
            : pov?.id
                ? [Number(pov.id)]
                : [];

        return ids
            .filter((n) => Number.isFinite(n))
            .sort((a, b) => a - b);
    }

    private containsAll(haystack: number[], needles: number[]): boolean {
        const set = new Set(haystack);
        return needles.every((n) => set.has(n));
    }

    private async findCombinationIdByValueIds(
        productId: number,
        tallaValueId: number,
        colorValueId: number
    ): Promise<number | null> {
        const combs = await this.getCombinationsByProduct(productId);
        if (!combs.length) return null;

        const needles = [tallaValueId, colorValueId];
        const matches: number[] = [];

        for (const comb of combs) {
            const ids = this.extractValueIdsFromCombination(comb);
            if (this.containsAll(ids, needles)) {
                matches.push(Number((comb as any).id));
            }
        }

        if (matches.length === 1) return matches[0];
        if (matches.length === 0) return null;

        console.warn("⚠️ Resolución ambigua: varias combinaciones coinciden con talla+color", {
            productId,
            tallaValueId,
            colorValueId,
            matches,
        });

        return null;
    }

    // ============================================================
    // Utilidades
    // ============================================================

    public clearCaches(productId?: number) {
        if (productId) this.combCache.delete(productId);
        else this.combCache.clear();
    }
}
