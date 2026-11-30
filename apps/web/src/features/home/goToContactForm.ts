export const SHOP_FIELD_ID = 'contact-shop';

// Scrolls to the contact form and puts the cursor in its first field.
// Phones open the keyboard only when focus() runs directly inside the tap, so nothing waits here.
export function goToContactForm(): void {
  const field = document.getElementById(SHOP_FIELD_ID);
  if (!field) return;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  field.focus({ preventScroll: true });
  field.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' });
}
