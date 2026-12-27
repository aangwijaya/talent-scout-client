// Run with the client dependencies installed and a local fixture server.
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const [state, address, setup] = process.argv.slice(2)
const target = new URL(address)
if (!['localhost','127.0.0.1','[::1]'].includes(target.hostname) || target.protocol !== 'http:' ||
    target.username || target.password || !/^[a-z]+(?:\/\d+)*$/.test(state)) {
  throw Error('Use a state name and a local HTTP fixture URL')
}
const out = resolve('test-results/swiss-paper',state.replaceAll('/','-'))
await mkdir(out,{recursive:true})
const browser = await chromium.launch()
try {
  const report = []
  for (const [width,height] of [[1440,900],[390,844],[320,568]]) {
    const page = await browser.newPage({viewport:{width,height},reducedMotion:'reduce'})
    await page.route('**/*', route => {
      const u = new URL(route.request().url())
      return u.protocol === 'file:' || u.origin === target.origin ? route.continue() : route.abort()
    })
    const mode = width === 1440 ? 'desktop' : 'mobile'
    const ref = new URL(mode + (state === 'home' ? '.html' : '-pages.html#'+state), import.meta.url)
    const images = []
    for (const [name,url] of [['approved',ref],['actual',target]]) {
      const response = await page.goto(url.href,{waitUntil:'load'})
      if (response && !response.ok()) throw Error(name+' HTTP '+response.status())
      if (setup) await (await import(new URL(setup, 'file://'+process.cwd()+'/'))).default(page,name,state)
      await page.evaluate(async()=>{await document.fonts.ready; await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})
      if (await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)) process.exitCode=1
      images.push(await page.screenshot({path:out+'/'+width+'-'+name+'.png',fullPage:true,animations:'disabled'}))
    }
    const diff = await page.evaluate(async data=>{
      const [a,b]=await Promise.all(data.map(async src=>{const i=new Image();i.src='data:image/png;base64,'+src;await i.decode();return i}))
      const c=document.createElement('canvas')
      c.width=Math.max(a.width,b.width);c.height=Math.max(a.height,b.height)
      const ctx=c.getContext('2d',{willReadFrequently:true})
      function pixels(img){ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(img,0,0);return ctx.getImageData(0,0,c.width,c.height)}
      const x=pixels(a),y=pixels(b)
      let changed=0
      for(let i=0;i<x.data.length;i+=4){
        const hit=[0,1,2,3].some(k=>Math.abs(x.data[i+k]-y.data[i+k])>24)
        if(hit)changed++
        x.data.set(hit?[213,11,62,255]:[247,247,248,255],i)
      }
      ctx.putImageData(x,0,0)
      return {changed,total:c.width*c.height,png:c.toDataURL().split(',')[1]}
    },images.map(x=>x.toString('base64')))
    await writeFile(out+'/'+width+'-diff.png',Buffer.from(diff.png,'base64'))
    report.push({width,height,changed:diff.changed,total:diff.total})
    await page.close()
  }
  await writeFile(out+'/comparison.json',JSON.stringify(report,null,2))
  console.table(report)
  console.log('Inspect approved, actual and diff images before merge in',out)
} finally {await browser.close()}
