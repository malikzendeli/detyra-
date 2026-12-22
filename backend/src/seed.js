// Test data for flow 1: a user for every role, two open shops and a closed one.
// `npm run migrate` runs this after the migrations. It is safe to run again (it adds only what is
// missing) and does nothing in production. The logins are in README.md.
import { auth } from './auth.js'
import { db, transaction } from './db.js'
import { muteMail } from './mail.js'
import { placeOrder } from './orders.js'

const PASSWORD = 'tezga-prova-1' // only for these test users on your own computer

const USERS = {
  customer: ['klienti@tezga.test', 'Arta Krasniqi', 'customer'],
  customer2: ['klienti2@tezga.test', 'Drin Berisha', 'customer, already has an order'],
  owner: ['pronari@tezga.test', 'Era Gashi', 'owner of Butiku Era'],
  staff: ['stafi@tezga.test', 'Blend Hoxha', 'staff of Butiku Era'],
  owner2: ['pronari2@tezga.test', 'Lumi Ademi', 'owner of Teknika Lumi and Lumi Sport'],
  admin: ['admin@tezga.test', 'Admini i Tezgës', 'Tezga admin'],
}

async function ensureUser([email, name]) {
  const find = db.prepare('SELECT id FROM users WHERE email = ?')
  if (!find.get(email)) {
    // Through the library, so the password is hashed exactly like in a real sign-up.
    await auth.api.signUpEmail({ body: { email, name, password: PASSWORD } })
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(find.get(email).id)
  }
  return find.get(email).id
}

function insert(table, row) {
  const keys = Object.keys(row)
  const sql = `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`
  return Number(db.prepare(sql).run(...Object.values(row)).lastInsertRowid)
}

function addShop(shop, { members, cities = {}, categories = [], products = [], coupons = [] }) {
  const shop_id = insert('shops', { published_at: '2026-11-20T09:00:00Z', ...shop })
  for (const [user_id, role] of members) insert('shop_members', { shop_id, user_id, role })
  for (const [city, price] of Object.entries(cities)) insert('delivery_prices', { shop_id, city, price })
  const categoryIds = categories.map(([name_sq, name_mk, name_en], sort_order) =>
    insert('categories', { shop_id, name_sq, name_mk, name_en, sort_order }),
  )
  for (const { category, variants, ...product } of products) {
    const product_id = insert('products', { shop_id, category_id: categoryIds[category], ...product })
    for (const variant of variants) insert('product_variants', { product_id, ...variant })
  }
  for (const coupon of coupons) insert('coupons', { shop_id, ...coupon })
}

const butikuEra = {
  cities: { Prishtinë: 150, Prizren: 200, Pejë: 200, Ferizaj: 200, Gjakovë: 250 },
  categories: [
    ['Veshje', 'Облека', 'Clothes'],
    ['Aksesorë', 'Додатоци', 'Accessories'],
  ],
  products: [
    {
      category: 0, name_sq: 'Bluzë liri', name_mk: 'Ленена блуза', name_en: 'Linen top', price: 1200,
      description_sq: 'E lehtë, për ditë të nxehta.',
      variants: [
        { size: 'S', color: 'e bardhë', stock: 5 },
        { size: 'M', color: 'e bardhë', stock: 8 },
        { size: 'L', color: 'e bardhë', stock: 0 },
      ],
    },
    {
      category: 0, name_sq: 'Fustan vere', name_mk: 'Летен фустан', name_en: 'Summer dress', price: 2900,
      description_sq: 'I gjatë deri te gjuri, me xhepa.',
      variants: [
        { size: 'S', color: 'i kuq', stock: 2 },
        { size: 'M', color: 'i kuq', stock: 3 },
        { size: 'XL', color: 'i kuq', stock: 4, price: 3150 },
      ],
    },
    {
      category: 1, name_sq: 'Çantë dore', name_mk: 'Рачна чанта', name_en: 'Handbag', price: 1800,
      description_sq: 'Mban telefonin, portofolin dhe çelësat.',
      variants: [{ color: 'e zezë', stock: 6 }, { color: 'kafe', stock: 1 }],
    },
    {
      category: 1, name_sq: 'Shall', name_mk: 'Шал', name_en: 'Scarf', price: 950,
      description_sq: 'I butë, për dimër.',
      variants: [{ sku: 'SHALL', stock: 10 }],
    },
    {
      category: 1, name_sq: 'Kapelë kashte', name_mk: 'Сламена капа', name_en: 'Straw hat', price: 1100,
      description_sq: 'Kthehet në pranverë.',
      variants: [{ stock: 0 }],
    },
  ],
  coupons: [
    { code: 'ERA10', discount_type: 'percent', discount_value: 10, min_order_total: 2000 },
    { code: 'VERA2025', discount_type: 'percent', discount_value: 20, expires_at: '2025-09-01T00:00:00Z' },
  ],
}

