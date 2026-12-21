import { it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ReferralOffers, OfferCard } from '../components/homepage/ReferralOffers';
import { homeOffers, missingTemplates, offerUrl, referralTemplates } from '../data/referrals';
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
it('shows three top picks and the two newest remaining posts only once',()=>{
  const posts=missingTemplates([]);
  const newest={...draft,sortOrder:50,createdAt:'2026-12-20'};
  const next={...draft,bannerId:'referral-456',title:'Earlier',ctaDestination:'https://example.org/earlier',sortOrder:40,createdAt:'2026-12-18'};
  expect(homeOffers([...posts,next,newest])).toEqual([...posts.slice(0,3),newest,next]);
  expect(homeOffers(posts.slice(0,2))).toEqual(posts.slice(0,2));
  const html=renderToStaticMarkup(<ReferralOffers posts={[...posts,next,newest,draft]}/>);
  expect(html.match(/<article/g)).toHaveLength(5);
  expect(html).toContain('./offers.html');
  expect(html).toContain('Earlier');
});
it('shows the full 19 on the directory and skips duplicates and inactive templates on import',()=>{
  const posts=missingTemplates([]);
  expect(posts).toHaveLength(19);
  expect(missingTemplates(posts.map(p=>({...p,isActive:false})))).toHaveLength(0);
  expect(posts.every(p=>validateHomepageBannerDraft(p).valid)).toBe(true);
  const html=renderToStaticMarkup(<ReferralOffers fullPage posts={[...posts,posts[0]]}/>);
  expect(html.match(/<article/g)).toHaveLength(19);
  expect(html).toContain('Search apps or codes');
  expect(html).toContain('Tide');
});

import { OfferDialog, lines } from '../components/homepage/OfferDialog';
import { emptyDetails } from '../data/referrals';
it('renders artwork, the reward and a details button on both card layouts',()=>{
  for(const fullPage of [true,false]){
    const markup=renderToStaticMarkup(<ReferralOffers fullPage={fullPage} posts={[{...draft,offerDetails:{...emptyDetails,reward:'₹40 cashback'}}]}/>);
    expect(markup).toContain('aria-haspopup="dialog"');
    expect(markup).toContain('linearGradient');
    expect(markup).toContain('₹40 cashback');
  }
});
it('keeps eligibility, payout and price distinct and renders plain text safely',()=>{
  const offerDetails={reward:'₹40 cashback',cost:'₹150 purchase',payout:'After approval',steps:'1. Visit\n2. Join',terms:'* New customers\n- <script>test</script>'};
  const html=renderToStaticMarkup(<OfferDialog post={{...draft,offerDetails}} onDismiss={()=>{}}>Continue</OfferDialog>);
  for (const value of ['₹40 cashback','₹150 purchase','After approval','How to claim','Important terms','&lt;script&gt;']) expect(html).toContain(value);
  expect(html).not.toContain('<script>');
  expect(lines(offerDetails.steps)).toEqual(['Visit','Join']);
  expect(validateHomepageBannerDraft({...draft,offerDetails}).valid).toBe(true);
  expect(validateHomepageBannerDraft({...draft,offerDetails:{...offerDetails,steps:'a'.repeat(2001)}}).valid).toBe(false);
});
it('does not suggest a guaranteed payment on a legacy offer and honors custom artwork',()=>{
  const html=renderToStaticMarkup(<OfferDialog post={{...draft,imageUrl:'https://example.org/art.jpg'}} onDismiss={()=>{}}>Continue</OfferDialog>);
  expect(html).toContain('No reward amount confirmed');
  expect(html).toContain('https://example.org/art.jpg');
  expect(html).toContain('Rewards are not guaranteed');
});

