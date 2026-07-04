import "dotenv/config";
import sql from "mssql";
import { EcommerceConnector } from "../EcommerceConnector";
import { StockRepository } from "../Repositories/SqlServer/StockRepository";
import { FeatureValueCombinationStockSyncService } from "../Services/Stock/FeatureValueCombinationStockSyncService";
import { createConfiguredEcommerceGateway } from "./ecommerceGatewayFactory";

function parseCsvList(value: string | undefined): string[] {
    return (value ?? "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
}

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
        SQL_HOST = "192.168.0.19",
        SQL_PORT = "1433",
        SQL_DB = "TIENDASDROP_2022",
        SQL_USER = "tiendas",
        SQL_PASSWORD = "",
        SQL_ENCRYPT = "false",
        SQL_TRUST_CERT = "true",

        PRESTASHOP_BASE_URL = "",
        PRESTASHOP_API_KEY = "",
        PRESTASHOP_SHOP_PASSWORD = "",

        ALLOWED_WAREHOUSES = "",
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

    const allowedWarehouses = parseCsvList(ALLOWED_WAREHOUSES);

    if (!SQL_PASSWORD) {
        throw new Error("Falta SQL_PASSWORD en .env");
    }

    if (!PRESTASHOP_BASE_URL || !PRESTASHOP_API_KEY) {
        throw new Error(
            "Faltan PRESTASHOP_BASE_URL o PRESTASHOP_API_KEY en .env"
        );
    }

    if (!allowedWarehouses.length) {
        throw new Error("ALLOWED_WAREHOUSES está vacío");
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

    const pool = await sql.connect({
        server: SQL_HOST,
        port: Number(SQL_PORT),
        user: SQL_USER,
        password: SQL_PASSWORD,
        database: SQL_DB,
        options: {
            encrypt: String(SQL_ENCRYPT).toLowerCase() === "true",
            trustServerCertificate:
                String(SQL_TRUST_CERT).toLowerCase() === "true",
        },
    });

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
                PRESTASHOP_BASE_URL,
                PRESTASHOP_API_KEY,
                PRESTASHOP_SHOP_PASSWORD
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
