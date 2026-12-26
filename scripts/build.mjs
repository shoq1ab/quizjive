import {readFileSync,writeFileSync,mkdirSync,cpSync} from 'node:fs';
const read=name=>readFileSync('worker/'+name,'utf8');
const vars={icon:read('icon.svg'),boards:JSON.parse(read('clues.json')),urdu:JSON.parse(read('urdu.json')),html:read('index.html').replace('/* SETUP CSS */',()=>read('setup.css')+'\n'+read('arcade.css')).replace('/* SETUP JS */',()=>[read('validate.js'),read('setup.js'),read('host-guide.js'),read('author.js')].join('\n')),home:read('home.html'),soundtrack:read('soundtrack.js')};
vars.adminLayout=read('admin-layout.html');
vars.adminLogin=read('admin-login.html');
vars.adminView=read('admin-view.html');
vars.themes=JSON.parse(read('themes.json'));
for(const key of ['html','home']){
 vars[key]=vars[key].replace('</style>',()=>read('themes.css')+'\n'+read('boards.css')+'</style>')
  .replace('<script>',()=>'<dialog id="themes" aria-labelledby="theme-title"></dialog><script>const themes='+JSON.stringify(vars.themes)+';\n'+read('themes.js')+'\n')
  .replaceAll('<!-- THEMES -->','<button type="button" data-themes aria-label="Themes" aria-haspopup="dialog"><i aria-hidden="true"></i><span>Themes</span></button>');
}
for(const page of [vars.html,vars.home])new Function(page.split('<script>').at(-1).split('</script>')[0]);
const lines=Object.entries(vars).map(([k,v])=>'const '+k+'='+JSON.stringify(v)+';');
mkdirSync('dist/server',{recursive:true});
writeFileSync('dist/server/index.js',[...lines,read('qr.mjs'),read('validate.js'),read('engine.js'),read('admin.js'),read('index.js')].join('\n'));
cpSync('drizzle','dist/drizzle',{recursive:true});