const teknikaLumi = {
  cities: { Tetovë: 10000, Gostivar: 12000, Shkup: 15000 },
  categories: [['Telefona', 'Телефони', 'Phones']],
  products: [
    {
      category: 0, name_sq: 'Mbështjellëse telefoni', name_mk: 'Футрола', name_en: 'Phone case', price: 45000,
      variants: [{ color: 'e zezë', stock: 20 }, { color: 'transparente', stock: 12 }],
    },
    {
      category: 0, name_sq: 'Karikues USB-C', name_mk: 'USB-C полнач', name_en: 'USB-C charger', price: 79000,
      variants: [{ stock: 7 }],
    },
  ],
}

async function seed() {
  if (process.env.NODE_ENV === 'production') return console.log('Production: no test data.')
  if (db.prepare("SELECT 1 FROM shops WHERE slug = 'butiku-era'").get()) {
    return console.log('Test data is already there (logins: README.md).')
  }

  const id = {}
  muteMail() // test users get no 'confirm your email' email
  for (const [key, user] of Object.entries(USERS)) id[key] = await ensureUser(user)
  muteMail(false)

  transaction(() => {
    db.prepare('UPDATE users SET is_tezga_admin = 1 WHERE id = ?').run(id.admin)
    db.prepare('UPDATE users SET email_verified = 1').run() // so the test owners can publish

    addShop(
      {
        slug: 'butiku-era', name: 'Butiku Era', country: 'XK', currency: 'EUR', status: 'active', phone: '+38344555111',
        other_cities_delivery_price: 300, free_delivery_threshold: 5000,
      },
      { members: [[id.owner, 'owner'], [id.staff, 'staff']], ...butikuEra },
    )
    addShop(
      {
        slug: 'teknika-lumi', name: 'Teknika Lumi', country: 'MK', currency: 'MKD', status: 'active', phone: '+38970555222',
        other_cities_delivery_price: 18000,
      },
      { members: [[id.owner2, 'owner']], ...teknikaLumi },
    )
    // Its trial is over: customers see "temporarily closed" (rule 11).
    addShop(
      {
        slug: 'lumi-sport', name: 'Lumi Sport', country: 'MK', currency: 'MKD', status: 'trial',
        trial_ends_at: '2026-12-04T09:00:00Z',
      },
      { members: [[id.owner2, 'owner']] },
    )
  })

  // One order of the second customer, from a phone that refused two deliveries before (rule 7).
  const { id: scarf } = db.prepare("SELECT id FROM product_variants WHERE sku = 'SHALL'").get()
  placeOrder(id.customer2, 'butiku-era', {
    items: [{ variant_id: scarf, quantity: 1 }],
    first_name: 'Drin', last_name: 'Berisha', phone: '+383 44 000 222',
    city: 'Prizren', address: 'Rruga e Dëshmorëve 12', expected_total: 1150,
  })
  db.prepare("UPDATE customer_phones SET refused_count = 2 WHERE phone = '+38344000222'").run()

  console.log(`Test data added. Sign in with any of these (password: ${PASSWORD}):`)
  for (const [email, , role] of Object.values(USERS)) console.log(`  ${email.padEnd(22)} ${role}`)
}

await seed()
