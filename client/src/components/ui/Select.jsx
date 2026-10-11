import {
  Children,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, Check } from 'lucide-react'

/**
 * Styled select dropdown.
 * Native <option> menus can't be CSS-styled in Chromium/Brave — this replaces them.
 *
 * Drop-in friendly: onChange receives { target: { value } } like a native select.
 * Menu is portaled to document.body so overflow:hidden ancestors cannot clip options.
 */
export default function Select({
  id,
  value,
  defaultValue,
  onChange,
  className = '',
  disabled = false,
  placeholder = 'Select…',
  children,
  options: optionsProp,
  'aria-label': ariaLabel,
}) {
  const reactId = useId()
  const listboxId = `${reactId}-listbox`
  const rootRef = useRef(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const isControlled = value !== undefined
  const [internalValue, setInternalValue] = useState(
    String(defaultValue ?? '')
  )
  const [open, setOpen] = useState(false)
  const [menuStyle, setMenuStyle] = useState(null)

  const isGhost = className.includes('gd-select-ghost')
  const currentValue = isControlled ? String(value) : internalValue

  const options = useMemo(() => {
    if (Array.isArray(optionsProp) && optionsProp.length) {
      return optionsProp.map((opt) => ({
        value: String(opt.value ?? ''),
        label: opt.label ?? String(opt.value ?? ''),
        disabled: Boolean(opt.disabled),
      }))
    }

    return Children.toArray(children)
      .filter((child) => child?.props)
      .map((child) => {
        const label =
          typeof child.props.children === 'string' ||
          typeof child.props.children === 'number'
            ? String(child.props.children)
            : String(child.props.value ?? '')
        return {
          value: String(
            child.props.value !== undefined ? child.props.value : label
          ),
          label,
          disabled: Boolean(child.props.disabled),
        }
      })
  }, [children, optionsProp])

  const selected = options.find((opt) => opt.value === currentValue)
  const displayLabel =
    selected && selected.label !== undefined && selected.label !== null
      ? selected.label
      : placeholder
  const showAsPlaceholder = !selected || selected.value === ''

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return

    const rect = trigger.getBoundingClientRect()
    const gap = 6
    const maxMenuHeight = 260
    const spaceBelow = window.innerHeight - rect.bottom - gap
    const spaceAbove = rect.top - gap
    const openUpward =
      spaceBelow < Math.min(maxMenuHeight, 160) && spaceAbove > spaceBelow

    const style = {
      position: 'fixed',
      zIndex: 120,
      left: rect.left,
      ...(isGhost
        ? { minWidth: 180, width: 'max-content', maxWidth: 280 }
        : { width: rect.width, minWidth: rect.width }),
    }

    if (openUpward) {
      style.bottom = window.innerHeight - rect.top + gap
      style.top = 'auto'
    } else {
      style.top = rect.bottom + gap
    }

    setMenuStyle(style)
  }, [isGhost])

  useEffect(() => {
    if (!open) {
      setMenuStyle(null)
      return undefined
    }

    updateMenuPosition()

    const onScrollOrResize = () => updateMenuPosition()
    window.addEventListener('scroll', onScrollOrResize, true)
    window.addEventListener('resize', onScrollOrResize)

    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true)
      window.removeEventListener('resize', onScrollOrResize)
    }
  }, [open, updateMenuPosition])

  useEffect(() => {
    if (!open) return undefined

    const onPointerDown = (event) => {
      if (
        !rootRef.current?.contains(event.target) &&
        !menuRef.current?.contains(event.target)
      ) {
        setOpen(false)
      }
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const emitChange = (nextValue) => {
    if (!isControlled) setInternalValue(nextValue)
    onChange?.({ target: { value: nextValue } })
    setOpen(false)
  }

  const menu = open && menuStyle && (
    <>
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        className="gd-select-backdrop"
        onClick={() => setOpen(false)}
      />
      <ul
        ref={menuRef}
        id={listboxId}
        role="listbox"
        aria-labelledby={id}
        className="gd-select-menu gd-select-menu-portal"
        style={menuStyle}
      >
        {options.map((opt) => {
          const isActive = currentValue === opt.value
          return (
            <li key={`${opt.value}::${opt.label}`} role="none">
              <button
                type="button"
                role="option"
                aria-selected={isActive}
                disabled={opt.disabled}
                className={`gd-select-option ${isActive ? 'is-active' : ''}`.trim()}
                onClick={() => {
                  if (!opt.disabled) emitChange(opt.value)
                }}
              >
                <span>{opt.label}</span>
                {isActive && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )

  return (
    <div
      ref={rootRef}
      className={`gd-select ${open ? 'is-open' : ''} ${className}`.trim()}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        className="gd-select-trigger"
        onClick={() => !disabled && setOpen((v) => !v)}
      >
        <span
          className={`gd-select-value ${showAsPlaceholder ? 'is-placeholder' : ''}`.trim()}
        >
          {displayLabel || placeholder}
        </span>
        <ChevronDown className="gd-select-chevron" aria-hidden="true" />
      </button>

      {menu && createPortal(menu, document.body)}
    </div>
  )
}
