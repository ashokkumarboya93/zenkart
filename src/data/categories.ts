export const categories = [
  { name: 'Fashion', image: 'future-rider' },
  { name: 'Watches', image: 'cellini' },
  { name: 'Electronics', image: 'airpods' },
  { name: 'Accessories', image: 'black-sunglasses' },
  { name: 'Lifestyle', image: 'backpack' },
  { name: 'Grooming', image: 'ck-one' },
] as const

export type Category = typeof categories[number]['name']
