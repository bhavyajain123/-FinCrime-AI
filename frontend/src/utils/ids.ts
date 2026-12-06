export const makeId=(prefix:string)=>`${prefix}-${Date.now().toString(36).toUpperCase()}`;