import { nextPosition } from '../components/homepage/OfferSlider';
import { withOffersSlide, buildDesktopBannerPairs } from '../utils/homepageCatalog';
it('adds an internal offers slide to the first pair only for eligible posts',()=>{
  const bookBanner:HomepageBannerRecord={...draft,bannerId:'books',desktopPosition:'first',ctaDestination:'#catalogSection'};
  const rows=withOffersSlide([bookBanner],missingTemplates([]),Date.now());
  expect(rows[0]).toBe(bookBanner);
  expect(buildDesktopBannerPairs(rows)[0].right?.ctaDestination).toBe('#offers');
  expect(rows[1].subtitle).toContain('Google Pay');
  expect(withOffersSlide(rows,[draft],Date.now())).toHaveLength(2);
  expect(withOffersSlide([bookBanner],[{...draft,isActive:false},{...draft,endAt:'2020-01-01'}],Date.now())).toHaveLength(1);
});
it('wraps at either end, preserves a static single item, and keeps search in grid view by default',()=>{
  expect(nextPosition(3,1,3)).toBe(0);
  expect(nextPosition(0,-1,3)).toBe(3);
  expect(nextPosition(1,1,3)).toBe(2);
  expect(nextPosition(0,-1,0)).toBe(0);
  const posts=missingTemplates([]);
  const home=renderToStaticMarkup(<ReferralOffers posts={posts}/>);
  expect(home).toContain('Next offer');
  expect(home).toContain('Pause offers');
  const directory=renderToStaticMarkup(<ReferralOffers fullPage posts={posts}/>);
  expect(directory).toContain('Slider view');
  expect(directory).not.toContain('Next offer');
});

it('retains inline offer artwork beyond the old URL limit and rejects unsafe formats',()=>{
  const imageUrl='data:image/webp;base64,'+'A'.repeat(32000);
  const post={...draft,imageUrl};
  expect(validateHomepageBannerDraft(post).valid).toBe(true);
  expect(renderToStaticMarkup(<OfferCard post={post}/>)).toContain(imageUrl);
  expect(validateHomepageBannerDraft({...post,imagePath:'public_banners/old.webp'}).valid).toBe(false);
  for(const bad of ['data:image/svg+xml;base64,AAAA',imageUrl+'B'.repeat(40000),'https://example.org/'+'x'.repeat(601)]) {
    expect(validateHomepageBannerDraft({...post,imageUrl:bad}).valid).toBe(false);
  }
});

import { publicLink, shareLinks } from '../components/ShareButton';
it('separates viewing, claiming and sharing without sharing admin previews',()=>{
  const html=renderToStaticMarkup(<OfferCard post={draft}/>);
  for(const label of ['View Offer','Claim Now','Share · Example']) expect(html).toContain(label);
  expect(html).not.toContain('>Details<');
  expect(renderToStaticMarkup(<OfferCard post={draft} preview/>)).not.toContain('Share ·');
});
it('shares only the public item ID or printer page under the store base',()=>{
  const base='https://example.com/store/';
  const current=base+'offers.html?payment=success&note=private#admin';
  for(const kind of ['book','offer','service','tool'] as const){
    const path=kind==='offer'?'offers.html':'';
    expect(publicLink({kind,id:'a&b #1'},current)).toBe(base+path+'?'+kind+'=a%26b+%231');
  }
  expect(publicLink({kind:'printer',id:'a4-photo-print.html'},current)).toBe(base+'a4-photo-print.html');
});

it('includes the item title and public URL in each sharing option',()=>{
  const title='বাংলা & GK #2 + 50%';
  const url='https://example.org/store/?book=a%26b';
  const links=shareLinks(title,url);
  const message=title+'\n'+url;
  expect(new URL(links.whatsapp).searchParams.get('text')).toBe(message);
  const telegram=new URL(links.telegram);
  expect(telegram.searchParams.get('url')).toBe(url);
  expect(telegram.searchParams.get('text')).toBe(title);
  const email=new URL(links.email);
  expect(email.searchParams.get('subject')).toBe(title);
  expect(email.searchParams.get('body')).toBe(message);
});

import { HomeShortcuts } from '../components/homepage/HomeShortcuts';
it('shows only available shop shortcuts and preserves direct offer navigation',()=>{
  const render=(enabled:boolean)=>renderToStaticMarkup(<HomeShortcuts free={enabled} services={enabled} tools={enabled} onBrowse={()=>{}}/>);
  expect(render(true)).toContain('<h1');
  for (const target of ['#smartToolsSection','#servicesSection','Free PDFs']) {
    expect(render(true)).toContain(target);
    expect(render(false)).not.toContain(target);
  }
  expect(render(false)).toContain('href="#offers"');
  expect(render(false)).toContain('Catalogue');
});
