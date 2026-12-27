import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { StoreStrip } from '../components/StoreStrip';

it.each([
  [false,false,'Sign In'],
  [false,true,'Account'],
  [true,true,'Admin Access'],
] as const)('shows the appropriate access label for admin=%s and signed in=%s',(admin,signedIn,label)=>{
  const html=renderToStaticMarkup(<StoreStrip admin={admin} signedIn={signedIn} open={false}
    access={()=>{}} downloads={()=>{}} services tools/>);
  expect(html).toContain('aria-label="'+label+'"');
  expect(html.includes('Admin Access')).toBe(admin);
  expect(html.match(/<iframe/g)).toHaveLength(1);
  expect(html).toContain('sandbox="allow-scripts"');
  expect(html.match(/aria-pressed=/g)).toHaveLength(3);
  expect(html).toContain('Gumki');
});
