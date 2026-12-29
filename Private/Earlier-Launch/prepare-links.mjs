import {readFileSync,writeFileSync} from 'node:fs'
const [repo,site]=process.argv.slice(2)
if(!/^https:\/\/github\.com\/[\w-]+\/[\w.-]+\/?$/.test(repo||'')||!/^https:\/\/[a-zA-Z0-9.-]+(\/[\w.-]+)*\/?$/.test(site||'')){
 console.error('Supply the GitHub repository and deployed demo root as clean HTTPS URLs.')
 process.exit(2)
}
const template=readFileSync(new URL('./POSTS.md',import.meta.url),'utf8')
const doc=template.replaceAll('{{REPO}}',repo.replace(/\/$/,'')).replaceAll('{{DEMO}}',site.replace(/\/?$/,'/'))
writeFileSync(new URL('./READY-TO-REVIEW.md',import.meta.url),doc,{flag:'wx'})
console.log('Drafts written locally. Verify the links before sharing.')
