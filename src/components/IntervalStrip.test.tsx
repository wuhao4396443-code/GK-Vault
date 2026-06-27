import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { IntervalStrip } from './IntervalStrip'

describe('IntervalStrip', () => {
  it('keeps interval bars inside the compact desktop strip', () => {
    render(
      <IntervalStrip
        intervals={[500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500]}
        filteredIntervals={[500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500]}
      />,
    )

    const bars = screen.getAllByTestId('interval-bar')
    const heights = bars.map((bar) => Number.parseFloat(bar.style.height))

    expect(Math.max(...heights)).toBeLessThanOrEqual(38)
  })
})
