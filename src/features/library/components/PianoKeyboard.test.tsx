import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { PianoKeyboard } from './PianoKeyboard'

describe('PianoKeyboard', () => {
  it('renders one octave and shifts it upward', async () => {
    const user = userEvent.setup()
    render(<PianoKeyboard />)

    expect(screen.queryByText('440Hz 标准音钢琴')).toBeNull()
    expect(screen.getByRole('button', { name: 'A4' })).toBeTruthy()
    expect(screen.getByText('C4')).toBeTruthy()
    expect(screen.queryByText('C#4')).toBeNull()
    expect(screen.queryByRole('button', { name: 'C5' })).toBeNull()

    await user.click(screen.getByRole('button', { name: '升高一个八度' }))

    expect(screen.getByRole('button', { name: 'A5' })).toBeTruthy()
    expect(screen.getByText('C5')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'A4' })).toBeNull()
  })
})
