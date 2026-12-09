import { describe, expect, it } from 'vitest'
import { findNavItem, navConfig } from './navConfig'

describe('navConfig', () => {
  it('has unique paths so the sidebar never shows duplicate links', () => {
    const paths = navConfig.map((item) => item.path)
    expect(new Set(paths).size).toBe(paths.length)
  })

  it('finds a nav item by path, ignoring a trailing slash', () => {
    expect(findNavItem('/dashboard/properties')?.label).toBe('Properties')
    expect(findNavItem('/dashboard/properties/')?.label).toBe('Properties')
  })

  it('returns undefined for pages outside the dashboard', () => {
    expect(findNavItem('/search')).toBeUndefined()
  })
})
