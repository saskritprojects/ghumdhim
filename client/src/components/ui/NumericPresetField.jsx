import { useEffect, useId, useMemo, useState } from 'react'

/**
 * Quick presets plus an accessible custom integer input.
 * Use for capped choices like 4+, 6+, 15+, or any fixed count that needs free entry.
 *
 * presets: [{ value: '2', label: '2' }, { value: '6+', label: '6+', min: 6 }]
 * - exact presets emit their value string
 * - plus presets (value ends with '+' or openEnded) open the custom input with min
 * - selecting Custom also opens the number input
 */
export default function NumericPresetField({
  label,
  value,
  onChange,
  presets = [],
  min = 1,
  max = 99,
  allowEmpty = false,
  emptyLabel = 'Any',
  customLabel = '+',
  unit = '',
  className = '',
  inputClassName = '',
  chipClassName = '',
  ghost = false,
  'aria-label': ariaLabel,
}) {
  const id = useId()
  const normalized = value == null ? '' : String(value)

  const activePreset = useMemo(() => {
    if (allowEmpty && normalized === '') return { value: '', label: emptyLabel }
    return (
      presets.find((p) => String(p.value) === normalized) ||
      null
    )
  }, [allowEmpty, emptyLabel, normalized, presets])

  const isOpenEndedPreset = (preset) =>
    Boolean(
      preset &&
        (preset.openEnded ||
          String(preset.value).endsWith('+') ||
          preset.min != null)
    )

  const needsCustom = useMemo(() => {
    if (!normalized && !allowEmpty) return false
    if (allowEmpty && normalized === '') return false
    if (activePreset && !isOpenEndedPreset(activePreset)) return false
    if (activePreset && isOpenEndedPreset(activePreset)) return true
    // Exact custom number that is not a closed preset
    return true
  }, [activePreset, allowEmpty, normalized])

  const [customMode, setCustomMode] = useState(needsCustom)
  const [draft, setDraft] = useState(() => {
    const n = Number(normalized)
    return Number.isFinite(n) && n > 0 ? String(n) : ''
  })

  useEffect(() => {
    setCustomMode(needsCustom)
    const n = Number(normalized)
    if (Number.isFinite(n) && n > 0) setDraft(String(n))
    else if (activePreset?.min != null) setDraft(String(activePreset.min))
  }, [needsCustom, normalized, activePreset])

  const emit = (next) => {
    onChange?.({ target: { value: next } })
  }

  const clamp = (raw) => {
    const n = Number(raw)
    if (!Number.isFinite(n)) return null
    return Math.min(max, Math.max(min, Math.round(n)))
  }

  const selectPreset = (preset) => {
    if (preset.value === '' || preset.value == null) {
      setCustomMode(false)
      setDraft('')
      emit('')
      return
    }
    if (isOpenEndedPreset(preset)) {
      const floor = Number(preset.min) || Number(String(preset.value).replace(/\D/g, '')) || min
      setCustomMode(true)
      setDraft(String(floor))
      emit(String(floor))
      return
    }
    setCustomMode(false)
    setDraft(String(preset.value))
    emit(String(preset.value))
  }

  const selectCustom = () => {
    setCustomMode(true)
    const current = clamp(normalized) ?? min
    setDraft(String(current))
    emit(String(current))
  }

  const onCustomChange = (e) => {
    const raw = e.target.value
    setDraft(raw)
    if (raw === '') return
    const next = clamp(raw)
    if (next != null) emit(String(next))
  }

  const onCustomBlur = () => {
    const next = clamp(draft)
    if (next == null) {
      setDraft(String(min))
      emit(String(min))
      return
    }
    setDraft(String(next))
    emit(String(next))
  }

  const selectedValue = customMode
    ? 'custom'
    : activePreset
      ? String(activePreset.value)
      : normalized

  return (
    <div className={`gd-num-preset ${ghost ? 'is-ghost' : ''} ${className}`.trim()}>
      {label ? (
        <span className="gd-num-preset-label" id={`${id}-label`}>
          {label}
        </span>
      ) : null}

      <div
        className="gd-num-preset-chips"
        role="group"
        aria-labelledby={label ? `${id}-label` : undefined}
        aria-label={!label ? ariaLabel : undefined}
      >
        {allowEmpty ? (
          <button
            type="button"
            className={`${chipClassName} ${selectedValue === '' ? 'is-on' : ''}`.trim()}
            onClick={() => selectPreset({ value: '', label: emptyLabel })}
          >
            {emptyLabel}
          </button>
        ) : null}
        {presets.map((preset) => {
          const isOn =
            !customMode &&
            (String(preset.value) === normalized ||
              (isOpenEndedPreset(preset) &&
                Number(normalized) >=
                  (Number(preset.min) ||
                    Number(String(preset.value).replace(/\D/g, '')) ||
                    0) &&
                !presets.some(
                  (p) =>
                    !isOpenEndedPreset(p) && String(p.value) === normalized
                )))
          return (
            <button
              key={String(preset.value)}
              type="button"
              className={`${chipClassName} ${isOn ? 'is-on' : ''}`.trim()}
              onClick={() => selectPreset(preset)}
            >
              {preset.label ?? preset.value}
            </button>
          )
        })}
        <button
          type="button"
          className={`${chipClassName} ${customMode ? 'is-on' : ''}`.trim()}
          onClick={selectCustom}
        >
          {customLabel}
        </button>
      </div>

      {customMode ? (
        <label className={`gd-num-preset-input ${inputClassName}`.trim()}>
          <span className="sr-only">Custom {ariaLabel || label || 'number'}</span>
          <input
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            value={draft}
            onChange={onCustomChange}
            onBlur={onCustomBlur}
            aria-label={`Custom ${ariaLabel || label || 'number'}`}
          />
          {unit ? <em>{unit}</em> : null}
        </label>
      ) : null}
    </div>
  )
}
