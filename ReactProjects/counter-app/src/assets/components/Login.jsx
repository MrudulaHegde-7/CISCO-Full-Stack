import { useState } from 'react'

function validateField(name, value) {
  if (name === 'email') {
    if (!value) return 'Enter your email address.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter a valid email address.'
  }
  if (name === 'password' && !value) return 'Enter your password.'
  return ''
}

function Login() {
  const [values, setValues] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)
  const isFormValid = validEmail && Boolean(values.password)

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
      <h1>Login</h1>
      <form noValidate onSubmit={handleSubmit}>
        <label>
          Email
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            value={values.email}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'login-email-error' : undefined}
            onChange={handleChange}
          />
          {errors.email && <span className="field-error" id="login-email-error" role="alert">{errors.email}</span>}
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            value={values.password}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'login-password-error' : undefined}
            onChange={handleChange}
          />
          {errors.password && <span className="field-error" id="login-password-error" role="alert">{errors.password}</span>}
        </label>
        <button type="submit" disabled={!isFormValid}>Log in</button>
      </form>
    </main>
  )
}

export default Login