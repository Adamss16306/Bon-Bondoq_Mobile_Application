import {test,expect} from './authenticatedFixture';
test('bundled opening plays at 1x through hazelnut impact and leaves on ended, independent of sign-in',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.route('**:8787/me',route=>route.abort());
 await page.addInitScript(()=>{
  const observer=new MutationObserver(()=>{const v=document.querySelector('[data-testid="opening-scene"] video') as HTMLVideoElement|null;if(!v)return;
   v.addEventListener('ended',()=>{(window as any).openingEnded={time:v.currentTime,duration:v.duration,rate:v.playbackRate};});
   v.addEventListener('timeupdate',()=>{if(v.currentTime>=2.8&&(document.querySelector('[data-testid="opening-scene"]') as HTMLElement)?.offsetHeight)(window as any).impactVisible=true;});observer.disconnect();});
  observer.observe(document,{childList:true,subtree:true});
 });
 await page.goto('/');await expect.poll(()=>page.evaluate(()=>(window as any).impactVisible),{timeout:12000}).toBe(true);
 await expect.poll(()=>page.evaluate(()=>(window as any).openingEnded),{timeout:8000}).toBeTruthy();
 const evidence=await page.evaluate(()=>(window as any).openingEnded);expect(evidence.rate).toBe(1);expect(evidence.duration).toBeCloseTo(4.04,1);expect(evidence.time).toBeGreaterThanOrEqual(4);
 await expect(page.getByTestId('opening-scene')).toHaveCount(0);await expect(page.getByTestId('login-email')).toBeVisible();
});
