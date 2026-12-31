import {it,expect} from 'vitest';
import {acceptInvite,consumeInvite,inviteFor,rewardLink,rewardTier,waitSeconds} from '../utils/reward';
it('changes tiers exactly at ₹50',()=>{
 for(const n of [1,29,49,49.99])expect(rewardTier(n)).toBe('share');
 for(const n of [50,51,99])expect(rewardTier(n)).toBe('signup');
});
it('limits invitations to the intended book and one consent',()=>{
 const code='ABcd1234567890123456',book='book-42';
 const url=rewardLink('https://example.org/store/?private=unrelated#checkout',book,code);
 expect(url).toBe('https://example.org/store/?book=book-42&invite='+code);
 expect(inviteFor(url,book)).toBe(code);
 expect(inviteFor(url,'other')).toBeNull();
 expect(inviteFor(url+'!',book)).toBeNull();
 acceptInvite(book,code);
 expect(consumeInvite()).toEqual(expect.objectContaining({book,code}));
 expect(consumeInvite()).toBeNull();
});
it('permits the first share immediately then waits 30 seconds',()=>{
 expect(waitSeconds(0,500,500)).toBe(0);
 expect(waitSeconds(1,500,500)).toBe(30);
 expect(waitSeconds(1,500,30499)).toBe(1);
 expect(waitSeconds(1,500,30500)).toBe(0);
});
