import "dotenv/config";
import sql from "mssql";
import { EcommerceConnector } from "../EcommerceConnector";
import { StockRepository } from "../Repositories/SqlServer/StockRepository";
import { FeatureValueCombinationStockSyncService } from "../Services/Stock/FeatureValueCombinationStockSyncService";
import { getAllowedWarehouseCodes, getPrestashopCredentials, getSqlServerConfig } from "../Config/StructuredConfig";
import { createConfiguredEcommerceGateway } from "./ecommerceGatewayFactory";

function readArg(name: string): string | undefined {
    const prefix = `--${name}=`;
    const found = process.argv.find((arg) => arg.startsWith(prefix));
    return found ? found.slice(prefix.length) : undefined;
}

function readOptionalNumberArg(
    argName: string,
    envName: string
): number | undefined {
    const raw = readArg(argName) ?? process.env[envName];

    if (raw === undefined || raw === "") {
        return undefined;
    }

    const value = Number(raw);

    if (!Number.isFinite(value)) {
        throw new Error(`No es numérico: --${argName} o ${envName}`);
    }

    return value;
}

function readNumberArg(
    argName: string,
    envName: string,
    fallback?: string
): number {
    const raw = readArg(argName) ?? process.env[envName] ?? fallback;
    const value = Number(raw);

    if (!Number.isFinite(value)) {
        throw new Error(`Falta o no es numérico: --${argName} o ${envName}`);
    }

    return value;
}

function readBooleanArg(
    argName: string,
    envName: string,
    fallback = "false"
): boolean {
    const raw = readArg(argName) ?? process.env[envName] ?? fallback;

    return ["1", "true", "yes", "si", "sí"].includes(
        String(raw).toLowerCase()
    );
}

async function main() {
    const {
        STOCK_TABLE = "dbo.STOCKS",

        PAGE_SIZE = "250",
        CONCURRENCY = "3",
        FROM_OFFSET = "0",
        MAX_PAGES = "0",

        TALLA_GROUP_NAME = "Talla",
        COLOR_GROUP_NAME = "Color",
    } = process.env;

    const featureId = readNumberArg("feature-id", "FEATURE_ID");
    const featureValueId = readNumberArg(
        "feature-value-id",
        "FEATURE_VALUE_ID"
    );

    const manufacturerId = readOptionalNumberArg(
        "manufacturer-id",
        "MANUFACTURER_ID"
    );

    const dryRun = readBooleanArg("dry-run", "DRY_RUN");

    const allowedWarehouses = getAllowedWarehouseCodes();
    const prestashopCredentials = getPrestashopCredentials();

    if (!allowedWarehouses.length) {
        throw new Error("No hay almacenes activos en config.warehouses ni ALLOWED_WAREHOUSES");
    }

    console.log("🧾 Parámetros recibidos", {
        featureId,
        featureValueId,
        manufacturerId,
        dryRun,
        pageSize: Number(PAGE_SIZE) || 250,
        concurrency: Number(CONCURRENCY) || 3,
        fromOffset: Number(FROM_OFFSET) || 0,
        maxPages: Number(MAX_PAGES) || 0,
    });

    const pool = await sql.connect(getSqlServerConfig());

    try {
        console.log("✅ Conectado a SQL Server");

        const { platform, gateway, ecommerceApi } = createConfiguredEcommerceGateway();

        // Este script filtra productos usando features de PrestaShop. Si el destino
        // es Shopify, PrestaShop se usa solo como catálogo/filtro y el stock se
        // escribe en Shopify por SKU/EAN13.
        const prestashop: any = platform === "prestashop"
            ? ecommerceApi
            : new EcommerceConnector(
                "prestashop",
                prestashopCredentials.baseUrl,
                prestashopCredentials.apiKey,
                prestashopCredentials.shopPassword
            ).getEcommerceApi();

        console.log("✅ Ecommerce destino configurado:", gateway.platformName);

        const stockRepository = new StockRepository(pool, STOCK_TABLE);

        const syncService = new FeatureValueCombinationStockSyncService(
            prestashop.products,
            prestashop.combinations,
            prestashop.productOptions,
            prestashop.productValues,
            stockRepository,
            gateway,
            allowedWarehouses
        );

        await syncService.syncByFeatureValue({
            featureId,
            featureValueId,
            manufacturerId,
            pageSize: Number(PAGE_SIZE) || 250,
            concurrency: Number(CONCURRENCY) || 3,
            fromOffset: Number(FROM_OFFSET) || 0,
            maxPages: Number(MAX_PAGES) || 0,
            tallaGroupName: TALLA_GROUP_NAME,
            colorGroupName: COLOR_GROUP_NAME,
            dryRun,
        });
    } finally {
        await pool.close();
    }
}

main().catch((error) => {
    console.error("❌ syncStockByFeatureValue fatal:", error);
    process.exit(1);
});
