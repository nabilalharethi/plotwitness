import { reviewer } from './reviewer.js'
const plan = JSON.parse(document.getElementById('plan').textContent)
reviewer(document.getElementById('reviewer'), plan, false)
