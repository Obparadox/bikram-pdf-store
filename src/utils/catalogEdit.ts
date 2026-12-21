import { BLUEPRINT_LIMITS, type BookItem } from '../data/storeData';

export type ListingDetails = Pick<BookItem, 'title' | 'category' | 'description' | 'price' | 'mrp' | 'examRelevance'>;
type CurrentListing = Partial<ListingDetails & Pick<BookItem,'accessType'>>;
export class ListingError extends Error {}

export function priceTier(price: number): BookItem['paymentTier'] {
  if (price === 0) return 'free';
  if (price <= 9) return 'under_9';
  if (price <= 29) return 'under_29';
  if (price <= 49) return 'under_49';
  return 'standard';
}

// Only update fields edited in this form. A simultaneous change to another field survives.
export function listingPatch(book:BookItem, draft:ListingDetails, current:CurrentListing) {
  const limits = BLUEPRINT_LIMITS.book;
  const conflict = () => { throw new ListingError('Another admin changed this listing. Close and reopen it to review the latest details.'); };
  const free = book.accessType === 'free';
  if (free !== (current.accessType === 'free')) conflict();
  const patch: Partial<ListingDetails & Pick<BookItem, 'paymentTier'>> = {};
  for (const field of ['title','description','category'] as const) {
    const value = draft[field].trim();
    if (value === book[field]) continue;
    if (current[field] !== book[field]) conflict();
    if (field === 'title' && (value.length < 2 || value.length > limits.titleMax))
      throw new ListingError('Enter a title of 2–140 characters.');
    if (field === 'description' && (value.length < limits.descriptionMin || value.length > limits.descriptionMax))
      throw new ListingError('Enter a description of 4–1,200 characters.');
    if (field === 'category' && !limits.categories.some(item => item === value))
      throw new ListingError('Choose a store category.');
    patch[field] = value;
  }
  if (draft.examRelevance && JSON.stringify(draft.examRelevance)!==JSON.stringify(book.examRelevance??[])) {
    if (JSON.stringify(current.examRelevance??[])!==JSON.stringify(book.examRelevance??[])) conflict();
    if (draft.examRelevance.length>8 || draft.examRelevance.some(label=>!label.trim() || label.length>80))
      throw new ListingError('Use up to eight exam labels including existing custom labels.');
    patch.examRelevance = draft.examRelevance;
  }
  if (draft.price !== book.price || draft.mrp !== book.mrp) {
    if (free) throw new ListingError('Use the full editor to change a free book to paid.');
    if (current.price !== book.price || current.mrp !== book.mrp) conflict();
    if (![draft.price,draft.mrp].every(n => Number.isInteger(n) && n >= 1 && n <= 100000))
      throw new ListingError('Enter whole rupees from ₹1 to ₹100,000.');
    if (draft.mrp < draft.price) throw new ListingError('MRP must be at least the selling price.');
    patch.price = draft.price;
    patch.mrp = draft.mrp;
    patch.paymentTier = priceTier(draft.price);
  }
  return patch;
}
