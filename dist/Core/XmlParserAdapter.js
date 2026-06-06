"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.XmlParserAdapter = void 0;
const XmlParser_1 = require("../Utils/XmlParser");
class XmlParserAdapter {
    async parseResponse(data) {
        return (0, XmlParser_1.fromXml)(data);
    }
    formatRequest(data, entityName) {
        // Para PrestaShop usamos "prestashop" como root y se espera que entityName defina la entidad.
        return (0, XmlParser_1.toXml)(data, 'prestashop', entityName);
    }
}
exports.XmlParserAdapter = XmlParserAdapter;
//# sourceMappingURL=XmlParserAdapter.js.map