// Keep the print desk independent of payment settings and customer accounts.
export function printChat({copies, ink, paper, side}: {copies:string; ink:string; paper:string; side:string}) {
  const sides = paper === '4 × 6 photo' ? 'Single-sided' : side;
  const message = ['Print request', 'Copies: '+copies, 'Paper: '+paper, ink+' · '+sides, 'I will send the file next.'].join('\n');
  return 'https://wa.me/919641570914?text='+encodeURIComponent(message);
}
