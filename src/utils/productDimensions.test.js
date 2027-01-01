import { describe, it, expect } from 'vitest'
import {
  extractProductDimensions,
  formatDimensionsSummary
} from './productDimensions'

describe('productDimensions utilities', () => {
  describe('extractProductDimensions — real Wix descriptions', () => {
    it('parses hyphenated Dimensions Height / Width / Depth', () => {
      const result = extractProductDimensions({
        name: 'Antique Oak Coffee Table',
        description: '<p>Dimensions Height- 49cm Width- 101cm, Depth- 47cm</p>'
      })

      expect(result).toEqual({
        heightCm: 49,
        widthCm: 101,
        depthCm: 47,
        diameterCm: null,
        source: 'parsed',
        summary: '49 × 101 × 47 cm'
      })
    })

    it('parses HTML entities and decimal values', () => {
      const result = extractProductDimensions({
        name: 'French Armchair',
        description: 'Specifications &amp; Dimensions Height: 130 cm Width: 61 cm Depth: 59.5 cm'
      })

      expect(result).toEqual({
        heightCm: 130,
        widthCm: 61,
        depthCm: 59.5,
        diameterCm: null,
        source: 'parsed',
        summary: '130 × 61 × 59.5 cm'
      })
    })

    it('inherits cm for unitless numbers inside a Dimensions block', () => {
      const result = extractProductDimensions({
        name: 'Edwardian Dining Chair',
        description: 'Dimensions Height- 102 Width 43cm Depth 41cm'
      })

      expect(result).toEqual({
        heightCm: 102,
        widthCm: 43,
        depthCm: 41,
        diameterCm: null,
        source: 'parsed',
        summary: '102 × 43 × 41 cm'
      })
    })

    it('keeps overall Height and ignores secondary Seat Height', () => {
      const result = extractProductDimensions({
        name: 'Victorian Nursing Chair',
        description: 'Height: 63 cm (with handles) Height Seat: 52cm Width: 51 cm Depth: 34 cm'
      })

      expect(result).toEqual({
        heightCm: 63,
        widthCm: 51,
        depthCm: 34,
        diameterCm: null,
        source: 'parsed',
        summary: '63 × 51 × 34 cm'
      })
    })

    it('picks the larger overall depth when Centre Depth and End Depth are listed', () => {
      const result = extractProductDimensions({
        name: 'Bowfront Console Table',
        description: 'Height- 39cm Width- 88cm Centre Depth- 38cm &amp; End Depth - 44cm'
      })

      expect(result).toEqual({
        heightCm: 39,
        widthCm: 88,
        depthCm: 44,
        diameterCm: null,
        source: 'parsed',
        summary: '39 × 88 × 44 cm'
      })
    })
  })

  describe('extractProductDimensions — units, diameter, and compact formats', () => {
    it('parses Diameter and Ø symbols', () => {
      const diaResult = extractProductDimensions({
        name: 'Round Brass Tray',
        description: 'Diameter: 45 cm, Height: 6 cm'
      })
      expect(diaResult.diameterCm).toBe(45)
      expect(diaResult.heightCm).toBe(6)
      expect(diaResult.source).toBe('parsed')

      const symbolResult = extractProductDimensions({
        name: 'Circular Wall Mirror',
        description: 'Ø 60cm'
      })
      expect(symbolResult.diameterCm).toBe(60)
      expect(symbolResult.source).toBe('parsed')
      expect(symbolResult.summary).toBe('Ø60 cm')

      const noSpaceSymbol = extractProductDimensions({
        name: 'Circular Wall Mirror',
        description: 'Ø60cm'
      })
      expect(noSpaceSymbol.diameterCm).toBe(60)
      expect(noSpaceSymbol.source).toBe('parsed')
      expect(noSpaceSymbol.summary).toBe('Ø60 cm')
    })

    it('converts mm, m, inches, and feet to centimetres', () => {
      const mm = extractProductDimensions({
        name: 'Small Box',
        description: 'Height: 450mm Width: 300mm Depth: 200mm'
      })
      expect(mm.heightCm).toBe(45)
      expect(mm.widthCm).toBe(30)
      expect(mm.depthCm).toBe(20)

      const meters = extractProductDimensions({
        name: 'Tall Cabinet',
        description: 'Height: 1.2 m Width: 0.8 m Depth: 0.45 m'
      })
      expect(meters.heightCm).toBe(120)
      expect(meters.widthCm).toBe(80)
      expect(meters.depthCm).toBe(45)

      const inches = extractProductDimensions({
        name: 'Side Table',
        description: 'Height: 20 in Width: 18 inches Depth: 14"'
      })
      expect(inches.heightCm).toBe(50.8)
      expect(inches.widthCm).toBe(45.7)
      expect(inches.depthCm).toBe(35.6)

      const feet = extractProductDimensions({
        name: 'Floor Mirror',
        description: "Height: 5 ft Width: 2'"
      })
      expect(feet.heightCm).toBe(152.4)
      expect(feet.widthCm).toBe(61)
    })

    it('parses compact H x W x D triplets and pairs', () => {
      const triplet = extractProductDimensions({
        name: 'Carved Chair',
        description: 'Dimensions: 96 x 51 x 47 cm'
      })
      expect(triplet).toEqual({
        heightCm: 96,
        widthCm: 51,
        depthCm: 47,
        diameterCm: null,
        source: 'parsed',
        summary: '96 × 51 × 47 cm'
      })

      const labeledTriplet = extractProductDimensions({
        name: 'Carved Chair',
        description: 'H 96 × W 51 × D 47 cm'
      })
      expect(labeledTriplet.heightCm).toBe(96)
      expect(labeledTriplet.widthCm).toBe(51)
      expect(labeledTriplet.depthCm).toBe(47)
      expect(labeledTriplet.source).toBe('parsed')

      const pair = extractProductDimensions({
        name: 'Square Mirror',
        description: '40 × 40 cm'
      })
      expect(pair.heightCm).toBe(40)
      expect(pair.widthCm).toBe(40)
      expect(pair.depthCm).toBeNull()
      expect(pair.source).toBe('parsed')
    })
  })

  describe('extractProductDimensions — category/title fallback defaults', () => {
    it('falls back to floor lamp defaults when description has no dimensions', () => {
      const result = extractProductDimensions({
        name: 'Tall Classic Traditional Wooden Floor Lamp',
        description: 'Beautiful vintage lighting piece in warm walnut.'
      })

      expect(result).toEqual({
        heightCm: 165,
        widthCm: 40,
        depthCm: null,
        diameterCm: null,
        source: 'default',
        summary: 'Est. ~165 × 40 cm'
      })
    })

    it('falls back to side table defaults when description is missing', () => {
      const result = extractProductDimensions({
        name: 'Mid-Century Wood Side Table'
      })

      expect(result.source).toBe('default')
      expect(result.heightCm).toBe(58)
      expect(result.widthCm).toBe(55)
      expect(result.depthCm).toBe(45)
      expect(result.summary).toBe('Est. ~58 × 55 × 45 cm')
    })

    it('returns mixed source when only partial dimensions are parsed and fallback fills missing ones', () => {
      const result = extractProductDimensions({
        name: 'Georgian Mahogany Armchair',
        description: 'Height: 95 cm'
      })

      expect(result.source).toBe('mixed')
      expect(result.heightCm).toBe(95)
      expect(result.widthCm).toBe(62)
      expect(result.depthCm).toBe(60)
      expect(result.summary).toBe('Est. ~95 × 62 × 60 cm')
    })
  })

  describe('formatDimensionsSummary', () => {
    it('formats parsed and default dimension summaries cleanly', () => {
      expect(formatDimensionsSummary({
        heightCm: 102,
        widthCm: 57,
        depthCm: 43,
        diameterCm: null,
        source: 'parsed'
      })).toBe('102 × 57 × 43 cm')

      expect(formatDimensionsSummary({
        heightCm: 165,
        widthCm: 40,
        depthCm: null,
        diameterCm: null,
        source: 'default'
      })).toBe('Est. ~165 × 40 cm')

      expect(formatDimensionsSummary({
        heightCm: 75,
        widthCm: null,
        depthCm: null,
        diameterCm: 60,
        source: 'parsed'
      })).toBe('75 × Ø60 cm')

      expect(formatDimensionsSummary(null)).toBe('')
    })
  })

  describe('extractProductDimensions — edge cases and regressions', () => {
    it('handles null, undefined, and empty inputs safely', () => {
      for (const input of [null, undefined, {}, { name: '', description: '' }]) {
        const result = extractProductDimensions(input)
        expect(result.source).toBe('default')
        expect(result.heightCm).toBe(60)
        expect(result.widthCm).toBe(50)
        expect(result.depthCm).toBe(40)
      }
    })

    it('ignores zero, negative, and huge (> 600 cm) values', () => {
      const zeroAndHuge = extractProductDimensions({
        name: 'Antique Mirror',
        description: 'Height: 0 cm Width: 950 cm Depth: -10 cm'
      })
      expect(zeroAndHuge.source).toBe('default')
      expect(zeroAndHuge.heightCm).toBe(90)
      expect(zeroAndHuge.widthCm).toBe(65)
    })

    it('does not misread "in" or "\'s" in earlier prose as unit for unitless dimensions', () => {
      const frenchProse = extractProductDimensions({
        name: 'Edwardian Chair',
        description: 'Circa 1890 in France. Dimensions Height- 102 Width 43cm Depth 41cm'
      })
      expect(frenchProse).toEqual({
        heightCm: 102,
        widthCm: 43,
        depthCm: 41,
        diameterCm: null,
        source: 'parsed',
        summary: '102 × 43 × 41 cm'
      })

      const decadeProse = extractProductDimensions({
        name: 'Oak Side Table',
        description: "1920's oak table. Height- 75 Width 120cm"
      })
      expect(decadeProse).toEqual({
        heightCm: 75,
        widthCm: 120,
        depthCm: null,
        diameterCm: null,
        source: 'parsed',
        summary: '75 × 120 cm'
      })
    })

    it('does not misread words starting with m (e.g. "40 x 40 mirror") as meters', () => {
      const result = extractProductDimensions({
        name: 'Gilt Mirror',
        description: '40 x 40 mirror with carved wood frame'
      })
      expect(result.source).toBe('default')
      expect(result.heightCm).toBe(90)
      expect(result.widthCm).toBe(65)
    })
  })
})
