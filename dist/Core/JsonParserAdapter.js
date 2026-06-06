"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.JsonParserAdapter = void 0;
class JsonParserAdapter {
    async parseResponse(data) {
        try {
            return JSON.parse(data);
        }
        catch (e) {
            // Si ya es objeto o falla el parse, se retorna lo que se tenga
            return data;
        }
    }
    formatRequest(data) {
        return JSON.stringify(data);
    }
}
exports.JsonParserAdapter = JsonParserAdapter;
//# sourceMappingURL=JsonParserAdapter.js.map