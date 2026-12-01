import { useState } from 'react'

function validateField(name, value) {
  if (name === 'name' && !value.trim()) return 'Enter your name.'
  if (name === 'email') {
    if (!value) return 'Enter your email address.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter a valid email address.'
  }
  if (name === 'password' && value.length < 8) return 'Use at least 8 characters.'
  return ''
}

function Signup() {
  const [values, setValues] = useState({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)
  const isFormValid = Boolean(values.name.trim()) && validEmail && values.password.length >= 8

  function handleSubmit(event) {
    event.preventDefault()

    const nextErrors = Object.fromEntries(
      Object.entries(values).flatMap(([name, value]) => {
        const error = validateField(name, value)
        return error ? [[name, error]] : []
      }),
    )
    setErrors(nextErrors)
  }

  function handleChange(event) {
    const { name, value } = event.target
    setValues((currentValues) => ({ ...currentValues, [name]: value }))
    setErrors((currentErrors) => {
      const nextErrors = { ...currentErrors }
      const error = validateField(name, value)
      if (error) nextErrors[name] = error
      else delete nextErrors[name]
      return nextErrors
    })
  }

  return (
    <main>
      <h1>Sign up</h1>
      <form noValidate onSubmit={handleSubmit}>
        <label>
          Name
          <input
            type="text"
            name="name"
            autoComplete="name"
            required
            value={values.name}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'signup-name-error' : undefined}
            onChange={handleChange}
          />
          {errors.name && <span className="field-error" id="signup-name-error" role="alert">{errors.name}</span>}
        </label>
        <label>
          Email
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            value={values.email}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'signup-email-error' : undefined}
            onChange={handleChange}
          />
          {errors.email && <span className="field-error" id="signup-email-error" role="alert">{errors.email}</span>}
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={values.password}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'signup-password-error' : undefined}
            onChange={handleChange}
          />
          {errors.password && <span className="field-error" id="signup-password-error" role="alert">{errors.password}</span>}
        </label>
        <button type="submit" disabled={!isFormValid}>Create account</button>
      </form>
    </main>
  )
}

export default Signup