"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PrestashopStockGateway = void 0;
const node_console_1 = __importDefault(require("node:console"));
const normalize = (s) => (s ?? "").trim();
const normalizeBarcode = (s) => normalize(s).replace(/\s+/g, "");
function getMultilangText(nameField) {
    if (!nameField)
        return [];
    if (typeof nameField === "string")
        return [nameField];
    const lang = nameField.language;
    if (Array.isArray(lang))
        return lang.map((x) => String(x.value ?? x));
    if (lang?.value)
        return [String(lang.value)];
    return [];
}
function equalsText(a, b) {
    return normalize(a).toLowerCase() === normalize(b).toLowerCase();
}
class PrestashopStockGateway {
    combinationService;
    stockService;
    productOptionService;
    productOptionValueService;
    platformName = "prestashop";
    // Cachés para rendimiento
    groupIdCache = new Map(); // "Talla" -> id_product_option
    valueIdCache = new Map(); // `${groupId}|${value}` -> id_product_option_value
    combCache = new Map(); // productId -> combinaciones full
    combTtlMs = 10 * 60 * 1000; // 10 min
    constructor(combinationService, stockService, productOptionService, productOptionValueService) {
        this.combinationService = combinationService;
        this.stockService = stockService;
        this.productOptionService = productOptionService;
        this.productOptionValueService = productOptionValueService;
    }
    /**
     * Resuelve id_product_attribute (combinación) para un producto + (talla, color)
     * - Si no existe -> null
     * - Si es ambiguo (hay más atributos) -> log y null
     */
    async resolveCombinationId(productId, talla, color) {
        talla = normalize(talla);
        color = normalize(color);
        // 1) Resolver grupos
        const tallaGroupId = await this.getGroupIdByName("Talla");
        const colorGroupId = await this.getGroupIdByName("Color");
        if (!tallaGroupId || !colorGroupId) {
            node_console_1.default.warn("⚠️ No se pudieron resolver grupos de atributos", {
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
            node_console_1.default.warn("⚠️ No se pudieron resolver valores de atributo", {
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
    async resolveCombinationIdByEan13(productId, ean13) {
        const normalizedEan13 = normalizeBarcode(ean13);
        if (!normalizedEan13)
            return null;
        const combs = await this.getCombinationsByProduct(productId);
        const matches = combs
            .filter((comb) => normalizeBarcode(String(comb?.ean13 ?? "")) === normalizedEan13)
            .map((comb) => Number(comb.id))
            .filter((id) => Number.isFinite(id));
        if (matches.length === 1)
            return matches[0];
        if (matches.length === 0) {
            node_console_1.default.warn("⚠️ No existe combinación PrestaShop con EAN13", {
                productId,
                ean13: normalizedEan13,
            });
            return null;
        }
        node_console_1.default.warn("⚠️ Resolución ambigua: varias combinaciones coinciden con EAN13", {
            productId,
            ean13: normalizedEan13,
            matches,
        });
        return null;
    }
    async syncStockByBarcode(input) {
        let combinationId = null;
        if (input.barcode) {
            combinationId = await this.resolveCombinationIdByEan13(input.productId, input.barcode);
        }
        // Fallback de compatibilidad: si no hay EAN13 o no se encuentra la combinación,
        // usamos la lógica anterior por Talla/Color.
        if (!combinationId) {
            combinationId = await this.resolveCombinationId(input.productId, input.talla, input.color);
        }
        if (!combinationId) {
            node_console_1.default.warn("⚠️ Combinación NO existe en PrestaShop (fase 1: solo log)", {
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
    async updateCombinationStock(productId, combinationId, quantity) {
        const rows = await this.stockService.getByFilter({
            id_product: productId,
            id_product_attribute: combinationId,
        });
        if (!rows || rows.length === 0 || !rows[0]?.id) {
            node_console_1.default.warn("⚠️ No existe stock_available para esa combinación (fase MVP: solo log)", {
                productId,
                combinationId,
                quantity,
            });
            return;
        }
        const current = rows[0];
        node_console_1.default.log("🧪 [DEBUG] Stock row encontrado:", {
            id: current?.id,
            id_product: current?.id_product,
            id_product_attribute: current?.id_product_attribute,
            id_shop: current?.id_shop,
            id_shop_group: current?.id_shop_group,
            quantity_old: current?.quantity,
        });
        // ✅ TU PRESTASHOP EXIGE id_product (y normalmente id_product_attribute) en PUT.
        // Mandamos payload completo/seguro.
        const updatePayload = {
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
        node_console_1.default.log("🧪 [DEBUG] Stock update payload:", updatePayload);
        await this.stockService.update(current.id, updatePayload);
        node_console_1.default.log("✅ Stock actualizado en PrestaShop", {
            productId,
            combinationId,
            quantity,
        });
    }
    // ============================================================
    // Helpers: grupos y valores
    // ============================================================
    async getGroupIdByName(groupName) {
        if (this.groupIdCache.has(groupName))
            return this.groupIdCache.get(groupName);
        // Intento 1: filtro directo
        const filtered = await this.productOptionService.getByFilter({ name: groupName });
        const f0 = filtered?.[0];
        if (f0?.id) {
            const id = Number(f0.id);
            this.groupIdCache.set(groupName, id);
            return id;
        }
        // Intento 2: robusto
        const all = await this.productOptionService.getAll();
        const found = all?.find((opt) => {
            const names = getMultilangText(opt.name);
            return names.some((n) => equalsText(n, groupName));
        });
        const id = found?.id ? Number(found.id) : null;
        if (id)
            this.groupIdCache.set(groupName, id);
        return id;
    }
    async getValueIdByGroupAndValue(groupId, valueName) {
        const cacheKey = `${groupId}|${valueName}`;
        if (this.valueIdCache.has(cacheKey))
            return this.valueIdCache.get(cacheKey);
        // Intento 1: filtro directo
        const filtered = await this.productOptionValueService.getByFilter({
            id_attribute_group: groupId,
            name: valueName,
        });
        const f0 = filtered?.[0];
        if (f0?.id) {
            const id = Number(f0.id);
            this.valueIdCache.set(cacheKey, id);
            return id;
        }
        // Intento 2: robusto
        const all = await this.productOptionValueService.getAll();
        const found = all?.find((v) => {
            const gid = Number(v.id_attribute_group ?? 0);
            if (gid !== groupId)
                return false;
            const names = getMultilangText(v.name);
            return names.some((n) => equalsText(n, valueName));
        });
        const id = found?.id ? Number(found.id) : null;
        if (id)
            this.valueIdCache.set(cacheKey, id);
        return id;
    }
    // ============================================================
    // Helpers: combinaciones
    // ============================================================
    async getCombinationsByProduct(productId) {
        const now = Date.now();
        const cached = this.combCache.get(productId);
        if (cached && now - cached.ts < this.combTtlMs)
            return cached.combs;
        const combs = await this.combinationService.getByFilter({ id_product: productId });
        const arr = combs ?? [];
        this.combCache.set(productId, { ts: now, combs: arr });
        return arr;
    }
    extractValueIdsFromCombination(comb) {
        const pov = comb.associations?.product_option_values?.product_option_value;
        const ids = Array.isArray(pov)
            ? pov.map((x) => Number(x.id))
            : pov?.id
                ? [Number(pov.id)]
                : [];
        return ids
            .filter((n) => Number.isFinite(n))
            .sort((a, b) => a - b);
    }
    containsAll(haystack, needles) {
        const set = new Set(haystack);
        return needles.every((n) => set.has(n));
    }
    async findCombinationIdByValueIds(productId, tallaValueId, colorValueId) {
        const combs = await this.getCombinationsByProduct(productId);
        if (!combs.length)
            return null;
        const needles = [tallaValueId, colorValueId];
        const matches = [];
        for (const comb of combs) {
            const ids = this.extractValueIdsFromCombination(comb);
            if (this.containsAll(ids, needles)) {
                matches.push(Number(comb.id));
            }
        }
        if (matches.length === 1)
            return matches[0];
        if (matches.length === 0)
            return null;
        node_console_1.default.warn("⚠️ Resolución ambigua: varias combinaciones coinciden con talla+color", {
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
    clearCaches(productId) {
        if (productId)
            this.combCache.delete(productId);
        else
            this.combCache.clear();
    }
}
exports.PrestashopStockGateway = PrestashopStockGateway;
//# sourceMappingURL=PrestashopStockGateway.js.map