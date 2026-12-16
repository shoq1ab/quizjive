import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
const root=process.argv[2]||'https://quizjive.example/';
const hit=path=>process.argv[2]?fetch(root+path):worker.fetch(new Request(root+path),{});
const res=await hit('');
assert.equal(res.status,200);
assert(!res.headers.has('x-robots-tag'));
const home=await res.text();
assert(home.includes('<title>QuizJive'));
assert(home.includes('rel="canonical" href="'+root+'"'));
assert(home.includes('is.gd/quizjive'));
assert(!home.includes('Brain Games'));
const data=JSON.parse(home.split('application/ld+json">')[1].split('</script>')[0]);
assert.equal(data['@graph'][0].name,'QuizJive');
assert.equal(data['@graph'][0].url,root);
assert((await (await hit('robots.txt')).text()).includes(root+'sitemap.xml'));
const xml=await (await hit('sitemap.xml')).text();
assert.equal(xml.split('<loc>').length,2);
assert(xml.includes('<loc>'+root+'</loc>'));
assert((await hit('icon.svg')).headers.get('content-type').includes('image/svg+xml'));
for(const path of ['host/TESTABCD','screen/TESTABCD','p/TESTABCD']){
 const page=await hit(path);
 assert.match(page.headers.get('x-robots-tag'),/noindex/);
 const html=await page.text();
 assert(html.includes('QuizJive')&&!html.includes('Brain Games'));
 assert(html.includes('brain-games-library-v1'));
}
console.log('PASS brand, canonical URL, structured data, sitemap, icon, saved-game key and private-page indexing rules.');
