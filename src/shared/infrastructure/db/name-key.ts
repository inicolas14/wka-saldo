/** A name folded to lower case, for comparing names while ignoring case. */
export const nameKeyOf = (name: string) => name.normalize('NFC').toLowerCase();
