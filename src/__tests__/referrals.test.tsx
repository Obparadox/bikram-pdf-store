import { it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ReferralOffers, OfferCard } from '../components/homepage/ReferralOffers';
import { offerUrl, referralTemplates } from '../data/referrals';
import { validateHomepageBannerDraft } from '../utils/homepageCatalog';
import type { HomepageBannerRecord } from '../data/storeData';

const draft:HomepageBannerRecord = {
  bannerId:'referral-123',title:'Example',subtitle:'ABCxyz',description:'Terms apply',
  imagePath:'',imageUrl:'',ctaLabel:'View offer',ctaDestination:'https://example.org/go?id=9',
  isActive:true,sortOrder:1,desktopPosition:'auto'
};
it('always shows the disclosed external hub and keeps drafts, expired posts and banners out',()=>{
  const html=renderToStaticMarkup(<ReferralOffers posts={[
    {...draft,isActive:false},{...draft,endAt:'2001-01-01'},{...draft,startAt:'2099-01-01'},
    {...draft,bannerId:'banner-123'},{...draft,ctaDestination:'javascript:alert(1)'}
  ]}/>);
  expect(html).toContain('https://bit.ly/m/app2024');
  expect(html).toContain('may earn a referral reward');
  expect(html).not.toContain('ABCxyz');
  expect(html).toContain('sponsored nofollow noopener noreferrer');
});
it('renders the correct destination and preserves code case for published offers',()=>{
  const html=renderToStaticMarkup(<ReferralOffers posts={[draft]}/>);
  expect(html).toContain('ABCxyz');
  expect(html).toContain('Copy code');
  expect(html).toContain(draft.ctaDestination);
  expect(renderToStaticMarkup(<OfferCard post={draft} preview/>)).not.toContain('href=');
});
it('validates template links with the store save rules and rejects unsafe links',()=>{
  expect(new Set(referralTemplates.map(t=>t.url)).size).toBe(19);
  for(const item of referralTemplates){
    expect(offerUrl(item.url)).toBe(item.url);
    expect(validateHomepageBannerDraft({...draft,title:item.title,ctaDestination:item.url,subtitle:item.code}).valid).toBe(true);
  }
  for(const bad of ['//test','http://example.org','https://user@example.org','data:text/plain,A','#catalogSection']) expect(offerUrl(bad)).toBe('');
});
