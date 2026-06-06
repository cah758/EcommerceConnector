export function filterNonWritableFields(nonWritableFields: string[], data: any) {
    for (const field of nonWritableFields) {
        if (data[field]) {
            delete data[field];
        }
    }
    return data;
}
