import { useEffect, useRef, useState } from 'react'

export interface AppMenuItem {
  id: string
  label: string
  shortcut?: string
  checked?: boolean
  disabled?: boolean
  status?: string
  tone?: 'danger'
  onSelect?: () => void
}

export interface AppMenuSection {
  id: string
  label?: string
  items: AppMenuItem[]
}

export interface AppMenuDefinition {
  id: string
  label: string
  sections: AppMenuSection[]
}

interface AppMenuProps {
  menus: AppMenuDefinition[]
}

export function AppMenu({ menus }: AppMenuProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setOpenMenuId(null)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenuId(null)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  return (
    <nav aria-label="顶部菜单" className="app-menu" ref={menuRef}>
      {menus.map((menu) => {
        const isOpen = openMenuId === menu.id
        return (
          <div className="app-menu-root" key={menu.id}>
            <button
              aria-expanded={isOpen}
              aria-haspopup="menu"
              className={`menu-button${isOpen ? ' open' : ''}`}
              onClick={() => setOpenMenuId(isOpen ? null : menu.id)}
              type="button"
            >
              {menu.label}
            </button>
            {isOpen ? (
              <div aria-label={`${menu.label}菜单`} className="menu-popover" role="menu">
                {menu.sections.map((section) => (
                  <div className="menu-section" key={section.id}>
                    {section.label ? <div className="menu-section-label">{section.label}</div> : null}
                    {section.items.map((item) => (
                      <button
                        aria-checked={item.checked}
                        className={`menu-item${item.checked ? ' checked' : ''}${item.tone ? ` ${item.tone}` : ''}`}
                        disabled={item.disabled}
                        key={item.id}
                        onClick={() => {
                          if (item.disabled) return
                          item.onSelect?.()
                          setOpenMenuId(null)
                        }}
                        role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
                        type="button"
                      >
                        <span className="menu-check" aria-hidden="true">
                          {item.checked ? '✓' : ''}
                        </span>
                        <span className="menu-item-label">{item.label}</span>
                        {item.status ? <span className="menu-item-status">{item.status}</span> : null}
                        {item.shortcut ? <kbd>{item.shortcut}</kbd> : null}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        )
      })}
    </nav>
  )
}
