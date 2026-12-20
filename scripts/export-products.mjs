import { readFile, writeFile, access } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { products, salesforceProduct } from '../src/data/products.js'
import { categories } from '../src/data/categories.js'

const base = 'https://zenkart.dealsday.chatgpt.site/'
const output = new URL('../zenkart-products.csv', import.meta.url)
const rows = [['productId', 'productName', 'category', 'price', 'currency', 'imageUrl', 'productUrl']]
const keys = new Set()
for (const product of products) {
  const { productId, productName, productCategory, price, currency, productUrl } = salesforceProduct(product, base)
  assert(productId && !keys.has(productId) && productName && currency)
  keys.add(productId)
  assert(categories.some(c => c.name === productCategory))
  assert(Number.isFinite(price) && price >= 0)
  assert.equal(new URL(productUrl).hash, '#/product/' + productId)
  const image = 'images/' + product.image + '.webp'
  await access(new URL('../public/' + image, import.meta.url))
  rows.push([productId, productName, productCategory, price, currency, new URL(image, base).href, productUrl])
}
const escape = value => /[",\r\n]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value
const csv = rows.map(row => row.map(escape).join(',')).join('\n') + '\n'
if (process.argv.includes('--check')) assert.equal((await readFile(output, 'utf8')).replaceAll('\r\n', '\n'), csv)
else await writeFile(output, csv)
console.log(keys.size, 'unique products')
