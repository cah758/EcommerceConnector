"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.filterNonWritableFields = filterNonWritableFields;
function filterNonWritableFields(nonWritableFields, data) {
    for (const field of nonWritableFields) {
        if (data[field]) {
            delete data[field];
        }
    }
    return data;
}
//# sourceMappingURL=Utils.js.map