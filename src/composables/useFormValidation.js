import { inject, onScopeDispose, provide, ref } from 'vue'

const FORM_VALIDATION_KEY = Symbol('ui-form-validation')

/**
 * Provided by UiForm to collect child field validators and expose `validate()` / `resetValidation()`.
 */
export const provideFormValidation = (onValidityChange) => {
  const fields = new Set()
  const isValid = ref(true)

  const registerField = (field) => {
    fields.add(field)
    return () => {
      fields.delete(field)
    }
  }

  const syncValidity = () => {
    let valid = true
    for (const field of fields) {
      if (field.hasError.value) {
        valid = false
        break
      }
    }
    isValid.value = valid
    onValidityChange?.(valid)
  }

  const validate = async () => {
    const errors = []
    let valid = true
    for (const field of fields) {
      const msgs = await field.validate()
      if (msgs.length > 0) {
        valid = false
        errors.push({ id: field.id, errorMessages: msgs })
      }
    }
    isValid.value = valid
    onValidityChange?.(valid)
    return { valid, errors }
  }

  const resetValidation = () => {
    for (const field of fields) {
      field.resetValidation()
    }
    isValid.value = true
    onValidityChange?.(true)
  }

  provide(FORM_VALIDATION_KEY, { registerField, syncValidity })

  return { isValid, validate, resetValidation }
}

/**
 * Used by UiInput, UiTextarea, UiSelect, UiCombobox to evaluate `:rules` arrays
 * (`(value) => true | string`) and optionally register with a parent UiForm.
 */
export const useFieldValidation = (valueGetter, rulesGetter, id = '') => {
  const form = inject(FORM_VALIDATION_KEY, null)
  const errorMessage = ref('')
  const hasError = ref(false)

  const validate = async () => {
    const rules = rulesGetter() || []
    const val = valueGetter()
    const messages = []

    for (const rule of rules) {
      if (typeof rule === 'function') {
        const result = await rule(val)
        if (result !== true && typeof result === 'string') {
          messages.push(result)
          break
        } else if (result === false) {
          messages.push('输入无效')
          break
        }
      } else if (typeof rule === 'string') {
        messages.push(rule)
        break
      }
    }

    errorMessage.value = messages[0] || ''
    hasError.value = messages.length > 0
    form?.syncValidity()
    return messages
  }

  const resetValidation = () => {
    errorMessage.value = ''
    hasError.value = false
    form?.syncValidity()
  }

  if (form) {
    const unregister = form.registerField({ id, hasError, validate, resetValidation })
    onScopeDispose(unregister)
  }

  return {
    errorMessage,
    hasError,
    validate,
    resetValidation,
  }
}
