'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { conditions, type Service } from '@/lib/catalog'

export function RequirementFields({requirements = [], disabled}: {
  requirements?: Service['requirements']
  disabled: boolean
}) {
  const nextRow = useRef(0)
  const list = useRef<HTMLOListElement>(null)
  const focusNewRow = useRef(false)
  const [rows, setRows] = useState<{key: string; item?: Service['requirements'][number]}[]>(requirements.length
    ? requirements.map(item => ({key: item.id, item}))
    : [{key: 'new-0', item: undefined}])
  const scrollable = rows.length > 3

  useLayoutEffect(() => {
    const element = list.current
    if (!element) return

    const firstThree = Array.from(element.children).slice(0, 3)
    function fitThreeRows() {
      const first = firstThree[0].getBoundingClientRect()
      const third = firstThree[2].getBoundingClientRect()
      element?.style.setProperty('--requirements-height', Math.ceil(third.bottom - first.top) + 'px')
    }

    const observer = new ResizeObserver(fitThreeRows)
    if (scrollable) {
      fitThreeRows()
      firstThree.forEach(row => observer.observe(row))
    } else {
      element.style.removeProperty('--requirements-height')
    }

    if (focusNewRow.current) {
      focusNewRow.current = false
      element.lastElementChild?.querySelector('input')?.focus()
    }
    return () => observer.disconnect()
  }, [rows, scrollable])

  return <fieldset className="admin-requirements" disabled={disabled} aria-describedby="requirements-help">
    <legend>Document requirements</legend>
    <p id="requirements-help">Add a row for each document. Leave “Applies to” set to Everyone for general requirements.</p>
    <ol ref={list} className="admin-requirement-list" aria-label="Document requirements"
      tabIndex={scrollable ? 0 : undefined}>
      {rows.map(({key, item}, index) => <li key={key} className="admin-requirement">
        <div className="admin-requirement-heading">
          <strong>Requirement {index + 1}</strong>
          <button type="button" className="admin-remove" aria-label={`Remove requirement ${index + 1}`}
            disabled={rows.length === 1} onClick={() => setRows(current => current.filter(row => row.key !== key))}>Remove</button>
        </div>
        <div className="admin-requirement-fields">
          <label>Document name<input name="requirementName" required maxLength={500} defaultValue={item?.name} placeholder="e.g. Valid identification document" /></label>
          <label>Applies to<select name="requirementCondition" defaultValue={item?.applies_when ?? 'always'}>
            {conditions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
          <label className="admin-requirement-note">Note (optional)<input name="requirementNote" maxLength={1000} defaultValue={item?.note} placeholder="e.g. Bring the original and one photocopy" /></label>
        </div>
      </li>)}
    </ol>
    <button type="button" className="button outline" disabled={rows.length >= 100} onClick={() => {
      const key = 'new-' + ++nextRow.current
      focusNewRow.current = true
      setRows(current => [...current, {key, item:undefined}])
    }}>+ Add requirement</button>
  </fieldset>
}
