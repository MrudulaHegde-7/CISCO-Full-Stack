
import { useState } from 'react'
import Contact from './assets/components/Contact.jsx'
import Home from './assets/components/Home.jsx'
import Login from './assets/components/Login.jsx'
import Signup from './assets/components/Signup.jsx'
import './App.css'

function App() {

  const [count, setCount] = useState(0)
  const [page, setPage] = useState('home')

  const increment = () => {
    setCount(count + 1)
  }

  const decrement = () => {
    setCount(count - 1)
  }

  const reset = () => {
    setCount(0)
  }

  return (
    <>
      <nav className="page-nav" aria-label="Main navigation">
        <button type="button" aria-pressed={page === 'home'} onClick={() => setPage('home')}>Home</button>
        <button type="button" aria-pressed={page === 'login'} onClick={() => setPage('login')}>Login</button>
        <button type="button" aria-pressed={page === 'signup'} onClick={() => setPage('signup')}>Sign up</button>
        <button type="button" aria-pressed={page === 'contact'} onClick={() => setPage('contact')}>Contact</button>
      </nav>

      {page === 'home' && (
        <Home
          count={count}
          increment={increment}
          decrement={decrement}
          reset={reset}
        />
      )}
      {page === 'login' && <Login />}
      {page === 'signup' && <Signup />}
      {page === 'contact' && <Contact />}
    </>
  )
}

export default App
