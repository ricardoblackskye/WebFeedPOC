/**
 * Mock "recent acquisitions" for the home Curated Antiques row (#420).
 *
 * The issue asks for the row to hold dynamic content from the store, mocked
 * for now. These items stand in so the layout can be reviewed against the
 * mock; when the Wix catalogue is wired in, pass the store products into
 * HomeLanding's `curatedItems` prop instead.
 */
export const CURATED_ANTIQUES_MOCK = [
  {
    id: 'mock-stoneware-pitcher',
    name: '19th Century Stoneware Pitcher',
    image: '/images/mock/curated-pitcher.svg',
  },
  {
    id: 'mock-brass-candlesticks',
    name: 'Directoire Brass Candlesticks',
    image: '/images/mock/curated-candlesticks.svg',
  },
  {
    id: 'mock-terracotta-amphora',
    name: 'Aged Terracotta Amphora',
    image: '/images/mock/curated-amphora.svg',
  },
  {
    id: 'mock-linen-throw',
    name: 'Handwoven Linen Throw',
    image: '/images/mock/curated-linen-throw.svg',
  },
  {
    id: 'mock-fruitwood-bowl',
    name: 'Carved Fruitwood Bowl',
    image: '/images/mock/curated-wooden-bowl.svg',
  },
]
